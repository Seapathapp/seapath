import { useState, useMemo, useEffect } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useSeaTime, useDeleteSeaTime, useDeleteVessel, useUpdateSeaTime, useUpdateVessel, useExportVesselCSV, useCreateSeaTime, type InsertSeaTimeClient } from "@/hooks/use-sea-time";
import { useLocation } from "wouter";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Loader2, Plus, Ship, ChevronRight, Anchor, Construction, HardHat, ShieldCheck, Clock, ChevronDown, Navigation, Ruler, Timer, Gauge, Trash2, X, Pencil, Download, MapPin, Globe, RefreshCw, Calendar, Compass, Wrench, Satellite, MoreHorizontal, Search, Info, LayoutList, Zap, LogIn, LogOut } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VesselSearch } from "@/components/VesselSearch";
import { SeaTimeEntryForm } from "@/components/SeaTimeEntryForm";
import { PricingDialog } from "@/components/PricingDialog";
import { AISAutoImport } from "@/components/AISAutoImport";
import { type Vessel, type SeaTimeWithVessel, SEA_DAY_TYPES, VESSEL_POSITIONS } from "@shared/schema";
import { format, differenceInDays, parseISO } from "date-fns";
import { useAuth } from "@/hooks/use-auth";
import { FeatureGateInline } from "@/components/FeatureGate";
import { hasFeatureAccessForUser } from "@shared/subscriptions";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";

function calcElapsedDays(startDate: string): number {
  const start = parseISO(startDate);
  const now = new Date();
  return Math.max(0, differenceInDays(now, start) + 1);
}

function LiveDayCounter({ startDate }: { startDate: string }) {
  const [days, setDays] = useState(() => calcElapsedDays(startDate));

  useEffect(() => {
    setDays(calcElapsedDays(startDate));
    let intervalId: ReturnType<typeof setInterval> | null = null;
    const mid = new Date();
    mid.setHours(24, 0, 0, 0);
    const msUntilMidnight = mid.getTime() - Date.now();
    const timeoutId = setTimeout(() => {
      setDays(calcElapsedDays(startDate));
      intervalId = setInterval(() => setDays(calcElapsedDays(startDate)), 24 * 60 * 60 * 1000);
    }, msUntilMidnight);
    return () => {
      clearTimeout(timeoutId);
      if (intervalId !== null) clearInterval(intervalId);
    };
  }, [startDate]);

  return (
    <Badge className="bg-primary/10 text-primary border-primary/30 font-semibold text-xs gap-1">
      <Timer className="h-3 w-3" />
      {days} day{days !== 1 ? "s" : ""} onboard
    </Badge>
  );
}

function formatMonths(days: number): string {
  if (days <= 0) return "0 days";
  const months = Math.floor(days / 30);
  const remainder = days % 30;
  if (months === 0) return `${days} day${days !== 1 ? "s" : ""}`;
  if (remainder === 0) return `${months} month${months !== 1 ? "s" : ""}`;
  return `${months} month${months !== 1 ? "s" : ""} ${remainder} day${remainder !== 1 ? "s" : ""}`;
}


function AISValidationBadge({ entry }: { entry: SeaTimeWithVessel }) {
  const isValidated = entry.aisValidated === true;
  const source = entry.source || "manual";
  const entrySource = entry.entrySource || source;
  const validationStatus = (entry as any).validationStatus || "pending";
  const ingestStatus = entry.vessel?.aisIngestionStatus;
  const hasImo = !!(entry.vessel?.imo);

  if (isValidated) {
    return (
      <Badge className="bg-green-100 text-green-700 border-green-200">
        ✓ AIS Verified
      </Badge>
    );
  }

  if (entrySource === "historic_upload") {
    return (
      <Badge className="bg-purple-100 text-purple-700 border-purple-200">
        Historic Upload
      </Badge>
    );
  }

  if (!hasImo) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="secondary" className="bg-slate-100 text-slate-600 border-slate-200 cursor-help gap-1">
              No IMO <Info className="h-3 w-3" />
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs max-w-48">
            Vessel has no IMO number — AIS validation unavailable
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  if (ingestStatus === "pending" || ingestStatus === null || ingestStatus === undefined) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="secondary" className="bg-amber-50 text-amber-600 border-amber-200 cursor-help gap-1">
              No AIS Track <Info className="h-3 w-3" />
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs max-w-48">
            AIS track not yet ingested for this vessel
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  if (validationStatus === "ais_unavailable" || validationStatus === "no_ais_data") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="secondary" className="bg-red-100 text-red-700 border-red-200 cursor-help gap-1">
              Outside Date Range <Info className="h-3 w-3" />
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs max-w-48">
            No AIS track data found for this date range
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  if (validationStatus === "pending" && source !== "manual") {
    return (
      <Badge variant="secondary" className="bg-amber-50 text-amber-600 border-amber-200">
        AIS Pending
      </Badge>
    );
  }

  return (
    <Badge className="bg-blue-100 text-blue-700 border-blue-200">
      Manual Entry
    </Badge>
  );
}

function AISMetricsPanel({ entry }: { entry: SeaTimeWithVessel }) {
  const hasMetrics = entry.aisAverageSog != null || entry.aisDistanceNm != null || entry.aisValidationScore != null;
  const [isOpen, setIsOpen] = useState(false);

  if (!hasMetrics) return null;

  return (
    <div>
      <button
        onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
        className="text-[10px] text-muted-foreground flex items-center gap-1 hover:text-foreground transition-colors"
      >
        <ChevronDown className={`h-3 w-3 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        AIS Metrics
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-2 gap-2 pt-2">
              {entry.aisAverageSog != null && (
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <Gauge className="h-3 w-3" />
                  <span>Avg SOG: {entry.aisAverageSog.toFixed(1)} kts</span>
                </div>
              )}
              {entry.aisDistanceNm != null && (
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <Ruler className="h-3 w-3" />
                  <span>Distance: {entry.aisDistanceNm.toFixed(1)} NM</span>
                </div>
              )}
              {entry.aisValidationScore != null && (
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <ShieldCheck className="h-3 w-3" />
                  <span>Confidence: {entry.aisValidationScore}%</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <Timer className="h-3 w-3" />
                <span>Duration: {entry.days} day(s)</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface BreakdownTotals {
  onboard: number;
  actualSea: number;
  anchor: number;
  moored: number;
  standby: number;
  yard: number;
  nonQualifying: number;
  onLeave: number;
  distanceNm: number;
  bridgeWatch: number;
}

function VesselNeedsReviewBadge({ vesselId, onReview }: { vesselId: number; onReview: () => void }) {
  const { data } = useQuery<{ needsReview?: number }>({
    queryKey: ["/api/sea-time/breakdown-stats", vesselId],
    queryFn: async () => {
      const res = await fetch(`/api/sea-time/breakdown-stats?vesselId=${vesselId}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    staleTime: 60_000,
  });
  if (!data?.needsReview || data.needsReview === 0) return null;
  return (
    <Badge
      className="bg-amber-100 text-amber-700 border border-amber-300 hover:bg-amber-200 text-xs font-medium shrink-0 cursor-pointer"
      onClick={(e) => { e.stopPropagation(); onReview(); }}
    >
      ⚠ {data.needsReview} day{data.needsReview !== 1 ? "s" : ""} need review
    </Badge>
  );
}

function VesselBreakdownStats({ vesselId, fallback }: { vesselId: number; fallback: BreakdownTotals }) {
  const { data } = useQuery<{ onboard: number; actualSea: number; anchor: number; moored: number; standby: number; yard: number; nonQualifying: number; onLeave: number; hasBreakdown: boolean }>({
    queryKey: ["/api/sea-time/breakdown-stats", vesselId],
    queryFn: async () => {
      const res = await fetch(`/api/sea-time/breakdown-stats?vesselId=${vesselId}`);
      if (!res.ok) throw new Error("Failed to fetch breakdown");
      return res.json();
    },
  });

  const totals = data?.hasBreakdown
    ? { ...fallback, onboard: data.onboard, actualSea: data.actualSea, anchor: data.anchor, moored: data.moored ?? 0, standby: data.standby, yard: data.yard, nonQualifying: data.nonQualifying, onLeave: data.onLeave ?? 0 }
    : fallback;

  return (
    <div className="p-3 sm:p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-4">
      <StatTile icon={Ship} label="Onboard Service" value={totals.onboard} textValue={formatMonths(totals.onboard)} color="text-cyan-600" bg="bg-cyan-50" />
      <StatTile icon={Anchor} label="Actual Sea Days" value={totals.actualSea} color="text-blue-600" bg="bg-blue-50" />
      <StatTile icon={Anchor} label="Days at Anchor" value={totals.anchor} color="text-teal-600" bg="bg-teal-50" />
      <StatTile icon={Ship} label="Moored/Alongside" value={totals.moored} color="text-indigo-600" bg="bg-indigo-50" />
      <StatTile icon={ShieldCheck} label="Standby" value={totals.standby} color="text-amber-600" bg="bg-amber-50" />
      <StatTile icon={Construction} label="Yard Days" value={totals.yard} color="text-orange-600" bg="bg-orange-50" />
      {totals.nonQualifying > 0 && <StatTile icon={HardHat} label="Non-Qualifying" value={totals.nonQualifying} color="text-slate-600" bg="bg-slate-50" />}
      {totals.onLeave > 0 && <StatTile icon={Calendar} label="On Leave" value={totals.onLeave} color="text-rose-500" bg="bg-rose-50" />}
      {totals.bridgeWatch > 0 && <StatTile icon={Compass} label="Bridge Watch" value={totals.bridgeWatch} color="text-violet-600" bg="bg-violet-50" />}
      {totals.distanceNm > 0 && <StatTile icon={Navigation} label="Distance (NM)" value={Math.round(totals.distanceNm)} color="text-indigo-600" bg="bg-indigo-50" />}
    </div>
  );
}

const DAY_TYPE_META: Record<string, { label: string; color: string; bg: string }> = {
  actual_sea_day:         { label: "Actual Sea",        color: "text-blue-700",   bg: "bg-blue-50" },
  anchor_day:             { label: "Anchor",             color: "text-teal-700",   bg: "bg-teal-50" },
  onboard_service_day:    { label: "Moored/Alongside",  color: "text-indigo-700", bg: "bg-indigo-50" },
  standby_day:            { label: "Standby",            color: "text-amber-700",  bg: "bg-amber-50" },
  yard_day:               { label: "Yard",               color: "text-orange-700", bg: "bg-orange-50" },
  bridge_watchkeeping_day:{ label: "Bridge Watch",       color: "text-violet-700", bg: "bg-violet-50" },
  non_qualifying_day:     { label: "Non-Qualifying",     color: "text-slate-600",  bg: "bg-slate-50" },
  on_leave:               { label: "On Leave",           color: "text-rose-600",   bg: "bg-rose-50" },
};

type DailyLogRow = {
  date: string;
  seaDayType: string;
  confidence: number | null;
  avgSog: number | null;
  distanceNm: number | null;
  isYard: boolean | null;
  confirmed: boolean | null;
};

const DAY_TYPE_OPTIONS = [
  { value: "actual_sea_day",          label: "Actual Sea Day" },
  { value: "anchor_day",              label: "Anchor Day" },
  { value: "onboard_service_day",     label: "Moored/Alongside" },
  { value: "standby_day",             label: "Standby Day" },
  { value: "yard_day",                label: "Yard Day" },
  { value: "bridge_watchkeeping_day", label: "Bridge Watchkeeping" },
  { value: "non_qualifying_day",      label: "Non-Qualifying" },
  { value: "on_leave",                label: "On Leave" },
];

function VesselDailyLog({ vesselId }: { vesselId: number }) {
  const queryClient = useQueryClient();
  const { data: fetchedRows, isLoading } = useQuery<DailyLogRow[]>({
    queryKey: ["/api/sea-time/vessel", vesselId, "daily-breakdown"],
    queryFn: async () => {
      const res = await fetch(`/api/sea-time/vessel/${vesselId}/daily-breakdown`);
      if (!res.ok) throw new Error("Failed to fetch daily log");
      return res.json();
    },
  });

  const [localRows, setLocalRows] = useState<DailyLogRow[] | null>(null);
  const [pendingTypes, setPendingTypes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  // Bulk selection state
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set());
  const [bulkType, setBulkType] = useState<string>("");
  const [bulkSaving, setBulkSaving] = useState(false);

  const rows = localRows ?? fetchedRows;

  const pendingRows = (rows ?? []).filter(r => (r.confidence ?? 100) < 75 && !r.confirmed);
  const allPendingSelected = pendingRows.length > 0 && pendingRows.every(r => selectedDates.has(r.date));

  const toggleSelectAll = () => {
    if (allPendingSelected) {
      setSelectedDates(new Set());
    } else {
      setSelectedDates(new Set(pendingRows.map(r => r.date)));
    }
  };

  const toggleRow = (date: string) => {
    setSelectedDates(prev => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  };

  const handleConfirm = async (date: string) => {
    const chosenType = pendingTypes[date] ?? rows?.find(r => r.date === date)?.seaDayType ?? "";
    if (!chosenType) return;
    setSaving(date);
    try {
      const res = await fetch("/api/sea-time/daily-breakdown", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vesselId, date, seaDayType: chosenType }),
      });
      if (!res.ok) throw new Error("Failed to confirm");
      setLocalRows(prev => (prev ?? fetchedRows ?? []).map(r =>
        r.date === date ? { ...r, seaDayType: chosenType, confirmed: true } : r
      ));
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats", vesselId] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/unconfirmed-count"] });
    } finally {
      setSaving(null);
    }
  };

  const handleBulkConfirm = async (resolvedType: string) => {
    if (!resolvedType || selectedDates.size === 0) return;
    setBulkSaving(true);
    try {
      const days = Array.from(selectedDates).map(date => ({ date, seaDayType: resolvedType }));
      const res = await fetch("/api/sea-time/daily-breakdown/bulk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vesselId, days }),
      });
      if (!res.ok) throw new Error("Failed to bulk confirm");
      setLocalRows(prev => (prev ?? fetchedRows ?? []).map(r =>
        selectedDates.has(r.date) ? { ...r, seaDayType: resolvedType, confirmed: true } : r
      ));
      setSelectedDates(new Set());
      setBulkType("");
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats", vesselId] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/unconfirmed-count"] });
    } finally {
      setBulkSaving(false);
    }
  };

  // Compute the most common type among selected rows for pre-filling the bulk dropdown
  const computeDefaultBulkType = () => {
    const counts: Record<string, number> = {};
    for (const date of selectedDates) {
      const row = rows?.find(r => r.date === date);
      const t = pendingTypes[date] ?? row?.seaDayType ?? "";
      if (t) counts[t] = (counts[t] ?? 0) + 1;
    }
    const entries = Object.entries(counts);
    if (entries.length === 0) return "";
    return entries.sort((a, b) => b[1] - a[1])[0][0];
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!rows || rows.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        No AIS daily log data available for this vessel.
        <p className="text-xs mt-1 text-muted-foreground/70">Ingest AIS tracks to generate per-day classifications.</p>
      </div>
    );
  }

  const unconfirmedCount = rows.filter(r => (r.confidence ?? 100) < 75 && !r.confirmed).length;

  const effectiveBulkType = bulkType || computeDefaultBulkType();

  return (
    <div className="overflow-x-auto relative">
      {unconfirmedCount > 0 && (
        <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-xs text-amber-700">
          <span className="font-semibold">⚠ {unconfirmedCount} day{unconfirmedCount !== 1 ? "s" : ""} need your confirmation</span>
          <span className="text-amber-600">— check rows to select multiple, or confirm each row individually below</span>
        </div>
      )}

      {/* Sticky bulk action bar */}
      {selectedDates.size > 0 && (
        <div className="sticky top-0 z-10 flex items-center gap-3 px-3 py-2 bg-amber-100 border-b border-amber-300 shadow-sm flex-wrap">
          <span className="text-xs font-semibold text-amber-800">
            {selectedDates.size} day{selectedDates.size !== 1 ? "s" : ""} selected
          </span>
          <select
            value={effectiveBulkType}
            onChange={(e) => setBulkType(e.target.value)}
            className="text-xs border border-amber-300 rounded px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-amber-400"
            disabled={bulkSaving}
          >
            <option value="">— select type —</option>
            {DAY_TYPE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <Button
            size="sm"
            className="h-7 text-xs px-3 border-0 text-white bg-amber-500 hover:bg-amber-600"
            onClick={() => handleBulkConfirm(effectiveBulkType)}
            disabled={bulkSaving || !effectiveBulkType}
          >
            {bulkSaving ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
            Confirm Selected ({selectedDates.size})
          </Button>
          <button
            className="text-xs text-amber-700 underline hover:text-amber-900"
            onClick={() => setSelectedDates(new Set())}
            disabled={bulkSaving}
          >
            Clear selection
          </button>
        </div>
      )}

      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="bg-muted/60 text-muted-foreground text-xs uppercase tracking-wider">
            <th className="px-3 py-2 whitespace-nowrap">
              {pendingRows.length > 0 && (
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allPendingSelected}
                    onChange={toggleSelectAll}
                    className="cursor-pointer accent-amber-500"
                  />
                  <span className="text-xs font-medium normal-case tracking-normal text-amber-700">Select All Pending</span>
                </label>
              )}
            </th>
            <th className="text-left px-3 py-2 font-medium">Date</th>
            <th className="text-left px-3 py-2 font-medium">Classification</th>
            <th className="text-right px-3 py-2 font-medium">Avg SOG</th>
            <th className="text-right px-3 py-2 font-medium">Distance</th>
            <th className="text-right px-3 py-2 font-medium">Confidence</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const needsConfirm = (row.confidence ?? 100) < 75 && !row.confirmed;
            const currentPending = pendingTypes[row.date] ?? row.seaDayType;
            const isSaving = saving === row.date;
            const isSelected = selectedDates.has(row.date);

            return (
              <tr key={row.date} className={`border-t ${isSelected ? "bg-amber-100 border-amber-300" : needsConfirm ? "border-amber-200 bg-amber-50/60" : `border-border/40 ${i % 2 === 0 ? "bg-background" : "bg-muted/20"}`}`}>
                <td className="px-3 py-2 w-8 text-center">
                  {needsConfirm && (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleRow(row.date)}
                      className="cursor-pointer accent-amber-500"
                    />
                  )}
                </td>
                <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">
                  {needsConfirm ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-amber-500 font-bold">⚠</span>
                      <span className="text-amber-700">{format(new Date(row.date + "T12:00:00"), "dd MMM yyyy")}</span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">{format(new Date(row.date + "T12:00:00"), "dd MMM yyyy")}</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      value={currentPending}
                      onChange={(e) => setPendingTypes(p => ({ ...p, [row.date]: e.target.value }))}
                      className={`text-xs border rounded px-2 py-1 bg-white focus:outline-none focus:ring-1 ${needsConfirm ? "border-amber-300 focus:ring-amber-400" : "border-border focus:ring-primary/40"}`}
                      disabled={isSaving}
                    >
                      {DAY_TYPE_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      className={`h-7 text-xs px-3 border-0 text-white ${needsConfirm ? "bg-amber-500 hover:bg-amber-600" : "bg-primary hover:bg-primary/90"}`}
                      onClick={() => handleConfirm(row.date)}
                      disabled={isSaving}
                    >
                      {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : needsConfirm ? "Confirm" : "Save"}
                    </Button>
                  </div>
                </td>
                <td className="px-3 py-2 text-right text-xs text-muted-foreground tabular-nums">
                  {row.avgSog != null ? `${row.avgSog.toFixed(1)} kt` : "—"}
                </td>
                <td className="px-3 py-2 text-right text-xs text-muted-foreground tabular-nums">
                  {row.distanceNm != null ? `${row.distanceNm.toFixed(1)} NM` : "—"}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {row.confirmed ? (
                    <span className="text-xs font-medium text-green-600">✓ Confirmed</span>
                  ) : row.confidence != null ? (
                    <span className={`text-xs font-medium ${needsConfirm ? "text-amber-600" : row.confidence >= 80 ? "text-green-600" : row.confidence >= 50 ? "text-amber-600" : "text-red-500"}`}>
                      {row.confidence}%
                    </span>
                  ) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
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

export default function SeaTime() {
  const { data: entries, isLoading: loadingEntries } = useSeaTime();
  const { user } = useAuth();
  const { toast } = useToast();
  const hasAisImport = hasFeatureAccessForUser(user, "ais_import");
  const [, setLocation] = useLocation();
  const deleteEntry = useDeleteSeaTime();
  const deleteVessel = useDeleteVessel();
  const updateEntry = useUpdateSeaTime();
  const updateVessel = useUpdateVessel();
  const exportVesselCSV = useExportVesselCSV();
  const createEntry = useCreateSeaTime();

  const [searchText, setSearchText] = useState("");

  const { data: countriesSeas } = useQuery<{ countries: { name: string; count: number }[]; seas: { name: string; count: number }[] }>({
    queryKey: ["/api/sea-time/countries-seas"],
    queryFn: async () => {
      const res = await fetch("/api/sea-time/countries-seas");
      if (!res.ok) return { countries: [], seas: [] };
      return res.json();
    },
    enabled: !!user,
  });

  const [isVesselDialogOpen, setIsVesselDialogOpen] = useState(false);
  const [isPricingDialogOpen, setIsPricingDialogOpen] = useState(false);
  const [isAISAutoImportOpen, setIsAISAutoImportOpen] = useState(false);
  const [aisAutoImportVessel, setAisAutoImportVessel] = useState<Vessel | null>(null);
  const [aisAutoImportDateRange, setAisAutoImportDateRange] = useState<{ startDate: string; endDate: string } | null>(null);
  const [expandedVesselId, setExpandedVesselId] = useState<number | null>(null);
  const [selectedVessel, setSelectedVessel] = useState<Vessel | null>(null);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState<number | null>(null);
  const [confirmDeleteVessel, setConfirmDeleteVessel] = useState<number | null>(null);
  const [editingEntry, setEditingEntry] = useState<SeaTimeWithVessel | null>(null);
  const [editModeTab, setEditModeTab] = useState<"manual" | "ais">("manual");
  const [aisReclassifyResult, setAisReclassifyResult] = useState<{
    hasData: boolean;
    message?: string;
    seaDayType?: string;
    movementHours?: number;
    distanceNm?: number;
    aisAverageSog?: number | null;
    confidence?: number;
    trackPoints?: number;
    dayBreakdown?: { actualSeaDays: number; anchorDays: number; yardDays: number; onboardDays: number };
    applied?: boolean;
  } | null>(null);
  const [aisReclassifyLoading, setAisReclassifyLoading] = useState(false);
  const [editingVessel, setEditingVessel] = useState<Vessel | null>(null);
  const [addingToVessel, setAddingToVessel] = useState<Vessel | null>(null);
  const [bulkSelectedIds, setBulkSelectedIds] = useState<Set<number>>(new Set());
  const [bulkDayType, setBulkDayType] = useState<string>("");
  const [syncingVesselId, setSyncingVesselId] = useState<number | null>(null);
  const [dailyLogVesselId, setDailyLogVesselId] = useState<number | null>(null);

  const [isJoinShipOpen, setIsJoinShipOpen] = useState(false);
  const [joinShipVessel, setJoinShipVessel] = useState<Vessel | null>(null);
  const [joinShipDate, setJoinShipDate] = useState(new Date().toISOString().split("T")[0]);
  const [joinShipSubmitting, setJoinShipSubmitting] = useState(false);

  const [disembarkEntry, setDisembarkEntry] = useState<SeaTimeWithVessel | null>(null);
  const [disembarkDate, setDisembarkDate] = useState(new Date().toISOString().split("T")[0]);
  const [disembarkSubmitting, setDisembarkSubmitting] = useState(false);

  const queryClient = useQueryClient();
  const refreshAISMutation = useMutation({
    mutationFn: async ({ vesselId }: { vesselId: number; vesselName: string }) => {
      const res = await fetch(`/api/ais/refresh/${vesselId}`, { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(body.message || res.statusText);
      }
      return res.json() as Promise<{ success: boolean; message: string; newTracks?: number }>;
    },
    onMutate: ({ vesselId }) => setSyncingVesselId(vesselId),
    onSettled: () => setSyncingVesselId(null),
    onSuccess: (data, { vesselName }) => {
      toast({
        title: "AIS Synced",
        description: data.message || `Synced recent AIS data for ${vesselName}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/voyages"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mca/progress"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
    onError: (err: Error) => {
      toast({ title: "Sync failed", description: err.message, variant: "destructive" });
    },
  });

  const [vesselEditForm, setVesselEditForm] = useState({ name: "", flag: "", vesselType: "", vesselLength: "", imo: "" });
  const [editForm, setEditForm] = useState({
    seaDayType: "",
    startDate: "",
    endDate: "",
    days: 0,
    notes: "",
    distanceNm: "",
    movementHours: "",
    atAnchor: false,
    deckRole: true,
    engineeringRole: false,
    watchkeepingDeck: false,
    watchkeepingEngineering: false,
    operationalStatus: "operational",
    position: "Deckhand",
  });

  const OPERATIONAL_STATUS_OPTIONS = [
    { value: "operational", label: "Operational", icon: Ship },
    { value: "yard", label: "Yard / Refit", icon: Wrench },
    { value: "laid_up", label: "Laid Up", icon: Anchor },
    { value: "on_leave", label: "On Leave", icon: Calendar },
  ];

  const SERVICE_TYPE_OPTIONS: { value: string; label: string; color: string }[] = [
    { value: "onboard_service_day", label: "Onboard Service Day", color: "text-cyan-600" },
    { value: "actual_sea_day", label: "Actual Sea Day", color: "text-blue-600" },
    { value: "yard_day", label: "Yard / Refit Day", color: "text-orange-600" },
    { value: "standby_day", label: "Standby Day", color: "text-amber-600" },
    { value: "anchor_day", label: "Anchor Day", color: "text-teal-600" },
    { value: "bridge_watchkeeping_day", label: "Bridge Watchkeeping Day", color: "text-indigo-600" },
    { value: "non_qualifying_day", label: "Non-Qualifying Day", color: "text-gray-500" },
    { value: "on_leave", label: "On Leave", color: "text-rose-500" },
  ];

  const DERIVED_LABELS: Record<string, { label: string; color: string }> = Object.fromEntries(
    SERVICE_TYPE_OPTIONS.map(o => [o.value, { label: o.label, color: o.color }])
  );

  const allVesselGroups = useMemo(() => {
    if (!entries) return [];
    const groups: Record<number, { vessel: Vessel; entries: SeaTimeWithVessel[]; totalDays: number }> = {};
    
    (entries as SeaTimeWithVessel[]).forEach((entry: SeaTimeWithVessel) => {
      if (!groups[entry.vesselId]) {
        groups[entry.vesselId] = {
          vessel: entry.vessel,
          entries: [],
          totalDays: 0
        };
      }
      groups[entry.vesselId].entries.push(entry);
      groups[entry.vesselId].totalDays += entry.days;
    });

    return Object.values(groups).sort((a, b) => {
      const aIsCurrent = a.entries.some(e => !e.endDate);
      const bIsCurrent = b.entries.some(e => !e.endDate);
      if (aIsCurrent && !bIsCurrent) return -1;
      if (!aIsCurrent && bIsCurrent) return 1;
      return 0;
    });
  }, [entries]);

  const vesselGroups = useMemo(() => {
    let filtered = allVesselGroups;
    if (searchText.trim()) {
      const lower = searchText.toLowerCase();
      filtered = filtered.filter(g =>
        g.vessel.name.toLowerCase().includes(lower) ||
        (g.vessel.flag && g.vessel.flag.toLowerCase().includes(lower)) ||
        g.entries.some(e =>
          (e.notes && e.notes.toLowerCase().includes(lower)) ||
          (e.seaDayType && e.seaDayType.replace(/_/g, " ").includes(lower))
        )
      );
    }
    return filtered;
  }, [allVesselGroups, searchText]);

  if (loadingEntries) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground">Sea Time Logbook</h1>
          <p className="text-muted-foreground text-sm sm:text-base mt-1">Track your service history and vessel experience.</p>
        </div>
        <div className="flex gap-3">
          {user ? (
            <>
              <Button
                variant="outline"
                className="gap-2 border-primary/30 text-primary hover:bg-primary/10"
                onClick={() => {
                  setJoinShipVessel(null);
                  setJoinShipDate(new Date().toISOString().split("T")[0]);
                  setIsJoinShipOpen(true);
                }}
              >
                <LogIn className="h-4 w-4" />
                Join Ship
              </Button>
              <Dialog open={isVesselDialogOpen} onOpenChange={(open) => { setIsVesselDialogOpen(open); if (!open) setSelectedVessel(null); }}>
                <DialogTrigger asChild>
                  <Button data-testid="button-add-vessel" className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Entry
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-lg max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>
                      {selectedVessel ? (
                        <>Log Sea Time <span className="text-muted-foreground font-normal">· {selectedVessel.name}</span></>
                      ) : "Add Vessel to Logbook"}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="py-4">
                    {!selectedVessel ? (
                      <FeatureGateInline feature="ais_search">
                        <VesselSearch onSelect={(v) => setSelectedVessel(v)} />
                      </FeatureGateInline>
                    ) : (
                      <SeaTimeEntryForm
                        selectedVessel={selectedVessel}
                        showVesselSearch={false}
                        onSuccess={() => {
                          setIsVesselDialogOpen(false);
                          setSelectedVessel(null);
                        }}
                        onCancel={() => setSelectedVessel(null)}
                      />
                    )}
                  </div>
                </DialogContent>
              </Dialog>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setIsPricingDialogOpen(true)} className="gap-2 border-primary/30 text-primary hover:bg-primary/10">
                <LogIn className="h-4 w-4" />
                Join Ship
              </Button>
              <Button data-testid="button-add-vessel" onClick={() => setIsPricingDialogOpen(true)} className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20">
                <Plus className="mr-2 h-4 w-4" />
                Add Entry
              </Button>
              <PricingDialog open={isPricingDialogOpen} onOpenChange={setIsPricingDialogOpen} />
            </>
          )}
        </div>
      </div>

      {allVesselGroups.length > 0 && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search vessels or notes…"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="pl-9 pr-9"
            />
            {searchText && (
              <button
                onClick={() => setSearchText("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {searchText && (
            <p className="text-xs text-muted-foreground">
              {vesselGroups.length === 0
                ? "No vessels match your search"
                : `${vesselGroups.length} vessel${vesselGroups.length !== 1 ? "s" : ""} found`}
            </p>
          )}
        </div>
      )}

      <div className="space-y-6">
        {vesselGroups.map((group) => {
          const isCurrent = group.entries.some(e => !e.endDate);
          const isExpanded = expandedVesselId === group.vessel.id;

          const totals = group.entries.reduce((acc, curr) => {
            const t = curr.seaDayType;
            return {
              onboard: acc.onboard + (t !== 'on_leave' ? curr.days : 0),
              actualSea: acc.actualSea + (t === 'actual_sea_day' || t === 'underway_sea_day' || t === 'bridge_watch_day' || t === 'bridge_watchkeeping_day' ? curr.days : 0),
              anchor: acc.anchor + (t === 'anchor_day' ? curr.days : 0),
              moored: acc.moored + (t === 'onboard_service_day' ? curr.days : 0),
              standby: acc.standby + (t === 'standby_day' || t === 'standby_operational_day' ? curr.days : 0),
              yard: acc.yard + (t === 'yard_day' || t === 'yard_period_day' ? curr.days : 0),
              nonQualifying: acc.nonQualifying + (t === 'non_qualifying_day' || t === 'dry_dock_day' || t === 'refit_non_operational' ? curr.days : 0),
              onLeave: acc.onLeave + (t === 'on_leave' ? curr.days : 0),
              distanceNm: acc.distanceNm + ((curr as any).distanceNm || 0),
              bridgeWatch: acc.bridgeWatch + (t === 'bridge_watch_day' || t === 'bridge_watchkeeping_day' || (curr as any).watchkeepingDeck ? curr.days : 0),
            };
          }, { onboard: 0, actualSea: 0, anchor: 0, moored: 0, standby: 0, yard: 0, nonQualifying: 0, onLeave: 0, distanceNm: 0, bridgeWatch: 0 });

          return (
            <Card 
              key={group.vessel.id} 
              className={`overflow-hidden transition-all ${isCurrent ? 'border-2 border-blue-500 shadow-md shadow-blue-500/10 shadow-cyan-500/5' : 'border border-blue-500/30 hover:border-cyan-500/40 hover:shadow-md'}`}
            >
              <div 
                className="p-3 sm:p-6 cursor-pointer"
                onClick={() => setExpandedVesselId(isExpanded ? null : group.vessel.id)}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className={`h-10 w-10 sm:h-14 sm:w-14 rounded-xl flex items-center justify-center shrink-0 ${isCurrent ? 'bg-primary/10' : 'bg-muted'}`}>
                      <Ship className={`h-5 w-5 sm:h-7 sm:w-7 ${isCurrent ? 'text-primary' : 'text-muted-foreground'}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-base sm:text-xl truncate">{group.vessel.name}</h3>
                        {isCurrent && (
                          <Badge variant="default" className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/10">
                            Current Vessel
                          </Badge>
                        )}
                        {isCurrent && (() => {
                          const activeEntry = group.entries.find(e => !e.endDate);
                          return activeEntry ? <LiveDayCounter startDate={activeEntry.startDate} /> : null;
                        })()}
                        <VesselNeedsReviewBadge
                          vesselId={group.vessel.id}
                          onReview={() => {
                            setExpandedVesselId(group.vessel.id);
                            setDailyLogVesselId(group.vessel.id);
                          }}
                        />
                      </div>
                      <p className="text-sm text-muted-foreground">{(typeof group.vessel.flag === "string" ? group.vessel.flag : null) || "Unknown"} • IMO: {group.vessel.imo || 'N/A'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-4">
                    <div className="text-right">
                      <p className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Service</p>
                      <p className="text-lg sm:text-xl font-bold">{group.totalDays} Days</p>
                      {group.vessel.aisIngestionStatus === "complete" && (
                        <p className="text-[9px] text-muted-foreground/60 flex items-center justify-end gap-0.5 mt-0.5">
                          <Clock className="h-2.5 w-2.5" />
                          {formatLastSynced(group.vessel.lastAisUpdate) || "never synced"}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-9 w-9 p-0 text-muted-foreground hover:text-primary"
                        title="Edit Vessel"
                        onClick={() => {
                          setEditingVessel(group.vessel);
                          setVesselEditForm({
                            name: group.vessel.name || "",
                            flag: group.vessel.flag || "",
                            vesselType: group.vessel.vesselType || "",
                            vesselLength: group.vessel.vesselLength ? String(group.vessel.vesselLength) : "",
                            imo: group.vessel.imo || "",
                          });
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <div className="hidden md:flex items-center gap-1">
                        {group.vessel.aisIngestionStatus === "complete" && hasAisImport && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className={`h-9 w-9 p-0 transition-colors ${syncingVesselId === group.vessel.id ? "text-cyan-500" : "text-muted-foreground hover:text-cyan-600"}`}
                            title={`Sync recent AIS data for ${group.vessel.name}`}
                            disabled={syncingVesselId !== null}
                            onClick={() => refreshAISMutation.mutate({ vesselId: group.vessel.id, vesselName: group.vessel.name })}
                          >
                            {syncingVesselId === group.vessel.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Zap className="h-4 w-4" />
                            )}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className={`h-9 w-9 p-0 transition-colors ${dailyLogVesselId === group.vessel.id ? "text-blue-500" : "text-muted-foreground hover:text-blue-500"}`}
                          title="Daily Breakdown Log"
                          onClick={() => {
                            const next = dailyLogVesselId === group.vessel.id ? null : group.vessel.id;
                            setDailyLogVesselId(next);
                            if (next && !isExpanded) setExpandedVesselId(group.vessel.id);
                          }}
                        >
                          <LayoutList className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-9 w-9 p-0 text-muted-foreground hover:text-destructive"
                          title="Delete Vessel"
                          onClick={() => setConfirmDeleteVessel(group.vessel.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-9 w-9 p-0 text-muted-foreground md:hidden"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {group.vessel.aisIngestionStatus === "complete" && hasAisImport && (
                            <DropdownMenuItem
                              disabled={syncingVesselId !== null}
                              onClick={() => refreshAISMutation.mutate({ vesselId: group.vessel.id, vesselName: group.vessel.name })}
                            >
                              <Zap className="mr-2 h-4 w-4 text-cyan-600" />
                              {syncingVesselId === group.vessel.id ? "Syncing..." : "Sync Now"}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={() => {
                              const next = dailyLogVesselId === group.vessel.id ? null : group.vessel.id;
                              setDailyLogVesselId(next);
                              if (next && !isExpanded) setExpandedVesselId(group.vessel.id);
                            }}
                          >
                            <LayoutList className="mr-2 h-4 w-4 text-blue-500" />
                            Daily Breakdown Log
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setConfirmDeleteVessel(group.vessel.id)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete Vessel
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <ChevronRight className={`h-5 w-5 text-muted-foreground transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                  </div>
                </div>
              </div>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="border-t bg-muted/30"
                  >
                    <VesselBreakdownStats vesselId={group.vessel.id} fallback={totals} />

                    {dailyLogVesselId === group.vessel.id && (
                      <div className="border-t px-3 sm:px-6 pb-4 pt-3">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <LayoutList className="h-4 w-4 text-blue-500" />
                            <h4 className="font-semibold text-sm">Daily AIS Breakdown Log</h4>
                            <span className="text-xs text-muted-foreground">per-day classification from AIS data</span>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-muted-foreground"
                            onClick={() => setDailyLogVesselId(null)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="rounded-lg border overflow-hidden">
                          <VesselDailyLog vesselId={group.vessel.id} />
                        </div>
                      </div>
                    )}

                    <div className="px-6 pb-2 flex justify-between items-center">
                      {bulkSelectedIds.size > 0 && Array.from(bulkSelectedIds).some(id => group.entries.some(e => e.id === id)) ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">{Array.from(bulkSelectedIds).filter(id => group.entries.some(e => e.id === id)).length} selected</span>
                          <Select value={bulkDayType} onValueChange={setBulkDayType}>
                            <SelectTrigger className="w-[180px] h-8 text-xs">
                              <SelectValue placeholder="Change type to..." />
                            </SelectTrigger>
                            <SelectContent>
                              {SEA_DAY_TYPES.map((t) => (
                                <SelectItem key={t} value={t}>
                                  {t.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            size="sm"
                            className="h-8 text-xs bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
                            disabled={!bulkDayType || updateEntry.isPending}
                            onClick={async (e) => {
                              e.stopPropagation();
                              const selectedInGroup = Array.from(bulkSelectedIds).filter(id => group.entries.some(ent => ent.id === id));
                              for (const id of selectedInGroup) {
                                await updateEntry.mutateAsync({ id, data: { seaDayType: bulkDayType } });
                              }
                              setBulkSelectedIds(new Set());
                              setBulkDayType("");
                              toast({ title: "Updated", description: `${selectedInGroup.length} entries updated.` });
                            }}
                          >
                            Apply
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-xs"
                            onClick={(e) => { e.stopPropagation(); setBulkSelectedIds(new Set()); setBulkDayType(""); }}
                          >
                            Clear
                          </Button>
                        </div>
                      ) : <div />}
                      <Button
                        size="sm"
                        className="gap-1.5 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAddingToVessel(group.vessel);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Entry
                      </Button>
                    </div>
                    <div className="px-6 pb-6">
                      <div className="bg-card rounded-lg border overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-muted/50 text-left">
                              <th className="p-3 w-10">
                                <input
                                  type="checkbox"
                                  className="rounded border-muted-foreground/30"
                                  checked={group.entries.every(e => bulkSelectedIds.has(e.id))}
                                  onChange={(e) => {
                                    e.stopPropagation();
                                    const newSet = new Set(bulkSelectedIds);
                                    if (group.entries.every(ent => newSet.has(ent.id))) {
                                      group.entries.forEach(ent => newSet.delete(ent.id));
                                    } else {
                                      group.entries.forEach(ent => newSet.add(ent.id));
                                    }
                                    setBulkSelectedIds(newSet);
                                  }}
                                />
                              </th>
                              <th className="p-3 font-semibold">Period</th>
                              <th className="p-3 font-semibold">Service Type</th>
                              <th className="p-3 font-semibold">Position</th>
                              <th className="p-3 font-semibold">Source</th>
                              <th className="p-3 font-semibold text-right">Days</th>
                              <th className="p-3 font-semibold text-right">NM</th>
                              <th className="p-3 font-semibold text-right">Status</th>
                              <th className="p-3 font-semibold text-right w-16"></th>
                            </tr>
                          </thead>
                          <tbody>
                            {group.entries.map((entry) => (
                              <tr key={entry.id} className={`border-t hover:bg-muted/20 cursor-pointer ${bulkSelectedIds.has(entry.id) ? 'bg-primary/5' : ''}`} onClick={() => {
                                setEditingEntry(entry);
                                setEditModeTab("manual");
                                setAisReclassifyResult(null);
                                setEditForm({
                                  seaDayType: entry.seaDayType || "",
                                  startDate: entry.startDate,
                                  endDate: entry.endDate || "",
                                  days: entry.days,
                                  notes: (entry as any).notes || "",
                                  distanceNm: (entry as any).distanceNm != null ? String((entry as any).distanceNm) : "",
                                  movementHours: (entry as any).movementHours != null ? String((entry as any).movementHours) : "",
                                  atAnchor: !!(entry as any).atAnchor,
                                  deckRole: (entry as any).deckRole !== false,
                                  engineeringRole: !!(entry as any).engineeringRole,
                                  watchkeepingDeck: !!(entry as any).watchkeepingDeck,
                                  watchkeepingEngineering: !!(entry as any).watchkeepingEngineering,
                                  operationalStatus: (entry as any).operationalStatus || "operational",
                                  position: (entry as any).position || "Deckhand",
                                });
                              }}>
                                <td className="p-3" onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    className="rounded border-muted-foreground/30"
                                    checked={bulkSelectedIds.has(entry.id)}
                                    onChange={() => {
                                      const newSet = new Set(bulkSelectedIds);
                                      if (newSet.has(entry.id)) newSet.delete(entry.id);
                                      else newSet.add(entry.id);
                                      setBulkSelectedIds(newSet);
                                    }}
                                  />
                                </td>
                                <td className="p-3">
                                  <div className="space-y-1">
                                    <div>
                                      {format(new Date(entry.startDate), 'MMM d, yyyy')} - {entry.endDate ? format(new Date(entry.endDate), 'MMM d, yyyy') : 'Present'}
                                    </div>
                                    {!entry.endDate && (
                                      <LiveDayCounter startDate={entry.startDate} />
                                    )}
                                  </div>
                                  <AISMetricsPanel entry={entry} />
                                </td>
                                <td className="p-3">
                                  <Badge variant="outline" className="text-xs font-normal capitalize">
                                    {(entry.seaDayType || "unknown").replace(/_/g, " ")}
                                  </Badge>
                                </td>
                                <td className="p-3 text-muted-foreground">{entry.position || "Deckhand"}</td>
                                <td className="p-3 capitalize text-muted-foreground">{entry.source}</td>
                                <td className="p-3 text-right font-medium">{entry.days}</td>
                                <td className="p-3 text-right text-muted-foreground">
                                  {(entry as any).distanceNm != null ? `${Number((entry as any).distanceNm).toFixed(1)}` : "—"}
                                </td>
                                <td className="p-3 text-right">
                                  <AISValidationBadge entry={entry} />
                                </td>
                                <td className="p-3 text-right">
                                  <div className="flex items-center gap-1 justify-end">
                                    {!entry.endDate && (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-7 px-2 text-xs gap-1 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                                        title="Disembark from vessel"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setDisembarkEntry(entry);
                                          setDisembarkDate(new Date().toISOString().split("T")[0]);
                                        }}
                                      >
                                        <LogOut className="h-3 w-3" />
                                        Disembark
                                      </Button>
                                    )}
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 w-7 p-0 text-muted-foreground hover:text-primary"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingEntry(entry);
                                        setEditModeTab("manual");
                                        setAisReclassifyResult(null);
                                        setEditForm({
                                          seaDayType: entry.seaDayType || "",
                                          startDate: entry.startDate,
                                          endDate: entry.endDate || "",
                                          days: entry.days,
                                          notes: (entry as any).notes || "",
                                          distanceNm: (entry as any).distanceNm != null ? String((entry as any).distanceNm) : "",
                                          movementHours: (entry as any).movementHours != null ? String((entry as any).movementHours) : "",
                                          atAnchor: !!(entry as any).atAnchor,
                                          deckRole: (entry as any).deckRole !== false,
                                          engineeringRole: !!(entry as any).engineeringRole,
                                          watchkeepingDeck: !!(entry as any).watchkeepingDeck,
                                          watchkeepingEngineering: !!(entry as any).watchkeepingEngineering,
                                          operationalStatus: (entry as any).operationalStatus || "operational",
                                          position: (entry as any).position || "Deckhand",
                                        });
                                      }}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                    {confirmDeleteEntry === entry.id ? (
                                      <>
                                        <Button
                                          size="sm"
                                          variant="destructive"
                                          className="h-7 text-xs px-2"
                                          disabled={deleteEntry.isPending}
                                          onClick={(e) => { e.stopPropagation(); deleteEntry.mutate(entry.id); setConfirmDeleteEntry(null); }}
                                        >
                                          {deleteEntry.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Confirm"}
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="h-7 text-xs px-1"
                                          onClick={(e) => { e.stopPropagation(); setConfirmDeleteEntry(null); }}
                                        >
                                          <X className="h-3 w-3" />
                                        </Button>
                                      </>
                                    ) : (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                        onClick={(e) => { e.stopPropagation(); setConfirmDeleteEntry(entry.id); }}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          );
        })}

        <Dialog open={!!editingEntry} onOpenChange={(open) => { if (!open) setEditingEntry(null); }}>
          <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                Edit Sea Time{editingEntry?.vessel?.name ? <> <span className="text-muted-foreground font-normal">· {editingEntry.vessel.name}</span></> : " Entry"}
              </DialogTitle>
            </DialogHeader>
            {editingEntry && (() => {
              const handleAisReclassify = async () => {
                setAisReclassifyLoading(true);
                setAisReclassifyResult(null);
                try {
                  const resp = await fetch(`/api/sea-time/${editingEntry.id}/reclassify-ais`, { method: "POST", credentials: "include" });
                  if (!resp.ok) {
                    const err = await resp.json().catch(() => ({ message: "Request failed" }));
                    setAisReclassifyResult({ hasData: false, message: err.message || `Error ${resp.status}` });
                    return;
                  }
                  const data = await resp.json();
                  setAisReclassifyResult(data);
                } catch {
                  setAisReclassifyResult({ hasData: false, message: "Failed to fetch AIS classification." });
                } finally {
                  setAisReclassifyLoading(false);
                }
              };

              const handleApplyAis = async () => {
                setAisReclassifyLoading(true);
                try {
                  const resp = await fetch(`/api/sea-time/${editingEntry.id}/reclassify-ais?apply=true`, { method: "POST", credentials: "include" });
                  if (!resp.ok) {
                    const err = await resp.json().catch(() => ({ message: "Request failed" }));
                    toast({ title: "Error", description: err.message || `Error ${resp.status}`, variant: "destructive" });
                    return;
                  }
                  const data = await resp.json();
                  if (data.applied) {
                    queryClient.invalidateQueries({ queryKey: ["/api/sea-time"] });
                    queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats"] });
                    setEditingEntry(null);
                    toast({ title: "AIS classification applied", description: `Entry updated to ${DERIVED_LABELS[data.seaDayType]?.label || data.seaDayType}` });
                  }
                } catch {
                  toast({ title: "Error", description: "Failed to apply AIS classification", variant: "destructive" });
                } finally {
                  setAisReclassifyLoading(false);
                }
              };

              return (
              <div className="space-y-4 py-2 max-h-[70vh] overflow-y-auto">
                <div className="text-sm text-muted-foreground">
                  <Ship className="inline h-4 w-4 mr-1" />
                  {editingEntry.vessel?.name}
                </div>
                <Tabs value={editModeTab} onValueChange={(v) => setEditModeTab(v as "manual" | "ais")}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="manual">Manual</TabsTrigger>
                    <TabsTrigger value="ais"><Satellite className="h-3.5 w-3.5 mr-1" />AIS Re-classify</TabsTrigger>
                  </TabsList>
                  <TabsContent value="ais" className="space-y-4 pt-2">
                    <div className="text-sm text-muted-foreground">
                      Fetch AIS track data for <span className="font-medium text-foreground">{editingEntry.startDate}</span> to <span className="font-medium text-foreground">{editingEntry.endDate || editingEntry.startDate}</span> and auto-classify the entry.
                    </div>
                    {!aisReclassifyResult && (
                      <Button onClick={handleAisReclassify} disabled={aisReclassifyLoading} className="w-full bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20">
                        {aisReclassifyLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Satellite className="h-4 w-4 mr-2" />}
                        Fetch AIS Classification
                      </Button>
                    )}
                    {aisReclassifyResult && !aisReclassifyResult.hasData && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-4 text-sm">
                        <p className="font-medium text-amber-800 dark:text-amber-200">No AIS Data Available</p>
                        <p className="text-amber-700 dark:text-amber-300 mt-1">{aisReclassifyResult.message}</p>
                      </div>
                    )}
                    {aisReclassifyResult && aisReclassifyResult.hasData && (
                      <div className="space-y-3">
                        <div className="rounded-lg border p-4 bg-muted/20 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Service Type</span>
                            <span className={`font-semibold ${(aisReclassifyResult.seaDayType && DERIVED_LABELS[aisReclassifyResult.seaDayType]?.color) || ""}`}>
                              {(aisReclassifyResult.seaDayType && DERIVED_LABELS[aisReclassifyResult.seaDayType]?.label) || aisReclassifyResult.seaDayType}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Avg SOG</span>
                            <span className="font-medium">{aisReclassifyResult.aisAverageSog != null ? `${aisReclassifyResult.aisAverageSog} kt` : "N/A"}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Distance</span>
                            <span className="font-medium">{aisReclassifyResult.distanceNm} NM</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Movement Hours</span>
                            <span className="font-medium">{aisReclassifyResult.movementHours} hrs</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Confidence</span>
                            <Badge variant={(aisReclassifyResult.confidence ?? 0) >= 70 ? "default" : "secondary"}>
                              {aisReclassifyResult.confidence ?? 0}%
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Track Points</span>
                            <span className="text-sm">{aisReclassifyResult.trackPoints}</span>
                          </div>
                        </div>
                        {aisReclassifyResult.dayBreakdown && (
                          <div className="rounded-lg border p-3 bg-muted/10">
                            <p className="text-xs font-medium mb-2">Day Breakdown</p>
                            <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                              {aisReclassifyResult.dayBreakdown.actualSeaDays > 0 && <span>Sea Days: {aisReclassifyResult.dayBreakdown.actualSeaDays}</span>}
                              {aisReclassifyResult.dayBreakdown.anchorDays > 0 && <span>Anchor: {aisReclassifyResult.dayBreakdown.anchorDays}</span>}
                              {aisReclassifyResult.dayBreakdown.yardDays > 0 && <span>Yard: {aisReclassifyResult.dayBreakdown.yardDays}</span>}
                              {aisReclassifyResult.dayBreakdown.onboardDays > 0 && <span>Onboard: {aisReclassifyResult.dayBreakdown.onboardDays}</span>}
                            </div>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <Button variant="outline" className="flex-1" onClick={() => setAisReclassifyResult(null)}>
                            Re-fetch
                          </Button>
                          <Button className="flex-1 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20" onClick={handleApplyAis} disabled={aisReclassifyLoading}>
                            {aisReclassifyLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            Apply Classification
                          </Button>
                        </div>
                      </div>
                    )}
                  </TabsContent>
                  <TabsContent value="manual" className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Start Date</Label>
                    <Input
                      type="date"
                      value={editForm.startDate}
                      onChange={(e) => {
                        const newStart = e.target.value;
                        setEditForm(f => {
                          const updated = { ...f, startDate: newStart };
                          if (newStart && f.endDate) {
                            const diff = Math.floor((new Date(f.endDate).getTime() - new Date(newStart).getTime()) / 86400000) + 1;
                            updated.days = diff > 0 ? diff : 1;
                          }
                          return updated;
                        });
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Date</Label>
                    <Input
                      type="date"
                      value={editForm.endDate}
                      onChange={(e) => {
                        const newEnd = e.target.value;
                        setEditForm(f => {
                          const updated = { ...f, endDate: newEnd };
                          if (f.startDate && newEnd) {
                            const diff = Math.floor((new Date(newEnd).getTime() - new Date(f.startDate).getTime()) / 86400000) + 1;
                            updated.days = diff > 0 ? diff : 1;
                          }
                          return updated;
                        });
                      }}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Service Type</Label>
                  <Select value={editForm.seaDayType} onValueChange={(v) => setEditForm(f => ({ ...f, seaDayType: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SERVICE_TYPE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          <span className={opt.color}>{opt.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Position on Vessel</Label>
                  <Select value={editForm.position} onValueChange={(v) => setEditForm(f => ({ ...f, position: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VESSEL_POSITIONS.map((pos) => (
                        <SelectItem key={pos} value={pos}>{pos}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Operational Status</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {OPERATIONAL_STATUS_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className={`p-2.5 rounded-lg border text-xs font-medium text-center transition-colors ${
                            editForm.operationalStatus === opt.value
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-muted-foreground/20 text-muted-foreground hover:bg-muted/50"
                          }`}
                          onClick={() => setEditForm(f => ({ ...f, operationalStatus: opt.value }))}
                        >
                          <Icon className="h-3.5 w-3.5 mx-auto mb-1" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Days</Label>
                    <Input
                      type="number"
                      min={1}
                      value={editForm.days}
                      onChange={(e) => setEditForm(f => ({ ...f, days: parseInt(e.target.value, 10) || 0 }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Distance (NM)</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.1"
                      placeholder="Optional"
                      value={editForm.distanceNm}
                      onChange={(e) => setEditForm(f => ({ ...f, distanceNm: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Movement Hours</Label>
                    <Input
                      type="number"
                      min={0}
                      max={24}
                      step="0.5"
                      placeholder="Optional"
                      value={editForm.movementHours}
                      onChange={(e) => setEditForm(f => ({ ...f, movementHours: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Notes</Label>
                    <Input
                      value={editForm.notes}
                      onChange={(e) => setEditForm(f => ({ ...f, notes: e.target.value }))}
                      placeholder="Optional notes…"
                    />
                  </div>
                </div>
                <div className="rounded-lg border p-3 space-y-2.5">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Role & Watchkeeping</p>
                  {([
                    { key: "deckRole", label: "Deck Role", desc: "Acting in deck capacity" },
                    { key: "engineeringRole", label: "Engineering Role", desc: "Acting in engineering capacity" },
                    { key: "watchkeepingDeck", label: "Bridge Watchkeeping", desc: "Standing bridge watches" },
                    { key: "watchkeepingEngineering", label: "Engine Watchkeeping", desc: "Standing engine room watches" },
                    { key: "atAnchor", label: "At Anchor", desc: "Vessel was at anchor" },
                  ] as const).map(({ key, label, desc }) => (
                    <div key={key} className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">{label}</p>
                        <p className="text-xs text-muted-foreground">{desc}</p>
                      </div>
                      <Switch
                        checked={editForm[key]}
                        onCheckedChange={(v) => setEditForm(f => ({ ...f, [key]: v }))}
                      />
                    </div>
                  ))}
                </div>
                <div className="rounded-lg border p-3 bg-muted/10">
                  <p className="text-xs text-muted-foreground">
                    Classification: <span className={`font-semibold ${DERIVED_LABELS[editForm.seaDayType]?.color || ""}`}>{DERIVED_LABELS[editForm.seaDayType]?.label || editForm.seaDayType}</span>
                  </p>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => setEditingEntry(null)}>Cancel</Button>
                  <Button
                    className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
                    disabled={updateEntry.isPending}
                    onClick={() => {
                      updateEntry.mutate({
                        id: editingEntry.id,
                        data: {
                          seaDayType: editForm.seaDayType,
                          startDate: editForm.startDate || undefined,
                          endDate: editForm.endDate || undefined,
                          days: editForm.days,
                          notes: editForm.notes || undefined,
                          distanceNm: editForm.distanceNm ? parseFloat(editForm.distanceNm) : null,
                          movementHours: editForm.movementHours ? parseFloat(editForm.movementHours) : null,
                          atAnchor: editForm.atAnchor,
                          deckRole: editForm.deckRole,
                          engineeringRole: editForm.engineeringRole,
                          watchkeepingDeck: editForm.watchkeepingDeck,
                          watchkeepingEngineering: editForm.watchkeepingEngineering,
                          operationalStatus: editForm.operationalStatus,
                          position: editForm.position,
                        },
                      } as any, {
                        onSuccess: () => setEditingEntry(null),
                      });
                    }}
                  >
                    {updateEntry.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Save Changes
                  </Button>
                </div>
                  </TabsContent>
                </Tabs>
              </div>
              );
            })()}
          </DialogContent>
        </Dialog>

        <Dialog open={!!editingVessel} onOpenChange={(open) => { if (!open) setEditingVessel(null); }}>
          <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Vessel Details</DialogTitle>
            </DialogHeader>
            {editingVessel && (
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label>Vessel Name</Label>
                  <Input
                    value={vesselEditForm.name}
                    onChange={(e) => setVesselEditForm(f => ({ ...f, name: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>IMO Number</Label>
                  <Input
                    value={vesselEditForm.imo}
                    onChange={(e) => setVesselEditForm(f => ({ ...f, imo: e.target.value.replace(/\D/g, "").slice(0, 7) }))}
                    placeholder="e.g. 9398856"
                    maxLength={7}
                  />
                  {vesselEditForm.imo !== (editingVessel.imo || "") && vesselEditForm.imo !== "" && (
                    <p className="text-xs text-amber-600">Changing the IMO will reset AIS ingestion so tracks are re-fetched with the correct number.</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Flag</Label>
                  <Input
                    value={vesselEditForm.flag}
                    onChange={(e) => setVesselEditForm(f => ({ ...f, flag: e.target.value }))}
                    placeholder="e.g. Malta, Cayman Islands"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Vessel Type</Label>
                  <Input
                    value={vesselEditForm.vesselType}
                    onChange={(e) => setVesselEditForm(f => ({ ...f, vesselType: e.target.value }))}
                    placeholder="e.g. Motor Yacht, Sailing Yacht"
                  />
                </div>
                <div className="space-y-2">
                  <Label>LOA / Length (metres)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={vesselEditForm.vesselLength}
                    onChange={(e) => setVesselEditForm(f => ({ ...f, vesselLength: e.target.value }))}
                    placeholder="e.g. 45"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => setEditingVessel(null)}>Cancel</Button>
                  <Button
                    className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
                    disabled={updateVessel.isPending}
                    onClick={() => {
                      updateVessel.mutate({
                        id: editingVessel.id,
                        data: {
                          name: vesselEditForm.name || undefined,
                          flag: vesselEditForm.flag || undefined,
                          vesselType: vesselEditForm.vesselType || undefined,
                          vesselLength: vesselEditForm.vesselLength ? parseInt(vesselEditForm.vesselLength, 10) : null,
                          imo: vesselEditForm.imo || undefined,
                        },
                      }, {
                        onSuccess: () => setEditingVessel(null),
                      });
                    }}
                  >
                    {updateVessel.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Save Changes
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <AlertDialog open={confirmDeleteVessel !== null} onOpenChange={(open) => { if (!open) setConfirmDeleteVessel(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove Vessel & All Entries</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete all sea time entries for this vessel. You can export your data as a CSV file before removing it.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-col sm:flex-row gap-2">
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => {
                  if (confirmDeleteVessel !== null) {
                    const group = vesselGroups.find(g => g.vessel.id === confirmDeleteVessel);
                    if (group) exportVesselCSV(group.vessel.id, group.vessel.name);
                  }
                }}
              >
                <Download className="h-4 w-4" />
                Download CSV
              </Button>
              <div className="flex gap-2 ml-auto">
                <AlertDialogCancel disabled={deleteVessel.isPending}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    if (confirmDeleteVessel !== null) {
                      deleteVessel.mutate(confirmDeleteVessel);
                      setConfirmDeleteVessel(null);
                    }
                  }}
                  disabled={deleteVessel.isPending}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleteVessel.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Removing...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Remove All
                    </>
                  )}
                </AlertDialogAction>
              </div>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={!!addingToVessel} onOpenChange={(open) => { if (!open) setAddingToVessel(null); }}>
          <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                Add Sea Time{addingToVessel?.name ? <> <span className="text-muted-foreground font-normal">· {addingToVessel.name}</span></> : " Entry"}
              </DialogTitle>
            </DialogHeader>
            {addingToVessel && (
              <SeaTimeEntryForm
                selectedVessel={addingToVessel}
                showVesselSearch={false}
                onSuccess={() => setAddingToVessel(null)}
                onCancel={() => setAddingToVessel(null)}
              />
            )}

          </DialogContent>
        </Dialog>

        {/* ── Join Ship Dialog ── */}
        <Dialog open={isJoinShipOpen} onOpenChange={(open) => {
          setIsJoinShipOpen(open);
          if (!open) { setJoinShipVessel(null); setJoinShipDate(new Date().toISOString().split("T")[0]); }
        }}>
          <DialogContent className="max-w-[calc(100vw-32px)] sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <LogIn className="h-5 w-5 text-primary" />
                Join Ship
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                Select a vessel and the date you joined. This will start automatic onboard day counting immediately.
              </p>
              <div className="space-y-2">
                <Label>Vessel</Label>
                {!joinShipVessel ? (
                  <FeatureGateInline feature="ais_search">
                    <VesselSearch onSelect={(v) => setJoinShipVessel(v)} />
                  </FeatureGateInline>
                ) : (
                  <div className="flex items-center justify-between rounded-lg border px-3 py-2 bg-muted/30">
                    <div className="flex items-center gap-2">
                      <Ship className="h-4 w-4 text-primary" />
                      <span className="font-medium text-sm">{joinShipVessel.name}</span>
                      {joinShipVessel.flag && <span className="text-xs text-muted-foreground">{joinShipVessel.flag}</span>}
                    </div>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setJoinShipVessel(null)}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label>Join Date</Label>
                <Input
                  type="date"
                  value={joinShipDate}
                  max={new Date().toISOString().split("T")[0]}
                  onChange={(e) => setJoinShipDate(e.target.value)}
                />
              </div>
              {joinShipDate && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-primary flex items-center gap-2">
                  <Timer className="h-4 w-4 shrink-0" />
                  <span>
                    {calcElapsedDays(joinShipDate)} day{calcElapsedDays(joinShipDate) !== 1 ? "s" : ""} onboard from {format(parseISO(joinShipDate), "d MMM yyyy")} — counting starts now
                  </span>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setIsJoinShipOpen(false)}>Cancel</Button>
                <Button
                  disabled={!joinShipVessel || !joinShipDate || joinShipSubmitting}
                  className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0"
                  onClick={async () => {
                    if (!joinShipVessel || !joinShipDate) return;
                    setJoinShipSubmitting(true);
                    try {
                      // userId is set server-side from req.user.id and excluded from client payloads
                      const payload: InsertSeaTimeClient = {
                        vesselId: joinShipVessel.id,
                        startDate: joinShipDate,
                        endDate: null,
                        days: calcElapsedDays(joinShipDate),
                        seaDayType: "onboard_service_day",
                        source: "manual",
                        position: "Deckhand",
                        deckRole: true,
                        engineeringRole: false,
                        watchkeepingDeck: false,
                        watchkeepingEngineering: false,
                      };
                      await createEntry.mutateAsync(payload);
                      setIsJoinShipOpen(false);
                      setJoinShipVessel(null);
                    } catch {
                      // error toast handled by hook
                    } finally {
                      setJoinShipSubmitting(false);
                    }
                  }}
                >
                  {joinShipSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <LogIn className="h-4 w-4 mr-2" />}
                  Confirm Join
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* ── Disembark Warning Modal ── */}
        <AlertDialog open={!!disembarkEntry} onOpenChange={(open) => { if (!open) setDisembarkEntry(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <LogOut className="h-5 w-5 text-amber-600" />
                Disembark from vessel?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-relaxed">
                Only confirm disembark if you have left this vessel permanently. Do not disembark if you are only on leave, rotation, or temporarily away from the vessel. Disembarking will stop automatic onboard day counting from the selected date.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-3 px-1 pb-2">
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Disembark Date</Label>
                <Input
                  type="date"
                  value={disembarkDate}
                  max={new Date().toISOString().split("T")[0]}
                  min={disembarkEntry?.startDate}
                  onChange={(e) => setDisembarkDate(e.target.value)}
                />
              </div>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={disembarkSubmitting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={disembarkSubmitting || !disembarkDate}
                className="bg-amber-600 hover:bg-amber-700 text-white focus:ring-amber-600"
                onClick={async (e) => {
                  e.preventDefault();
                  if (!disembarkEntry || !disembarkDate) return;
                  setDisembarkSubmitting(true);
                  try {
                    const startD = parseISO(disembarkEntry.startDate);
                    const endD = parseISO(disembarkDate);
                    const days = Math.max(1, differenceInDays(endD, startD) + 1);
                    await updateEntry.mutateAsync({ id: disembarkEntry.id, data: { endDate: disembarkDate, days } });
                    setDisembarkEntry(null);
                  } catch {
                    // error toast handled by hook
                  } finally {
                    setDisembarkSubmitting(false);
                  }
                }}
              >
                {disembarkSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Confirm Disembark
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {vesselGroups.length === 0 && (
          <div className="text-center py-20 border-2 border-dashed rounded-2xl bg-muted/20">
            <Ship className="h-16 w-16 text-muted-foreground mx-auto mb-4 opacity-20" />
            <h3 className="text-xl font-bold text-foreground">Your logbook is empty</h3>
            <p className="text-muted-foreground max-w-sm mx-auto mt-2">
              Start by adding your current vessel or previous yacht service to begin tracking your career sea time.
            </p>
            <Button 
              className="mt-6 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20" 
              data-testid="button-add-first-vessel"
              onClick={() => user ? setIsVesselDialogOpen(true) : setIsPricingDialogOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Your First Vessel
            </Button>
          </div>
        )}

        {(!countriesSeas || (countriesSeas.countries.length === 0 && countriesSeas.seas.length === 0)) ? (
          <Card className="mt-6 border-blue-500/25">
            <CardContent className="py-10 text-center text-muted-foreground">
              <Globe className="h-8 w-8 mx-auto mb-2 opacity-20" />
              <p className="text-sm font-medium">No AIS data yet</p>
              <p className="text-xs mt-1">Ingest AIS tracks for your vessels to see countries &amp; seas visited</p>
            </CardContent>
          </Card>
        ) : (
          <Card className="mt-6 border-blue-500/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="h-4 w-4" />
                Countries &amp; Seas
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {countriesSeas && countriesSeas.countries.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Top Countries Visited</p>
                  {countriesSeas.countries.map((c, i) => {
                    const max = countriesSeas.countries[0]?.count || 1;
                    const colors = ["bg-blue-500", "bg-cyan-500", "bg-teal-500", "bg-indigo-500", "bg-violet-500"];
                    return (
                      <div key={i} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{c.name}</span>
                          <span className="text-muted-foreground">{c.count} port call{c.count !== 1 ? "s" : ""}</span>
                        </div>
                        <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${colors[i % colors.length]}`}
                            style={{ width: `${(c.count / max) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {countriesSeas && countriesSeas.seas.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Seas &amp; Oceans Sailed</p>
                  {countriesSeas.seas.map((s, i) => {
                    const max = countriesSeas.seas[0]?.count || 1;
                    const colors = ["bg-blue-500", "bg-teal-500", "bg-cyan-500", "bg-indigo-500", "bg-green-500"];
                    return (
                      <div key={i} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{s.name}</span>
                          <span className="text-muted-foreground">{s.count} voyage{s.count !== 1 ? "s" : ""}</span>
                        </div>
                        <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${colors[i % colors.length]}`}
                            style={{ width: `${(s.count / max) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <AISAutoImport
        open={isAISAutoImportOpen && hasAisImport}
        onOpenChange={(open) => {
          setIsAISAutoImportOpen(open);
          if (!open) {
            setAisAutoImportVessel(null);
            setAisAutoImportDateRange(null);
          }
        }}
        vessels={vesselGroups.map(g => g.vessel)}
        initialVessel={aisAutoImportVessel}
        initialDateRange={aisAutoImportDateRange}
      />
    </div>
  );
}

function StatTile({ icon: Icon, label, value, textValue, color, bg }: { icon: any, label: string, value: number, textValue?: string, color: string, bg: string }) {
  return (
    <div className={`p-2 sm:p-3 rounded-xl border border-blue-500/25 bg-card flex flex-col items-center text-center gap-0.5 sm:gap-1 shadow-sm`}>
      <div className={`p-1.5 sm:p-2 rounded-lg ${bg} ${color}`}>
        <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
      </div>
      <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-tighter text-muted-foreground">{label}</p>
      <p className="text-sm sm:text-base font-black leading-none">{textValue ?? value}</p>
    </div>
  );
}
