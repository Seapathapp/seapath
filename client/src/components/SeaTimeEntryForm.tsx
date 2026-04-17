import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePickerInput } from "@/components/ui/date-picker-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VesselSearch } from "@/components/VesselSearch";
import { useCreateSeaTime, useCreateContractWithLeave } from "@/hooks/use-sea-time";
import { type Vessel, type InsertSeaTime, VESSEL_POSITIONS } from "@shared/schema";
import { differenceInDays, parseISO, format, addMonths, subMonths, isFuture, isToday } from "date-fns";
import { Loader2, Plus, X, CalendarMinus, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, LayoutList, CalendarDays, Ship, Wrench, Anchor, Calendar } from "lucide-react";

const OPERATIONAL_STATUS_OPTIONS = [
  { value: "operational", label: "Operational", icon: Ship },
  { value: "yard", label: "Yard / Refit", icon: Wrench },
  { value: "laid_up", label: "Laid Up", icon: Anchor },
  { value: "on_leave", label: "On Leave", icon: Calendar },
];

interface SeaTimeEntryFormProps {
  selectedVessel?: any;
  prefilledDate?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
  showVesselSearch?: boolean;
  isEditing?: boolean;
  existingServiceType?: string;
}

interface LeavePeriod {
  id: string;
  startDate: string;
  endDate: string;
}

interface ServiceBlock {
  id: string;
  serviceType: string;
  startDate: string;
  endDate: string;
}

type SeaTimePayload = Omit<InsertSeaTime, "userId"> & {
  vesselName?: string | null;
  vesselImo?: string | null;
  vesselFlag?: string | null;
  vesselType?: string | null;
  vesselLength?: number | null;
};

const SERVICE_TYPE_OPTIONS: {
  value: string;
  label: string;
  shortLabel: string;
  color: string;
  bgColor: string;
  paintBg: string;
  paintText: string;
}[] = [
  {
    value: "onboard_service_day",
    label: "Onboard Service Day",
    shortLabel: "Onboard",
    color: "text-cyan-600",
    bgColor: "bg-cyan-50 dark:bg-cyan-950/30 border-cyan-300 dark:border-cyan-700",
    paintBg: "bg-cyan-400 dark:bg-cyan-500",
    paintText: "text-white",
  },
  {
    value: "actual_sea_day",
    label: "Actual Sea Day",
    shortLabel: "Sea Day",
    color: "text-blue-600",
    bgColor: "bg-blue-50 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700",
    paintBg: "bg-blue-500 dark:bg-blue-600",
    paintText: "text-white",
  },
  {
    value: "yard_day",
    label: "Yard / Refit Day",
    shortLabel: "Yard",
    color: "text-orange-600",
    bgColor: "bg-orange-50 dark:bg-orange-950/30 border-orange-300 dark:border-orange-700",
    paintBg: "bg-orange-400 dark:bg-orange-500",
    paintText: "text-white",
  },
  {
    value: "standby_day",
    label: "Standby Day",
    shortLabel: "Standby",
    color: "text-amber-600",
    bgColor: "bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700",
    paintBg: "bg-amber-400 dark:bg-amber-500",
    paintText: "text-white",
  },
  {
    value: "anchor_day",
    label: "Anchor Day",
    shortLabel: "Anchor",
    color: "text-teal-600",
    bgColor: "bg-teal-50 dark:bg-teal-950/30 border-teal-300 dark:border-teal-700",
    paintBg: "bg-teal-400 dark:bg-teal-500",
    paintText: "text-white",
  },
  {
    value: "bridge_watchkeeping_day",
    label: "Bridge Watchkeeping Day",
    shortLabel: "Watch",
    color: "text-indigo-600",
    bgColor: "bg-indigo-50 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-700",
    paintBg: "bg-indigo-500 dark:bg-indigo-600",
    paintText: "text-white",
  },
  {
    value: "non_qualifying_day",
    label: "Non-Qualifying Day",
    shortLabel: "Non-Qual",
    color: "text-gray-500",
    bgColor: "bg-gray-50 dark:bg-gray-900/30 border-gray-300 dark:border-gray-600",
    paintBg: "bg-gray-400 dark:bg-gray-500",
    paintText: "text-white",
  },
  {
    value: "on_leave",
    label: "On Leave",
    shortLabel: "Leave",
    color: "text-rose-500",
    bgColor: "bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700",
    paintBg: "bg-rose-400 dark:bg-rose-500",
    paintText: "text-white",
  },
];

function deriveOperationalStatus(serviceType: string): string {
  if (serviceType === "yard_day") return "yard";
  if (serviceType === "on_leave") return "on_leave";
  if (serviceType === "non_qualifying_day") return "laid_up";
  return "operational";
}

function formatDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function getCalendarCells(month: Date): Array<Date | null> {
  const year = month.getFullYear();
  const m = month.getMonth();
  const firstDay = new Date(year, m, 1);
  const lastDay = new Date(year, m + 1, 0);
  const startDow = (firstDay.getDay() + 6) % 7;
  const cells: Array<Date | null> = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) cells.push(new Date(year, m, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function groupConsecutiveDays(
  painted: Record<string, string>
): Array<{ startDate: string; endDate: string; days: number; seaDayType: string }> {
  const dates = Object.keys(painted).sort();
  if (dates.length === 0) return [];

  const groups: Array<{ startDate: string; endDate: string; days: number; seaDayType: string }> = [];
  let groupStart = dates[0];
  let groupType = painted[dates[0]];
  let prev = dates[0];

  for (let i = 1; i < dates.length; i++) {
    const curr = dates[i];
    const currType = painted[curr];
    const diff = differenceInDays(parseISO(curr), parseISO(prev));

    if (currType === groupType && diff === 1) {
      prev = curr;
    } else {
      const groupDays = differenceInDays(parseISO(prev), parseISO(groupStart)) + 1;
      groups.push({ startDate: groupStart, endDate: prev, days: groupDays, seaDayType: groupType });
      groupStart = curr;
      groupType = currType;
      prev = curr;
    }
  }
  const groupDays = differenceInDays(parseISO(prev), parseISO(groupStart)) + 1;
  groups.push({ startDate: groupStart, endDate: prev, days: groupDays, seaDayType: groupType });
  return groups;
}

const DAYS_OF_WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function SeaTimeEntryForm({
  selectedVessel,
  prefilledDate,
  onSuccess,
  onCancel,
  showVesselSearch = false,
  isEditing = false,
  existingServiceType,
}: SeaTimeEntryFormProps) {
  const createSeaTime = useCreateSeaTime();
  const createContractWithLeave = useCreateContractWithLeave();

  const [vessel, setVessel] = useState<Vessel | null>(selectedVessel || null);
  const [changingVessel, setChangingVessel] = useState(false);
  const [entryMode, setEntryMode] = useState<"manual" | "ais">("manual");
  const [manualSubMode, setManualSubMode] = useState<"form" | "calendar">("form");

  const todayStr = new Date().toISOString().split("T")[0];
  const firstBlockId = crypto.randomUUID();
  const [serviceBlocks, setServiceBlocks] = useState<ServiceBlock[]>([{
    id: firstBlockId,
    serviceType: existingServiceType || (isEditing ? "onboard_service_day" : ""),
    startDate: prefilledDate || todayStr,
    endDate: "",
  }]);
  const [activeBlockId, setActiveBlockId] = useState<string>(firstBlockId);

  const addBlock = () => {
    const newId = crypto.randomUUID();
    setServiceBlocks(prev => [...prev, {
      id: newId,
      serviceType: "",
      startDate: prev[prev.length - 1]?.endDate || prev[prev.length - 1]?.startDate || todayStr,
      endDate: "",
    }]);
    setActiveBlockId(newId);
  };
  const removeBlock = (id: string) => {
    setServiceBlocks(prev => {
      if (prev.length <= 1) return prev;
      const next = prev.filter(b => b.id !== id);
      if (activeBlockId === id) setActiveBlockId(next[next.length - 1].id);
      return next;
    });
  };
  const updateBlock = (id: string, field: keyof Omit<ServiceBlock, "id">, value: string) =>
    setServiceBlocks(prev => prev.map(b => b.id === id ? { ...b, [field]: value } : b));

  const [operationalStatusOverride, setOperationalStatusOverride] = useState<string | null>(null);
  const [position, setPosition] = useState<string>("Deckhand");

  const [distanceNm, setDistanceNm] = useState("");
  const [movementHours, setMovementHours] = useState<string>("");
  const [atAnchor, setAtAnchor] = useState(false);
  const [deckRole, setDeckRole] = useState(true);
  const [engineeringRole, setEngineeringRole] = useState(false);
  const [watchkeepingDeck, setWatchkeepingDeck] = useState(false);
  const [watchkeepingEngineering, setWatchkeepingEngineering] = useState(false);
  const [notes, setNotes] = useState<string>("");
  const [leavePeriods, setLeavePeriods] = useState<LeavePeriod[]>([]);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [paintedDays, setPaintedDays] = useState<Record<string, string>>({});
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [activeBrush, setActiveBrush] = useState("actual_sea_day");
  const isPaintingRef = useRef(false);
  const [calendarSubmitting, setCalendarSubmitting] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);


  useEffect(() => {
    const handleMouseUp = () => { isPaintingRef.current = false; };
    const handleTouchEnd = () => { isPaintingRef.current = false; };
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("touchend", handleTouchEnd);
    return () => {
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, []);

  const paintDay = useCallback((dateKey: string) => {
    setPaintedDays(prev => {
      if (prev[dateKey] === activeBrush) {
        const next = { ...prev };
        delete next[dateKey];
        return next;
      }
      return { ...prev, [dateKey]: activeBrush };
    });
  }, [activeBrush]);

  const paintDayForce = useCallback((dateKey: string) => {
    setPaintedDays(prev => ({ ...prev, [dateKey]: activeBrush }));
  }, [activeBrush]);

  const handleDayCellMouseDown = useCallback((dateKey: string) => {
    isPaintingRef.current = true;
    paintDay(dateKey);
  }, [paintDay]);

  const handleDayCellMouseEnter = useCallback((dateKey: string) => {
    if (isPaintingRef.current) paintDayForce(dateKey);
  }, [paintDayForce]);

  const handleDayCellTouchStart = useCallback((dateKey: string, e: React.TouchEvent) => {
    e.preventDefault();
    isPaintingRef.current = true;
    paintDay(dateKey);
  }, [paintDay]);

  const handleGridTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isPaintingRef.current) return;
    e.preventDefault();
    const touch = e.changedTouches[0];
    if (!touch) return;
    let el = document.elementFromPoint(touch.clientX, touch.clientY) as HTMLElement | null;
    while (el) {
      const dateKey = el.dataset?.date;
      if (dateKey) {
        const cellDate = parseISO(dateKey);
        if (!isFuture(cellDate) || isToday(cellDate)) {
          paintDayForce(dateKey);
        }
        return;
      }
      el = el.parentElement;
    }
  }, [paintDayForce]);

  const calendarCells = useMemo(() => getCalendarCells(calendarMonth), [calendarMonth]);

  const paintSummary = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.values(paintedDays).forEach(t => { counts[t] = (counts[t] || 0) + 1; });
    return counts;
  }, [paintedDays]);

  const paintSummaryText = useMemo(() => {
    const parts = SERVICE_TYPE_OPTIONS
      .filter(o => paintSummary[o.value])
      .map(o => `${paintSummary[o.value]} ${o.shortLabel}`);
    return parts.join(" · ") || "No days selected";
  }, [paintSummary]);

  const primaryBlock = serviceBlocks[0];
  const hasVessel = !!(vessel || selectedVessel);
  const showLeaveSection =
    serviceBlocks.length === 1 &&
    !!primaryBlock.serviceType &&
    !!primaryBlock.startDate &&
    !!primaryBlock.endDate &&
    differenceInDays(parseISO(primaryBlock.endDate), parseISO(primaryBlock.startDate)) >= 0 &&
    hasVessel && !isEditing && primaryBlock.serviceType !== "on_leave";

  const leaveSummary = useMemo(() => {
    const startDate = primaryBlock.startDate;
    const endDate = primaryBlock.endDate;
    if (!startDate || !endDate) return null;
    const totalDays = differenceInDays(parseISO(endDate), parseISO(startDate)) + 1;
    if (totalDays <= 0) return null;

    let totalLeaveDays = 0;
    const validPeriods: { start: string; end: string; days: number; error?: string }[] = [];

    for (let idx = 0; idx < leavePeriods.length; idx++) {
      const lp = leavePeriods[idx];
      if (!lp.startDate || !lp.endDate) {
        validPeriods.push({ start: lp.startDate, end: lp.endDate, days: 0 });
        continue;
      }
      const lpDays = differenceInDays(parseISO(lp.endDate), parseISO(lp.startDate)) + 1;
      if (lpDays <= 0) {
        validPeriods.push({ start: lp.startDate, end: lp.endDate, days: 0, error: "End date must be after start date" });
        continue;
      }

      const lpStart = parseISO(lp.startDate);
      const lpEnd = parseISO(lp.endDate);
      const contractStart = parseISO(startDate);
      const contractEnd = parseISO(endDate);

      if (lpStart < contractStart || lpEnd > contractEnd) {
        validPeriods.push({ start: lp.startDate, end: lp.endDate, days: lpDays, error: "Falls outside contract dates" });
        continue;
      }

      let overlapFound = false;
      for (let j = 0; j < leavePeriods.length; j++) {
        if (j === idx) continue;
        const other = leavePeriods[j];
        if (!other.startDate || !other.endDate) continue;
        const otherStart = parseISO(other.startDate);
        const otherEnd = parseISO(other.endDate);
        if (lpStart <= otherEnd && otherStart <= lpEnd) {
          overlapFound = true;
          break;
        }
      }

      if (overlapFound) {
        validPeriods.push({ start: lp.startDate, end: lp.endDate, days: lpDays, error: "Overlaps with another leave period" });
        continue;
      }

      totalLeaveDays += lpDays;
      validPeriods.push({ start: lp.startDate, end: lp.endDate, days: lpDays });
    }

    return {
      totalDays,
      leaveDays: totalLeaveDays,
      qualifyingDays: totalDays - totalLeaveDays,
      periods: validPeriods,
    };
  }, [serviceBlocks, leavePeriods]);

  const addLeavePeriod = () => {
    setLeavePeriods(prev => [...prev, { id: crypto.randomUUID(), startDate: "", endDate: "" }]);
  };

  const removeLeavePeriod = (id: string) => {
    setLeavePeriods(prev => prev.filter(lp => lp.id !== id));
  };

  const updateLeavePeriod = (id: string, field: "startDate" | "endDate", value: string) => {
    setLeavePeriods(prev => prev.map(lp => lp.id === id ? { ...lp, [field]: value } : lp));
  };

  const hasLeaveErrors = leaveSummary?.periods.some(p => p.error) || false;
  const hasIncompletePeriods = leavePeriods.some(lp => !lp.startDate || !lp.endDate);
  const isPending = createSeaTime.isPending || createContractWithLeave.isPending;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const vesselId = vessel?.id || selectedVessel?.id;
    if (!vesselId) return;

    const vesselData = vessel || selectedVessel;
    const isAIS = entryMode === "ais";

    if (isAIS) {
      const pb = primaryBlock;
      const pbDays = pb.endDate
        ? Math.max(1, differenceInDays(parseISO(pb.endDate), parseISO(pb.startDate)) + 1)
        : 1;
      const baseData = {
        vesselId,
        vesselName: vesselData?.name,
        vesselImo: vesselData?.imo,
        vesselFlag: vesselData?.flag,
        vesselType: (vesselData as any)?.type || (vesselData as any)?.vesselType,
        vesselLength: (vesselData as any)?.length || (vesselData as any)?.vesselLength,
        startDate: pb.startDate,
        endDate: pb.endDate || null,
        days: pbDays,
        seaDayType: null,
        source: "ais_live",
        position,
        distanceNm: null,
        movementHours: null,
        atAnchor: false,
        deckRole,
        engineeringRole,
        watchkeepingDeck: false,
        watchkeepingEngineering: false,
        operationalStatus: null,
        notes: notes || null,
      };
      createSeaTime.mutate(baseData as any, { onSuccess: () => onSuccess?.() });
      return;
    }

    const validBlocks = serviceBlocks.filter(b => b.serviceType && b.startDate);
    if (validBlocks.length === 0) return;

    if (validBlocks.length === 1) {
      const block = validBlocks[0];
      const blockDays = block.endDate
        ? Math.max(1, differenceInDays(parseISO(block.endDate), parseISO(block.startDate)) + 1)
        : Math.max(1, differenceInDays(new Date(), parseISO(block.startDate)) + 1);
      const baseData = {
        vesselId,
        vesselName: vesselData?.name,
        vesselImo: vesselData?.imo,
        vesselFlag: vesselData?.flag,
        vesselType: (vesselData as any)?.type || (vesselData as any)?.vesselType,
        vesselLength: (vesselData as any)?.length || (vesselData as any)?.vesselLength,
        startDate: block.startDate,
        endDate: block.endDate || null,
        days: blockDays,
        seaDayType: block.serviceType,
        source: "manual",
        position,
        distanceNm: distanceNm ? parseFloat(distanceNm) : null,
        movementHours: movementHours ? parseFloat(movementHours) : null,
        atAnchor,
        deckRole,
        engineeringRole,
        watchkeepingDeck,
        watchkeepingEngineering,
        operationalStatus: operationalStatusOverride ?? deriveOperationalStatus(block.serviceType),
        notes: notes || null,
      };
      const completeLeavePeriods = leavePeriods.filter(lp => lp.startDate && lp.endDate);
      if (completeLeavePeriods.length > 0 && !hasLeaveErrors) {
        createContractWithLeave.mutate(
          { ...baseData, leavePeriods: completeLeavePeriods.map(lp => ({ startDate: lp.startDate, endDate: lp.endDate })) } as any,
          { onSuccess: () => onSuccess?.() }
        );
      } else {
        createSeaTime.mutate(baseData as any, { onSuccess: () => onSuccess?.() });
      }
      return;
    }

    (async () => {
      try {
        for (const block of validBlocks) {
          const blockDays = block.endDate
            ? Math.max(1, differenceInDays(parseISO(block.endDate), parseISO(block.startDate)) + 1)
            : Math.max(1, differenceInDays(new Date(), parseISO(block.startDate)) + 1);
          await createSeaTime.mutateAsync({
            vesselId,
            vesselName: vesselData?.name,
            vesselImo: vesselData?.imo,
            vesselFlag: vesselData?.flag,
            vesselType: (vesselData as any)?.type || (vesselData as any)?.vesselType,
            vesselLength: (vesselData as any)?.length || (vesselData as any)?.vesselLength,
            startDate: block.startDate,
            endDate: block.endDate || null,
            days: blockDays,
            seaDayType: block.serviceType,
            source: "manual",
            position,
            distanceNm: distanceNm ? parseFloat(distanceNm) : null,
            movementHours: movementHours ? parseFloat(movementHours) : null,
            atAnchor,
            deckRole,
            engineeringRole,
            watchkeepingDeck,
            watchkeepingEngineering,
            operationalStatus: operationalStatusOverride ?? deriveOperationalStatus(block.serviceType),
            notes: notes || null,
          } as any);
        }
        onSuccess?.();
      } catch (err) {
        console.error("Failed to save one or more service blocks:", err);
      }
    })();
  };

  const handleCalendarSubmit = async () => {
    const vesselId = vessel?.id || selectedVessel?.id;
    if (!vesselId || Object.keys(paintedDays).length === 0) return;

    const v = (vessel || selectedVessel) as Vessel & { type?: string; length?: number };
    const groups = groupConsecutiveDays(paintedDays);
    setCalendarSubmitting(true);
    setCalendarError(null);

    try {
      for (const group of groups) {
        const payload: SeaTimePayload = {
          vesselId,
          vesselName: v.name ?? null,
          vesselImo: v.imo ?? null,
          vesselFlag: typeof v.flag === "string" ? v.flag : null,
          vesselType: v.type ?? v.vesselType ?? null,
          vesselLength: v.length ?? v.vesselLength ?? null,
          startDate: group.startDate,
          endDate: group.endDate,
          days: group.days,
          seaDayType: group.seaDayType,
          source: "manual",
          position,
          distanceNm: null,
          met4hrThreshold: null,
          operationalStatus: operationalStatusOverride ?? deriveOperationalStatus(group.seaDayType),
          deckRole,
          engineeringRole,
          watchkeepingDeck,
          watchkeepingEngineering,
          atAnchor: group.seaDayType === "anchor_day" ? true : atAnchor,
          notes: null,
        };
        await createSeaTime.mutateAsync(payload as InsertSeaTime);
      }
      onSuccess?.();
    } catch (err) {
      setCalendarError(err instanceof Error ? err.message : "Failed to save one or more entries");
    } finally {
      setCalendarSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={entryMode === "manual" && manualSubMode === "calendar" ? (e) => { e.preventDefault(); handleCalendarSubmit(); } : handleFormSubmit}
      className="space-y-5"
    >
      {showVesselSearch && !vessel && (
        <div className="space-y-2">
          <Label>Vessel</Label>
          <VesselSearch onSelect={(v) => setVessel(v)} />
        </div>
      )}

      {showVesselSearch && vessel && (
        <div className="space-y-2">
          <Label>Vessel</Label>
          <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
            <div>
              <p className="font-medium">{vessel.name}</p>
              <p className="text-xs text-muted-foreground">
                {(typeof vessel.flag === "string" ? vessel.flag : null) || "Unknown flag"} {vessel.imo ? `• IMO: ${vessel.imo}` : ""}
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setVessel(null)}>Change</Button>
          </div>
        </div>
      )}

      {!showVesselSearch && vessel && !changingVessel && (
        <div className="space-y-2">
          <Label>Vessel</Label>
          <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
            <div>
              <p className="font-medium">{vessel.name}</p>
              <p className="text-xs text-muted-foreground">
                {(typeof vessel.flag === "string" ? vessel.flag : null) || "Unknown flag"} {vessel.imo ? `• IMO: ${vessel.imo}` : ""}
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setChangingVessel(true)}>Change</Button>
          </div>
        </div>
      )}

      {!showVesselSearch && changingVessel && (
        <div className="space-y-2">
          <Label>Vessel</Label>
          <VesselSearch onSelect={(v) => { setVessel(v); setChangingVessel(false); }} />
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="position">Position on Vessel</Label>
        <Select value={position} onValueChange={setPosition}>
          <SelectTrigger id="position">
            <SelectValue placeholder="Select position" />
          </SelectTrigger>
          <SelectContent>
            {VESSEL_POSITIONS.map((pos) => (
              <SelectItem key={pos} value={pos}>{pos}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Entry Method</Label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={`p-3 rounded-lg border text-sm font-medium text-center transition-colors ${
              entryMode === "manual"
                ? "border-primary bg-primary/10 text-primary"
                : "border-muted-foreground/20 text-muted-foreground hover:bg-muted/50"
            }`}
            onClick={() => setEntryMode("manual")}
          >
            Manual Entry
          </button>
          <button
            type="button"
            className={`p-3 rounded-lg border text-sm font-medium text-center transition-colors ${
              entryMode === "ais"
                ? "border-primary bg-primary/10 text-primary"
                : "border-muted-foreground/20 text-muted-foreground hover:bg-muted/50"
            }`}
            onClick={() => setEntryMode("ais")}
          >
            Automatic via AIS
          </button>
        </div>
        {entryMode === "ais" && (
          <p className="text-xs text-muted-foreground">
            AIS will classify days automatically using movement hours. You can override any classification after import.
          </p>
        )}
      </div>

      {entryMode === "ais" && !isEditing ? (
        <>
          <div className="rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-800 p-4 space-y-2">
            <p className="text-sm font-medium text-blue-700 dark:text-blue-400">AIS Auto-Classification</p>
            <p className="text-xs text-blue-600 dark:text-blue-400">
              Service type, distance, movement hours, and operational status will be automatically determined from AIS track data for this vessel and date range.
            </p>
          </div>
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="aisStartDate">Start Date</Label>
                <DatePickerInput
                  id="aisStartDate"
                  value={primaryBlock.startDate}
                  onChange={(v) => updateBlock(primaryBlock.id, "startDate", v)}
                  max={new Date().toISOString().split("T")[0]}
                  placeholder="Pick start date"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="aisEndDate">End Date <span className="text-muted-foreground font-normal">(optional)</span></Label>
                  <button
                    type="button"
                    onClick={() => updateBlock(primaryBlock.id, "endDate", new Date().toISOString().split("T")[0])}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary transition-all"
                  >
                    Today
                  </button>
                </div>
                <DatePickerInput
                  id="aisEndDate"
                  value={primaryBlock.endDate}
                  onChange={(v) => updateBlock(primaryBlock.id, "endDate", v)}
                  min={primaryBlock.startDate || undefined}
                  max={new Date().toISOString().split("T")[0]}
                  placeholder="Pick end date"
                  showCurrentButton
                />
              </div>
            </div>
            {primaryBlock.startDate && primaryBlock.endDate && (() => {
              const d = differenceInDays(parseISO(primaryBlock.endDate), parseISO(primaryBlock.startDate)) + 1;
              return d > 0 ? (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20">
                  <span className="text-sm font-bold text-primary">{d}</span>
                  <span className="text-sm text-muted-foreground">day{d !== 1 ? "s" : ""} calculated</span>
                </div>
              ) : null;
            })()}
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-colors ${
                manualSubMode === "form"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-muted-foreground/20 text-muted-foreground hover:bg-muted/50"
              }`}
              onClick={() => setManualSubMode("form")}
            >
              <LayoutList className="h-3.5 w-3.5" />
              Form Entry
            </button>
            <button
              type="button"
              className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-medium transition-colors ${
                manualSubMode === "calendar"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-muted-foreground/20 text-muted-foreground hover:bg-muted/50"
              }`}
              onClick={() => setManualSubMode("calendar")}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Calendar
            </button>
          </div>

          {manualSubMode === "form" ? (
            <div className="space-y-2">
              {serviceBlocks.map((block, idx) => {
                const isActive = block.id === activeBlockId;
                const blockDays = block.startDate && block.endDate
                  ? differenceInDays(parseISO(block.endDate), parseISO(block.startDate)) + 1
                  : null;
                const opt = SERVICE_TYPE_OPTIONS.find(o => o.value === block.serviceType);

                if (!isActive && serviceBlocks.length > 1) {
                  return (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => setActiveBlockId(block.id)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-muted-foreground/15 bg-muted/10 hover:bg-muted/20 transition-colors text-left"
                    >
                      {opt ? (
                        <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-semibold ${opt.paintBg} ${opt.paintText} shrink-0`}>
                          {opt.shortLabel}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground/60 italic">No type</span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {block.startDate
                          ? blockDays && blockDays > 0
                            ? `${format(parseISO(block.startDate), "d MMM")} → ${format(parseISO(block.endDate), "d MMM yyyy")}  ·  ${blockDays}d`
                            : format(parseISO(block.startDate), "d MMM yyyy")
                          : "No dates set"}
                      </span>
                      <span className="ml-auto text-[10px] text-muted-foreground/50 uppercase tracking-wide">Edit</span>
                    </button>
                  );
                }

                return (
                  <div key={block.id} className="rounded-xl border border-primary/20 bg-muted/10 p-3 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                        {serviceBlocks.length > 1 ? `Period ${idx + 1}` : "Service Period"}
                      </span>
                      {serviceBlocks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBlock(block.id)}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-red-500 transition-colors"
                        >
                          <X className="h-3 w-3" /> Remove
                        </button>
                      )}
                    </div>

                    <div>
                      <div className="flex flex-wrap gap-1.5">
                        {SERVICE_TYPE_OPTIONS.map(o => (
                          <button
                            key={o.value}
                            type="button"
                            onClick={() => updateBlock(block.id, "serviceType", o.value)}
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all flex-shrink-0 ${
                              block.serviceType === o.value
                                ? `${o.paintBg} ${o.paintText} ring-2 ring-offset-1 ring-current shadow-sm`
                                : `border border-muted-foreground/20 ${o.color} hover:bg-muted/50`
                            }`}
                          >
                            <span className={`inline-block w-2 h-2 rounded-full ${o.paintBg} shrink-0`} />
                            {o.shortLabel}
                          </button>
                        ))}
                      </div>
                      {!block.serviceType && (
                        <p className="text-[11px] text-muted-foreground mt-1.5 pl-0.5">Pick a service type above</p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">From</Label>
                        <DatePickerInput
                          value={block.startDate}
                          onChange={(v) => updateBlock(block.id, "startDate", v)}
                          max={new Date().toISOString().split("T")[0]}
                          placeholder="Start date"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          To <span className="text-muted-foreground/60 font-normal">(optional)</span>
                        </Label>
                        <DatePickerInput
                          value={block.endDate}
                          onChange={(v) => updateBlock(block.id, "endDate", v)}
                          min={block.startDate || undefined}
                          max={new Date().toISOString().split("T")[0]}
                          placeholder="End date"
                          showCurrentButton
                        />
                      </div>
                    </div>

                    {(() => {
                      const isCurrent = block.endDate === "" && !!block.startDate;
                      const displayDays = isCurrent
                        ? differenceInDays(new Date(), parseISO(block.startDate)) + 1
                        : blockDays;
                      if (displayDays !== null && displayDays > 0) {
                        return (
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-primary/5 border border-primary/20">
                            <span className="text-sm font-bold text-primary">{displayDays}</span>
                            <span className="text-xs text-muted-foreground">day{displayDays !== 1 ? "s" : ""}</span>
                            {isCurrent && <span className="text-xs text-green-600 dark:text-green-400 font-medium">to today</span>}
                            {opt && (
                              <span className={`text-xs ml-auto font-medium ${opt.color}`}>{opt.label}</span>
                            )}
                          </div>
                        );
                      }
                      if (!block.endDate && block.startDate) {
                        return <p className="text-[11px] text-muted-foreground pl-0.5">Single day — add an end date for a range</p>;
                      }
                      return null;
                    })()}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={addBlock}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-primary/30 text-sm text-primary/70 hover:bg-primary/5 hover:border-primary/50 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Add another service period
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-muted-foreground/15 bg-muted/10 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-muted-foreground/10">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(m => subMonths(m, 1))}
                    className="p-1 rounded hover:bg-muted/50 transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                  </button>
                  <span className="text-sm font-semibold">{format(calendarMonth, "MMMM yyyy")}</span>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(m => addMonths(m, 1))}
                    className="p-1 rounded hover:bg-muted/50 transition-colors"
                  >
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                </div>

                <div className="grid grid-cols-7 border-b border-muted-foreground/10">
                  {DAYS_OF_WEEK.map(d => (
                    <div key={d} className="text-center py-1.5 text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-wide">
                      {d}
                    </div>
                  ))}
                </div>

                <div
                  className="grid grid-cols-7 p-2 gap-1 select-none"
                  onMouseLeave={() => { isPaintingRef.current = false; }}
                  onTouchMove={handleGridTouchMove}
                >
                  {calendarCells.map((date, idx) => {
                    if (!date) {
                      return <div key={`empty-${idx}`} />;
                    }
                    const key = formatDateKey(date);
                    const paintedType = paintedDays[key];
                    const paintedOpt = paintedType ? SERVICE_TYPE_OPTIONS.find(o => o.value === paintedType) : null;
                    const future = isFuture(date) && !isToday(date);
                    const todayDate = isToday(date);

                    return (
                      <div
                        key={key}
                        data-date={key}
                        onMouseDown={() => !future && handleDayCellMouseDown(key)}
                        onMouseEnter={() => !future && handleDayCellMouseEnter(key)}
                        onTouchStart={(e) => !future && handleDayCellTouchStart(key, e)}
                        className={`
                          relative flex items-center justify-center rounded-md text-xs font-medium
                          aspect-square cursor-pointer transition-all duration-100
                          ${future ? "opacity-30 cursor-not-allowed" : "hover:ring-2 hover:ring-primary/40 active:scale-95"}
                          ${paintedOpt ? `${paintedOpt.paintBg} ${paintedOpt.paintText}` : "bg-muted/20 hover:bg-muted/50"}
                          ${todayDate && !paintedOpt ? "ring-2 ring-primary/60 text-primary font-bold" : ""}
                        `}
                      >
                        {date.getDate()}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">Active Brush</Label>
                <div className="flex flex-wrap gap-1.5">
                  {SERVICE_TYPE_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setActiveBrush(opt.value)}
                      className={`
                        flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all
                        ${activeBrush === opt.value
                          ? `${opt.paintBg} ${opt.paintText} ring-2 ring-offset-1 ring-current shadow-sm`
                          : `border border-muted-foreground/20 ${opt.color} hover:bg-muted/50`
                        }
                      `}
                    >
                      <span className={`inline-block w-2.5 h-2.5 rounded-full ${opt.paintBg}`} />
                      {opt.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="px-1 py-2 rounded-lg bg-muted/20 border border-muted-foreground/10">
                <p className="text-xs text-muted-foreground text-center">
                  {Object.keys(paintedDays).length === 0
                    ? "Tap or drag days on the calendar to paint them"
                    : paintSummaryText
                  }
                </p>
              </div>
            </div>
          )}

          {manualSubMode === "form" && showLeaveSection && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-800/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarMinus className="h-4 w-4 text-rose-500" />
                  <Label className="text-sm font-semibold">Leave During This Contract</Label>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addLeavePeriod} className="h-7 text-xs gap-1">
                  <Plus className="h-3 w-3" />
                  Add Leave
                </Button>
              </div>

              {leavePeriods.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No leave periods added. Click "Add Leave" if you took time off during this contract.
                </p>
              )}

              {leavePeriods.map((lp, idx) => {
                const periodInfo = leaveSummary?.periods[idx];
                return (
                  <div key={lp.id} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="grid grid-cols-2 gap-2 flex-1">
                        <DatePickerInput
                          value={lp.startDate}
                          onChange={(v) => updateLeavePeriod(lp.id, "startDate", v)}
                          min={primaryBlock.startDate || undefined}
                          max={primaryBlock.endDate || undefined}
                          placeholder="Leave start"
                        />
                        <DatePickerInput
                          value={lp.endDate}
                          onChange={(v) => updateLeavePeriod(lp.id, "endDate", v)}
                          min={lp.startDate || primaryBlock.startDate || undefined}
                          max={primaryBlock.endDate || undefined}
                          placeholder="Leave end"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeLeavePeriod(lp.id)}
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-rose-500"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    {periodInfo && !periodInfo.error && periodInfo.days > 0 && (
                      <p className="text-xs text-rose-500 pl-1">{periodInfo.days} day{periodInfo.days !== 1 ? "s" : ""} leave</p>
                    )}
                    {periodInfo?.error && (
                      <p className="text-xs text-red-600 pl-1">{periodInfo.error}</p>
                    )}
                  </div>
                );
              })}

              {leaveSummary && leavePeriods.length > 0 && (
                <div className="rounded-md bg-muted/40 p-3 space-y-1 border-t border-rose-200/50 dark:border-rose-800/30">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Total contract days</span>
                    <span className="font-medium">{leaveSummary.totalDays}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-rose-500">Leave days</span>
                    <span className="font-medium text-rose-500">-{leaveSummary.leaveDays}</span>
                  </div>
                  <div className="flex justify-between text-xs border-t pt-1 border-muted-foreground/20">
                    <span className="font-semibold">Qualifying days</span>
                    <span className="font-bold text-green-600">{leaveSummary.qualifyingDays}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="w-full flex items-center justify-between p-3 rounded-lg border border-dashed border-muted-foreground/30 text-sm text-muted-foreground hover:bg-muted/30 transition-colors"
          >
            <span className="font-medium">Advanced Options</span>
            {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showAdvanced && (
            <div className="space-y-4 pl-1 border-l-2 border-muted ml-1">

              {/* Operational Status override */}
              {manualSubMode === "form" && primaryBlock.serviceType && (
                <div className="pl-3 space-y-2">
                  <Label className="text-sm font-semibold">Operational Status</Label>
                  <p className="text-xs text-muted-foreground">
                    Auto: <span className="font-medium">{deriveOperationalStatus(primaryBlock.serviceType).replace(/_/g, " ")}</span>
                    {operationalStatusOverride && " → overridden below"}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {OPERATIONAL_STATUS_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const effectiveStatus = operationalStatusOverride ?? deriveOperationalStatus(primaryBlock.serviceType);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className={`flex items-center gap-2 p-2 rounded-lg border text-xs font-medium transition-colors ${
                            effectiveStatus === opt.value
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-muted-foreground/20 text-muted-foreground hover:bg-muted/50"
                          }`}
                          onClick={() => setOperationalStatusOverride(
                            operationalStatusOverride === opt.value ? null : opt.value
                          )}
                        >
                          <Icon className="h-3 w-3 shrink-0" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  {operationalStatusOverride && (
                    <button
                      type="button"
                      className="text-xs text-muted-foreground underline"
                      onClick={() => setOperationalStatusOverride(null)}
                    >
                      Reset to auto
                    </button>
                  )}
                </div>
              )}

              {/* Distance & Movement Hours */}
              {manualSubMode === "form" && (
                <div className="pl-3 space-y-2">
                  <Label className="text-sm font-semibold">Distance & Movement</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="distanceNm" className="text-xs text-muted-foreground">Distance (NM)</Label>
                      <Input
                        id="distanceNm"
                        type="number"
                        min={0}
                        step="0.1"
                        placeholder="e.g. 124.5"
                        value={distanceNm}
                        onChange={(e) => setDistanceNm(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="movementHours" className="text-xs text-muted-foreground">Movement Hours</Label>
                      <Input
                        id="movementHours"
                        type="number"
                        min={0}
                        max={24}
                        step="0.5"
                        placeholder="e.g. 6.5"
                        value={movementHours}
                        onChange={(e) => setMovementHours(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Role & Watchkeeping toggles */}
              {manualSubMode === "form" && (
                <div className="pl-3 space-y-3">
                  <Label className="text-sm font-semibold">Role & Watchkeeping</Label>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Deck Role</p>
                        <p className="text-xs text-muted-foreground">Acting in a deck department capacity</p>
                      </div>
                      <Switch checked={deckRole} onCheckedChange={setDeckRole} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Bridge Watchkeeping</p>
                        <p className="text-xs text-muted-foreground">Standing bridge watches (counts toward OOW service)</p>
                      </div>
                      <Switch checked={watchkeepingDeck} onCheckedChange={setWatchkeepingDeck} />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">At Anchor</p>
                        <p className="text-xs text-muted-foreground">Vessel was at anchor (not under way)</p>
                      </div>
                      <Switch checked={atAnchor} onCheckedChange={setAtAnchor} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {manualSubMode === "form" && entryMode !== "ais" && (
        <div className="space-y-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            rows={2}
            placeholder="Optional — voyage notes, ports visited, remarks…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="resize-none text-sm"
          />
        </div>
      )}

      {entryMode === "ais" && !isEditing ? (
        <div className="rounded-lg border p-3 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
          <p className="text-xs text-blue-600 dark:text-blue-400">
            Classification will be determined by AIS track analysis after saving.
          </p>
        </div>
      ) : manualSubMode === "form" && serviceBlocks.some(b => b.serviceType) ? (
        <div className="rounded-lg border p-3 bg-muted/10">
          <p className="text-xs text-muted-foreground">
            {serviceBlocks.filter(b => b.serviceType).length === 1 ? (
              <>Classification: <span className={`font-semibold ${SERVICE_TYPE_OPTIONS.find(o => o.value === primaryBlock.serviceType)?.color || ""}`}>
                {SERVICE_TYPE_OPTIONS.find(o => o.value === primaryBlock.serviceType)?.label || primaryBlock.serviceType}
              </span></>
            ) : (
              <>Logging {serviceBlocks.filter(b => b.serviceType).length} service periods: {serviceBlocks.filter(b => b.serviceType).map(b => SERVICE_TYPE_OPTIONS.find(o => o.value === b.serviceType)?.shortLabel).join(", ")}</>
            )}
          </p>
        </div>
      ) : null}

      {calendarError && entryMode === "manual" && manualSubMode === "calendar" && (
        <div className="rounded-lg border border-red-200 dark:border-red-800/50 bg-red-50 dark:bg-red-950/20 p-3">
          <p className="text-xs text-red-600 dark:text-red-400">{calendarError}</p>
        </div>
      )}

      <div className="flex gap-3 pt-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} className="flex-1">Back</Button>
        )}
        <Button
          type="submit"
          className="flex-1 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
          disabled={
            isPending ||
            calendarSubmitting ||
            (!vessel && !selectedVessel) ||
            (entryMode === "manual" && manualSubMode === "form" && !isEditing && serviceBlocks.every(b => !b.serviceType)) ||
            (entryMode === "manual" && manualSubMode === "calendar" && Object.keys(paintedDays).length === 0) ||
            (manualSubMode === "form" && (hasLeaveErrors || hasIncompletePeriods))
          }
        >
          {(isPending || calendarSubmitting) ? (
            <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>
          ) : manualSubMode === "calendar" ? (
            Object.keys(paintedDays).length === 0
              ? "Paint days to log"
              : `Log ${Object.keys(paintedDays).length} Day${Object.keys(paintedDays).length !== 1 ? "s" : ""}`
          ) : serviceBlocks.filter(b => b.serviceType).length > 1
            ? `Log ${serviceBlocks.filter(b => b.serviceType).length} Service Periods`
            : leavePeriods.length > 0 ? "Log Contract" : "Log Sea Time"}
        </Button>
      </div>
    </form>
  );
}
