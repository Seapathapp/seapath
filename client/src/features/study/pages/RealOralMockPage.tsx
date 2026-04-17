import { useState, useCallback, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { FeatureGate } from "@/components/FeatureGate";
import { hasFeatureAccessForUser } from "@shared/subscriptions";
import {
  ArrowLeft, Clock, Eye, AlertTriangle, CheckCircle2,
  Shield, BookOpen, ChevronRight, Timer, Zap,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { seedOralChains } from "../data/seedOralChains";
import { studyDb } from "../storage/studyDb";
import type {
  OralChain, OralChainStep,
  OralMockRating, OralMockStepResult, OralMockSession,
  OralKeyPointMark, OralOverallFeel,
} from "../types/study";

// ─── constants ───────────────────────────────────────────────────────────────

const PRESSURE_SECONDS = 90;

const KP_CYCLE: OralKeyPointMark[] = ["nailed", "partly", "missed"];

const KP_STYLE: Record<OralKeyPointMark, { label: string; color: string; bg: string; border: string }> = {
  nailed:  { label: "Nailed it",       color: "#34d399", bg: "rgba(52,211,153,0.12)",  border: "rgba(52,211,153,0.3)"  },
  partly:  { label: "Partly mentioned",color: "#fbbf24", bg: "rgba(245,158,11,0.1)",   border: "rgba(245,158,11,0.28)" },
  missed:  { label: "Missed it",       color: "#f87171", bg: "rgba(239,68,68,0.1)",    border: "rgba(239,68,68,0.25)"  },
};

const FEEL_OPTIONS: { value: OralOverallFeel; label: string; color: string; bg: string }[] = [
  { value: "confident",        label: "Confident",            color: "#34d399", bg: "rgba(52,211,153,0.1)"  },
  { value: "shaky",            label: "Shaky",                color: "#fbbf24", bg: "rgba(245,158,11,0.1)"  },
  { value: "missed_structure", label: "Missed key structure", color: "#f87171", bg: "rgba(239,68,68,0.1)"   },
];

// ─── helpers ─────────────────────────────────────────────────────────────────

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function coverageFromMarks(marks: OralKeyPointMark[]): number {
  if (marks.length === 0) return 100;
  const score = marks.reduce((sum, m) => sum + (m === "nailed" ? 1 : m === "partly" ? 0.5 : 0), 0);
  return Math.round((score / marks.length) * 100);
}

function ratingFromCoverage(pct: number): OralMockRating {
  if (pct >= 80) return "easy";
  if (pct >= 60) return "good";
  if (pct >= 35) return "hard";
  return "again";
}

function getReadiness(results: OralMockStepResult[]): { label: string; color: string; sub: string } {
  if (results.length === 0) return { label: "No data", color: "#60a5fa", sub: "" };
  const coverages = results.map((r) => r.coveragePct ?? 100);
  const avg = coverages.reduce((a, b) => a + b, 0) / coverages.length;
  if (avg >= 70) return { label: "Well Prepared", color: "#34d399", sub: "Strong performance across all sections." };
  if (avg >= 50) return { label: "Developing", color: "#fbbf24", sub: "Review the weak areas before your exam." };
  return { label: "Needs More Work", color: "#f87171", sub: "Focus on the areas flagged below before attempting again." };
}

// ─── LAUNCH SCREEN ────────────────────────────────────────────────────────────

function LaunchScreen({
  pressureOn, setPressureOn, onStart,
}: {
  pressureOn: boolean;
  setPressureOn: (v: boolean) => void;
  onStart: () => void;
}) {
  return (
    <div className="min-h-dvh flex flex-col" style={{ background: "#010812" }}>
      {/* Top bar */}
      <div
        className="flex items-center px-4 py-3 shrink-0"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
      >
        <Link
          href="/study"
          className="w-8 h-8 rounded-full flex items-center justify-center"
          style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
        >
          <ArrowLeft className="w-4 h-4 text-white/50" />
        </Link>
      </div>

      {/* Hero */}
      <div
        className="flex flex-col items-center pt-10 pb-8 px-6 relative overflow-hidden shrink-0"
        style={{ background: "linear-gradient(180deg, #0a0f2e 0%, #010812 100%)" }}
      >
        {/* Grid overlay */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        <div className="relative z-10 flex flex-col items-center">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mb-5"
            style={{
              background: "linear-gradient(135deg, #1e1b4b, #312e81)",
              border: "1px solid rgba(139,92,246,0.4)",
              boxShadow: "0 0 32px rgba(99,102,241,0.25)",
            }}
          >
            <Shield className="w-8 h-8" style={{ color: "#a5b4fc" }} />
          </div>

          <p
            className="text-[10px] font-black uppercase tracking-[0.25em] mb-2"
            style={{ color: "rgba(165,180,252,0.6)" }}
          >
            MCA OOW Yachts &lt;3000 GT
          </p>
          <h1 className="text-2xl font-black text-white text-center leading-tight">
            Real Oral Mock
          </h1>
          <p className="text-sm mt-1 text-center" style={{ color: "rgba(255,255,255,0.35)" }}>
            Examination Simulation
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-10 space-y-5 pt-6">

        {/* Exam brief */}
        <div
          className="rounded-2xl p-5 space-y-3"
          style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
        >
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.3)" }}>
            Examination Brief
          </p>
          <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.65)" }}>
            This simulation covers the full MCA OOW oral examination syllabus across multiple
            topic areas. Questions are delivered in the style of a real examiner — expect
            scenario-based chains, follow-up questions, and topic pivots.
          </p>
          <div className="space-y-2 pt-1">
            {[
              "Answer each question aloud before revealing the model answer",
              "Mark each key point honestly — this is for your benefit",
              "The exam runs until all sections are complete or you end early",
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2.5">
                <div
                  className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center mt-0.5 text-[10px] font-black"
                  style={{ background: "rgba(99,102,241,0.15)", color: "#818cf8" }}
                >
                  {i + 1}
                </div>
                <p className="text-[12px] leading-snug" style={{ color: "rgba(255,255,255,0.5)" }}>{item}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Examiner Pressure toggle */}
        <div
          className="rounded-2xl p-5"
          style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm font-bold text-white">Examiner Pressure</p>
              <p className="text-[11px] mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
                90-second countdown per question
              </p>
            </div>
            <button
              onClick={() => setPressureOn(!pressureOn)}
              className="relative w-12 h-6 rounded-full transition-all duration-200 shrink-0"
              style={{
                background: pressureOn
                  ? "linear-gradient(90deg, #f59e0b, #ef4444)"
                  : "rgba(255,255,255,0.1)",
                border: pressureOn ? "1px solid rgba(245,158,11,0.5)" : "1px solid rgba(255,255,255,0.12)",
              }}
            >
              <div
                className="absolute top-0.5 w-5 h-5 rounded-full transition-all duration-200"
                style={{
                  left: pressureOn ? "calc(100% - 22px)" : "2px",
                  background: pressureOn ? "#fff" : "rgba(255,255,255,0.4)",
                  boxShadow: pressureOn ? "0 1px 4px rgba(0,0,0,0.4)" : "none",
                }}
              />
            </button>
          </div>

          <AnimatePresence>
            {pressureOn && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div
                  className="flex items-start gap-2.5 rounded-xl px-3 py-2.5 mt-1"
                  style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)" }}
                >
                  <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-[11px] leading-snug" style={{ color: "rgba(245,158,11,0.85)" }}>
                    Each question runs a 90-second clock. When time expires the answer is revealed automatically —
                    just as a real examiner would prompt you to move on.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Enter button */}
        <button
          onClick={onStart}
          className="w-full h-14 rounded-2xl font-black text-base tracking-wide flex items-center justify-center gap-3 transition-all active:scale-[0.98]"
          style={{
            background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)",
            border: "1px solid rgba(139,92,246,0.45)",
            color: "#e0e7ff",
            boxShadow: "0 4px 24px rgba(99,102,241,0.3)",
          }}
        >
          <Shield className="w-5 h-5" style={{ color: "#a5b4fc" }} />
          Enter Examination
          <ChevronRight className="w-4 h-4" style={{ color: "#a5b4fc" }} />
        </button>

        <p className="text-center text-[10px]" style={{ color: "rgba(255,255,255,0.2)" }}>
          All question chains will be covered in exam order
        </p>
      </div>
    </div>
  );
}

// ─── EXAMINER INTRO SCREEN ────────────────────────────────────────────────────

function ExaminerIntroScreen({
  onReady,
  firstName = "",
}: {
  onReady: () => void;
  firstName?: string;
}) {
  return (
    <div className="min-h-dvh flex flex-col" style={{ background: "#010812" }}>
      {/* Grid overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative z-10 flex flex-col flex-1 overflow-y-auto px-6 pt-16 pb-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="space-y-6 max-w-sm mx-auto w-full"
        >
          {/* Badge */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center"
              style={{
                background: "linear-gradient(135deg, #1e1b4b, #312e81)",
                border: "1px solid rgba(139,92,246,0.4)",
                boxShadow: "0 0 32px rgba(99,102,241,0.2)",
              }}
            >
              <Shield className="w-7 h-7" style={{ color: "#a5b4fc" }} />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "rgba(165,180,252,0.5)" }}>
                MCA OOW Oral Examination
              </p>
              <h2 className="text-xl font-black text-white">Examiner Introduction</h2>
            </div>
          </div>

          {/* Examiner greeting */}
          <div
            className="rounded-2xl p-5 space-y-4"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}
          >
            <div className="flex items-center gap-2">
              <span className="text-base">🧑‍✈️</span>
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "rgba(165,180,252,0.5)" }}>
                Examiner
              </p>
            </div>
            <p className="text-[15px] font-semibold text-white leading-relaxed" style={{ fontStyle: "italic" }}>
              {`"Good morning${firstName ? `, ${firstName}` : ""}. I'll be conducting your OOW oral examination today.`} Please treat this as a real oral — answer as you would in front of an MCA examiner. Think aloud where it helps, and answer fully.
            </p>
            <p className="text-[15px] font-semibold text-white leading-relaxed" style={{ fontStyle: "italic" }}>
              We'll work through a number of topic areas, starting with watchkeeping and handover, then moving through passage planning, radar, navigational situations, and buoyage. I'll lead the questions and move between topics as I see fit.
            </p>
            <p className="text-[15px] font-semibold text-white leading-relaxed" style={{ fontStyle: "italic" }}>
              There are no visual aids. No notes. Ready when you are."
            </p>
          </div>

          {/* Format reminders */}
          <div
            className="rounded-2xl p-4 space-y-2.5"
            style={{ background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.15)" }}
          >
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "rgba(165,180,252,0.45)" }}>
              Examination Format
            </p>
            {[
              "Answer each question aloud before revealing the model answer",
              "Mark each key point honestly — nailed, partly, or missed",
              "The timer starts when you begin — exam time is recorded from that point",
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2.5">
                <div
                  className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center mt-0.5 text-[9px] font-black"
                  style={{ background: "rgba(99,102,241,0.18)", color: "#818cf8" }}
                >
                  {i + 1}
                </div>
                <p className="text-[11px] leading-snug" style={{ color: "rgba(255,255,255,0.5)" }}>{item}</p>
              </div>
            ))}
          </div>

          {/* CTA */}
          <button
            onClick={onReady}
            className="w-full h-14 rounded-2xl font-black text-base tracking-wide flex items-center justify-center gap-3 transition-all active:scale-[0.98]"
            style={{
              background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)",
              border: "1px solid rgba(139,92,246,0.45)",
              color: "#e0e7ff",
              boxShadow: "0 4px 24px rgba(99,102,241,0.3)",
            }}
          >
            I'm Ready to Begin
            <ChevronRight className="w-4 h-4" style={{ color: "#a5b4fc" }} />
          </button>
        </motion.div>
      </div>
    </div>
  );
}

// ─── CHAIN TRANSITION ─────────────────────────────────────────────────────────

function ChainTransitionScreen({
  chain, chainNumber, totalChains, elapsedSecs, transitionPhrase, onContinue,
}: {
  chain: OralChain;
  chainNumber: number;
  totalChains: number;
  elapsedSecs: number;
  transitionPhrase?: string;
  onContinue: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onContinue, transitionPhrase ? 3800 : 2800);
    return () => clearTimeout(t);
  }, [onContinue, transitionPhrase]);

  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center px-6 text-center"
      style={{ background: "#010812" }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="space-y-4 max-w-xs w-full"
      >
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.3)" }}>
          Section {chainNumber} of {totalChains}
        </p>

        {/* Examiner transition phrase */}
        {transitionPhrase && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="rounded-xl px-4 py-3 text-left"
            style={{ background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.15)" }}
          >
            <div className="flex items-center gap-1.5 mb-1.5">
              <span className="text-sm">🧑‍✈️</span>
              <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "rgba(165,180,252,0.45)" }}>Examiner</p>
            </div>
            <p className="text-[13px] font-semibold leading-snug" style={{ color: "rgba(255,255,255,0.7)", fontStyle: "italic" }}>
              "{transitionPhrase}"
            </p>
          </motion.div>
        )}

        <div
          className="rounded-2xl px-5 py-6"
          style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)" }}
        >
          <p className="text-[11px] font-black uppercase tracking-widest mb-2" style={{ color: "rgba(165,180,252,0.6)" }}>
            Next Section
          </p>
          <p className="text-lg font-black text-white leading-tight">{chain.title}</p>
          <p className="text-xs mt-2 leading-snug" style={{ color: "rgba(255,255,255,0.4)" }}>
            {chain.scenario.length > 100 ? chain.scenario.slice(0, 97) + "…" : chain.scenario}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <Timer className="w-3 h-3" style={{ color: "rgba(255,255,255,0.3)" }} />
          <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.3)" }}>
            Elapsed: {formatTime(elapsedSecs)}
          </p>
        </div>
        <div className="flex gap-1 justify-center">
          {[0,1,2].map((i) => (
            <motion.div
              key={i}
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1, repeat: Infinity, delay: i * 0.3 }}
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: "#6366f1" }}
            />
          ))}
        </div>
      </motion.div>
    </div>
  );
}

// ─── KEY POINT ROW ────────────────────────────────────────────────────────────

function KeyPointRow({
  point, mark, onCycle,
}: { point: string; mark: OralKeyPointMark; onCycle: () => void }) {
  const style = KP_STYLE[mark];
  return (
    <div
      className="rounded-xl px-3 py-3 flex items-start gap-3 transition-all active:scale-[0.98]"
      style={{ background: style.bg, border: `1px solid ${style.border}` }}
    >
      <div className="flex-1 min-w-0">
        <p className="text-[12px] leading-snug" style={{ color: "rgba(255,255,255,0.75)" }}>{point}</p>
      </div>
      <button
        onClick={onCycle}
        className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-black whitespace-nowrap transition-all"
        style={{ background: style.bg, color: style.color, border: `1px solid ${style.border}` }}
      >
        {style.label}
      </button>
    </div>
  );
}

// ─── PLAYER SCREEN ────────────────────────────────────────────────────────────

function PlayerScreen({
  chain, steps, stepIndex, chainIndex, totalChains,
  revealed, pressureOn, elapsedSecs,
  keyPointMarks, overallFeel,
  onReveal, onCycleKeyPoint, onSetFeel, onContinue, onEndExam,
}: {
  chain: OralChain;
  steps: OralChainStep[];
  stepIndex: number;
  chainIndex: number;
  totalChains: number;
  revealed: boolean;
  pressureOn: boolean;
  elapsedSecs: number;
  keyPointMarks: OralKeyPointMark[];
  overallFeel: OralOverallFeel | null;
  onReveal: () => void;
  onCycleKeyPoint: (i: number) => void;
  onSetFeel: (f: OralOverallFeel) => void;
  onContinue: () => void;
  onEndExam: () => void;
}) {
  const step = steps[stepIndex];
  const [countdown, setCountdown] = useState(PRESSURE_SECONDS);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setCountdown(PRESSURE_SECONDS);
    if (!pressureOn || revealed) return;
    countdownRef.current = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(countdownRef.current!);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => { if (countdownRef.current) clearInterval(countdownRef.current); };
  }, [stepIndex, pressureOn, revealed]);

  useEffect(() => {
    if (revealed && countdownRef.current) {
      clearInterval(countdownRef.current);
    }
  }, [revealed]);

  const timeExpired = pressureOn && countdown <= 0 && !revealed;
  const timeWarning = pressureOn && countdown <= 30 && countdown > 0 && !revealed;
  const countdownColor = timeExpired ? "#f87171" : timeWarning ? "#fbbf24" : "rgba(255,255,255,0.5)";

  const coveredCount = keyPointMarks.filter((m) => m === "nailed" || m === "partly").length;
  const totalKP = step.keyPoints?.length ?? 0;
  const coveragePct = coverageFromMarks(keyPointMarks);
  const canContinue = revealed && (totalKP === 0 || overallFeel !== null);

  const sectionProgress = ((chainIndex) / totalChains) * 100;

  return (
    <div className="min-h-dvh flex flex-col" style={{ background: "#010812" }}>

      {/* Exam header */}
      <div
        className="shrink-0 px-4 pt-3 pb-3"
        style={{
          background: "linear-gradient(180deg, #0a0f2e 0%, rgba(1,8,18,0) 100%)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        {/* Top row: back / title / end */}
        <div className="flex items-center gap-3 mb-2.5">
          <button
            onClick={onEndExam}
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
          >
            <ArrowLeft className="w-4 h-4 text-white/40" />
          </button>

          <div className="flex-1 min-w-0">
            <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "rgba(165,180,252,0.5)" }}>
              Examination in Progress
            </p>
            <p className="text-[11px] font-bold text-white/60 truncate leading-tight">{chain.title}</p>
          </div>

          <button
            onClick={onEndExam}
            className="text-[10px] font-black px-2.5 py-1 rounded-full shrink-0"
            style={{ background: "rgba(239,68,68,0.12)", color: "#f87171", border: "1px solid rgba(239,68,68,0.2)" }}
          >
            End Exam
          </button>
        </div>

        {/* Stats row: elapsed | step counter | pressure countdown */}
        <div className="flex items-center gap-2">
          {/* Elapsed */}
          <div
            className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl"
            style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.25)" }}
          >
            <Timer className="w-5 h-5 shrink-0" style={{ color: "#818cf8" }} />
            <span className="text-lg font-black tabular-nums leading-none tracking-tight" style={{ color: "#a5b4fc" }}>
              {formatTime(elapsedSecs)}
            </span>
          </div>


          {/* Countdown — pressure on only */}
          {pressureOn && !revealed && (
            <div
              className="flex items-center gap-2 px-4 py-2 rounded-full ml-auto transition-all"
              style={{
                background: timeExpired ? "rgba(239,68,68,0.18)" : timeWarning ? "rgba(245,158,11,0.12)" : "rgba(255,255,255,0.05)",
                border: `1px solid ${countdownColor}40`,
              }}
            >
              <Clock className="w-4 h-4 shrink-0" style={{ color: countdownColor }} />
              <span className="text-base font-black tabular-nums leading-none" style={{ color: countdownColor }}>
                {countdown <= 0 ? "0:00" : formatTime(countdown)}
              </span>
            </div>
          )}
          {pressureOn && revealed && (
            <div
              className="flex items-center gap-2 px-4 py-2 rounded-full ml-auto"
              style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)" }}
            >
              <Zap className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-bold text-amber-400">Pressure</span>
            </div>
          )}
        </div>

        {/* Section progress bar */}
        <div className="mt-2.5 h-0.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)" }}>
          <motion.div
            className="h-full rounded-full"
            style={{ background: "linear-gradient(90deg, #6366f1, #818cf8)" }}
            animate={{ width: `${sectionProgress + (1 / totalChains) * 100 * ((stepIndex + 1) / steps.length)}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      </div>

      {/* Time expired banner */}
      <AnimatePresence>
        {timeExpired && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="flex items-center gap-2 px-4 py-2 shrink-0"
            style={{ background: "rgba(239,68,68,0.15)", borderBottom: "1px solid rgba(239,68,68,0.25)" }}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <p className="text-[11px] font-bold" style={{ color: "#fca5a5" }}>
              Time's up — reveal the model answer and mark yourself honestly.
            </p>
            <button
              onClick={onReveal}
              className="ml-auto text-[10px] font-black px-2.5 py-1 rounded-full shrink-0"
              style={{ background: "rgba(239,68,68,0.2)", color: "#f87171" }}
            >
              Reveal
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-6">

        {/* Scenario reminder on first step */}
        {stepIndex === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl px-4 py-3"
            style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)" }}
          >
            <p className="text-[9px] font-black uppercase tracking-widest mb-1.5" style={{ color: "rgba(165,180,252,0.6)" }}>
              Scenario
            </p>
            <p className="text-[12px] leading-relaxed" style={{ color: "rgba(255,255,255,0.65)" }}>
              {chain.scenario}
            </p>
          </motion.div>
        )}

        {/* Question card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={step.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="rounded-2xl p-5 space-y-4"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.09)",
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-sm">🧑‍✈️</span>
              <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.3)" }}>
                Examiner
              </span>
              {step.isOptional && (
                <span
                  className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: "rgba(245,158,11,0.12)", color: "#fbbf24" }}
                >
                  Follow-up
                </span>
              )}
            </div>

            <p className="text-[16px] font-bold text-white leading-snug">
              "{step.promptText}"
            </p>

            {!revealed ? (
              <button
                onClick={onReveal}
                className="w-full h-11 rounded-xl flex items-center justify-center gap-2 font-bold text-sm transition-all active:scale-[0.98]"
                style={{
                  background: "linear-gradient(135deg, #1e1b4b, #312e81)",
                  border: "1px solid rgba(139,92,246,0.35)",
                  color: "#c4b5fd",
                }}
              >
                <Eye className="w-4 h-4" />
                Reveal Model Answer
              </button>
            ) : (
              <div className="space-y-4">
                {/* Model answer */}
                <div>
                  <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: "rgba(255,255,255,0.25)" }}>
                    Model Answer
                  </p>
                  <p className="text-[13px] leading-relaxed" style={{ color: "rgba(255,255,255,0.75)" }}>
                    {step.modelAnswer}
                  </p>
                </div>

              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Self-marking — only when revealed */}
        <AnimatePresence>
          {revealed && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.05 }}
              className="space-y-4"
            >
              {/* Overall feel */}
              <div
                className="rounded-2xl p-4 space-y-3"
                style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.3)" }}>
                  Overall answer feel
                </p>
                <div className="flex gap-2">
                  {FEEL_OPTIONS.map((opt) => {
                    const selected = overallFeel === opt.value;
                    return (
                      <button
                        key={opt.value}
                        onClick={() => onSetFeel(opt.value)}
                        className="flex-1 py-2 rounded-xl text-[11px] font-black transition-all active:scale-[0.96]"
                        style={{
                          background: selected ? opt.bg : "rgba(255,255,255,0.04)",
                          border: `1px solid ${selected ? opt.color + "50" : "rgba(255,255,255,0.08)"}`,
                          color: selected ? opt.color : "rgba(255,255,255,0.35)",
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Key points */}
              {totalKP > 0 && (
                <div
                  className="rounded-2xl p-4 space-y-3"
                  style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.3)" }}>
                      Key points you should have covered
                    </p>
                    <p className="text-[10px] font-black tabular-nums" style={{ color: coveragePct >= 70 ? "#34d399" : coveragePct >= 50 ? "#fbbf24" : "#f87171" }}>
                      {coveredCount}/{totalKP} · {coveragePct}%
                    </p>
                  </div>

                  {/* Coverage bar */}
                  <div className="h-1 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)" }}>
                    <motion.div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${coveragePct}%`, background: coveragePct >= 70 ? "#34d399" : coveragePct >= 50 ? "#fbbf24" : "#f87171" }}
                    />
                  </div>

                  <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>
                    Tap a key point to cycle: Nailed it → Partly → Missed it
                  </p>

                  <div className="space-y-2">
                    {step.keyPoints.map((pt, i) => (
                      <KeyPointRow
                        key={i}
                        point={pt}
                        mark={keyPointMarks[i] ?? "nailed"}
                        onCycle={() => onCycleKeyPoint(i)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Continue */}
              <button
                onClick={onContinue}
                disabled={!canContinue}
                className="w-full h-12 rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                style={{
                  background: canContinue
                    ? "linear-gradient(135deg, #312e81, #4338ca)"
                    : "rgba(255,255,255,0.05)",
                  border: canContinue ? "1px solid rgba(139,92,246,0.4)" : "1px solid rgba(255,255,255,0.07)",
                  color: canContinue ? "#c4b5fd" : "rgba(255,255,255,0.25)",
                  opacity: canContinue ? 1 : 0.7,
                }}
              >
                {canContinue ? (
                  <>Continue <ChevronRight className="w-4 h-4" /></>
                ) : (
                  "Select overall feel to continue"
                )}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}

// ─── DEBRIEF SCREEN ───────────────────────────────────────────────────────────

function DebriefScreen({
  session, chains, onRestart,
}: {
  session: OralMockSession;
  chains: OralChain[];
  onRestart: () => void;
}) {
  const [, navigate] = useLocation();
  const readiness = getReadiness(session.results);
  const totalSecs = session.totalElapsedSeconds ?? 0;
  const chainsPlayed = chains.filter((c) => session.chainIds.includes(c.id));

  const weakResults = session.results.filter((r) => {
    const missed = r.keyPointMarks?.filter((m) => m === "missed" || m === "partly") ?? [];
    return missed.length > 0 || (r.coveragePct ?? 100) < 60;
  });

  const avgCoverage =
    session.results.length > 0
      ? Math.round(session.results.reduce((s, r) => s + (r.coveragePct ?? 100), 0) / session.results.length)
      : 0;

  return (
    <div className="min-h-dvh" style={{ background: "#010812" }}>
      {/* Hero */}
      <div
        className="relative overflow-hidden flex flex-col items-center pt-10 pb-6 px-4"
        style={{ background: "linear-gradient(180deg, #0a0f2e 0%, #010812 100%)" }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        <div className="relative z-10 text-center">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{
              background: `rgba(${readiness.color === "#34d399" ? "52,211,153" : readiness.color === "#fbbf24" ? "245,158,11" : "239,68,68"},0.12)`,
              border: `1px solid ${readiness.color}40`,
            }}
          >
            <CheckCircle2 className="w-7 h-7" style={{ color: readiness.color }} />
          </div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "rgba(165,180,252,0.5)" }}>
            Examination Complete
          </p>
          <h2 className="text-xl font-black text-white">{readiness.label}</h2>
          {readiness.sub && (
            <p className="text-[12px] mt-1.5 max-w-xs" style={{ color: "rgba(255,255,255,0.4)" }}>
              {readiness.sub}
            </p>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4 pb-24">

        {/* Key stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Exam Time",  value: formatTime(totalSecs) },
            { label: "Sections",   value: chainsPlayed.length },
            { label: "Avg Coverage", value: `${avgCoverage}%` },
          ].map((s) => (
            <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <p className="text-lg font-black text-white">{s.value}</p>
              <p className="text-[9px] text-white/35 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Pressure status */}
        <div
          className="flex items-center gap-3 rounded-xl px-4 py-3"
          style={{
            background: session.examinerPressureOn ? "rgba(245,158,11,0.07)" : "rgba(255,255,255,0.03)",
            border: session.examinerPressureOn ? "1px solid rgba(245,158,11,0.2)" : "1px solid rgba(255,255,255,0.07)",
          }}
        >
          {session.examinerPressureOn ? (
            <>
              <Zap className="w-4 h-4 text-amber-400 shrink-0" />
              <p className="text-[12px] font-bold" style={{ color: "rgba(245,158,11,0.85)" }}>
                Completed under Examiner Pressure (90s per question)
              </p>
            </>
          ) : (
            <>
              <Shield className="w-4 h-4 shrink-0" style={{ color: "#818cf8" }} />
              <p className="text-[12px] font-bold" style={{ color: "rgba(165,180,252,0.7)" }}>
                Standard mode — no time pressure
              </p>
            </>
          )}
        </div>

        {/* Section coverage */}
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-2 px-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>
            Section Coverage
          </p>
          <div className="space-y-2">
            {chainsPlayed.map((chain) => {
              const chainResults = session.results.filter((r) => r.chainId === chain.id);
              const chainCoverage = chainResults.length > 0
                ? Math.round(chainResults.reduce((s, r) => s + (r.coveragePct ?? 100), 0) / chainResults.length)
                : 0;
              const coverageColor = chainCoverage >= 70 ? "#34d399" : chainCoverage >= 50 ? "#fbbf24" : "#f87171";
              return (
                <div key={chain.id} className="rounded-xl px-3 py-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[12px] font-bold text-white/70 flex-1 min-w-0 truncate">{chain.title}</p>
                    <span className="text-[11px] font-black tabular-nums shrink-0 ml-2" style={{ color: coverageColor }}>
                      {chainCoverage}%
                    </span>
                  </div>
                  <div className="h-1 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)" }}>
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${chainCoverage}%`, background: coverageColor }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Weak areas */}
        {weakResults.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2 px-0.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.3)" }}>
                Areas to Revisit ({weakResults.length})
              </p>
            </div>
            <div className="space-y-2">
              {weakResults.map((result) => {
                const chain = chains.find((c) => c.id === result.chainId);
                const step = chain?.steps.find((s) => s.id === result.stepId);
                const missedKPs = result.keyPointMarks
                  ?.map((m, i) => ({ mark: m, point: step?.keyPoints?.[i] ?? "" }))
                  .filter((x) => x.mark === "missed" || x.mark === "partly") ?? [];
                if (!step) return null;
                return (
                  <div
                    key={result.stepId}
                    className="rounded-xl px-3 py-3 space-y-2"
                    style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(239,68,68,0.15)" }}
                  >
                    <p className="text-[11px] font-bold text-white/60 leading-snug">"{step.promptText}"</p>
                    {chain?.relatedTopicIds?.[0] && (
                      <button
                        onClick={() => navigate(`/study/session?topicId=${chain.relatedTopicIds![0]}&mode=quick_fire`)}
                        className="flex items-center gap-1.5 text-[10px] font-bold px-2 py-1 rounded-lg"
                        style={{ background: "rgba(99,102,241,0.12)", color: "#a5b4fc", border: "1px solid rgba(99,102,241,0.25)" }}
                      >
                        <BookOpen className="w-3 h-3" />
                        Study this topic
                      </button>
                    )}
                    {missedKPs.length > 0 && (
                      <div className="space-y-1 pt-1">
                        {missedKPs.map((x, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <span
                              className="text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0 mt-0.5"
                              style={x.mark === "missed"
                                ? { background: "rgba(239,68,68,0.12)", color: "#f87171" }
                                : { background: "rgba(245,158,11,0.1)", color: "#fbbf24" }}
                            >
                              {KP_STYLE[x.mark].label}
                            </span>
                            <p className="text-[11px] leading-snug" style={{ color: "rgba(255,255,255,0.45)" }}>{x.point}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button
            onClick={onRestart}
            className="flex-1 h-12 rounded-xl font-bold text-sm"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.6)" }}
          >
            New Exam
          </button>
          <button
            onClick={() => navigate("/study")}
            className="flex-1 h-12 rounded-xl font-bold text-sm"
            style={{ background: "linear-gradient(135deg, #3b82f6, #06b6d4)", color: "#ffffff" }}
          >
            Back to Study
          </button>
        </div>

      </div>
    </div>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────

type PageView = "launch" | "intro" | "transition" | "playing" | "debrief";

export function RealOralMockPage() {
  const { user }                      = useAuth();
  const firstName                     = user?.fullName?.split(" ")[0] || user?.username || "";

  const [view, setView]               = useState<PageView>("launch");
  const [pressureOn, setPressureOn]   = useState(false);

  const [examChains, setExamChains]   = useState<OralChain[]>([]);
  const [chainIndex, setChainIndex]   = useState(0);
  const [stepIndex, setStepIndex]     = useState(0);
  const [revealed, setRevealed]       = useState(false);
  const [keyPointMarks, setKPMarks]   = useState<OralKeyPointMark[]>([]);
  const [overallFeel, setOverallFeel] = useState<OralOverallFeel | null>(null);

  const [session, setSession]         = useState<OralMockSession | null>(null);
  const [elapsedSecs, setElapsedSecs] = useState(0);
  const examTimerRef                  = useRef<ReturnType<typeof setInterval> | null>(null);

  const [allChains]                   = useState<OralChain[]>(seedOralChains);

  // Load from Dexie if available
  useEffect(() => {
    studyDb.oralChains.toArray().then((dbChains) => {
      if (dbChains.length > 0) {
        // chains are in seedOralChains already; no-op for now
      }
    }).catch(() => {});
  }, []);

  // Elapsed timer — starts after intro (when view is transition or playing)
  useEffect(() => {
    if (view === "playing" || view === "transition") {
      examTimerRef.current = setInterval(() => setElapsedSecs((s) => s + 1), 1000);
    } else {
      if (examTimerRef.current) clearInterval(examTimerRef.current);
    }
    return () => { if (examTimerRef.current) clearInterval(examTimerRef.current); };
  }, [view]);

  const activeChain = examChains[chainIndex] ?? null;
  const activeSteps = activeChain ? activeChain.steps : [];

  // Initialise key point marks for the current step
  useEffect(() => {
    if (!activeChain) return;
    const step = activeSteps[stepIndex];
    if (!step) return;
    setKPMarks(step.keyPoints ? step.keyPoints.map(() => "nailed" as OralKeyPointMark) : []);
    setOverallFeel(null);
  }, [stepIndex, chainIndex, activeChain]);

  const handleStart = useCallback(() => {
    const sorted = [...allChains].sort(
      (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)
    );
    setExamChains(sorted);
    setChainIndex(0);
    setStepIndex(0);
    setRevealed(false);
    setElapsedSecs(0);

    const newSession: OralMockSession = {
      id: crypto.randomUUID(),
      startedAt: new Date().toISOString(),
      pressureLevel: pressureOn ? "rapid_fire" : "standard",
      worldFilter: "mixed",
      chainIds: sorted.map((c) => c.id),
      results: [],
      examinerPressureOn: pressureOn,
    };
    setSession(newSession);
    studyDb.oralMockSessions.add(newSession).catch(console.error);
    setView("intro");
  }, [allChains, pressureOn]);

  const handleIntroReady = useCallback(() => {
    setView("transition");
  }, []);

  const handleTransitionContinue = useCallback(() => {
    setView("playing");
  }, []);

  const handleReveal = useCallback(() => {
    setRevealed(true);
  }, []);

  const handleCycleKP = useCallback((i: number) => {
    setKPMarks((prev) => {
      const next = [...prev];
      const cur = next[i] ?? "nailed";
      next[i] = KP_CYCLE[(KP_CYCLE.indexOf(cur) + 1) % KP_CYCLE.length];
      return next;
    });
  }, []);

  const handleContinue = useCallback(() => {
    if (!activeChain || !session) return;
    const step = activeSteps[stepIndex];
    if (!step) return;

    const coveragePct = coverageFromMarks(keyPointMarks);
    const rating = ratingFromCoverage(coveragePct);

    const result: OralMockStepResult = {
      chainId: activeChain.id,
      stepId: step.id,
      rating,
      keyPointMarks: [...keyPointMarks],
      overallFeel: overallFeel ?? "confident",
      coveragePct,
    };

    const existing = session.results.findIndex((r) => r.stepId === step.id);
    const newResults = existing >= 0
      ? session.results.map((r, idx) => (idx === existing ? result : r))
      : [...session.results, result];

    const updated = { ...session, results: newResults };
    setSession(updated);
    studyDb.oralMockSessions.put(updated).catch(console.error);

    // Advance
    if (stepIndex < activeSteps.length - 1) {
      setStepIndex((i) => i + 1);
      setRevealed(false);
    } else if (chainIndex < examChains.length - 1) {
      // Move to next chain
      setChainIndex((i) => i + 1);
      setStepIndex(0);
      setRevealed(false);
      setView("transition");
    } else {
      // All done
      const completed = { ...updated, completedAt: new Date().toISOString(), totalElapsedSeconds: elapsedSecs };
      setSession(completed);
      studyDb.oralMockSessions.put(completed).catch(console.error);
      setView("debrief");
    }
  }, [activeChain, activeSteps, stepIndex, chainIndex, examChains, session, keyPointMarks, overallFeel, elapsedSecs]);

  const handleEndExam = useCallback(() => {
    if (session && session.results.length > 0) {
      const completed = { ...session, completedAt: new Date().toISOString(), totalElapsedSeconds: elapsedSecs };
      setSession(completed);
      studyDb.oralMockSessions.put(completed).catch(console.error);
      setView("debrief");
    } else {
      setView("launch");
    }
  }, [session, elapsedSecs]);

  const handleRestart = useCallback(() => {
    setView("launch");
    setSession(null);
    setExamChains([]);
    setChainIndex(0);
    setStepIndex(0);
    setRevealed(false);
    setElapsedSecs(0);
    setKPMarks([]);
    setOverallFeel(null);
  }, []);

  if (!hasFeatureAccessForUser(user, "oral_mock")) {
    return <FeatureGate feature="oral_mock" />;
  }

  if (view === "intro") {
    return <ExaminerIntroScreen onReady={handleIntroReady} firstName={firstName} />;
  }

  if (view === "transition" && activeChain) {
    const prevChain = chainIndex > 0 ? examChains[chainIndex - 1] : undefined;
    return (
      <ChainTransitionScreen
        chain={activeChain}
        chainNumber={chainIndex + 1}
        totalChains={examChains.length}
        elapsedSecs={elapsedSecs}
        transitionPhrase={prevChain?.examinerTransition}
        onContinue={handleTransitionContinue}
      />
    );
  }

  if (view === "playing" && activeChain && activeSteps.length > 0) {
    return (
      <PlayerScreen
        chain={activeChain}
        steps={activeSteps}
        stepIndex={stepIndex}
        chainIndex={chainIndex}
        totalChains={examChains.length}
        revealed={revealed}
        pressureOn={pressureOn}
        elapsedSecs={elapsedSecs}
        keyPointMarks={keyPointMarks}
        overallFeel={overallFeel}
        onReveal={handleReveal}
        onCycleKeyPoint={handleCycleKP}
        onSetFeel={setOverallFeel}
        onContinue={handleContinue}
        onEndExam={handleEndExam}
      />
    );
  }

  if (view === "debrief" && session) {
    return (
      <DebriefScreen
        session={session}
        chains={allChains}
        onRestart={handleRestart}
      />
    );
  }

  return (
    <LaunchScreen
      pressureOn={pressureOn}
      setPressureOn={setPressureOn}
      onStart={handleStart}
    />
  );
}
