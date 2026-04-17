import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { FeatureGate } from "@/components/FeatureGate";
import { hasFeatureAccessForUser } from "@shared/subscriptions";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Ship,
  Anchor,
  Wrench,
  Layers,
  Clock,
  MapPin,
  User,
  Calendar,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  Wand2,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  FileText,
} from "lucide-react";

interface Vessel {
  id: number;
  name: string;
  imo?: string;
  flag?: string;
  vesselType?: string;
  grossTonnage?: number;
}

interface SeaTimeEntry {
  vesselId: number;
  startDate: string;
  endDate: string | null;
}

type ServiceType = "normal" | "watchkeeping" | "yard" | "mixed";

interface FormState {
  vesselId: string;
  vesselName: string;
  imoNumber: string;
  officialNumber: string;
  flag: string;
  vesselType: string;
  grossTonnage: string;
  dateOfBirth: string;
  dischargeBookNumber: string;
  serviceStartDate: string;
  serviceEndDate: string;
  areaOfOperation: string;
  areaFreeText: string;
  watchkeepingInCharge: boolean;
  watchkeepingHoursPerDay: string;
  voyageType: string;
  watchkeeperSeniority: string;
  watchkeepingRanges: { from: string; to: string }[];
  yardDays: string;
  refitPeriodFrom: string;
  refitPeriodTo: string;
  yardWorkChips: string[];
  yardNotes: string;
  yardNarrative: string;
  maintenanceYesNo: "yes" | "no";
  leaveGranted: boolean;
  leaveRanges: { from: string; to: string }[];
  signatoryRole: string;
  signatoryName: string;
  signatoryEmail: string;
  companyName: string;
  companyAddress: string;
  companyContact: string;
  mixedWatchkeepingExpanded: boolean;
  mixedYardExpanded: boolean;
}

const AREA_CHIPS = ["Worldwide", "Mediterranean", "Atlantic", "Caribbean"];

const YARD_WORK_CHIPS = [
  "10-year survey",
  "Full respray",
  "Painting prep",
  "Sanding",
  "Masking",
  "Deck maintenance",
  "Safety checks",
  "Equipment checks",
  "Tender maintenance",
  "Washdown locker repairs",
  "Contractor support",
  "Stores and spares handling",
  "Exterior upkeep",
  "Cleaning and upkeep",
];

function calcOnboardDays(start: string, end: string): number | null {
  if (!start || !end) return null;
  const s = new Date(start);
  const e = new Date(end);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return null;
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff : null;
}

function generateYardNarrative(chips: string[], extra: string): string {
  if (chips.length === 0 && !extra.trim()) return "";
  const main = chips.length > 0
    ? `During the yard/refit period, crew duties included ${chips.join(", ")}.`
    : "During the yard/refit period, crew undertook various maintenance and refit tasks.";
  const additional = extra.trim() ? ` ${extra.trim()}` : "";
  return main + additional;
}

function makeFormal(text: string): string {
  let t = text;
  t = t.replace(/\bcan't\b/gi, "cannot");
  t = t.replace(/\bwon't\b/gi, "will not");
  t = t.replace(/\bdon't\b/gi, "do not");
  t = t.replace(/\bdoesn't\b/gi, "does not");
  t = t.replace(/\bdidn't\b/gi, "did not");
  t = t.replace(/\bisn't\b/gi, "is not");
  t = t.replace(/\baren't\b/gi, "are not");
  t = t.replace(/\bwasn't\b/gi, "was not");
  t = t.replace(/\bweren't\b/gi, "were not");
  t = t.replace(/\bhasn't\b/gi, "has not");
  t = t.replace(/\bhaven't\b/gi, "have not");
  t = t.replace(/\bhadn't\b/gi, "had not");
  t = t.replace(/\bit's\b/gi, "it is");
  t = t.replace(/\bI'm\b/g, "I am");
  t = t.replace(/\bwe're\b/gi, "we are");
  t = t.replace(/\bthey're\b/gi, "they are");
  t = t.replace(/\bDuring the yard\/refit period, crew duties included\b/gi,
    "Work undertaken included");
  t = t.replace(/\bcrew undertook\b/gi, "Crew undertook");
  t = t.replace(/\bincluded\b/g, "encompassed");
  return t;
}

type Readiness = "not-ready" | "almost-ready" | "ready";

export default function SeaServiceCreate() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [serviceType, setServiceType] = useState<ServiceType>("normal");
  const [form, setForm] = useState<FormState>({
    vesselId: "",
    vesselName: "",
    imoNumber: "",
    officialNumber: "",
    flag: "",
    vesselType: "",
    grossTonnage: "",
    dateOfBirth: "",
    dischargeBookNumber: "",
    serviceStartDate: "",
    serviceEndDate: "",
    areaOfOperation: "",
    areaFreeText: "",
    watchkeepingInCharge: false,
    watchkeepingHoursPerDay: "",
    voyageType: "",
    watchkeeperSeniority: "",
    watchkeepingRanges: [{ from: "", to: "" }],
    yardDays: "",
    refitPeriodFrom: "",
    refitPeriodTo: "",
    yardWorkChips: [],
    yardNotes: "",
    yardNarrative: "",
    maintenanceYesNo: "no",
    leaveGranted: false,
    leaveRanges: [{ from: "", to: "" }],
    signatoryRole: "master",
    signatoryName: "",
    signatoryEmail: "",
    companyName: "",
    companyAddress: "",
    companyContact: "",
    mixedWatchkeepingExpanded: false,
    mixedYardExpanded: false,
  });

  const { data: vessels = [] } = useQuery<Vessel[]>({
    queryKey: ["/api/vessels/recent"],
    queryFn: async () => {
      const res = await fetch("/api/vessels/recent?limit=20");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const { data: seaTimeEntries = [] } = useQuery<SeaTimeEntry[]>({
    queryKey: ["/api/sea-time"],
    queryFn: async () => {
      const res = await fetch("/api/sea-time");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  useEffect(() => {
    const dob = (user as { dob?: string })?.dob;
    if (dob) {
      setForm(prev => prev.dateOfBirth ? prev : { ...prev, dateOfBirth: dob });
    }
  }, [user]);

  useEffect(() => {
    if (vessels.length === 1) {
      setForm(prev => prev.vesselId ? prev : { ...prev, ...vesselFieldsFrom(vessels[0]) });
    }
  }, [vessels]);

  useEffect(() => {
    if (!form.vesselId || !seaTimeEntries.length) return;
    setForm(prev => {
      if (prev.serviceStartDate && prev.serviceEndDate) return prev;
      const { serviceStartDate, serviceEndDate } = dateRangeForVessel(Number(prev.vesselId));
      if (!serviceStartDate && !serviceEndDate) return prev;
      return {
        ...prev,
        serviceStartDate: prev.serviceStartDate || serviceStartDate,
        serviceEndDate: prev.serviceEndDate || serviceEndDate,
      };
    });
  }, [seaTimeEntries, form.vesselId]);

  const createMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch("/api/sea-service-documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to create document");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sea-service-documents"] });
      toast({ title: "Document created", description: "Your sea service document has been saved." });
      setLocation("/sea-service-documents");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create document. Please try again.", variant: "destructive" });
    },
  });

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  function dateRangeForVessel(vesselId: number): { serviceStartDate: string; serviceEndDate: string } {
    const entries = seaTimeEntries.filter(e => e.vesselId === vesselId);
    if (!entries.length) return { serviceStartDate: "", serviceEndDate: "" };
    const starts = entries.map(e => e.startDate).filter(Boolean).sort();
    const ends = entries.map(e => e.endDate ?? e.startDate).filter(Boolean).sort();
    return {
      serviceStartDate: starts[0] ?? "",
      serviceEndDate: ends[ends.length - 1] ?? "",
    };
  }

  function normalizeVesselType(raw: string | null | undefined): string {
    if (!raw) return "";
    const lower = raw.toLowerCase();
    if (lower.includes("sail")) return "Sailing Yacht";
    if (
      lower.includes("motor yacht") ||
      lower.includes("pleasure") ||
      lower.includes("motor") ||
      lower.includes("yacht")
    ) return "Motor Yacht";
    return "";
  }

  function vesselFieldsFrom(v: Vessel): Partial<FormState> {
    return {
      vesselId: String(v.id),
      vesselName: v.name,
      imoNumber: v.imo ?? "",
      flag: v.flag ?? "",
      vesselType: normalizeVesselType(v.vesselType),
      grossTonnage: v.grossTonnage ? String(v.grossTonnage) : "",
      ...dateRangeForVessel(v.id),
    };
  }

  function handleVesselSelect(vesselId: string) {
    if (vesselId === "manual") {
      setField("vesselId", "");
      return;
    }
    const v = vessels.find(v => String(v.id) === vesselId);
    if (v) {
      setForm(prev => ({ ...prev, ...vesselFieldsFrom(v) }));
    }
  }

  function toggleAreaChip(chip: string) {
    const current = form.areaOfOperation ? form.areaOfOperation.split(",").map(s => s.trim()).filter(Boolean) : [];
    const exists = current.includes(chip);
    const next = exists ? current.filter(c => c !== chip) : [...current, chip];
    setField("areaOfOperation", next.join(", "));
  }

  function toggleYardChip(chip: string) {
    const current = form.yardWorkChips;
    const exists = current.includes(chip);
    const next = exists ? current.filter(c => c !== chip) : [...current, chip];
    const narrative = generateYardNarrative(next, form.yardNotes);
    setForm(prev => ({ ...prev, yardWorkChips: next, yardNarrative: narrative }));
  }

  function updateYardNotes(notes: string) {
    const narrative = generateYardNarrative(form.yardWorkChips, notes);
    setForm(prev => ({ ...prev, yardNotes: notes, yardNarrative: narrative }));
  }

  function handleMakeFormal() {
    setField("yardNarrative", makeFormal(form.yardNarrative));
  }

  const onboardDays = useMemo(
    () => calcOnboardDays(form.serviceStartDate, form.serviceEndDate),
    [form.serviceStartDate, form.serviceEndDate]
  );

  const readiness: Readiness = useMemo(() => {
    const coreOk = !!(form.vesselName && form.serviceStartDate && form.serviceEndDate);
    if (!coreOk) return "not-ready";

    const selectedAreas = form.areaOfOperation ? form.areaOfOperation.split(",").map(s => s.trim()).filter(Boolean) : [];
    const hasArea = selectedAreas.length > 0 || !!form.areaFreeText.trim();

    if (serviceType === "normal") {
      return hasArea ? "ready" : "almost-ready";
    }
    if (serviceType === "watchkeeping") {
      const watchOk = !!(form.watchkeepingHoursPerDay && form.voyageType && form.watchkeeperSeniority);
      return watchOk ? "ready" : "almost-ready";
    }
    if (serviceType === "yard") {
      const yardOk = !!(form.yardDays && form.yardWorkChips.length > 0);
      return yardOk ? "ready" : "almost-ready";
    }
    if (serviceType === "mixed") {
      const watchOk = !!(form.watchkeepingHoursPerDay && form.voyageType && form.watchkeeperSeniority);
      const yardOk = !!(form.yardDays && form.yardWorkChips.length > 0);
      return watchOk && yardOk ? "ready" : "almost-ready";
    }
    return "not-ready";
  }, [form, serviceType]);

  const readinessBadge = {
    "not-ready": { label: "Not ready", className: "bg-red-500/15 text-red-400 border-red-500/30" },
    "almost-ready": { label: "Almost ready", className: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
    "ready": { label: "Ready to generate", className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  }[readiness];

  const summaryRows = useMemo(() => {
    const rows: { label: string; value: string; warn?: boolean }[] = [];
    rows.push({ label: "Vessel", value: form.vesselName || "—", warn: !form.vesselName });
    rows.push({ label: "Start date", value: form.serviceStartDate || "—", warn: !form.serviceStartDate });
    rows.push({ label: "End date", value: form.serviceEndDate || "—", warn: !form.serviceEndDate });
    if (onboardDays !== null) {
      rows.push({ label: "Onboard days", value: String(onboardDays) });
    }
    rows.push({ label: "Service type", value: { normal: "Normal", watchkeeping: "Watchkeeping", yard: "Yard / Refit", mixed: "Mixed" }[serviceType] });
    if (serviceType === "normal" || serviceType === "mixed") {
      const selectedAreas = form.areaOfOperation ? form.areaOfOperation.split(",").map(s => s.trim()).filter(Boolean) : [];
      const areaDisplay = [...selectedAreas, ...(form.areaFreeText.trim() ? [form.areaFreeText.trim()] : [])];
      rows.push({ label: "Area of operation", value: areaDisplay.join(", ") || "—", warn: areaDisplay.length === 0 });
    }
    if (serviceType === "watchkeeping" || serviceType === "mixed") {
      rows.push({ label: "Watch hours/day", value: form.watchkeepingHoursPerDay ? `${form.watchkeepingHoursPerDay}h` : "—", warn: !form.watchkeepingHoursPerDay });
      rows.push({ label: "Voyage type", value: form.voyageType || "—", warn: !form.voyageType });
      rows.push({ label: "Watchkeeper role", value: form.watchkeeperSeniority || "—", warn: !form.watchkeeperSeniority });
    }
    if (serviceType === "yard" || serviceType === "mixed") {
      rows.push({ label: "Yard days", value: form.yardDays || "—", warn: !form.yardDays });
      rows.push({ label: "Work undertaken", value: form.yardWorkChips.length > 0 ? `${form.yardWorkChips.length} items selected` : "—", warn: form.yardWorkChips.length === 0 });
    }
    rows.push({ label: "Signatory", value: form.signatoryName || "—", warn: !form.signatoryName });
    return rows;
  }, [form, serviceType, onboardDays]);

  function buildPayload(status: "draft") {
    const selectedAreas = form.areaOfOperation ? form.areaOfOperation.split(",").map(s => s.trim()).filter(Boolean) : [];
    const areaParts = [...selectedAreas];
    if (form.areaFreeText.trim()) areaParts.push(form.areaFreeText.trim());
    const isWatchkeeping = serviceType === "watchkeeping" || serviceType === "mixed";
    const isYard = serviceType === "yard" || serviceType === "mixed";
    return {
      documentType: "mca",
      status,
      vesselId: form.vesselId ? Number(form.vesselId) : undefined,
      vesselName: form.vesselName || undefined,
      imoNumber: form.imoNumber || undefined,
      officialNumber: form.officialNumber || undefined,
      flag: form.flag || undefined,
      vesselType: form.vesselType || undefined,
      grossTonnage: form.grossTonnage ? Number(form.grossTonnage) : undefined,
      dischargeBookNumber: form.dischargeBookNumber || undefined,
      serviceStartDate: form.serviceStartDate || undefined,
      serviceEndDate: form.serviceEndDate || undefined,
      onboardServiceDays: onboardDays ?? undefined,
      watchkeepingConfirmed: isWatchkeeping,
      areaOfOperation: areaParts.join(", ") || undefined,
      watchkeepingHoursPerDay: isWatchkeeping && form.watchkeepingHoursPerDay
        ? Number(form.watchkeepingHoursPerDay) : undefined,
      voyageType: isWatchkeeping ? form.voyageType || undefined : undefined,
      watchkeeperSeniority: isWatchkeeping ? form.watchkeeperSeniority || undefined : undefined,
      doubledWatchPeriods: isWatchkeeping ? (() => {
        const filled = form.watchkeepingRanges.filter(r => r.from || r.to);
        if (!filled.length) return undefined;
        return filled.map(r => r.from && r.to ? `${r.from} – ${r.to}` : r.from || r.to).join(", ");
      })() : undefined,
      yardDays: isYard && form.yardDays ? Number(form.yardDays) : undefined,
      refitPeriodFrom: isYard ? form.refitPeriodFrom || undefined : undefined,
      refitPeriodTo: isYard ? form.refitPeriodTo || undefined : undefined,
      notes: isYard ? form.yardNarrative || undefined : undefined,
      leaveOfAbsenceDays: form.leaveGranted ? (() => {
        const days = form.leaveRanges.reduce((total, r) => {
          if (!r.from || !r.to) return total;
          const ms = new Date(r.to).getTime() - new Date(r.from).getTime();
          return total + Math.max(0, Math.round(ms / 86400000) + 1);
        }, 0);
        return days > 0 ? days : undefined;
      })() : undefined,
      leaveDates: form.leaveGranted ? (() => {
        const filled = form.leaveRanges.filter(r => r.from || r.to);
        if (!filled.length) return undefined;
        return filled.map(r => r.from && r.to ? `${r.from} – ${r.to}` : r.from || r.to).join(", ");
      })() : undefined,
      maintenanceYesNo: form.maintenanceYesNo.toUpperCase(),
      crewFullName: (user as { fullName?: string })?.fullName || undefined,
      dateOfBirth: form.dateOfBirth || (user as { dob?: string })?.dob || undefined,
      actualSeaDays: onboardDays != null
        ? Math.max(0, onboardDays - (isYard ? (Number(form.yardDays) || 0) : 0))
        : undefined,
      signatoryName: form.signatoryName || undefined,
      companyContact: form.signatoryEmail || form.companyContact || undefined,
      companyName: form.companyName || undefined,
      companyAddress: form.companyAddress || undefined,
    };
  }

  function handleSaveDraft() {
    createMutation.mutate(buildPayload("draft"));
  }

  function handleGenerate() {
    createMutation.mutate(buildPayload("draft"));
  }

  const selectedAreaChips = form.areaOfOperation
    ? form.areaOfOperation.split(",").map(s => s.trim()).filter(Boolean)
    : [];

  if (!hasFeatureAccessForUser(user, "sea_service_docs")) {
    return <FeatureGate feature="sea_service_docs" />;
  }

  return (
    <div className="min-h-screen pb-32">
      <div className="max-w-xl mx-auto px-4 py-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setLocation("/sea-service-documents")}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <Badge variant="outline" className={`text-xs ${readinessBadge.className}`}>
            {readiness === "ready" && <CheckCircle className="w-3 h-3 mr-1" />}
            {readiness === "almost-ready" && <AlertTriangle className="w-3 h-3 mr-1" />}
            {readiness === "not-ready" && <AlertCircle className="w-3 h-3 mr-1" />}
            {readinessBadge.label}
          </Badge>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <FileText className="w-6 h-6 text-blue-400" />
            New Sea Service Document
          </h1>
          <p className="text-sm text-muted-foreground mt-1">MCA Appendix 1B — fill in the details below</p>
        </div>

        {/* Core details card */}
        <Card className="border-border/50">
          <CardContent className="p-5 space-y-4">
            <h2 className="font-semibold text-foreground text-sm uppercase tracking-wide text-muted-foreground">Core Details</h2>

            {/* Vessel */}
            <div className="space-y-1.5">
              <Label className="text-sm">Vessel</Label>
              {vessels.length > 0 && (
                <Select onValueChange={handleVesselSelect}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select from your sea log…" />
                  </SelectTrigger>
                  <SelectContent>
                    {vessels.map(v => (
                      <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>
                    ))}
                    <SelectItem value="manual">Enter manually…</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {!form.vesselId && (
                <Input
                  placeholder="Vessel name"
                  value={form.vesselName}
                  onChange={e => setField("vesselName", e.target.value)}
                />
              )}
            </div>

            {/* Vessel Type & Gross Tonnage */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-sm">Type of vessel</Label>
                <Select
                  value={form.vesselType}
                  onValueChange={v => setField("vesselType", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Motor Yacht">Motor Yacht</SelectItem>
                    <SelectItem value="Sailing Yacht">Sailing Yacht</SelectItem>
                    <SelectItem value="Motor Vessel">Motor Vessel</SelectItem>
                    <SelectItem value="Sailing Vessel">Sailing Vessel</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">Gross tonnage (GT)</Label>
                <Input
                  type="number"
                  min="0"
                  placeholder="e.g. 499"
                  value={form.grossTonnage}
                  onChange={e => setField("grossTonnage", e.target.value)}
                />
              </div>
            </div>

            {/* Discharge Book & Official Number */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-sm">Discharge Book / Seafarer ID</Label>
                <Input
                  placeholder="e.g. R123456"
                  value={form.dischargeBookNumber}
                  onChange={e => setField("dischargeBookNumber", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">Official / Reg. Number</Label>
                <Input
                  placeholder="e.g. 8001234"
                  value={form.officialNumber}
                  onChange={e => setField("officialNumber", e.target.value)}
                />
              </div>
            </div>

            {/* Date of Birth */}
            <div className="space-y-1.5">
              <Label className="text-sm">Date of birth</Label>
              <Input
                type="date"
                value={form.dateOfBirth}
                onChange={e => setField("dateOfBirth", e.target.value)}
              />
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-sm">Start date</Label>
                <Input
                  type="date"
                  value={form.serviceStartDate}
                  onChange={e => setField("serviceStartDate", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">End date</Label>
                <Input
                  type="date"
                  value={form.serviceEndDate}
                  onChange={e => setField("serviceEndDate", e.target.value)}
                />
              </div>
            </div>

            {/* Onboard days pill */}
            {onboardDays !== null && (
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-sm text-muted-foreground">Onboard days:</span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 text-xs font-medium border border-blue-500/30">
                  {onboardDays} days
                </span>
              </div>
            )}

            {/* Service type selector */}
            <div className="space-y-2">
              <Label className="text-sm">Service type</Label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { type: "normal" as ServiceType, icon: Anchor, label: "Normal" },
                    { type: "watchkeeping" as ServiceType, icon: Clock, label: "Watchkeeping" },
                    { type: "yard" as ServiceType, icon: Wrench, label: "Yard / Refit" },
                    { type: "mixed" as ServiceType, icon: Layers, label: "Mixed" },
                  ] as const
                ).map(({ type, icon: Icon, label }) => (
                  <button
                    key={type}
                    onClick={() => setServiceType(type)}
                    className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all text-sm font-medium ${
                      serviceType === type
                        ? "border-blue-500 bg-blue-500/10 text-blue-400"
                        : "border-border/50 bg-card text-muted-foreground hover:border-border hover:text-foreground"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Maintenance yes/no */}
            <div className="space-y-1.5">
              <Label className="text-sm">Carried out routine maintenance?</Label>
              <div className="flex gap-2">
                {(["yes", "no"] as const).map(val => (
                  <button
                    key={val}
                    onClick={() => setField("maintenanceYesNo", val)}
                    className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-all ${
                      form.maintenanceYesNo === val
                        ? val === "yes"
                          ? "border-blue-500 bg-blue-500/10 text-blue-400"
                          : "border-muted-foreground/40 bg-muted/30 text-foreground"
                        : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
                    }`}
                  >
                    {val === "yes" ? "Yes" : "No"}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Area of Operation — always visible */}
        <Card className="border-border/50 animate-in fade-in-0 slide-in-from-top-2 duration-200">
          <CardContent className="p-5 space-y-4">
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              Area of Operation
            </h2>
            <div className="flex flex-wrap gap-2">
              {AREA_CHIPS.map(chip => (
                <button
                  key={chip}
                  onClick={() => toggleAreaChip(chip)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium border-2 transition-all ${
                    selectedAreaChips.includes(chip)
                      ? "border-blue-500 bg-blue-500/15 text-blue-400"
                      : "border-border/50 text-muted-foreground hover:border-border"
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm text-muted-foreground">Additional details (optional)</Label>
              <Input
                placeholder="e.g. North Sea, Caribbean passages…"
                value={form.areaFreeText}
                onChange={e => setField("areaFreeText", e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Conditional service-type card */}

        {serviceType === "watchkeeping" && (
          <Card className="border-border/50 animate-in fade-in-0 slide-in-from-top-2 duration-200">
            <CardContent className="p-5 space-y-4">
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Watchkeeping Details
              </h2>

              <div className="space-y-1.5">
                <Label className="text-sm">Hours per 24h</Label>
                <Input
                  type="number"
                  min="1"
                  max="24"
                  placeholder="e.g. 8"
                  value={form.watchkeepingHoursPerDay}
                  onChange={e => setField("watchkeepingHoursPerDay", e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm">Voyage type</Label>
                <Select value={form.voyageType} onValueChange={v => setField("voyageType", v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select voyage type…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Unlimited">Unlimited</SelectItem>
                    <SelectItem value="Near Coastal">Near Coastal</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm">Watchkeeper role</Label>
                <Select value={form.watchkeeperSeniority} onValueChange={v => setField("watchkeeperSeniority", v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sole">Sole watchkeeper</SelectItem>
                    <SelectItem value="Senior">Senior watchkeeper</SelectItem>
                    <SelectItem value="Junior">Junior watchkeeper</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-sm">Watchkeeping dates <span className="text-muted-foreground font-normal">(optional)</span></Label>
                {form.watchkeepingRanges.map((range, idx) => (
                  <div key={idx} className="grid grid-cols-2 gap-2 items-end">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">From</Label>
                      <Input
                        type="date"
                        value={range.from}
                        onChange={e => {
                          const updated = form.watchkeepingRanges.map((r, i) => i === idx ? { ...r, from: e.target.value } : r);
                          setField("watchkeepingRanges", updated);
                        }}
                      />
                    </div>
                    <div className="flex gap-2 items-end">
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs text-muted-foreground">To</Label>
                        <Input
                          type="date"
                          value={range.to}
                          onChange={e => {
                            const updated = form.watchkeepingRanges.map((r, i) => i === idx ? { ...r, to: e.target.value } : r);
                            setField("watchkeepingRanges", updated);
                          }}
                        />
                      </div>
                      {form.watchkeepingRanges.length > 1 && (
                        <button
                          onClick={() => setField("watchkeepingRanges", form.watchkeepingRanges.filter((_, i) => i !== idx))}
                          className="mb-0.5 p-2 text-muted-foreground hover:text-red-400 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                <button
                  onClick={() => setField("watchkeepingRanges", [...form.watchkeepingRanges, { from: "", to: "" }])}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add another period
                </button>
                <p className="text-xs text-muted-foreground">Date range(s) when watchkeeping duties were performed</p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setField("watchkeepingInCharge", !form.watchkeepingInCharge)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    form.watchkeepingInCharge ? "bg-blue-500" : "bg-muted"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      form.watchkeepingInCharge ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
                <Label className="text-sm cursor-pointer" onClick={() => setField("watchkeepingInCharge", !form.watchkeepingInCharge)}>
                  Officer in charge of watch
                </Label>
              </div>
            </CardContent>
          </Card>
        )}

        {serviceType === "yard" && (
          <Card className="border-border/50 animate-in fade-in-0 slide-in-from-top-2 duration-200">
            <CardContent className="p-5 space-y-4">
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Wrench className="w-4 h-4" />
                Yard / Refit Details
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-sm">Refit start date</Label>
                  <Input
                    type="date"
                    value={form.refitPeriodFrom}
                    onChange={e => setField("refitPeriodFrom", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm">Refit end date</Label>
                  <Input
                    type="date"
                    value={form.refitPeriodTo}
                    onChange={e => setField("refitPeriodTo", e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm">Number of yard days</Label>
                <Input
                  type="number"
                  min="1"
                  placeholder="e.g. 30"
                  value={form.yardDays}
                  onChange={e => {
                    setField("yardDays", e.target.value);
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm">Work undertaken</Label>
                <div className="flex flex-wrap gap-2">
                  {YARD_WORK_CHIPS.map(chip => (
                    <button
                      key={chip}
                      onClick={() => toggleYardChip(chip)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border-2 transition-all ${
                        form.yardWorkChips.includes(chip)
                          ? "border-blue-500 bg-blue-500/15 text-blue-400"
                          : "border-border/50 text-muted-foreground hover:border-border"
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm text-muted-foreground">Anything else? (optional)</Label>
                <Input
                  placeholder="Additional details…"
                  value={form.yardNotes}
                  onChange={e => updateYardNotes(e.target.value)}
                />
              </div>

              {form.yardNarrative && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">Auto-generated wording</Label>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleMakeFormal}
                      className="text-xs h-7 gap-1.5"
                    >
                      <Wand2 className="w-3 h-3" />
                      Make more formal
                    </Button>
                  </div>
                  <Textarea
                    value={form.yardNarrative}
                    onChange={e => setField("yardNarrative", e.target.value)}
                    rows={4}
                    className="text-sm"
                  />
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {serviceType === "mixed" && (
          <Card className="border-border/50 animate-in fade-in-0 slide-in-from-top-2 duration-200">
            <CardContent className="p-5 space-y-3">
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Layers className="w-4 h-4" />
                Mixed Service Details
              </h2>

              {/* Watchkeeping accordion */}
              <div className="border border-border/50 rounded-xl overflow-hidden">
                <button
                  onClick={() => setField("mixedWatchkeepingExpanded", !form.mixedWatchkeepingExpanded)}
                  className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/30 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    Watchkeeping summary
                  </span>
                  {form.mixedWatchkeepingExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {form.mixedWatchkeepingExpanded && (
                  <div className="px-4 pb-4 space-y-3 border-t border-border/50 pt-3">
                    <div className="space-y-1.5">
                      <Label className="text-sm">Hours per 24h</Label>
                      <Input
                        type="number"
                        min="1"
                        max="24"
                        placeholder="e.g. 8"
                        value={form.watchkeepingHoursPerDay}
                        onChange={e => setField("watchkeepingHoursPerDay", e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-sm">Voyage type</Label>
                      <Select value={form.voyageType} onValueChange={v => setField("voyageType", v)}>
                        <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Unlimited">Unlimited</SelectItem>
                          <SelectItem value="Near Coastal">Near Coastal</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-sm">Watchkeeper role</Label>
                      <Select value={form.watchkeeperSeniority} onValueChange={v => setField("watchkeeperSeniority", v)}>
                        <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Sole">Sole</SelectItem>
                          <SelectItem value="Senior">Senior</SelectItem>
                          <SelectItem value="Junior">Junior</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">Watchkeeping dates <span className="text-muted-foreground font-normal">(optional)</span></Label>
                      {form.watchkeepingRanges.map((range, idx) => (
                        <div key={idx} className="grid grid-cols-2 gap-2 items-end">
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">From</Label>
                            <Input
                              type="date"
                              value={range.from}
                              onChange={e => {
                                const updated = form.watchkeepingRanges.map((r, i) => i === idx ? { ...r, from: e.target.value } : r);
                                setField("watchkeepingRanges", updated);
                              }}
                            />
                          </div>
                          <div className="flex gap-2 items-end">
                            <div className="flex-1 space-y-1">
                              <Label className="text-xs text-muted-foreground">To</Label>
                              <Input
                                type="date"
                                value={range.to}
                                onChange={e => {
                                  const updated = form.watchkeepingRanges.map((r, i) => i === idx ? { ...r, to: e.target.value } : r);
                                  setField("watchkeepingRanges", updated);
                                }}
                              />
                            </div>
                            {form.watchkeepingRanges.length > 1 && (
                              <button
                                onClick={() => setField("watchkeepingRanges", form.watchkeepingRanges.filter((_, i) => i !== idx))}
                                className="mb-0.5 p-2 text-muted-foreground hover:text-red-400 transition-colors"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                      <button
                        onClick={() => setField("watchkeepingRanges", [...form.watchkeepingRanges, { from: "", to: "" }])}
                        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add another period
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Yard/Refit accordion */}
              <div className="border border-border/50 rounded-xl overflow-hidden">
                <button
                  onClick={() => setField("mixedYardExpanded", !form.mixedYardExpanded)}
                  className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/30 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-muted-foreground" />
                    Yard / Refit summary
                  </span>
                  {form.mixedYardExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {form.mixedYardExpanded && (
                  <div className="px-4 pb-4 space-y-3 border-t border-border/50 pt-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-sm">Refit start</Label>
                        <Input type="date" value={form.refitPeriodFrom} onChange={e => setField("refitPeriodFrom", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">Refit end</Label>
                        <Input type="date" value={form.refitPeriodTo} onChange={e => setField("refitPeriodTo", e.target.value)} />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-sm">Yard days</Label>
                      <Input
                        type="number"
                        min="1"
                        placeholder="e.g. 30"
                        value={form.yardDays}
                        onChange={e => setField("yardDays", e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">Work undertaken</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {YARD_WORK_CHIPS.map(chip => (
                          <button
                            key={chip}
                            onClick={() => toggleYardChip(chip)}
                            className={`px-2.5 py-1 rounded-full text-xs font-medium border-2 transition-all ${
                              form.yardWorkChips.includes(chip)
                                ? "border-blue-500 bg-blue-500/15 text-blue-400"
                                : "border-border/50 text-muted-foreground hover:border-border"
                            }`}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-sm text-muted-foreground">Additional notes (optional)</Label>
                      <Input
                        placeholder="Additional details…"
                        value={form.yardNotes}
                        onChange={e => updateYardNotes(e.target.value)}
                      />
                    </div>
                    {form.yardNarrative && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-sm">Auto-generated wording</Label>
                          <Button variant="outline" size="sm" onClick={handleMakeFormal} className="text-xs h-7 gap-1.5">
                            <Wand2 className="w-3 h-3" />
                            Make formal
                          </Button>
                        </div>
                        <Textarea
                          value={form.yardNarrative}
                          onChange={e => setField("yardNarrative", e.target.value)}
                          rows={3}
                          className="text-sm"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Leave / Absence card */}
        <Card className="border-border/50">
          <CardContent className="p-5 space-y-4">
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Leave / Absence <span className="font-normal normal-case text-xs ml-1">(optional)</span>
            </h2>

            {/* Was leave granted? */}
            <div className="space-y-1.5">
              <Label className="text-sm">Was leave of absence granted?</Label>
              <div className="flex gap-2">
                <button
                  onClick={() => setField("leaveGranted", true)}
                  className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-all ${
                    form.leaveGranted
                      ? "border-blue-500 bg-blue-500/10 text-blue-400"
                      : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
                  }`}
                >
                  Yes
                </button>
                <button
                  onClick={() => setField("leaveGranted", false)}
                  className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-all ${
                    !form.leaveGranted
                      ? "border-muted-foreground/40 bg-muted/30 text-foreground"
                      : "border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
                  }`}
                >
                  No
                </button>
              </div>
            </div>

            {/* Date ranges — only shown when leave was granted */}
            {form.leaveGranted && (
              <>
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Leave periods</Label>
                  {(() => {
                    const days = form.leaveRanges.reduce((total, r) => {
                      if (!r.from || !r.to) return total;
                      const ms = new Date(r.to).getTime() - new Date(r.from).getTime();
                      return total + Math.max(0, Math.round(ms / 86400000) + 1);
                    }, 0);
                    return days > 0 ? (
                      <span className="text-xs font-medium text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">
                        {days} day{days !== 1 ? "s" : ""}
                      </span>
                    ) : null;
                  })()}
                </div>

                <div className="space-y-2">
                  {form.leaveRanges.map((range, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-2 items-end">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">From</Label>
                        <Input
                          type="date"
                          value={range.from}
                          onChange={e => {
                            const updated = form.leaveRanges.map((r, i) => i === idx ? { ...r, from: e.target.value } : r);
                            setField("leaveRanges", updated);
                          }}
                        />
                      </div>
                      <div className="flex gap-2 items-end">
                        <div className="flex-1 space-y-1">
                          <Label className="text-xs text-muted-foreground">To</Label>
                          <Input
                            type="date"
                            value={range.to}
                            onChange={e => {
                              const updated = form.leaveRanges.map((r, i) => i === idx ? { ...r, to: e.target.value } : r);
                              setField("leaveRanges", updated);
                            }}
                          />
                        </div>
                        {form.leaveRanges.length > 1 && (
                          <button
                            onClick={() => setField("leaveRanges", form.leaveRanges.filter((_, i) => i !== idx))}
                            className="mb-0.5 p-2 text-muted-foreground hover:text-red-400 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => setField("leaveRanges", [...form.leaveRanges, { from: "", to: "" }])}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add another period
                </button>
              </>
            )}
          </CardContent>
        </Card>

        {/* Signatory card */}
        <Card className="border-border/50">
          <CardContent className="p-5 space-y-4">
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
              <User className="w-4 h-4" />
              Signatory
            </h2>

            <div className="space-y-2">
              <Label className="text-sm">Who will sign?</Label>
              <div className="flex rounded-lg border border-border/50 overflow-hidden">
                {(["master", "company"] as const).map((role, i) => (
                  <button
                    key={role}
                    onClick={() => setField("signatoryRole", role)}
                    className={`flex-1 py-2 text-xs font-medium transition-all ${
                      i > 0 ? "border-l border-border/50" : ""
                    } ${
                      form.signatoryRole === role
                        ? "bg-blue-500/15 text-blue-400"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {role === "master" ? "Master" : "Company"}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm">Full name</Label>
              <Input
                placeholder="Signatory full name"
                value={form.signatoryName}
                onChange={e => setField("signatoryName", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm">Email (optional)</Label>
              <Input
                type="email"
                placeholder="signatory@example.com"
                value={form.signatoryEmail}
                onChange={e => setField("signatoryEmail", e.target.value)}
              />
            </div>

            <div className="space-y-3 pt-1">
              <div className="space-y-1.5">
                <Label className="text-sm">Company name</Label>
                <Input placeholder="Company name" value={form.companyName} onChange={e => setField("companyName", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">Company address</Label>
                <Input placeholder="Company address" value={form.companyAddress} onChange={e => setField("companyAddress", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">Company telephone</Label>
                <Input placeholder="Phone number" value={form.companyContact} onChange={e => setField("companyContact", e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Live summary card */}
        <Card className="border-border/50">
          <CardContent className="p-5 space-y-3">
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Summary</h2>
            <div className="space-y-2">
              {summaryRows.map(row => (
                <div key={row.label} className="flex items-start justify-between gap-3 text-sm">
                  <span className="text-muted-foreground shrink-0">{row.label}</span>
                  <span className={`text-right ${row.warn ? "text-amber-400" : "text-foreground"}`}>
                    {row.warn && <AlertTriangle className="inline w-3 h-3 mr-1 mb-0.5" />}
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Spacer for sticky bar */}
        <div className="h-4" />
      </div>

      {/* Sticky action bar */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur border-t border-border/50 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="max-w-xl mx-auto flex gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={handleSaveDraft}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? "Saving…" : "Save Draft"}
          </Button>
          <Button
            className="flex-1 bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-semibold disabled:opacity-50"
            onClick={handleGenerate}
            disabled={readiness !== "ready" || createMutation.isPending}
          >
            {createMutation.isPending ? "Generating…" : "Generate MCA Draft"}
          </Button>
        </div>
      </div>
    </div>
  );
}
