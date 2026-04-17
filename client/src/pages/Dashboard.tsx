import { useAuth } from "@/hooks/use-auth";
import { hasFeatureAccessForUser } from "@shared/subscriptions";
import { FeatureGate } from "@/components/FeatureGate";
import { useSeaTime, useDeleteSeaTime, useDeleteSingleDay } from "@/hooks/use-sea-time";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { api } from "@shared/routes";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Loader2, Ship, TrendingUp, Anchor, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Trash2, Navigation, Ban, CheckCircle2, AlertTriangle, ShieldAlert, MapPin, Compass, Clock, Zap, X, ShieldX, Pencil, Lock, Target, ArrowRight } from "lucide-react";
import { StudyCTACard } from "@/components/StudyCTACard";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SeaTimeEntryForm } from "@/components/SeaTimeEntryForm";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { useState, useMemo, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Timer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval, 
  isSameDay, 
  subMonths, 
  addMonths,
  parseISO,
  differenceInDays
} from "date-fns";

function calcDashElapsedDays(startDate: string): number {
  const start = parseISO(startDate);
  const now = new Date();
  return Math.max(0, differenceInDays(now, start) + 1);
}

function DashboardLiveCounter({ startDate }: { startDate: string }) {
  const [days, setDays] = useState(() => calcDashElapsedDays(startDate));

  useEffect(() => {
    setDays(calcDashElapsedDays(startDate));
    let intervalId: ReturnType<typeof setInterval> | null = null;
    const mid = new Date();
    mid.setHours(24, 0, 0, 0);
    const msUntilMidnight = mid.getTime() - Date.now();
    const timeoutId = setTimeout(() => {
      setDays(calcDashElapsedDays(startDate));
      intervalId = setInterval(() => setDays(calcDashElapsedDays(startDate)), 24 * 60 * 60 * 1000);
    }, msUntilMidnight);
    return () => {
      clearTimeout(timeoutId);
      if (intervalId !== null) clearInterval(intervalId);
    };
  }, [startDate]);

  return (
    <Badge className="bg-primary/10 text-primary border-primary/30 font-semibold text-xs gap-1 mt-1">
      <Timer className="h-3 w-3" />
      {days} day{days !== 1 ? "s" : ""} onboard
    </Badge>
  );
}

interface McaProgress {
  certificationType: string;
  displayName: string;
  requiredSeaDays: number;
  requiredActualSeaDays: number;
  requiredOnboardServiceDays: number;
  onboardServiceDays: number;
  actualSeaDays: number;
  totalQualifyingSeaService: number;
  overallProgress: number;
  variesByPathway: boolean;
}

function formatLastSynced(lastAisUpdate: Date | string | null | undefined): string {
  if (!lastAisUpdate) return "";
  const ms = Date.now() - new Date(lastAisUpdate).getTime();
  const hours = Math.floor(ms / (60 * 60 * 1000));
  if (hours < 1) return "Last synced: < 1h ago";
  if (hours < 24) return `Last synced: ${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `Last synced: ${days}d ago`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: seaTime, isLoading: seaTimeLoading } = useSeaTime();
  const { toast } = useToast();
  const isPremium = hasFeatureAccessForUser(user, "mca_compliance");
  const { data: mcaProgress } = useQuery<McaProgress[]>({
    queryKey: [api.mca.progress.path],
    queryFn: async () => {
      const res = await fetch(api.mca.progress.path);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user && isPremium,
  });

  const { data: positionCompletions } = useQuery<any[]>({
    queryKey: ["/api/position-completions"],
    queryFn: async () => {
      const res = await fetch("/api/position-completions");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const { data: userCertificates } = useQuery<any[]>({
    queryKey: [api.certificates.list.path],
    queryFn: async () => {
      const res = await fetch(api.certificates.list.path);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const qc = useQueryClient();

  const [syncingCurrentVessel, setSyncingCurrentVessel] = useState(false);
  const syncCurrentVesselMutation = useMutation({
    mutationFn: async (vesselId: number) => {
      const res = await fetch(`/api/ais/refresh/${vesselId}`, { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(body.message || res.statusText);
      }
      return res.json() as Promise<{ success: boolean; message: string; newTracksAdded?: number; lastAisUpdate?: string }>;
    },
    onMutate: () => setSyncingCurrentVessel(true),
    onSettled: () => setSyncingCurrentVessel(false),
    onSuccess: (data) => {
      toast({ title: "AIS Synced", description: data.message });
      qc.invalidateQueries({ queryKey: ["/api/sea-time"] });
      qc.invalidateQueries({ queryKey: ["/api/voyages"] });
    },
    onError: (err: Error) => {
      toast({ title: "Sync failed", description: err.message, variant: "destructive" });
    },
  });

  const { data: distanceStats } = useQuery<{ totalNm: number }>({
    queryKey: ["/api/distance-stats"],
    queryFn: async () => {
      const res = await fetch("/api/distance-stats");
      if (!res.ok) return { totalNm: 0 };
      return res.json();
    },
    enabled: !!user,
  });

  const { data: breakdownStats } = useQuery<{
    actualSea: number; onboard: number; anchor: number; standby: number;
    yard: number; nonQualifying: number; onLeave: number; hasBreakdown: boolean;
  }>({
    queryKey: ["/api/sea-time/breakdown-stats"],
    queryFn: async () => {
      const res = await fetch("/api/sea-time/breakdown-stats");
      if (!res.ok) return { actualSea: 0, onboard: 0, anchor: 0, standby: 0, yard: 0, nonQualifying: 0, onLeave: 0, hasBreakdown: false };
      return res.json();
    },
    enabled: !!user,
  });

  interface ActiveVoyage {
    id: number;
    vesselImo: string;
    vesselName: string;
    departureTime: string;
    arrivalTime: string | null;
    departurePort: string | null;
    arrivalPort: string | null;
    distanceNm: number | null;
    avgSpeed: number | null;
    durationHours: number | null;
  }

  const { data: activeVoyage } = useQuery<ActiveVoyage | null>({
    queryKey: ["/api/voyages/active"],
    queryFn: async () => {
      const res = await fetch("/api/voyages/active");
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!user,
  });

  const { data: calendarBlocks } = useQuery<any[]>({
    queryKey: ["/api/calendar-blocks"],
    queryFn: async () => {
      const res = await fetch("/api/calendar-blocks");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const createBlockMutation = useMutation({
    mutationFn: async (data: { startDate: string; endDate: string; blockType: string; notes?: string }) => {
      const res = await apiRequest("POST", "/api/calendar-blocks", data);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/calendar-blocks"] });
      setIsBlockDialogOpen(false);
      setBlockStartDate("");
      setBlockEndDate("");
      setBlockType("shipyard");
      setBlockNotes("");
    },
  });

  const deleteBlockMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/calendar-blocks/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/calendar-blocks"] });
      setIsBlockDetailOpen(false);
      setSelectedBlock(null);
    },
  });

  const activeCoc = positionCompletions
    ?.filter((pc: any) => pc.cocNumber)
    .sort((a: any, b: any) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())[0];
  const displayName = user?.fullName || user?.username || "Guest";
  const deleteSeaTime = useDeleteSeaTime();
  const deleteSingleDay = useDeleteSingleDay();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [, setLocation] = useLocation();
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);
  const [isCalendarEntryOpen, setIsCalendarEntryOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<any>(null);
  const [clickedDate, setClickedDate] = useState<string | null>(null);
  const [isEntryDetailOpen, setIsEntryDetailOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [selectedVesselId, setSelectedVesselId] = useState<string>("all");
  const [isBlockDialogOpen, setIsBlockDialogOpen] = useState(false);
  const [blockStartDate, setBlockStartDate] = useState("");
  const [blockEndDate, setBlockEndDate] = useState("");
  const [blockType, setBlockType] = useState("shipyard");
  const [blockNotes, setBlockNotes] = useState("");
  const [isBlockDetailOpen, setIsBlockDetailOpen] = useState(false);
  const [selectedBlock, setSelectedBlock] = useState<any>(null);


  type VoyageEntry = { id: number; vesselImo: string; departureTime: string; arrivalTime: string | null; departurePort: string | null; arrivalPort: string | null; region: string | null; distanceNm: number | null; avgSpeed: number | null; durationHours: number | null };
  const { data: byMonthData } = useQuery<{ voyages: VoyageEntry[]; dayRegions: Record<string, string> }>({
    queryKey: ["/api/voyages/by-month", format(currentMonth, "yyyy-MM")],
    queryFn: async () => {
      const res = await fetch(`/api/voyages/by-month?month=${format(currentMonth, "yyyy-MM")}`);
      if (!res.ok) return { voyages: [], dayRegions: {} };
      return res.json();
    },
    enabled: !!user,
  });
  const calendarVoyages = byMonthData?.voyages ?? [];
  const dayRegions = byMonthData?.dayRegions ?? {};

  const uniqueVessels = useMemo(() => {
    if (!seaTime) return [];
    const vesselMap = new Map<number, { id: number; name: string }>();
    seaTime.forEach((entry: any) => {
      if (entry.vesselId && entry.vessel?.name) {
        vesselMap.set(entry.vesselId, { id: entry.vesselId, name: entry.vessel.name });
      }
    });
    return Array.from(vesselMap.values());
  }, [seaTime]);

  const selectedVesselData = useMemo(() => {
    if (selectedVesselId === "all" || !seaTime) return null;
    const vesselIdNum = parseInt(selectedVesselId, 10);
    const entry = seaTime.find((e: any) => e.vesselId === vesselIdNum);
    return entry?.vessel || null;
  }, [selectedVesselId, seaTime]);

  const mostRecentVessel = useMemo(() => {
    if (!seaTime || seaTime.length === 0) return null;
    const sorted = [...seaTime].sort((a: any, b: any) => 
      new Date(b.endDate || b.startDate).getTime() - new Date(a.endDate || a.startDate).getTime()
    );
    return sorted[0]?.vessel || null;
  }, [seaTime]);

  const defaultVesselForForm = selectedVesselData || mostRecentVessel;

  const _currentVesselIdForTenure = (() => {
    if (!seaTime || seaTime.length === 0) return null;
    const sorted = [...seaTime].sort((a: any, b: any) =>
      new Date(b.endDate || b.startDate).getTime() - new Date(a.endDate || a.startDate).getTime()
    );
    return sorted[0]?.vesselId ?? null;
  })();

  const activeOpenEntry = useMemo(() => {
    if (!seaTime) return null;
    const openEntries = seaTime.filter((e: any) => !e.endDate);
    if (openEntries.length === 0) return null;
    return openEntries.sort((a: any, b: any) =>
      parseISO(b.startDate).getTime() - parseISO(a.startDate).getTime()
    )[0];
  }, [seaTime]);

  const activeVesselId: number | null = activeOpenEntry?.vesselId ?? _currentVesselIdForTenure;

  const activeVessel = useMemo(() => {
    if (!seaTime || activeVesselId === null) return null;
    const entry = seaTime.find((e: any) => e.vesselId === activeVesselId);
    return entry?.vessel || null;
  }, [seaTime, activeVesselId]);

  const currentVesselTenure = (() => {
    if (!seaTime || !activeVesselId) return null;
    const entries = seaTime.filter((e: any) => e.vesselId === activeVesselId);
    if (entries.length === 0) return null;
    const earliest = entries
      .map((e: any) => parseISO(e.startDate))
      .reduce((min: Date, d: Date) => (d < min ? d : min), parseISO(entries[0].startDate));
    const totalDays = Math.max(0, Math.floor((Date.now() - earliest.getTime()) / (1000 * 60 * 60 * 24)));
    const years = Math.floor(totalDays / 365);
    const months = Math.floor((totalDays % 365) / 30);
    const days = totalDays % 30;
    if (years > 0) return `${years} yr${years !== 1 ? "s" : ""} ${months} mth${months !== 1 ? "s" : ""}`;
    if (months > 0) return `${months} mth${months !== 1 ? "s" : ""} ${days} day${days !== 1 ? "s" : ""}`;
    return `${totalDays} day${totalDays !== 1 ? "s" : ""}`;
  })();

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const item = {
    hidden: { y: 20, opacity: 0 },
    show: { y: 0, opacity: 1 }
  };

  const ACTUAL_SEA_DAY_TYPES = new Set(['actual_sea_day', 'underway_sea_day', 'bridge_watchkeeping_day', 'bridge_watch_day']);

  const actualSeaDays = useMemo(() => {
    if (breakdownStats?.hasBreakdown) return breakdownStats.actualSea;
    if (!seaTime) return 0;
    return seaTime.reduce((total: number, entry: any) => {
      if (entry.seaDayType && ACTUAL_SEA_DAY_TYPES.has(entry.seaDayType)) {
        return total + (entry.days || 0);
      }
      return total;
    }, 0);
  }, [breakdownStats, seaTime]);

  const expiringCerts = useMemo(() => {
    if (!userCertificates) return [];
    const now = new Date();
    const ninetyDaysOut = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    return userCertificates.filter((cert: any) => {
      if (!cert.expiryDate) return false;
      const expiry = parseISO(cert.expiryDate);
      return expiry <= ninetyDaysOut && expiry >= now;
    }).sort((a: any, b: any) => parseISO(a.expiryDate).getTime() - parseISO(b.expiryDate).getTime());
  }, [userCertificates]);

  const expiredCerts = useMemo(() => {
    if (!userCertificates) return [];
    const now = new Date();
    return userCertificates.filter((cert: any) => {
      if (!cert.expiryDate) return false;
      return parseISO(cert.expiryDate) < now;
    }).sort((a: any, b: any) => parseISO(b.expiryDate).getTime() - parseISO(a.expiryDate).getTime());
  }, [userCertificates]);

  const aisMismatchCount = useMemo(() => {
    if (!seaTime) return 0;
    return seaTime.filter((entry: any) => entry.aisValidationScore != null && entry.aisValidationScore < 50).length;
  }, [seaTime]);

  const { data: unconfirmedData } = useQuery<{ total: number; vesselCount: number }>({
    queryKey: ["/api/sea-time/unconfirmed-count"],
    queryFn: async () => {
      const res = await fetch("/api/sea-time/unconfirmed-count");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    staleTime: 60_000,
    enabled: !!user,
  });
  const unconfirmedTotal = unconfirmedData?.total ?? 0;
  const unconfirmedVesselCount = unconfirmedData?.vesselCount ?? 0;

  const calendarFrom = format(startOfMonth(currentMonth), "yyyy-MM-dd");
  const calendarTo = format(endOfMonth(currentMonth), "yyyy-MM-dd");

  const { data: dailyBreakdownRows } = useQuery<{ date: string; seaDayType: string; confidence: number; confirmed: boolean }[]>({
    queryKey: ["/api/sea-time/daily-breakdown/calendar", calendarFrom, calendarTo],
    queryFn: async () => {
      const res = await fetch(`/api/sea-time/daily-breakdown/calendar?from=${calendarFrom}&to=${calendarTo}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
    staleTime: 60_000,
  });

  const dailyBreakdownMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of dailyBreakdownRows ?? []) {
      map.set(row.date, row.seaDayType);
    }
    return map;
  }, [dailyBreakdownRows]);

  const noeEligible = useMemo(() => {
    if (!mcaProgress) return false;
    return mcaProgress.some((p: McaProgress) => p.overallProgress >= 100);
  }, [mcaProgress]);

  if (seaTimeLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }


  const currentRank = user?.rank || "Deckhand";

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const getSeaDayInfo = (date: Date) => {
    if (!seaTime) return null;
    const dateStr = format(date, "yyyy-MM-dd");
    const breakdownType = dailyBreakdownMap.get(dateStr);
    const entry = seaTime.find((e: any) => {
      const end = e.endDate ?? dateStr;
      return dateStr >= e.startDate && dateStr <= end;
    });
    if (!entry) return null;
    if (breakdownType) return { ...entry, seaDayType: breakdownType };
    return entry;
  };

  const BLOCK_TYPE_LABELS: Record<string, string> = {
    shipyard: "Shipyard",
    leave: "Leave",
    laid_up: "Vessel Laid Up",
  };

  const BLOCK_TYPE_SHORT: Record<string, string> = {
    shipyard: "Yard",
    leave: "Leave",
    laid_up: "Laid Up",
  };

  const getBlockForDay = (date: Date) => {
    if (!calendarBlocks) return null;
    const dateStr = format(date, "yyyy-MM-dd");
    return calendarBlocks.find((block: any) =>
      dateStr >= block.startDate && dateStr <= block.endDate
    ) || null;
  };

  const getDayRegion = (date: Date): string | null => {
    const dateMs = date.getTime();
    for (const v of calendarVoyages) {
      if (!v.region) continue;
      const dep = new Date(v.departureTime).getTime();
      const arr = v.arrivalTime ? new Date(v.arrivalTime).getTime() : Date.now();
      if (dateMs >= dep && dateMs <= arr) return v.region;
    }
    const dateKey = format(date, "yyyy-MM-dd");
    return dayRegions[dateKey] ?? null;
  };

  const currentVessel = (() => {
    if (!seaTime || seaTime.length === 0 || !activeVesselId) return "No vessel yet";
    const entry = seaTime.find((e: any) => e.vesselId === activeVesselId);
    return entry?.vessel?.name || "No vessel yet";
  })();

  const vesselCount = seaTime ? new Set(seaTime.map((e: any) => e.vesselId)).size : 0;

  const handleDayClick = (day: Date, entry: any) => {
    if (day > new Date()) return;

    if (entry) {
      setSelectedEntry(entry);
      setClickedDate(format(day, "yyyy-MM-dd"));
      setIsEntryDetailOpen(true);
    } else {
      setSelectedCalendarDate(format(day, "yyyy-MM-dd"));
      setIsCalendarEntryOpen(true);
    }
  };

  const isMultiDayEntry = selectedEntry && selectedEntry.days > 1 && selectedEntry.endDate && selectedEntry.startDate !== selectedEntry.endDate;

  const handleDeleteConfirm = () => {
    if (!selectedEntry?.id || !clickedDate) return;
    if (isMultiDayEntry) {
      deleteSingleDay.mutate({ entryId: selectedEntry.id, date: clickedDate }, {
        onSuccess: () => {
          setIsDeleteConfirmOpen(false);
          setIsEntryDetailOpen(false);
          setSelectedEntry(null);
          setClickedDate(null);
        },
      });
    } else {
      deleteSeaTime.mutate(selectedEntry.id, {
        onSuccess: () => {
          setIsDeleteConfirmOpen(false);
          setIsEntryDetailOpen(false);
          setSelectedEntry(null);
          setClickedDate(null);
        },
      });
    }
  };

  const filterVesselId = selectedVesselId !== "all" ? parseInt(selectedVesselId, 10) : null;


  return (
    <div className="space-y-8">
      {unconfirmedTotal > 0 && (
        <Alert className="border-amber-500/50 bg-amber-50 dark:bg-amber-950/20">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <AlertTitle className="text-amber-700 dark:text-amber-400">AIS Days Need Confirmation</AlertTitle>
          <AlertDescription className="text-amber-600 dark:text-amber-500 flex items-center justify-between gap-3 flex-wrap">
            <span>
              {unconfirmedTotal} AIS day{unconfirmedTotal !== 1 ? "s" : ""} across {unconfirmedVesselCount} vessel{unconfirmedVesselCount !== 1 ? "s" : ""} have low confidence and need your review.
            </span>
            <button
              onClick={() => setLocation("/sea-time")}
              className="text-xs font-semibold underline underline-offset-2 text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-300 shrink-0 whitespace-nowrap"
            >
              Review now →
            </button>
          </AlertDescription>
        </Alert>
      )}

      {(noeEligible || expiredCerts.length > 0 || expiringCerts.length > 0 || aisMismatchCount > 0) && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-3"
        >
          {noeEligible && (
            <Alert className="border-green-500/50 bg-green-50 dark:bg-green-950/20">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertTitle className="text-green-700 dark:text-green-400">NOE Eligible</AlertTitle>
              <AlertDescription className="text-green-600 dark:text-green-500">
                You meet the Notice of Eligibility criteria for at least one MCA certification. Visit MCA Progress for details.
              </AlertDescription>
            </Alert>
          )}

          {(expiredCerts.length > 0 || expiringCerts.length > 0) && (
            <Alert className={expiredCerts.length > 0 ? "border-red-500/50 bg-red-50 dark:bg-red-950/20" : "border-amber-500/50 bg-amber-50 dark:bg-amber-950/20"}>
              <ShieldX className={`h-4 w-4 ${expiredCerts.length > 0 ? "text-red-600" : "text-amber-600"}`} />
              <AlertTitle className={expiredCerts.length > 0 ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}>
                {expiredCerts.length > 0 && expiringCerts.length > 0
                  ? "Certificates Expired & Expiring Soon"
                  : expiredCerts.length > 0
                  ? "Certificates Have Expired"
                  : "Certificates Expiring Soon"}
              </AlertTitle>
              <AlertDescription className="mt-1 space-y-1.5">
                {expiredCerts.map((cert: any) => (
                  <div key={cert.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-red-700 dark:text-red-400">{cert.name}</span>
                    <span className="text-xs text-red-500 dark:text-red-400 shrink-0">
                      Expired {Math.abs(differenceInDays(parseISO(cert.expiryDate), new Date()))}d ago
                    </span>
                  </div>
                ))}
                {expiringCerts.map((cert: any) => {
                  const daysLeft = differenceInDays(parseISO(cert.expiryDate), new Date());
                  const isUrgent = daysLeft <= 30;
                  return (
                    <div key={cert.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className={`font-medium ${isUrgent ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}`}>
                        {cert.name}
                      </span>
                      <span className={`text-xs shrink-0 ${isUrgent ? "text-red-500 dark:text-red-400" : "text-amber-500 dark:text-amber-400"}`}>
                        {daysLeft === 0 ? "Expires today" : `${daysLeft}d left`}
                      </span>
                    </div>
                  );
                })}
                <button
                  onClick={() => setLocation("/certificates")}
                  className={`text-xs font-semibold underline underline-offset-2 mt-1 ${expiredCerts.length > 0 ? "text-red-700 dark:text-red-400 hover:text-red-900" : "text-amber-700 dark:text-amber-400 hover:text-amber-900"}`}
                >
                  Manage certificates →
                </button>
              </AlertDescription>
            </Alert>
          )}

          {aisMismatchCount > 0 && (
            <Alert className="border-red-500/50 bg-red-50 dark:bg-red-950/20">
              <ShieldAlert className="h-4 w-4 text-red-600" />
              <AlertTitle className="text-red-700 dark:text-red-400">AIS Mismatches</AlertTitle>
              <AlertDescription className="text-red-600 dark:text-red-500">
                {aisMismatchCount} entr{aisMismatchCount === 1 ? 'y has' : 'ies have'} an AIS validation score below 50%. Review these entries in your Sea Time log.
              </AlertDescription>
            </Alert>
          )}

        </motion.div>
      )}


      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3 sm:gap-4">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setLocation("/profile")}
                  className="relative group rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 cursor-pointer"
                  aria-label="Edit profile"
                >
                  <Avatar className="h-14 w-14 sm:h-20 sm:w-20 border-4 border-primary/20 transition-opacity group-hover:opacity-80 group-active:opacity-60">
                    {(user as any)?.profilePhoto && <AvatarImage src={(user as any).profilePhoto} alt={displayName} />}
                    <AvatarFallback className="bg-primary/10 text-primary text-xl sm:text-2xl font-semibold">
                      {displayName.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity">
                    <Pencil className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Edit profile</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
              {displayName}
            </h1>
            {user?.rank && <p className="text-sm text-muted-foreground mt-0.5">{user.rank}</p>}
            {activeCoc?.cocNumber && (
              <p className="text-xs text-muted-foreground/70 mt-0.5">COC: {activeCoc.cocNumber}</p>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-2 w-full md:w-auto">
          <Button 
            size="lg" 
            className="shadow-lg shadow-primary/25 w-full bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
            data-testid="button-add-vessel-dashboard"
            onClick={() => user ? setLocation("/sea-time") : setLocation("/pricing")}
          >
            <Ship className="mr-2 h-4 w-4" />
            Add Vessel
          </Button>
          <div className="hidden md:block"><StudyCTACard /></div>
        </div>
      </motion.div>

      <motion.div 
        variants={container}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        <motion.div variants={item}>
          <Card className="hover:shadow-lg transition-shadow duration-300">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Sea Days</CardTitle>
              <Anchor className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-display text-primary">{actualSeaDays} Days</div>
              <p className="text-xs text-muted-foreground">Actual days at sea</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={item}>
          <Card className="hover:shadow-lg transition-shadow duration-300">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Position</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-display text-primary">{currentRank}</div>
              <p className="text-xs text-muted-foreground">Current rank</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={item}>
          <Card className="hover:shadow-lg transition-shadow duration-300">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Current Vessel</CardTitle>
              <div className="flex items-center gap-1.5">
                {activeVessel?.aisIngestionStatus === "complete" && activeVesselId && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className={`h-7 px-2 text-xs gap-1 transition-colors ${syncingCurrentVessel ? "text-cyan-500" : "text-muted-foreground hover:text-cyan-600"}`}
                    title="Sync recent AIS data"
                    disabled={syncingCurrentVessel}
                    onClick={() => syncCurrentVesselMutation.mutate(activeVesselId)}
                  >
                    {syncingCurrentVessel ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />}
                    {syncingCurrentVessel ? "Syncing…" : "Sync Now"}
                  </Button>
                )}
                <Ship className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-display text-primary">{currentVessel}</div>
              {activeOpenEntry && (
                <DashboardLiveCounter startDate={activeOpenEntry.startDate} />
              )}
              <div className="flex items-center gap-2 mt-0.5">
                {currentVesselTenure && (
                  <p className="text-xs font-medium text-muted-foreground">{currentVesselTenure} signed on</p>
                )}
                {!currentVesselTenure && (
                  <p className="text-xs text-muted-foreground">{vesselCount} vessel{vesselCount !== 1 ? 's' : ''} logged</p>
                )}
                {activeVessel?.aisIngestionStatus === "complete" && activeVessel?.lastAisUpdate && (
                  <p className="text-[10px] text-muted-foreground/60 flex items-center gap-0.5 ml-auto">
                    <Clock className="h-2.5 w-2.5" />
                    {formatLastSynced(activeVessel.lastAisUpdate)}
                  </p>
                )}
              </div>
              {activeVoyage && (
                <div className="mt-3 pt-2 border-t border-border/60 flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1 text-primary">
                    <Compass className="h-3 w-3 animate-pulse" />
                    <span className="text-xs font-semibold">Underway</span>
                  </div>
                  {activeVoyage.departurePort && (
                    <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                      <MapPin className="h-3 w-3" />
                      {activeVoyage.departurePort}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                    <CalendarIcon className="h-3 w-3" />
                    {format(new Date(activeVoyage.departureTime), "d MMM")}
                  </span>
                  {activeVoyage.distanceNm != null && activeVoyage.distanceNm > 0 && (
                    <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                      <Navigation className="h-3 w-3" />
                      {Math.round(activeVoyage.distanceNm)} NM
                    </span>
                  )}
                  <span className="ml-auto text-xs font-medium text-primary">
                    {activeVoyage.durationHours
                      ? `${Math.round(activeVoyage.durationHours / 24)}d`
                      : `${Math.ceil((Date.now() - new Date(activeVoyage.departureTime).getTime()) / (1000 * 60 * 60 * 24))}d`
                    }
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {distanceStats && distanceStats.totalNm > 0 && (
          <motion.div variants={item}>
            <Card className="hover:shadow-lg transition-shadow duration-300">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Distance Logged (NM)</CardTitle>
                <Navigation className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-display text-primary">{distanceStats.totalNm.toLocaleString()} NM</div>
                <p className="text-xs text-muted-foreground">Nautical miles tracked</p>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </motion.div>




      <div className="grid grid-cols-1 gap-6">
        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                <CardTitle className="text-base sm:text-lg">Sea Time Calendar</CardTitle>
                {uniqueVessels.length > 0 && (
                  <Select value={selectedVesselId} onValueChange={setSelectedVesselId}>
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Filter by vessel" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Vessels</SelectItem>
                      {uniqueVessels.map((v) => (
                        <SelectItem key={v.id} value={String(v.id)}>
                          {v.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="flex items-center flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsBlockDialogOpen(true)}
                  title="Block Date Range"
                >
                  <Ban className="mr-1 h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Block Date Range</span>
                </Button>
                <Button 
                  variant="outline" 
                  size="icon" 
                  onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                  data-testid="button-prev-month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium min-w-[120px] text-center">
                  {format(currentMonth, "MMMM yyyy")}
                </span>
                <Button 
                  variant="outline" 
                  size="icon" 
                  onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                  disabled={isSameDay(startOfMonth(currentMonth), startOfMonth(new Date()))}
                  data-testid="button-next-month"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="text-center text-[10px] sm:text-xs font-semibold text-muted-foreground py-1 sm:py-2">
                  <span className="sm:hidden">{day.charAt(0)}</span>
                  <span className="hidden sm:inline">{day}</span>
                </div>
              ))}
            </div>
            <TooltipProvider delayDuration={200}>
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {Array.from({ length: monthStart.getDay() }).map((_, i) => (
                <div key={`empty-${i}`} className="aspect-square" />
              ))}
              {days.map(day => {
                const entry = getSeaDayInfo(day);
                const block = getBlockForDay(day);
                const region = getDayRegion(day);
                const dayType = entry?.seaDayType;
                const colours = dayType ? SEA_DAY_COLOURS[dayType] : null;
                const isPast = day <= new Date();
                const isSelectedVessel = filterVesselId && entry?.vesselId === filterVesselId;
                const isOtherVessel = filterVesselId && entry && entry.vesselId !== filterVesselId;

                if (block && !entry) {
                  return (
                    <Tooltip key={day.toString()}>
                      <TooltipTrigger asChild>
                        <div
                          onClick={() => {
                            setSelectedBlock(block);
                            setIsBlockDetailOpen(true);
                          }}
                          className="aspect-square rounded-md flex flex-col items-center justify-center transition-colors relative cursor-pointer bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
                          style={{
                            backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(0,0,0,0.05) 4px, rgba(0,0,0,0.05) 8px)',
                          }}
                        >
                          <span className="text-[13px] leading-tight font-bold font-display">{format(day, "d")}</span>
                          <span className="text-[9px] leading-tight mt-0.5 font-medium truncate max-w-full px-0.5">{BLOCK_TYPE_SHORT[block.blockType] || BLOCK_TYPE_LABELS[block.blockType] || block.blockType}</span>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-[180px]">
                        <p className="font-medium">{BLOCK_TYPE_LABELS[block.blockType] || block.blockType}</p>
                        <p className="text-xs text-muted-foreground">{format(parseISO(block.startDate), "MMM d")} – {format(parseISO(block.endDate), "MMM d, yyyy")}</p>
                        {block.notes && <p className="text-xs mt-1 text-muted-foreground">{block.notes}</p>}
                      </TooltipContent>
                    </Tooltip>
                  );
                }

                const hasAisMetrics = entry && !isOtherVessel && (entry.distanceNm || entry.aisDistanceNm || entry.movementHours || entry.aisAverageSog || entry.operationalStatus || entry.atAnchor || entry.aisValidationScore != null);

                const dayTile = (
                  <div
                    key={day.toString()}
                    onClick={() => handleDayClick(day, entry)}
                    className={`
                      aspect-square rounded-md flex flex-col items-center justify-start text-sm transition-colors relative overflow-hidden p-0.5
                      ${colours
                        ? isOtherVessel
                          ? 'bg-muted/50 text-muted-foreground'
                          : `${colours.bg} ${colours.text} font-bold shadow-sm`
                        : 'bg-muted/30 text-muted-foreground hover:bg-muted/50'}
                      ${isPast ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}
                      ${isSelectedVessel ? 'ring-2 ring-primary ring-offset-1' : ''}
                    `}
                  >
                    <span className="text-[13px] leading-tight font-bold font-display">{format(day, "d")}</span>
                    {region && !isOtherVessel && (
                      <span className="text-[7px] leading-none mt-0.5 px-0.5 py-px rounded bg-black/15 truncate max-w-full font-semibold tracking-tight">
                        {region}
                      </span>
                    )}
                    {entry && !isOtherVessel && (entry.distanceNm || entry.aisDistanceNm || entry.movementHours) && (
                      <span className="text-[8px] leading-tight mt-auto opacity-90 font-medium">
                        {(entry.distanceNm || entry.aisDistanceNm)
                          ? `${Math.round(entry.distanceNm || entry.aisDistanceNm)}nm`
                          : `${Number(entry.movementHours).toFixed(1)}h`}
                      </span>
                    )}
                  </div>
                );

                if (hasAisMetrics) {
                  return (
                    <Tooltip key={day.toString()}>
                      <TooltipTrigger asChild>
                        {dayTile}
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-[220px] p-0">
                        <div className="p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-xs font-semibold">{format(day, "MMM d, yyyy")}</span>
                            {colours && (
                              <span className={`text-[10px] px-1.5 py-0.5 rounded ${colours.bg} ${colours.text}`}>
                                {colours.label}
                              </span>
                            )}
                          </div>
                          {entry.vessel?.name && (
                            <div className="text-[11px] text-muted-foreground">⚓ {entry.vessel.name}</div>
                          )}
                          <div className="border-t pt-1.5 space-y-1">
                            {(entry.distanceNm || entry.aisDistanceNm) ? (
                              <div className="flex justify-between text-[11px]">
                                <span className="text-muted-foreground">Distance</span>
                                <span className="font-medium">{(entry.distanceNm || entry.aisDistanceNm)?.toFixed(1)} NM</span>
                              </div>
                            ) : null}
                            {entry.movementHours != null && (
                              <div className="flex justify-between text-[11px]">
                                <span className="text-muted-foreground">Underway</span>
                                <span className="font-medium">{Number(entry.movementHours).toFixed(1)} hrs</span>
                              </div>
                            )}
                            {entry.aisAverageSog != null && (
                              <div className="flex justify-between text-[11px]">
                                <span className="text-muted-foreground">Avg SOG</span>
                                <span className="font-medium">{Number(entry.aisAverageSog).toFixed(1)} kts</span>
                              </div>
                            )}
                            {entry.operationalStatus && (
                              <div className="flex justify-between text-[11px]">
                                <span className="text-muted-foreground">Status</span>
                                <span className="font-medium capitalize">{entry.operationalStatus.replace(/_/g, ' ')}</span>
                              </div>
                            )}
                            {entry.atAnchor && (
                              <div className="flex justify-between text-[11px]">
                                <span className="text-muted-foreground">At Anchor</span>
                                <span className="font-medium">Yes</span>
                              </div>
                            )}
                            {entry.aisValidationScore != null && (
                              <div className="flex justify-between text-[11px]">
                                <span className="text-muted-foreground">AIS Score</span>
                                <span className={`font-medium ${entry.aisValidationScore >= 70 ? 'text-green-600' : entry.aisValidationScore >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                                  {entry.aisValidationScore}%
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  );
                }

                return dayTile;
              })}
            </div>
            </TooltipProvider>
            <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              {['onboard_service_day', 'actual_sea_day', 'anchor_day', 'bridge_watchkeeping_day', 'yard_day', 'standby_day', 'non_qualifying_day', 'on_leave'].map((key) => {
                const val = SEA_DAY_COLOURS[key];
                return (
                  <div key={key} className="flex items-center gap-1.5">
                    <div className={`w-3 h-3 rounded-sm ${val.bg}`} />
                    <span>{val.label}</span>
                  </div>
                );
              })}
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-sm bg-muted/30 border" />
                <span>No Entry</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-sm bg-gray-200 dark:bg-gray-700" style={{ backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(0,0,0,0.1) 2px, rgba(0,0,0,0.1) 4px)' }} />
                <span>Blocked</span>
              </div>
              {filterVesselId && (
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-sm border-2 border-primary" />
                  <span>Selected Vessel</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={isEntryDetailOpen} onOpenChange={setIsEntryDetailOpen}>
        <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Sea Time Entry Details</DialogTitle>
          </DialogHeader>
          {selectedEntry && (
            <div className="space-y-4">
              <div className="rounded-lg border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Vessel</span>
                  <span className="font-medium">{selectedEntry.vessel?.name || "Unknown"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Type</span>
                  <div className="flex items-center gap-2">
                    {selectedEntry.seaDayType && SEA_DAY_COLOURS[selectedEntry.seaDayType] && (
                      <div className={`w-2.5 h-2.5 rounded-full ${SEA_DAY_COLOURS[selectedEntry.seaDayType].bg}`} />
                    )}
                    <span className="font-medium">
                      {selectedEntry.seaDayType ? (SEA_DAY_COLOURS[selectedEntry.seaDayType]?.label || selectedEntry.seaDayType) : "N/A"}
                    </span>
                  </div>
                </div>
                {isMultiDayEntry && clickedDate && (
                  <div className="flex items-center justify-between bg-primary/5 rounded px-2 py-1">
                    <span className="text-sm font-medium text-primary">Selected Day</span>
                    <span className="font-medium text-primary">{format(parseISO(clickedDate), "MMM d, yyyy")}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Start Date</span>
                  <span className="font-medium">{selectedEntry.startDate ? format(parseISO(selectedEntry.startDate), "MMM d, yyyy") : "N/A"}</span>
                </div>
                {selectedEntry.endDate && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">End Date</span>
                    <span className="font-medium">{format(parseISO(selectedEntry.endDate), "MMM d, yyyy")}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Days</span>
                  <span className="font-medium">{selectedEntry.days}</span>
                </div>
                {selectedEntry.vessel?.flag && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Flag</span>
                    <span className="font-medium">{selectedEntry.vessel.flag}</span>
                  </div>
                )}
              </div>
              {(selectedEntry.distanceNm || selectedEntry.aisDistanceNm || selectedEntry.movementHours || selectedEntry.aisAverageSog || selectedEntry.operationalStatus || selectedEntry.atAnchor) && (
                <div className="rounded-lg border p-4 space-y-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">AIS Data</p>
                  {(selectedEntry.distanceNm || selectedEntry.aisDistanceNm) && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Distance</span>
                      <span className="font-medium">{(selectedEntry.distanceNm || selectedEntry.aisDistanceNm)?.toFixed(1)} NM</span>
                    </div>
                  )}
                  {selectedEntry.movementHours != null && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Underway Hours</span>
                      <span className="font-medium">{Number(selectedEntry.movementHours).toFixed(1)} hrs</span>
                    </div>
                  )}
                  {selectedEntry.aisAverageSog != null && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Avg Speed</span>
                      <span className="font-medium">{Number(selectedEntry.aisAverageSog).toFixed(1)} kts</span>
                    </div>
                  )}
                  {selectedEntry.operationalStatus && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Status</span>
                      <span className="font-medium capitalize">{selectedEntry.operationalStatus.replace(/_/g, ' ')}</span>
                    </div>
                  )}
                  {selectedEntry.atAnchor && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">At Anchor</span>
                      <span className="font-medium">Yes</span>
                    </div>
                  )}
                  {selectedEntry.aisValidated && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">AIS Validated</span>
                      <span className="font-medium text-green-600">✓ Verified</span>
                    </div>
                  )}
                </div>
              )}
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setIsEntryDetailOpen(false);
                    setSelectedCalendarDate(selectedEntry.startDate);
                    setIsCalendarEntryOpen(true);
                  }}
                >
                  Log New Entry
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => setIsDeleteConfirmOpen(true)}
                  disabled={deleteSeaTime.isPending || deleteSingleDay.isPending}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {isMultiDayEntry ? "Remove This Day" : "Delete Entry"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{isMultiDayEntry ? "Remove Day from Entry" : "Delete Sea Time Entry"}</AlertDialogTitle>
            <AlertDialogDescription>
              {isMultiDayEntry ? (
                <>
                  This will remove {clickedDate ? format(parseISO(clickedDate), "MMM d, yyyy") : "this day"} from the entry
                  {selectedEntry?.vessel?.name ? ` for ${selectedEntry.vessel.name}` : ""}.
                  The rest of the entry ({selectedEntry?.days - 1} day{selectedEntry?.days - 1 !== 1 ? "s" : ""}) will remain.
                  This action cannot be undone.
                </>
              ) : (
                <>
                  Are you sure you want to delete this sea time entry
                  {selectedEntry?.vessel?.name ? ` for ${selectedEntry.vessel.name}` : ""}
                  {clickedDate ? ` on ${format(parseISO(clickedDate), "MMM d, yyyy")}` : ""}?
                  This action cannot be undone.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteSeaTime.isPending || deleteSingleDay.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleteSeaTime.isPending || deleteSingleDay.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {(deleteSeaTime.isPending || deleteSingleDay.isPending) ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Removing...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  {isMultiDayEntry ? "Remove Day" : "Delete Entry"}
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isCalendarEntryOpen} onOpenChange={setIsCalendarEntryOpen}>
        <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Log Sea Time
              {defaultVesselForForm?.name && <> <span className="text-muted-foreground font-normal">· {defaultVesselForForm.name}</span></>}
              {selectedCalendarDate && <span className="text-muted-foreground font-normal"> – {format(parseISO(selectedCalendarDate), "MMM d, yyyy")}</span>}
            </DialogTitle>
          </DialogHeader>
          <SeaTimeEntryForm
            prefilledDate={selectedCalendarDate || undefined}
            selectedVessel={defaultVesselForForm || undefined}
            showVesselSearch={!defaultVesselForForm}
            onSuccess={() => {
              setIsCalendarEntryOpen(false);
              setSelectedCalendarDate(null);
            }}
            onCancel={() => {
              setIsCalendarEntryOpen(false);
              setSelectedCalendarDate(null);
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={isBlockDialogOpen} onOpenChange={setIsBlockDialogOpen}>
        <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Block Date Range</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="block-start">Start Date</Label>
              <Input
                id="block-start"
                type="date"
                value={blockStartDate}
                onChange={(e) => setBlockStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="block-end">End Date</Label>
              <Input
                id="block-end"
                type="date"
                value={blockEndDate}
                onChange={(e) => setBlockEndDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="block-type">Block Type</Label>
              <Select value={blockType} onValueChange={setBlockType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="shipyard">Shipyard</SelectItem>
                  <SelectItem value="leave">Leave</SelectItem>
                  <SelectItem value="laid_up">Vessel Laid Up</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="block-notes">Notes (optional)</Label>
              <Input
                id="block-notes"
                type="text"
                value={blockNotes}
                onChange={(e) => setBlockNotes(e.target.value)}
                placeholder="Optional notes..."
              />
            </div>
            <Button
              className="w-full bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
              disabled={!blockStartDate || !blockEndDate || createBlockMutation.isPending}
              onClick={() => {
                createBlockMutation.mutate({
                  startDate: blockStartDate,
                  endDate: blockEndDate,
                  blockType,
                  notes: blockNotes || undefined,
                });
              }}
            >
              {createBlockMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Block"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isBlockDetailOpen} onOpenChange={setIsBlockDetailOpen}>
        <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Calendar Block Details</DialogTitle>
          </DialogHeader>
          {selectedBlock && (
            <div className="space-y-4">
              <div className="rounded-lg border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Type</span>
                  <span className="font-medium">{BLOCK_TYPE_LABELS[selectedBlock.blockType] || selectedBlock.blockType}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Start Date</span>
                  <span className="font-medium">{format(parseISO(selectedBlock.startDate), "MMM d, yyyy")}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">End Date</span>
                  <span className="font-medium">{format(parseISO(selectedBlock.endDate), "MMM d, yyyy")}</span>
                </div>
                {selectedBlock.notes && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Notes</span>
                    <span className="font-medium">{selectedBlock.notes}</span>
                  </div>
                )}
              </div>
              <Button
                variant="destructive"
                className="w-full"
                disabled={deleteBlockMutation.isPending}
                onClick={() => deleteBlockMutation.mutate(selectedBlock.id)}
              >
                {deleteBlockMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete Block
                  </>
                )}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const SEA_DAY_COLOURS: Record<string, { bg: string; text: string; label: string }> = {
  onboard_service_day: { bg: 'bg-cyan-400', text: 'text-white', label: 'Onboard Service' },
  actual_sea_day: { bg: 'bg-blue-500', text: 'text-white', label: 'Actual Sea Day' },
  yard_day: { bg: 'bg-orange-400', text: 'text-white', label: 'Yard Day' },
  standby_day: { bg: 'bg-amber-400', text: 'text-white', label: 'Standby Day' },
  non_qualifying_day: { bg: 'bg-gray-400', text: 'text-white', label: 'Non-Qualifying' },
  anchor_day: { bg: 'bg-teal-400', text: 'text-white', label: 'At Anchor' },
  bridge_watchkeeping_day: { bg: 'bg-indigo-500', text: 'text-white', label: 'Bridge Watch' },
  on_leave: { bg: 'bg-rose-400', text: 'text-white', label: 'On Leave' },
  underway_sea_day: { bg: 'bg-blue-500', text: 'text-white', label: 'Actual Sea Day' },
  bridge_watch_day: { bg: 'bg-indigo-500', text: 'text-white', label: 'Bridge Watch' },
  yacht_service_day: { bg: 'bg-cyan-400', text: 'text-white', label: 'Onboard Service' },
  standby_operational_day: { bg: 'bg-amber-400', text: 'text-white', label: 'Standby Day' },
  yard_period_day: { bg: 'bg-orange-400', text: 'text-white', label: 'Yard Day' },
  dry_dock_day: { bg: 'bg-gray-400', text: 'text-white', label: 'Non-Qualifying' },
  refit_non_operational: { bg: 'bg-gray-400', text: 'text-white', label: 'Non-Qualifying' },
};

function Award(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526" />
      <circle cx="12" cy="8" r="6" />
    </svg>
  )
}
