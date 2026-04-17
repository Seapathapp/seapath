import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { motion, AnimatePresence } from "framer-motion";
import {
  Anchor, Target, CheckCircle2, Clock, Shield, AlertTriangle,
  BookOpen, Waves, Activity, Star, TrendingUp, ChevronDown, ChevronUp, Eye
} from "lucide-react";

interface AdditionalCourse {
  name: string;
  required: boolean;
  description: string;
  completed: boolean;
}

interface ComplianceSummary {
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
  onboardServiceDays: number;
  actualSeaDays: number;
  qualifyingSeaDays: number;
  bridgeWatchDays: number;
  engineeringSeaDays: number;
  engineeringWatchkeepingDaysCapped: number;
  anchorDaysRaw: number;
  yardDaysCounted: number;
  yardDaysCap: number;
  standbyDaysCounted: number;
  totalQualifyingSeaService: number;
  yachtServiceMonths: number;
  onboardServiceProgress: number;
  actualSeaDaysProgress: number;
  qualifyingSeaProgress: number;
  yachtServiceMonthsProgress: number;
  bridgeWatchProgress: number;
  engineeringSeaProgress: number;
  engineeringWatchkeepingProgress: number;
  edhTimeHeldDays: number;
  edhTimeHeldTarget: number;
  edhTimeHeldProgress: number;
  edhIssueDate: string | null;
  overallProgress: number;
  isEligible: boolean;
  recentServiceMonths: number;
  recentServiceMet: boolean;
  validatedSeaDays: number;
  manualSeaDays: number;
  certificatesUploaded: string[];
  certificatesMissing: string[];
  additionalCourses: AdditionalCourse[];
}

const TARGET_POSITION_TO_CERT: Record<string, string> = {
  "OOW Yacht (<3000GT)": "OOW_Yacht_3000",
  "Chief Mate (<3000GT)": "Chief_Mate_3000",
  "Master (<3000GT)": "Master_Yacht_3000",
  "Master (<500GT)": "Master_Yacht_500",
  "Deckhand": "NWR",
  "Yacht Rating": "Yacht_Rating",
};

interface MCAProgressHeroStripProps {
  targetPosition?: string | null;
  publicData?: {
    mcaSummary?: {
      targetPosition: string | null;
      qualifyingSeaDays: number;
      requiredSeaDays: number;
      overallProgress: number;
      isEligible: boolean;
    } | null;
  };
}

export function MCAProgressHeroStrip({ targetPosition, publicData }: MCAProgressHeroStripProps) {
  const { data: progress } = useQuery<ComplianceSummary[]>({
    queryKey: [api.mca.progress.path],
    queryFn: async () => {
      const res = await fetch(api.mca.progress.path, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !publicData,
    staleTime: 60_000,
  });

  if (publicData) {
    const summary = publicData.mcaSummary;
    if (!summary || !summary.targetPosition) return null;
    const pct = Math.min(100, summary.overallProgress);
    return (
      <CompactStrip
        targetLabel={summary.targetPosition}
        qualifyingSeaDays={summary.qualifyingSeaDays}
        requiredSeaDays={summary.requiredSeaDays}
        pct={pct}
        isEligible={summary.isEligible}
        publicNote
      />
    );
  }

  if (!progress || progress.length === 0) return null;

  const certKey = targetPosition ? TARGET_POSITION_TO_CERT[targetPosition] : null;
  const cert = certKey
    ? progress.find((c) => c.certificationType === certKey)
    : progress[0];

  if (!cert) return null;

  return <ExpandableStrip cert={cert} />;
}

function ProgressBar({ pct, eligible, delay = 0 }: { pct: number; eligible?: boolean; delay?: number }) {
  return (
    <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
      <motion.div
        className={`h-full rounded-full ${eligible ? "bg-emerald-400" : pct >= 75 ? "bg-gradient-to-r from-cyan-400 to-blue-400" : pct >= 40 ? "bg-gradient-to-r from-blue-400 to-indigo-400" : "bg-gradient-to-r from-indigo-400 to-purple-400"}`}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, pct)}%` }}
        transition={{ duration: 0.8, ease: "easeOut", delay }}
      />
    </div>
  );
}

function SubReqRow({ label, current, required, unit, pct, delay }: {
  label: string; current: number; required: number; unit?: string; pct: number; delay: number;
}) {
  const met = current >= required;
  const u = unit ?? "d";
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-white/55">{label}</span>
        <span className={`text-[11px] font-semibold tabular-nums ${met ? "text-emerald-300" : "text-white/70"}`}>
          {current}{u} <span className="text-white/35">/ {required}{u}</span>
          {met && <CheckCircle2 className="inline h-3 w-3 ml-1 text-emerald-400" />}
        </span>
      </div>
      <ProgressBar pct={pct} eligible={met} delay={delay} />
    </div>
  );
}

function ServiceChip({ label, value, icon, color }: { label: string; value: number; icon: string; color: "emerald" | "blue" | "slate" }) {
  const bg = color === "emerald" ? "bg-emerald-500/15 ring-emerald-400/20" : color === "blue" ? "bg-blue-500/15 ring-blue-400/20" : "bg-white/8 ring-white/10";
  const text = color === "emerald" ? "text-emerald-300" : color === "blue" ? "text-blue-300" : "text-white/60";
  return (
    <div className={`rounded-lg px-2.5 py-2 ring-1 ${bg}`}>
      <div className="flex items-center gap-1 mb-0.5">
        <span className="text-[10px]">{icon}</span>
        <span className="text-[10px] text-white/45 truncate">{label}</span>
      </div>
      <span className={`text-sm font-bold ${text}`}>{value}<span className="text-[10px] font-normal text-white/35 ml-0.5">d</span></span>
    </div>
  );
}

function ExpandableStrip({ cert }: { cert: ComplianceSummary }) {
  const [expanded, setExpanded] = useState(false);
  const pct = Math.min(100, cert.overallProgress);
  const remaining = Math.max(0, cert.requiredSeaDays - cert.qualifyingSeaDays);

  const subReqs: { label: string; current: number; required: number; unit?: string; pct: number }[] = [];
  if (cert.requiredActualSeaDays > 0) subReqs.push({ label: "Actual Sea Days", current: cert.actualSeaDays, required: cert.requiredActualSeaDays, pct: cert.actualSeaDaysProgress });
  if (cert.requiredSeaDays > 0) subReqs.push({ label: "Total Qualifying Service", current: cert.totalQualifyingSeaService, required: cert.requiredSeaDays, pct: cert.qualifyingSeaProgress });
  if (cert.requiredOnboardServiceDays > 0) subReqs.push({ label: "Onboard Service", current: cert.onboardServiceDays, required: cert.requiredOnboardServiceDays, pct: cert.onboardServiceProgress });
  if (cert.requiredBridgeWatchDays > 0) subReqs.push({ label: "Bridge Watchkeeping", current: cert.bridgeWatchDays, required: cert.requiredBridgeWatchDays, pct: cert.bridgeWatchProgress });
  if (cert.requiredYachtServiceMonths > 0) subReqs.push({ label: "Yacht Service", current: cert.yachtServiceMonths, required: cert.requiredYachtServiceMonths, unit: "mo", pct: cert.yachtServiceMonthsProgress });
  if (cert.requiredEngineeringSeaDays > 0) subReqs.push({ label: "Engineering Sea Days", current: cert.engineeringSeaDays, required: cert.requiredEngineeringSeaDays, pct: cert.engineeringSeaProgress });
  if (cert.requiredEngineeringWatchkeepingDays > 0) subReqs.push({ label: "Eng. Watchkeeping", current: cert.engineeringWatchkeepingDaysCapped, required: cert.requiredEngineeringWatchkeepingDays, pct: cert.engineeringWatchkeepingProgress });

  const showEdh = cert.certificationType === "OOW_Yacht_3000" && cert.edhTimeHeldTarget > 0;
  const showAnchor = cert.anchorDaysRaw > 0;
  const showYard = cert.yardDaysCounted > 0 || cert.yardDaysCap > 0;
  const showStandby = cert.standbyDaysCounted > 0;
  const requiredCourses = cert.additionalCourses.filter((c) => c.required);
  const missingCerts = cert.certificatesMissing ?? [];

  return (
    <div className="mt-5 pt-4 border-t border-white/10">
      {/* Always-visible compact strip */}
      <div className="flex items-center gap-2 mb-2.5">
        <Target className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
        <span className="text-[11px] font-semibold text-white/60 uppercase tracking-wide">MCA Progress</span>
        <span className="ml-auto text-[11px] font-bold text-white/80 truncate max-w-[160px]">{cert.displayName}</span>
      </div>

      <div className="flex items-center gap-3 mb-2.5">
        <div className="flex items-center gap-1.5 bg-white/10 rounded-lg px-3 py-1.5 ring-1 ring-white/10">
          <Anchor className="h-3 w-3 text-cyan-300 shrink-0" />
          <span className="text-sm font-bold text-white">{cert.qualifyingSeaDays}</span>
          <span className="text-[11px] text-white/50">/ {cert.requiredSeaDays}d</span>
        </div>
        {cert.isEligible ? (
          <div className="flex items-center gap-1.5 bg-emerald-500/20 rounded-lg px-3 py-1.5 ring-1 ring-emerald-400/30">
            <CheckCircle2 className="h-3 w-3 text-emerald-300 shrink-0" />
            <span className="text-[11px] font-bold text-emerald-300">Eligible</span>
          </div>
        ) : remaining > 0 ? (
          <div className="flex items-center gap-1.5 bg-white/10 rounded-lg px-3 py-1.5 ring-1 ring-white/10">
            <Clock className="h-3 w-3 text-amber-300 shrink-0" />
            <span className="text-[11px] text-white/60">{remaining}d remaining</span>
          </div>
        ) : null}
        <span className="ml-auto text-sm font-bold text-white">{Math.round(pct)}%</span>
      </div>

      <ProgressBar pct={pct} eligible={cert.isEligible} delay={0.3} />

      {/* Toggle button */}
      <button
        onClick={() => setExpanded(v => !v)}
        className="mt-2.5 w-full flex items-center justify-center gap-1 text-[11px] text-white/40 hover:text-white/65 transition-colors py-1"
      >
        {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {expanded ? "Hide breakdown" : "Show full breakdown"}
      </button>

      {/* Expandable detail sections */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="pt-3 space-y-3">

              {/* Overall */}
              <div className="bg-white/5 rounded-xl p-3 ring-1 ring-white/10 space-y-2.5">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-3.5 w-3.5 text-cyan-300" />
                  <span className="text-[11px] text-white/55 font-medium">Overall Progress</span>
                  <span className="ml-auto text-sm font-bold text-white">{Math.round(pct)}%</span>
                  {cert.isEligible ? (
                    <div className="flex items-center gap-1 bg-emerald-500/25 rounded-full px-2 py-0.5 ring-1 ring-emerald-400/30">
                      <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                      <span className="text-[10px] font-bold text-emerald-300">Eligible</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 bg-amber-500/15 rounded-full px-2 py-0.5 ring-1 ring-amber-400/20">
                      <Clock className="h-3 w-3 text-amber-300" />
                      <span className="text-[10px] font-bold text-amber-300">In Progress</span>
                    </div>
                  )}
                </div>
                <ProgressBar pct={pct} eligible={cert.isEligible} delay={0} />
              </div>

              {/* Sub-requirements */}
              {subReqs.length > 0 && (
                <div className="bg-white/5 rounded-xl p-3 ring-1 ring-white/10 space-y-3">
                  <div className="flex items-center gap-2">
                    <Activity className="h-3.5 w-3.5 text-cyan-300" />
                    <span className="text-[11px] text-white/55 font-medium uppercase tracking-wide">Sea Service Requirements</span>
                  </div>
                  {subReqs.map((req, i) => (
                    <SubReqRow key={req.label} label={req.label} current={req.current} required={req.required} unit={req.unit} pct={req.pct} delay={i * 0.05} />
                  ))}
                </div>
              )}

              {/* Service breakdown */}
              <div className="bg-white/5 rounded-xl p-3 ring-1 ring-white/10">
                <div className="flex items-center gap-2 mb-2.5">
                  <Waves className="h-3.5 w-3.5 text-cyan-300" />
                  <span className="text-[11px] text-white/55 font-medium uppercase tracking-wide">Service Breakdown</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <ServiceChip label="AIS Validated" value={cert.validatedSeaDays} icon="✓" color="emerald" />
                  <ServiceChip label="Manual Logged" value={cert.manualSeaDays} icon="✎" color="blue" />
                  {showAnchor && <ServiceChip label="Anchor / Port" value={cert.anchorDaysRaw} icon="⚓" color="slate" />}
                  {showYard && <ServiceChip label={`Yard (cap ${cert.yardDaysCap}d)`} value={cert.yardDaysCounted} icon="🔧" color="slate" />}
                  {showStandby && <ServiceChip label="Standby" value={cert.standbyDaysCounted} icon="⏳" color="slate" />}
                </div>
              </div>

              {/* EDH time held */}
              {showEdh && (
                <div className="bg-white/5 rounded-xl p-3 ring-1 ring-white/10 space-y-2">
                  <div className="flex items-center gap-2">
                    <Star className="h-3.5 w-3.5 text-yellow-300" />
                    <span className="text-[11px] text-white/55 font-medium uppercase tracking-wide">EDH Time Held</span>
                    <span className="ml-auto text-[11px] text-white/60">
                      {cert.edhTimeHeldDays}d / {cert.edhTimeHeldTarget}d
                      {cert.edhIssueDate && <span className="ml-1 text-white/35">(since {new Date(cert.edhIssueDate).toLocaleDateString("en-GB", { month: "short", year: "numeric" })})</span>}
                    </span>
                  </div>
                  <ProgressBar pct={cert.edhTimeHeldProgress} eligible={cert.edhTimeHeldDays >= cert.edhTimeHeldTarget} delay={0} />
                </div>
              )}

              {/* Recent service */}
              <div className={`rounded-xl px-3 py-2 ring-1 flex items-center gap-2 ${cert.recentServiceMet ? "bg-emerald-500/10 ring-emerald-400/20" : "bg-amber-500/10 ring-amber-400/20"}`}>
                {cert.recentServiceMet
                  ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                  : <AlertTriangle className="h-3.5 w-3.5 text-amber-300 shrink-0" />}
                <span className="text-[11px] text-white/70 flex-1">Recent service (last 5 yrs)</span>
                <span className={`text-[11px] font-bold ${cert.recentServiceMet ? "text-emerald-300" : "text-amber-300"}`}>
                  {cert.recentServiceMonths}mo {cert.recentServiceMet ? "✓" : "— need 6mo"}
                </span>
              </div>

              {/* Required courses */}
              {requiredCourses.length > 0 && (
                <div className="bg-white/5 rounded-xl p-3 ring-1 ring-white/10">
                  <div className="flex items-center gap-2 mb-2.5">
                    <BookOpen className="h-3.5 w-3.5 text-cyan-300" />
                    <span className="text-[11px] text-white/55 font-medium uppercase tracking-wide">Required Courses</span>
                  </div>
                  <div className="space-y-1.5">
                    {requiredCourses.map((course) => (
                      <div key={course.name} className="flex items-center gap-2">
                        {course.completed
                          ? <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                          : <div className="h-3 w-3 rounded-full border border-white/25 shrink-0" />}
                        <span className={`text-[11px] flex-1 truncate ${course.completed ? "text-white/60 line-through" : "text-white/75"}`}>{course.name}</span>
                        <span className={`text-[10px] font-semibold ${course.completed ? "text-emerald-300" : "text-amber-300"}`}>
                          {course.completed ? "Done" : "Needed"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Missing certificates */}
              {missingCerts.length > 0 && (
                <div className="bg-amber-500/10 rounded-xl p-3 ring-1 ring-amber-400/20">
                  <div className="flex items-center gap-2 mb-2">
                    <Shield className="h-3.5 w-3.5 text-amber-300" />
                    <span className="text-[11px] text-amber-300 font-semibold uppercase tracking-wide">Certificates Needed</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {missingCerts.map((c) => (
                      <span key={c} className="text-[10px] bg-amber-500/15 text-amber-200 rounded-full px-2 py-0.5 ring-1 ring-amber-400/20">{c}</span>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CompactStrip({ targetLabel, qualifyingSeaDays, requiredSeaDays, pct, isEligible, publicNote }: {
  targetLabel: string; qualifyingSeaDays: number; requiredSeaDays: number; pct: number; isEligible: boolean; publicNote?: boolean;
}) {
  const remaining = Math.max(0, requiredSeaDays - qualifyingSeaDays);
  return (
    <div className="mt-5 pt-4 border-t border-white/10">
      <div className="flex items-center gap-2 mb-2.5">
        <Target className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
        <span className="text-[11px] font-semibold text-white/60 uppercase tracking-wide">MCA Progress</span>
        <span className="ml-auto text-[11px] font-bold text-white/80">{targetLabel}</span>
      </div>
      <div className="flex items-center gap-3 mb-2.5">
        <div className="flex items-center gap-1.5 bg-white/10 rounded-lg px-3 py-1.5 ring-1 ring-white/10">
          <Anchor className="h-3 w-3 text-cyan-300 shrink-0" />
          <span className="text-sm font-bold text-white">{qualifyingSeaDays}</span>
          <span className="text-[11px] text-white/50">/ {requiredSeaDays}d</span>
        </div>
        {isEligible ? (
          <div className="flex items-center gap-1.5 bg-emerald-500/20 rounded-lg px-3 py-1.5 ring-1 ring-emerald-400/30">
            <CheckCircle2 className="h-3 w-3 text-emerald-300 shrink-0" />
            <span className="text-[11px] font-bold text-emerald-300">Eligible</span>
          </div>
        ) : remaining > 0 ? (
          <div className="flex items-center gap-1.5 bg-white/10 rounded-lg px-3 py-1.5 ring-1 ring-white/10">
            <Clock className="h-3 w-3 text-amber-300 shrink-0" />
            <span className="text-[11px] text-white/60">{remaining}d remaining</span>
          </div>
        ) : null}
        <span className="ml-auto text-sm font-bold text-white">{Math.round(pct)}%</span>
      </div>
      <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${isEligible ? "bg-emerald-400" : "bg-gradient-to-r from-blue-400 to-cyan-400"}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.9, ease: "easeOut", delay: 0.3 }}
        />
      </div>
      {publicNote && (
        <div className="mt-2 flex items-center gap-1 justify-end">
          <Eye className="h-3 w-3 text-white/25" />
          <span className="text-[10px] text-white/25">Public summary only</span>
        </div>
      )}
    </div>
  );
}
