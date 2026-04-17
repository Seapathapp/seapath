import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, RefreshCw, Shield, BookOpen, Award, Anchor, Ship, Clock, Wrench, Calendar, CheckCircle2, AlertTriangle, Check, Info, ChevronRight, Trophy, ChevronDown, Route } from "lucide-react";
import { ModuleCompletionAnimation } from "../ModuleCompletionAnimation";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MCADisclaimer } from "./MCADisclaimer";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import { MCACareerPathwayTree } from "./MCACareerPathwayTree";
import CareerPathway from "@/pages/CareerPathway";
import { CelebrationOverlay } from "../CelebrationOverlay";
import { useAuth } from "@/hooks/use-auth";
import { useSeaTime } from "@/hooks/use-sea-time";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "wouter";
import { Lock } from "lucide-react";
import { FeatureGate } from "@/components/FeatureGate";
import { hasFeatureAccessForUser } from "@shared/subscriptions";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

interface StandbyBlock {
  vesselId: number;
  totalStandbyDays: number;
  previousVoyageSeaDays: number;
  countedDays: number;
  capped: boolean;
  capReason: string | null;
}

interface StandbyValidation {
  totalStandbyRaw: number;
  totalStandbyCounted: number;
  wasCapped: boolean;
  blocks: StandbyBlock[];
}

interface PositionCompletion {
  id: number;
  userId: number;
  positionKey: string;
  status: string;
  completedAt: string;
  cocNumber: string | null;
  cocAuthority: string | null;
  cocIssueDate: string | null;
  cocVerifiedAt: string | null;
}

interface ComplianceResult {
  certificationType: string;
  displayName: string;
  department: "deck" | "engineering";
  requiredSeaDays: number;
  requiredActualSeaDays: number;
  requiredYachtServiceMonths: number;
  requiredOnboardServiceDays: number;
  requiredBridgeWatchDays: number;
  requiredEngineeringSeaDays: number;
  requiredEngineeringWatchkeepingDays: number;
  variesByPathway: boolean;
  onboardServiceDays: number;
  actualSeaDays: number;
  bridgeWatchDays: number;
  qualifyingSeaDays: number;
  engineeringSeaDays: number;
  engineeringYardDays: number;
  engineeringYardDaysCounted: number;
  engineeringWatchkeepingDays: number;
  engineeringWatchkeepingDaysCapped: number;
  anchorDaysRaw: number;
  yardDaysRaw: number;
  yardDaysCounted: number;
  yardDaysCap: number;
  standbyDaysRaw: number;
  standbyDaysCounted: number;
  standbyConsecutiveLimit: number;
  standbyValidation: StandbyValidation | null;
  totalQualifyingSeaService: number;
  yachtServiceMonths: number;
  onboardServiceProgress: number;
  actualSeaDaysProgress: number;
  qualifyingSeaProgress: number;
  yachtServiceMonthsProgress: number;
  bridgeWatchProgress: number;
  engineeringSeaProgress: number;
  engineeringWatchkeepingProgress: number;
  edhOnboardProgress: number;
  edhTimeHeldDays: number;
  edhTimeHeldTarget: number;
  edhTimeHeldProgress: number;
  edhIssueDate: string | null;
  overallProgress: number;
  isEligible: boolean;
  recentServiceMonths: number;
  recentServiceMet: boolean;
  dualRoleApplied: boolean;
  validatedSeaDays: number;
  manualSeaDays: number;
  certificatesUploaded: string[];
  certificatesMissing: string[];
  additionalCourses: {
    name: string;
    required: boolean;
    description: string;
    completed: boolean;
  }[];
}

function LayeredProgressBar({ label, total, validated, manual, required, unit }: { label: string; total: number; validated: number; manual: number; required: number; unit?: string }) {
  if (required <= 0) return null;

  const displayUnit = unit || "days";
  const totalPct = Math.min(100, (total / required) * 100);
  const validatedPct = Math.min(100, (validated / required) * 100);
  const manualPct = Math.min(100 - validatedPct, (manual / required) * 100);

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">
          {total} / {required} {displayUnit} ({Math.round(totalPct)}%)
        </span>
      </div>
      <div className="h-3 w-full bg-secondary rounded-full overflow-hidden relative">
        {validatedPct > 0 && (
          <motion.div
            className="h-full rounded-l-full bg-green-500 absolute left-0 top-0"
            initial={{ width: 0 }}
            animate={{ width: `${validatedPct}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        )}
        {manualPct > 0 && (
          <motion.div
            className="h-full bg-blue-500 absolute top-0"
            style={{ left: `${validatedPct}%` }}
            initial={{ width: 0 }}
            animate={{ width: `${manualPct}%` }}
            transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
          />
        )}
      </div>
      <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
        {validated > 0 && (
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
            {validated} AIS validated
          </span>
        )}
        {manual > 0 && (
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
            {manual} manual logged
          </span>
        )}
      </div>
    </div>
  );
}

function ColoredProgressBar({ label, total, required, colorClass, unit, tooltip }: { 
  label: string; total: number; required: number; colorClass: string; unit?: string; tooltip?: string 
}) {
  if (required <= 0) return null;

  const displayUnit = unit || "days";
  const totalPct = Math.min(100, (total / required) * 100);

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className="font-medium flex items-center gap-1.5">
          {label}
          {tooltip && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p className="whitespace-pre-line">{tooltip}</p>
              </TooltipContent>
            </Tooltip>
          )}
        </span>
        <span className="text-muted-foreground">
          {total} / {required} {displayUnit} ({Math.round(totalPct)}%)
        </span>
      </div>
      <div className="h-3 w-full bg-secondary rounded-full overflow-hidden relative">
        {totalPct > 0 && (
          <motion.div
            className={`h-full rounded-l-full ${colorClass} absolute left-0 top-0`}
            initial={{ width: 0 }}
            animate={{ width: `${totalPct}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        )}
      </div>
    </div>
  );
}

function RecencyIndicator({ cert }: { cert: ComplianceResult }) {
  const months = cert.recentServiceMonths ?? 0;
  const met = cert.recentServiceMet ?? false;

  return (
    <div className="flex items-center gap-2.5">
      <Calendar className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
      <span className="text-xs text-muted-foreground">Recency</span>
      <span className="text-xs text-muted-foreground">·</span>
      <span className="text-xs text-muted-foreground">6 months in last 5 years</span>
      <Badge variant="outline" className={`ml-auto text-[10px] py-0 ${met ? "border-green-200 text-green-700 bg-green-50" : "border-amber-200 text-amber-700 bg-amber-50"}`}>
        {met ? (
          <span className="flex items-center gap-1"><CheckCircle2 className="h-2.5 w-2.5" /> {months}mo</span>
        ) : (
          <span className="flex items-center gap-1"><AlertTriangle className="h-2.5 w-2.5" /> {months}mo</span>
        )}
      </Badge>
    </div>
  );
}

function ServiceLimitsInfo({ cert }: { cert: ComplianceResult }) {
  const yardCounted = cert.yardDaysCounted ?? 0;
  const yardRaw = cert.yardDaysRaw ?? 0;
  const yardCap = cert.yardDaysCap ?? 90;
  const standbyCounted = cert.standbyDaysCounted ?? 0;
  const standbyRaw = cert.standbyDaysRaw ?? 0;
  const standbyLimit = cert.standbyConsecutiveLimit ?? 14;
  const standbyValidation = cert.standbyValidation;
  const standbyCapped = standbyValidation?.wasCapped ?? (standbyRaw > standbyCounted);
  const yardCapped = yardRaw > yardCounted;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Wrench className="h-3 w-3" />
          Yard Days
        </span>
        <span>
          <span className="font-medium text-foreground">{yardCounted}</span>
          <span className="text-muted-foreground/70"> / {yardCap} max</span>
          {yardCapped && <span className="ml-1.5 text-[10px] text-amber-600">({yardRaw} raw)</span>}
        </span>
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Clock className="h-3 w-3" />
          Standby Days
        </span>
        <span>
          <span className="font-medium text-foreground">{standbyCounted}</span>
          <span className="text-muted-foreground/70"> ({standbyLimit}d block limit)</span>
          {standbyCapped && <span className="ml-1.5 text-[10px] text-amber-600">({standbyRaw} raw)</span>}
        </span>
      </div>

      {standbyValidation && standbyValidation.blocks.filter(b => b.capped).length > 0 && (
        <div className="space-y-0.5 pt-0.5">
          {standbyValidation.blocks.filter(b => b.capped).map((block, i) => (
            <div key={i} className="text-[10px] text-amber-600/80 flex items-center gap-1 pl-1">
              <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
              <span>Vessel #{block.vesselId}: {block.totalStandbyDays}d → {block.countedDays}d counted{block.capReason ? ` (${block.capReason})` : ''}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function getStatusBadge(cert: ComplianceResult) {
  if (cert.variesByPathway) {
    return { status: "varies", label: "Varies by Pathway", color: "bg-blue-100 text-blue-700 border-blue-200" };
  }

  const isCompleted = cert.isEligible && cert.overallProgress >= 100 && cert.certificatesMissing.length === 0;
  if (isCompleted) {
    return { status: "completed", label: "Completed", color: "bg-green-100 text-green-700 border-green-200" };
  }

  if (cert.isEligible) {
    return { status: "eligible", label: "Eligible", color: "bg-blue-100 text-blue-700 border-blue-200" };
  }

  const hasProgress = cert.overallProgress > 0 || cert.onboardServiceDays > 0;
  if (hasProgress) {
    return { status: "in_progress", label: "In Progress", color: "bg-amber-100 text-amber-700 border-amber-200" };
  }

  return { status: "not_started", label: "Not Started", color: "bg-gray-100 text-gray-700 border-gray-200" };
}

function DayTypeBreakdown({ cert }: { cert: ComplianceResult }) {
  const items = [
    { label: "Onboard", value: cert.onboardServiceDays ?? 0, icon: Ship },
    { label: "At Sea", value: cert.actualSeaDays ?? 0, icon: Anchor },
    {
      label: "Yard",
      value: cert.yardDaysCounted ?? 0,
      icon: Wrench,
      capped: cert.yardDaysRaw > cert.yardDaysCap,
    },
    {
      label: "Standby",
      value: cert.standbyDaysCounted ?? 0,
      icon: Clock,
      capped: cert.standbyDaysRaw > cert.standbyDaysCounted,
    },
  ];

  return (
    <div className="pt-3 border-t border-border/40">
      <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-2.5">Day Type Breakdown</p>
      <div className="grid grid-cols-4 gap-2">
        {items.map((item) => (
          <div key={item.label} className="flex flex-col items-center gap-1 p-2 rounded-lg bg-muted/20 text-center">
            <item.icon className="h-3.5 w-3.5 text-muted-foreground/50" />
            <span className="text-base font-bold leading-none">{item.value}</span>
            <span className="text-[10px] text-muted-foreground leading-tight">{item.label}</span>
            {item.capped && <span className="text-[9px] text-amber-600/80">capped</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MCAProgressPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isPremium = hasFeatureAccessForUser(user, "mca_compliance");
  const isGuest = !user;
  const [selectedTarget, setSelectedTarget] = useState("OOW_Yacht_3000");
  const [viewMode, setViewMode] = useState<"global" | "vessel">("global");
  const [selectedVesselId, setSelectedVesselId] = useState<string | null>(null);
  const [cocFormOpen, setCocFormOpen] = useState<string | null>(null);
  const [cocNumber, setCocNumber] = useState("");
  const [cocAuthority, setCocAuthority] = useState("");
  const [cocIssueDate, setCocIssueDate] = useState("");
  const cocJustSaved = useRef(false);
  const [justMarkedComplete, setJustMarkedComplete] = useState<Set<string>>(new Set());

  const { data: seaTimeEntries } = useSeaTime();
  const userVessels = useMemo(() => {
    if (!seaTimeEntries) return [];
    const map = new Map();
    (seaTimeEntries as any[]).forEach((e: any) => {
      if (e.vessel && !map.has(e.vessel.id)) map.set(e.vessel.id, e.vessel);
    });
    return Array.from(map.values());
  }, [seaTimeEntries]);

  useEffect(() => {
    if (!user || isPremium) return;
    const interval = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
    }, 15000);
    return () => clearInterval(interval);
  }, [user, isPremium, queryClient]);

  const { data: progress, isLoading, error, refetch: refetchProgress } = useQuery<ComplianceResult[]>({
    queryKey: [api.mca.progress.path, viewMode, selectedVesselId],
    queryFn: async () => {
      let url = api.mca.progress.path;
      if (viewMode === "vessel" && selectedVesselId) {
        url += `?vesselId=${selectedVesselId}`;
      }
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 403) return [];
      if (!res.ok) throw new Error("Failed to fetch MCA progress");
      return res.json();
    },
    enabled: !!user,
    refetchInterval: !isPremium ? 15000 : false,
  });

  const prevIsPremiumRef = useRef(isPremium);
  useEffect(() => {
    if (isPremium && !prevIsPremiumRef.current) {
      refetchProgress();
    }
    prevIsPremiumRef.current = isPremium;
  }, [isPremium, refetchProgress]);


  const recalculateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", api.mca.recalculate.path);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData([api.mca.progress.path, viewMode, selectedVesselId], data);
    },
  });

  const { toast } = useToast();
  const cardRef = useRef<HTMLDivElement>(null);

  const NO_COC_POSITIONS = new Set(["NWR", "Yacht_Rating"]);

  const POSITION_DEPENDENCIES: Record<string, string> = {
    "Chief_Mate_3000": "OOW_Yacht_3000",
    "Master_Yacht_500": "OOW_Yacht_3000",
    "Master_Yacht_3000": "Chief_Mate_3000",
    "SV_EOOW": "MEOL",
    "SV_Chief_Engineer_500": "SV_EOOW",
    "SV_Chief_Engineer_3000": "SV_Chief_Engineer_500",
  };

  const PREREQ_DISPLAY_NAMES: Record<string, string> = {
    "OOW_Yacht_3000": "OOW Yacht (<3000GT)",
    "Chief_Mate_3000": "Chief Mate (<3000GT)",
    "MEOL": "MEOL",
    "SV_EOOW": "SV EOOW",
    "SV_Chief_Engineer_500": "SV Chief Engineer (<500GT)",
  };

  useEffect(() => {
    setTimeout(() => {
      const el = document.getElementById(`cert-card-${selectedTarget}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 300);
  }, [selectedTarget]);

  const certToMilestoneTitle: Record<string, string> = {
    "NWR": "Navigational Watch Rating",
    "Yacht_Rating": "Yacht Rating",
    "OOW_Yacht_3000": "OOW Yacht (<3000GT)",
    "Chief_Mate_3000": "Chief Mate (<3000GT)",
    "Master_Yacht_500": "Master (<500GT)",
    "Master_Yacht_3000": "Master (<3000GT)",
    "MEOL": "MEOL",
    "SV_EOOW": "SV EOOW",
    "SV_Chief_Engineer_500": "SV Chief Engineer (<500GT)",
    "SV_Chief_Engineer_3000": "SV Chief Engineer (<3000GT)",
  };

  const [pathwayOpen, setPathwayOpen] = useState(false);
  const [celebrationPosition, setCelebrationPosition] = useState<string | null>(null);
  const [justCompletedModules, setJustCompletedModules] = useState<Set<string>>(new Set());
  const prevCompletedModulesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!progress) return;
    const currentCompleted = new Set<string>();
    progress.forEach((cert) => {
      cert.additionalCourses?.forEach((course) => {
        if (course.completed) {
          currentCompleted.add(`${cert.certificationType}:${course.name}`);
        }
      });
    });

    const prev = prevCompletedModulesRef.current;
    if (prev.size > 0) {
      const newlyCompleted = new Set<string>();
      currentCompleted.forEach((key) => {
        if (!prev.has(key)) newlyCompleted.add(key);
      });
      if (newlyCompleted.size > 0) {
        setJustCompletedModules(newlyCompleted);
        const timer = setTimeout(() => setJustCompletedModules(new Set()), 2000);
        prevCompletedModulesRef.current = currentCompleted;
        return () => clearTimeout(timer);
      }
    }
    prevCompletedModulesRef.current = currentCompleted;
  }, [progress]);

  const { data: positionCompletions = [] } = useQuery<PositionCompletion[]>({
    queryKey: ["/api/position-completions"],
    queryFn: async () => {
      const res = await fetch("/api/position-completions");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const completedPositions = useMemo(() => {
    const map = new Map<string, PositionCompletion>();
    positionCompletions.forEach((pc) => map.set(pc.positionKey, pc));
    return map;
  }, [positionCompletions]);

  const markPositionCompletedMutation = useMutation({
    mutationFn: async (data: { positionKey: string; completedAt?: string; cocNumber?: string; cocAuthority?: string; cocIssueDate?: string }) => {
      const res = await apiRequest("POST", "/api/position-completions", data);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to complete position");
      }
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/position-completions"] });
      queryClient.invalidateQueries({ queryKey: [api.mca.progress.path] });
      queryClient.invalidateQueries({ queryKey: [api.career.milestones.path] });
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      const displayName = certToMilestoneTitle[variables.positionKey] || variables.positionKey;
      if (cocJustSaved.current) {
        setCelebrationPosition(displayName);
        cocJustSaved.current = false;
      } else {
        setJustMarkedComplete(prev => {
          const next = new Set(prev);
          next.add(variables.positionKey);
          return next;
        });
        setTimeout(() => {
          setJustMarkedComplete(prev => {
            const next = new Set(prev);
            next.delete(variables.positionKey);
            return next;
          });
        }, 1500);
      }
    },
    onError: (error: Error) => {
      cocJustSaved.current = false;
      toast({ title: "Cannot complete position", description: error.message, variant: "destructive" });
    },
  });

  const removePositionCompletionMutation = useMutation({
    mutationFn: async (positionKey: string) => {
      const res = await apiRequest("DELETE", `/api/position-completions/${encodeURIComponent(positionKey)}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/position-completions"] });
      queryClient.invalidateQueries({ queryKey: [api.mca.progress.path] });
      queryClient.invalidateQueries({ queryKey: [api.career.milestones.path] });
    },
  });

  const markPositionMutation = useMutation({
    mutationFn: async ({ title, achieved }: { title: string; achieved: boolean }) => {
      const res = await apiRequest("PATCH", `/api/career/milestones/${encodeURIComponent(title)}`, { achieved });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.career.milestones.path] });
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
    },
  });

  const deckCerts = useMemo(() => progress?.filter(c => c.department === "deck") || [], [progress]);

  const careerPathwayCollapsible = (
    <Collapsible open={pathwayOpen} onOpenChange={setPathwayOpen}>
      <CollapsibleTrigger asChild>
        <button className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-border/60 bg-card hover:bg-muted/40 transition-colors text-left">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <Route className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Career Pathway</p>
              <p className="text-xs text-muted-foreground">Deck Officer — Deckhand to Master 3,000 GT</p>
            </div>
          </div>
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${pathwayOpen ? "rotate-180" : ""}`} />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2 rounded-xl border border-border/40 overflow-hidden">
          <CareerPathway />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );

  if (isGuest) {
    return (
      <div className="space-y-8">
        {careerPathwayCollapsible}
        <div className="max-w-2xl mx-auto text-center space-y-4">
          <h1 className="text-4xl font-display font-bold">MCA Progress</h1>
          <p className="text-lg text-muted-foreground">
            Track your progress toward MCA yacht certifications.
          </p>
        </div>
        <div className="mx-auto max-w-md px-4">
          <div className="text-center p-4 md:p-8 bg-card rounded-2xl shadow-2xl border">
            <div className="flex items-center justify-center gap-3 md:flex-col">
              <Lock className="w-8 h-8 md:w-12 md:h-12 text-primary md:mb-4" />
              <div className="text-left md:text-center flex-1">
                <h2 className="text-lg md:text-2xl font-bold">Sign In Required</h2>
                <p className="text-sm text-muted-foreground hidden md:block md:mb-6">
                  Create an account to track your MCA certification progress.
                </p>
              </div>
              <Link href="/pricing">
                <Button size="sm" className="md:w-full md:hidden bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20">Sign Up</Button>
                <Button size="lg" className="w-full hidden md:inline-flex bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20">View Plans</Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isPremium) {
    return (
      <div className="space-y-6">
        {careerPathwayCollapsible}
        <FeatureGate
          feature="mca_compliance"
          lockedTitle="Unlock MCA Progress"
          lockedDescription="Upgrade to Pro to access MCA certification tracking."
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const filteredProgress = progress?.filter(cert => cert.certificationType === selectedTarget);
  const totalSeaDays = filteredProgress?.[0]?.totalQualifyingSeaService || progress?.[0]?.totalQualifyingSeaService || 0;

  return (
    <div className="space-y-6">
      {celebrationPosition && (
        <CelebrationOverlay
          positionName={celebrationPosition}
          onClose={() => setCelebrationPosition(null)}
        />
      )}

      {careerPathwayCollapsible}

      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">MCA Progress</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Your path toward MCA yacht certification — Deck Pathway (MSN 1858)
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => recalculateMutation.mutate()}
            disabled={recalculateMutation.isPending}
            className="shrink-0 self-start"
          >
            {recalculateMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Recalculate
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pb-2 border-b border-border/50">
          <div className="flex items-center gap-2.5 flex-1">
            <label className="text-sm font-medium text-foreground whitespace-nowrap">Current target</label>
            <Select value={selectedTarget} onValueChange={setSelectedTarget}>
              <SelectTrigger className="w-full sm:w-[240px]">
                <SelectValue placeholder="Select target certification" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Deck Pathway (MSN 1858)</SelectLabel>
                  <SelectItem value="NWR">Navigational Watch Rating</SelectItem>
                  <SelectItem value="Yacht_Rating">Yacht Rating</SelectItem>
                  <SelectItem value="OOW_Yacht_3000">OOW Yacht (&lt;3000GT)</SelectItem>
                  <SelectItem value="Chief_Mate_3000">Chief Mate (&lt;3000GT)</SelectItem>
                  <SelectItem value="Master_Yacht_500">Master Yacht (&lt;500GT)</SelectItem>
                  <SelectItem value="Master_Yacht_3000">Master Yacht (&lt;3000GT)</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant={viewMode === "global" ? "default" : "outline"}
              size="sm"
              onClick={() => { setViewMode("global"); setSelectedVesselId(null); }}
              className={`text-xs ${viewMode === "global"
                ? "bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0"
                : ""
              }`}
            >
              All Vessels
            </Button>
            <Button
              variant={viewMode === "vessel" ? "default" : "outline"}
              size="sm"
              onClick={() => setViewMode("vessel")}
              className={`text-xs ${viewMode === "vessel"
                ? "bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0"
                : ""
              }`}
            >
              One Vessel
            </Button>
            {viewMode === "vessel" && (
              <Select value={selectedVesselId || ""} onValueChange={setSelectedVesselId}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Select vessel" />
                </SelectTrigger>
                <SelectContent>
                  {userVessels.map((v: any) => (
                    <SelectItem key={v.id} value={String(v.id)}>
                      {v.name || `Vessel #${v.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
      </div>


      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {filteredProgress && filteredProgress.length > 0 ? (
            filteredProgress.map((cert) => (
              <motion.div
                key={cert.certificationType}
                id={`cert-card-${cert.certificationType}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="relative">
                  {(() => {
                    const badgeInfo = getStatusBadge(cert);
                    const posKey = cert.certificationType;
                    return badgeInfo.status === "completed" && cocFormOpen !== posKey && (
                      <motion.div
                        className="absolute inset-0 rounded-xl pointer-events-none flex items-center justify-center z-10 bg-green-500/10"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.5 }}
                      >
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ delay: 0.3, duration: 0.4, type: "spring" }}
                        >
                          <Check className="h-12 w-12 text-green-500 stroke-[3] opacity-80" />
                        </motion.div>
                      </motion.div>
                    );
                  })()}
                  <Card>
                    <CardHeader className="pb-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <Shield className="h-4.5 w-4.5 text-primary" style={{ height: 18, width: 18 }} />
                          </div>
                          <div>
                            <CardTitle className="text-base leading-tight">{cert.displayName}</CardTitle>
                            {cert.variesByPathway ? (
                              <p className="text-xs text-muted-foreground mt-0.5">Requirements vary by individual pathway</p>
                            ) : (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {Math.round(cert.overallProgress)}% complete
                                {cert.dualRoleApplied && <span className="ml-1.5 text-amber-600">(dual role 50% reduction applied)</span>}
                              </p>
                            )}
                          </div>
                        </div>
                        {(() => {
                          const badgeInfo = getStatusBadge(cert);
                          return (
                            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border shrink-0 ${badgeInfo.color}`}>
                              {badgeInfo.label}
                            </span>
                          );
                        })()}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      {!cert.variesByPathway && cert.overallProgress < 100 && (() => {
                        const actions: string[] = [];
                        {
                          if (cert.requiredActualSeaDays > 0 && cert.actualSeaDays < cert.requiredActualSeaDays)
                            actions.push(`${cert.requiredActualSeaDays - cert.actualSeaDays} more actual sea days needed`);
                          if (cert.requiredSeaDays > 0 && cert.totalQualifyingSeaService < cert.requiredSeaDays)
                            actions.push(`${cert.requiredSeaDays - cert.totalQualifyingSeaService} more qualifying sea service days needed`);
                          if (cert.requiredYachtServiceMonths > 0 && cert.yachtServiceMonths < cert.requiredYachtServiceMonths)
                            actions.push(`${cert.requiredYachtServiceMonths - cert.yachtServiceMonths} more months yacht service needed`);
                          if (cert.requiredBridgeWatchDays > 0 && cert.bridgeWatchDays < cert.requiredBridgeWatchDays)
                            actions.push(`${cert.requiredBridgeWatchDays - cert.bridgeWatchDays} more bridge watchkeeping days needed`);
                        }
                        if (cert.certificatesMissing.length > 0)
                          actions.push(`${cert.certificatesMissing.length} certificate${cert.certificatesMissing.length > 1 ? 's' : ''} to upload`);
                        const nextAction = actions[0];
                        if (!nextAction) return null;
                        return (
                          <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 animate-pulse-slow">
                            <ChevronRight className="h-4 w-4 text-blue-600 shrink-0" />
                            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">Next: {nextAction}</p>
                          </div>
                        );
                      })()}
                      {cert.isEligible && cert.overallProgress >= 100 && cert.certificatesMissing.length === 0 && !cert.variesByPathway && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="p-4 rounded-lg bg-card border border-border"
                        >
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                              <Award className="h-5 w-5 text-foreground" />
                            </div>
                            <div className="flex-1">
                              <p className="font-semibold text-foreground">You are eligible to apply for {cert.displayName}.</p>
                              <p className="text-xs text-muted-foreground">
                                Submit your Notice of Eligibility (NOE).
                              </p>
                            </div>
                            <div className="flex gap-2 shrink-0">
                              <a
                                href="https://www.gov.uk/government/organisations/maritime-and-coastguard-agency"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Button
                                  size="sm"
                                  className="text-white"
                                  style={{ background: "linear-gradient(135deg, #1a7fe3 0%, #06b6d4 100%)" }}
                                >
                                  Apply via MCA
                                </Button>
                              </a>
                              {certToMilestoneTitle[cert.certificationType] && !completedPositions.has(cert.certificationType) && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="shrink-0"
                                  disabled={markPositionMutation.isPending || markPositionCompletedMutation.isPending}
                                  onClick={() => {
                                    markPositionCompletedMutation.mutate({ positionKey: cert.certificationType });
                                    markPositionMutation.mutate({ title: certToMilestoneTitle[cert.certificationType], achieved: true });
                                  }}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                  Mark Completed
                                </Button>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                      <TooltipProvider>
                      {cert.variesByPathway ? (
                        <>
                          <div className="p-3.5 rounded-lg bg-muted/20 border border-dashed">
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              Sea service requirements vary based on individual pathway and prior qualifications. Consult the MCA for specific guidance.
                            </p>
                          </div>
                          {cert.certificatesMissing && cert.certificatesMissing.length > 0 && (
                            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/20">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                                  {cert.certificatesMissing.length} certificate{cert.certificatesMissing.length > 1 ? "s" : ""} required
                                </p>
                                <p className="text-[11px] text-amber-700/80 dark:text-amber-400 mt-0.5">
                                  {cert.certificatesMissing.join(", ").replace(/_/g, " ")}
                                </p>
                                <Link href="/certificates">
                                  <span className="text-[11px] text-primary underline cursor-pointer">Upload on Certificates page</span>
                                </Link>
                              </div>
                            </div>
                          )}
                        </>
                      ) : cert.certificationType === "OOW_Yacht_3000" ? (
                        <>
                          <div className="space-y-4">
                            <div>
                              <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-2.5">Sea Service</p>
                              <div className="space-y-4">
                                <ColoredProgressBar
                                  label="Actual Sea Days"
                                  total={cert.actualSeaDays}
                                  required={cert.requiredActualSeaDays}
                                  colorClass="bg-blue-500"
                                  tooltip="Days the yacht was underway for at least 4 hours within a 24-hour period. This is real operational sea time. Minimum required for OOW: 250 days."
                                />
                                <ColoredProgressBar
                                  label="Total Qualifying Sea Service"
                                  total={cert.totalQualifyingSeaService}
                                  required={cert.requiredSeaDays}
                                  colorClass="bg-blue-500"
                                  tooltip={`Total sea service that counts toward OOW. This includes:\n• Actual sea days (${cert.actualSeaDays}d)\n• At-anchor days (${cert.anchorDaysRaw}d)\n• Valid standby days — capped at 14 consecutive (${cert.standbyDaysCounted}d counted of ${cert.standbyDaysRaw}d raw)\n• Shipyard days — maximum 90 (${cert.yardDaysCounted}d counted of ${cert.yardDaysRaw}d raw)\n\nMinimum required for OOW: 365 days.`}
                                />
                              </div>
                            </div>

                            <div>
                              <p className="text-[11px] font-semibold text-green-600 dark:text-green-400 uppercase tracking-widest mb-2.5">Yacht Experience</p>
                              <ColoredProgressBar
                                label="Yacht Service Duration"
                                total={cert.yachtServiceMonths}
                                required={cert.requiredYachtServiceMonths}
                                colorClass="bg-green-500"
                                unit="months"
                                tooltip="Total time employed on yachts from date of engagement to discharge. This measures overall professional experience, not just sea time. Minimum required: 36 months."
                              />
                            </div>

                            <div>
                              <p className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-widest mb-2.5">Certification</p>
                              <div className="space-y-3">
                                {cert.edhIssueDate ? (
                                  <div className="space-y-1.5">
                                    <ColoredProgressBar
                                      label="Experienced Deckhand (EDH) Time Held"
                                      total={cert.edhTimeHeldDays}
                                      required={cert.edhTimeHeldTarget}
                                      colorClass="bg-purple-500"
                                      tooltip="Time since your Experienced Deckhand (EDH) certificate was issued. This is calendar time held, not sea time. Required maturity period: 18 months."
                                    />
                                    <p className="text-[11px] text-muted-foreground pl-0.5">
                                      Experienced Deckhand (EDH) issued {cert.edhIssueDate} — {cert.edhTimeHeldDays >= cert.edhTimeHeldTarget ? "18 months complete" : `${cert.edhTimeHeldTarget - cert.edhTimeHeldDays} days remaining`}
                                    </p>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2.5 p-3 rounded-lg border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20">
                                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-xs font-medium text-amber-800 dark:text-amber-300">Experienced Deckhand (EDH) certificate not uploaded</p>
                                      <Link href="/certificates">
                                        <span className="text-[11px] text-amber-700 dark:text-amber-400 underline cursor-pointer">Upload on Certificates page to track 18-month maturity period</span>
                                      </Link>
                                    </div>
                                  </div>
                                )}

                                {(() => {
                                  const trbCourse = cert.additionalCourses.find(c => c.name === "TRB");
                                  const trbCompleted = trbCourse?.completed ?? false;
                                  return (
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-sm font-medium">TRB</span>
                                        <Tooltip>
                                          <TooltipTrigger>
                                            <Info className="h-3.5 w-3.5 text-muted-foreground/60" />
                                          </TooltipTrigger>
                                          <TooltipContent className="max-w-xs">
                                            <p>Your Training Record Book must be fully completed and signed before applying for OOW.</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      </div>
                                      {trbCompleted
                                        ? <span className="flex items-center gap-1 text-xs text-green-600"><CheckCircle2 className="h-4 w-4" /> Complete</span>
                                        : <span className="text-xs text-muted-foreground">Not completed</span>}
                                    </div>
                                  );
                                })()}
                              </div>
                            </div>
                          </div>

                          {cert.actualSeaDays > cert.totalQualifyingSeaService && (
                            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-red-200/80 dark:border-red-800/60 bg-red-50/60 dark:bg-red-950/20">
                              <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0 mt-0.5" />
                              <div>
                                <p className="text-xs font-medium text-red-700 dark:text-red-400">Data check — actual days exceed qualifying total</p>
                                <p className="text-[11px] text-red-600/80 dark:text-red-500 mt-0.5">
                                  {cert.actualSeaDays}d actual vs {cert.totalQualifyingSeaService}d qualifying. Review entries for service-type classification errors.
                                </p>
                              </div>
                            </div>
                          )}

                          {cert.certificatesMissing && cert.certificatesMissing.length > 0 && (
                            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/20">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                                  {cert.certificatesMissing.length} certificate{cert.certificatesMissing.length > 1 ? "s" : ""} required
                                </p>
                                <p className="text-[11px] text-amber-700/80 dark:text-amber-400 mt-0.5">
                                  {cert.certificatesMissing.join(", ").replace(/_/g, " ")}
                                </p>
                                <Link href="/certificates">
                                  <span className="text-[11px] text-primary underline cursor-pointer">Upload on Certificates page</span>
                                </Link>
                              </div>
                            </div>
                          )}

                          <div className="space-y-2 pt-1 border-t border-border/40">
                            <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-widest">Service Limits & Recency</p>
                            <ServiceLimitsInfo cert={cert} />
                            <RecencyIndicator cert={cert} />
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="space-y-4">
                              {cert.requiredOnboardServiceDays > 0 && (
                                <LayeredProgressBar
                                  label="Onboard Service"
                                  total={cert.onboardServiceDays}
                                  validated={cert.validatedSeaDays || 0}
                                  manual={Math.max(0, cert.onboardServiceDays - (cert.validatedSeaDays || 0))}
                                  required={cert.requiredOnboardServiceDays}
                                />
                              )}

                              <LayeredProgressBar
                                label="Actual Sea Days"
                                total={cert.actualSeaDays}
                                validated={cert.validatedSeaDays || 0}
                                manual={cert.manualSeaDays || 0}
                                required={cert.requiredActualSeaDays}
                              />

                              <LayeredProgressBar
                                label="Total Qualifying Sea Service"
                                total={cert.totalQualifyingSeaService}
                                validated={cert.validatedSeaDays || 0}
                                manual={Math.max(0, cert.totalQualifyingSeaService - (cert.validatedSeaDays || 0))}
                                required={cert.requiredSeaDays}
                              />

                              {cert.requiredYachtServiceMonths > 0 && (
                                <LayeredProgressBar
                                  label="Yacht Service Duration"
                                  total={cert.yachtServiceMonths}
                                  validated={0}
                                  manual={cert.yachtServiceMonths}
                                  required={cert.requiredYachtServiceMonths}
                                  unit="months"
                                />
                              )}

                              {cert.requiredBridgeWatchDays > 0 && (
                                <ColoredProgressBar
                                  label="Bridge Watchkeeping Days"
                                  total={cert.bridgeWatchDays}
                                  required={cert.requiredBridgeWatchDays}
                                  colorClass="bg-indigo-500"
                                  tooltip={`Bridge watchkeeping days logged after OOW completion. Cannot exceed actual sea days. Required: ${cert.requiredBridgeWatchDays} days.`}
                                />
                              )}
                          </div>

                          {cert.certificatesMissing && cert.certificatesMissing.length > 0 && (
                            <div className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/20">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                                  {cert.certificatesMissing.length} certificate{cert.certificatesMissing.length > 1 ? "s" : ""} required
                                </p>
                                <p className="text-[11px] text-amber-700/80 dark:text-amber-400 mt-0.5">
                                  {cert.certificatesMissing.join(", ").replace(/_/g, " ")}
                                </p>
                                <Link href="/certificates">
                                  <span className="text-[11px] text-primary underline cursor-pointer">Upload on Certificates page</span>
                                </Link>
                              </div>
                            </div>
                          )}

                          <div className="space-y-2 pt-1 border-t border-border/40">
                            <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-widest">Service Limits & Recency</p>
                            <ServiceLimitsInfo cert={cert} />
                            <RecencyIndicator cert={cert} />
                          </div>
                        </>
                      )}
                      </TooltipProvider>

                      <DayTypeBreakdown cert={cert} />

                      {(() => {
                        const posKey = cert.certificationType;
                        const completion = completedPositions.get(posKey);
                        const isPositionCompleted = completion && (completion.status === "completed" || completion.cocNumber);
                        const showNOEBanner = 
                          cert.overallProgress >= 100 &&
                          cert.isEligible === true &&
                          cert.certificatesMissing.length === 0 &&
                          !cert.variesByPathway &&
                          !isPositionCompleted;
                        
                        if (showNOEBanner) {
                          return (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className="p-4 rounded-lg bg-card border border-border"
                            >
                              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                                <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                                  <CheckCircle2 className="h-5 w-5 text-foreground" />
                                </div>
                                <div className="flex-1">
                                  <p className="font-semibold text-foreground">Eligible to submit Notice of Eligibility (NOE)</p>
                                  <p className="text-xs text-muted-foreground">
                                    All sea time targets and required modules are complete for {cert.displayName}. Contact the MCA to submit your NOE application.
                                  </p>
                                </div>
                              </div>
                            </motion.div>
                          );
                        }
                        return null;
                      })()}

                      <div className="pt-4 border-t border-border/40">
                        <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-3">Required Courses & Qualifications</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {cert.additionalCourses.map((course) => {
                            const moduleKey = `${cert.certificationType}:${course.name}`;
                            const isJustCompleted = justCompletedModules.has(moduleKey);
                            return (
                              <div
                                key={course.name}
                                className={`flex items-start gap-2.5 p-2.5 rounded-lg transition-colors ${
                                  course.completed
                                    ? "bg-green-50/60 dark:bg-green-950/20 border border-green-200/60 dark:border-green-800/40"
                                    : "bg-muted/20 border border-border/40"
                                }`}
                              >
                                <ModuleCompletionAnimation
                                  isCompleted={course.completed}
                                  justCompleted={isJustCompleted}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-medium">{course.name}</p>
                                  <p className="text-[11px] text-muted-foreground leading-snug">{course.description}</p>
                                  {course.completed ? (
                                    <p className="text-[10px] text-green-600 dark:text-green-400 mt-0.5">Uploaded</p>
                                  ) : (
                                    <Link href="/certificates">
                                      <span className="text-[10px] text-primary underline cursor-pointer">Upload certificate</span>
                                    </Link>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      {(() => {
                        const posKey = cert.certificationType;
                        const completion = completedPositions.get(posKey);
                        const isCompleted = !!completion;
                        const isJustMarked = justMarkedComplete.has(posKey);
                        const prereqKey = POSITION_DEPENDENCIES[posKey];
                        const prereqMet = !prereqKey || completedPositions.has(prereqKey);
                        const hasMissingCerts = cert.certificatesMissing && cert.certificatesMissing.length > 0;
                        return (
                          <div className="pt-4 border-t border-border/40">
                            <p className="text-[11px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-3">Position Completion</p>
                            {isJustMarked ? (
                              <motion.div
                                className="flex flex-col items-center justify-center py-6"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.2 }}
                              >
                                <div className="relative" style={{ width: 48, height: 48 }}>
                                  <motion.div
                                    initial={{ scale: 0.5, opacity: 0.6 }}
                                    animate={{ scale: 2.5, opacity: 0 }}
                                    transition={{ duration: 0.8 }}
                                    className="absolute rounded-full bg-green-400/30"
                                    style={{ width: 48, height: 48, top: 0, left: 0 }}
                                  />
                                  {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
                                    const rad = (angle * Math.PI) / 180;
                                    const dist = 20 + Math.random() * 8;
                                    return (
                                      <motion.div
                                        key={angle}
                                        initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                                        animate={{ opacity: 0, scale: 0.3, x: Math.cos(rad) * dist, y: Math.sin(rad) * dist }}
                                        transition={{ duration: 0.6, delay: Math.random() * 0.15, ease: "easeOut" }}
                                        className="absolute rounded-full"
                                        style={{
                                          width: 4,
                                          height: 4,
                                          backgroundColor: ["#22c55e", "#4ade80", "#86efac", "#fbbf24", "#a3e635"][Math.floor(Math.random() * 5)],
                                          top: "50%",
                                          left: "50%",
                                          marginTop: -2,
                                          marginLeft: -2,
                                        }}
                                      />
                                    );
                                  })}
                                  <motion.div
                                    initial={{ scale: 0, rotate: -90 }}
                                    animate={{ scale: [0, 1.3, 1], rotate: 0 }}
                                    transition={{ type: "spring", stiffness: 300, damping: 15 }}
                                  >
                                    <CheckCircle2 className="h-12 w-12 text-green-600" />
                                  </motion.div>
                                </div>
                                <motion.p
                                  initial={{ opacity: 0, y: 5 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: 0.3 }}
                                  className="text-sm font-semibold text-green-700 dark:text-green-400 mt-3"
                                >
                                  Position Completed!
                                </motion.p>
                              </motion.div>
                            ) : isCompleted ? (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 p-3 rounded-lg bg-card border border-border">
                                  <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                                  <div className="flex-1">
                                    <p className="text-sm font-medium text-foreground">Position Completed</p>
                                    <p className="text-xs text-muted-foreground">
                                      Completed on {completion.completedAt}
                                      {completion.cocNumber && (
                                        <>
                                          {` — COC: ${completion.cocNumber}`}
                                          <motion.span
                                            className="inline-flex ml-1 align-middle"
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.2 }}
                                          >
                                            <Trophy className="h-3.5 w-3.5 text-amber-500 inline" />
                                          </motion.span>
                                        </>
                                      )}
                                      {completion.cocAuthority && ` (${completion.cocAuthority})`}
                                    </p>
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-xs text-red-500 hover:text-red-700"
                                    onClick={() => removePositionCompletionMutation.mutate(posKey)}
                                  >
                                    Remove
                                  </Button>
                                </div>
                                {hasMissingCerts && (
                                  <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60">
                                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-xs text-amber-800 dark:text-amber-300">Missing: {cert.certificatesMissing.join(", ").replace(/_/g, " ")}</p>
                                      <Link href="/certificates">
                                        <span className="text-[11px] text-primary underline cursor-pointer">Upload certificate</span>
                                      </Link>
                                    </div>
                                  </div>
                                )}
                                {!NO_COC_POSITIONS.has(posKey) && !completion.cocNumber && cocFormOpen !== posKey && (
                                  <div className="space-y-2">
                                    <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60">
                                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                      <p className="text-xs text-amber-800 dark:text-amber-300">No COC number recorded</p>
                                    </div>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="w-full text-xs"
                                      onClick={() => setCocFormOpen(posKey)}
                                    >
                                      Add COC Details
                                    </Button>
                                  </div>
                                )}
                                {!NO_COC_POSITIONS.has(posKey) && cocFormOpen === posKey && (
                                  <div className="space-y-3 p-3 rounded-lg border bg-muted/20">
                                    <p className="text-xs font-semibold">Certificate of Competency Details</p>
                                    <div className="space-y-2">
                                      <Label htmlFor="cocNumber" className="text-xs">COC Number</Label>
                                      <Input id="cocNumber" value={cocNumber} onChange={(e) => setCocNumber(e.target.value)} placeholder="e.g. OOW/Y/12345" className="h-8 text-sm" />
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="cocAuthority" className="text-xs">Issuing Authority</Label>
                                      <Input id="cocAuthority" value={cocAuthority} onChange={(e) => setCocAuthority(e.target.value)} placeholder="e.g. MCA" className="h-8 text-sm" />
                                    </div>
                                    <div className="space-y-2">
                                      <Label htmlFor="cocIssueDate" className="text-xs">Issue Date</Label>
                                      <Input id="cocIssueDate" type="date" value={cocIssueDate} onChange={(e) => setCocIssueDate(e.target.value)} className="h-8 text-sm" />
                                    </div>
                                    <div className="flex gap-2">
                                      <Button
                                        size="sm"
                                        className="flex-1 text-xs bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
                                        disabled={!cocNumber || markPositionCompletedMutation.isPending}
                                        onClick={() => {
                                          cocJustSaved.current = true;
                                          markPositionCompletedMutation.mutate({
                                            positionKey: posKey,
                                            cocNumber,
                                            cocAuthority: cocAuthority || undefined,
                                            cocIssueDate: cocIssueDate || undefined,
                                          });
                                          setCocFormOpen(null);
                                          setCocNumber("");
                                          setCocAuthority("");
                                          setCocIssueDate("");
                                        }}
                                      >
                                        Save COC
                                      </Button>
                                      <Button size="sm" variant="ghost" className="text-xs" onClick={() => { setCocFormOpen(null); setCocNumber(""); setCocAuthority(""); setCocIssueDate(""); }}>
                                        Cancel
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-2">
                                {!prereqMet && (
                                  <div className="flex items-center gap-2.5 p-3 rounded-lg border border-red-200/80 dark:border-red-800/60 bg-red-50/60 dark:bg-red-950/20">
                                    <Lock className="h-3.5 w-3.5 text-red-500 shrink-0" />
                                    <p className="text-xs text-red-700 dark:text-red-400">
                                      Complete {PREREQ_DISPLAY_NAMES[prereqKey!] || prereqKey} first
                                    </p>
                                  </div>
                                )}
                                {!cert.isEligible && prereqMet && (
                                  <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60">
                                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                    <p className="text-xs text-amber-800 dark:text-amber-300">Some requirements are not yet met — mark complete only if you already hold this qualification.</p>
                                  </div>
                                )}
                                <Button
                                  size="sm"
                                  className={`w-full ${prereqMet && !markPositionCompletedMutation.isPending ? "bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20" : ""}`}
                                  onClick={() => markPositionCompletedMutation.mutate({ positionKey: posKey })}
                                  disabled={!prereqMet || markPositionCompletedMutation.isPending}
                                >
                                  <CheckCircle2 className="h-4 w-4 mr-2" />
                                  Mark Position as Completed
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </CardContent>
                  </Card>
                  {(() => {
                    const badgeInfo = getStatusBadge(cert);
                    if (badgeInfo.status === "completed") {
                      const nextPositionMap: Record<string, { label: string; key: string }> = {
                        "NWR": { label: "Yacht Rating", key: "Yacht_Rating" },
                        "Yacht_Rating": { label: "OOW Yacht (<3000GT)", key: "OOW_Yacht_3000" },
                        "OOW_Yacht_3000": { label: "Chief Mate (<3000GT)", key: "Chief_Mate_3000" },
                        "Chief_Mate_3000": { label: "Master (<3000GT)", key: "Master_Yacht_3000" },
                      };
                      const next = nextPositionMap[cert.certificationType];
                      const availableKeys = progress?.map(p => p.certificationType) || [];
                      
                      if (next && availableKeys.includes(next.key)) {
                        return (
                          <motion.div
                            className="mt-3 p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 cursor-pointer hover:bg-green-100 dark:hover:bg-green-950/50 transition-colors"
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.5 }}
                            onClick={() => {
                              setSelectedTarget(next.key);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-xs font-semibold text-green-700 dark:text-green-400">Next in Pathway</p>
                                <p className="text-sm font-medium text-green-900 dark:text-green-200 mt-1">
                                  {next.label}
                                </p>
                              </div>
                              <ChevronRight className="h-4 w-4 text-green-600 dark:text-green-400" />
                            </div>
                          </motion.div>
                        );
                      }
                      return null;
                    }
                    return null;
                  })()}
                </div>
              </motion.div>
            ))
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <Award className="h-12 w-12 text-muted-foreground/40 mx-auto mb-4" />
                <p className="text-muted-foreground">
                  No sea time entries found. Add sea time records to track your MCA certification progress.
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        <div>
          <MCACareerPathwayTree
            eligibilityData={progress?.map(cert => ({
              certificationType: cert.certificationType,
              isEligible: cert.isEligible,
              overallProgress: cert.overallProgress,
              certificatesMissing: cert.certificatesMissing,
            }))}
            complianceData={progress?.map(cert => ({
              certificationType: cert.certificationType,
              qualifyingSeaDays: cert.qualifyingSeaDays,
              actualSeaDays: cert.actualSeaDays,
              bridgeWatchDays: cert.bridgeWatchDays,
              yachtServiceMonths: cert.yachtServiceMonths,
              onboardServiceDays: cert.onboardServiceDays,
              engineeringSeaDays: cert.engineeringSeaDays,
              engineeringWatchkeepingDays: cert.engineeringWatchkeepingDays,
              overallProgress: cert.overallProgress,
              isEligible: cert.isEligible,
              certificatesMissing: cert.certificatesMissing,
            }))}
          />
        </div>
      </div>

      <MCADisclaimer />
    </div>
  );
}
