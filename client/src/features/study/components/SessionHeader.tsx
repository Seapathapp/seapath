import { ArrowLeft, X, Flame, Zap } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { StudySessionMode } from "../types/study";

interface SessionHeaderProps {
  mode: StudySessionMode;
  topicLabel?: string;
  currentIndex: number;
  totalQuestions: number;
  combo?: number;
  sessionXP?: number;
  onBack?: () => void;
  onExit?: () => void;
  onGradient?: boolean;
}

const MODE_LABELS: Record<StudySessionMode, string> = {
  continue:        "Continue",
  topic:           "Mission",
  quick_drill:     "Quick Fire",
  mistakes:        "Mistake Revenge",
  mock_exam:       "Mock Challenge",
  review:          "Review Mission",
  oral:            "Oral Prep",
  boss_challenge:  "Boss Challenge",
  radar_plot:      "Radar & Rule 19",
};

const MODE_ACCENTS: Record<StudySessionMode, { bg: string; text: string }> = {
  continue:        { bg: "rgba(59,130,246,0.25)",  text: "#93c5fd" },
  topic:           { bg: "rgba(59,130,246,0.25)",  text: "#93c5fd" },
  quick_drill:     { bg: "rgba(245,158,11,0.25)",  text: "#fcd34d" },
  mistakes:        { bg: "rgba(239,68,68,0.25)",   text: "#fca5a5" },
  mock_exam:       { bg: "rgba(6,182,212,0.25)",   text: "#67e8f9" },
  review:          { bg: "rgba(34,197,94,0.25)",   text: "#86efac" },
  oral:            { bg: "rgba(6,182,212,0.25)",   text: "#67e8f9" },
  boss_challenge:  { bg: "rgba(245,158,11,0.25)",  text: "#fbbf24" },
  radar_plot:      { bg: "rgba(0,200,100,0.2)",    text: "#6ee7b7" },
};

export function SessionHeader({
  mode, topicLabel, currentIndex, totalQuestions,
  combo = 0, sessionXP = 0,
  onBack, onExit, onGradient,
}: SessionHeaderProps) {
  const accent = MODE_ACCENTS[mode];

  return (
    <div
      className="flex items-center gap-2 py-2 px-1"
      style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
    >
      {onBack && (
        <button
          onClick={onBack}
          title="Back"
          className={cn(
            "h-8 w-8 shrink-0 rounded-full flex items-center justify-center transition-all active:scale-90",
            onGradient ? "text-white/50 hover:text-white/80" : "text-white/40 hover:text-white/70"
          )}
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
      )}

      {/* Mode accent pill */}
      <div
        className="flex items-center gap-1.5 rounded-full px-2.5 py-1 shrink-0"
        style={{ background: accent.bg }}
      >
        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: accent.text }}>
          {MODE_LABELS[mode]}
        </span>
      </div>

      {/* Topic label */}
      {topicLabel && (
        <p className="text-[11px] text-white/40 truncate flex-1 min-w-0">{topicLabel}</p>
      )}

      {/* Right side: combo + XP + progress + avatar + exit */}
      <div className="flex items-center gap-1.5 ml-auto shrink-0">

        {/* Live combo badge */}
        <AnimatePresence>
          {combo >= 2 && (
            <motion.div
              key={combo}
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 15 }}
              className="flex items-center gap-0.5 rounded-full px-2 py-0.5"
              style={{
                background: "rgba(249,115,22,0.2)",
                border: "1px solid rgba(249,115,22,0.4)",
              }}
            >
              <Flame className="w-3 h-3 text-orange-400" />
              <span className="text-[10px] font-black text-orange-300 tabular-nums">{combo}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Session XP counter — always visible as live tracker */}
        <motion.div
          key={sessionXP}
          initial={{ scale: 0.9 }}
          animate={sessionXP > 0 ? { scale: [0.9, 1.15, 1] } : { scale: 1 }}
          transition={{ duration: 0.3 }}
          className="flex items-center gap-0.5 rounded-full px-2 py-0.5"
          style={{
            background: sessionXP > 0 ? "rgba(245,158,11,0.15)" : "rgba(255,255,255,0.06)",
            border: `1px solid ${sessionXP > 0 ? "rgba(245,158,11,0.3)" : "rgba(255,255,255,0.1)"}`,
          }}
        >
          <Zap className="w-3 h-3" style={{ color: sessionXP > 0 ? "#fbbf24" : "rgba(255,255,255,0.3)" }} />
          <span
            className="text-[10px] font-black tabular-nums"
            style={{ color: sessionXP > 0 ? "#fcd34d" : "rgba(255,255,255,0.3)" }}
          >
            {sessionXP}
          </span>
        </motion.div>

        {/* Progress counter */}
        <span className="text-sm font-bold text-white tabular-nums">
          {currentIndex + 1}
          <span className="text-white/40 font-normal">/{totalQuestions}</span>
        </span>

        {onExit && (
          <button
            onClick={onExit}
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all"
            style={{
              background: "rgba(255,255,255,0.07)",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "rgba(255,255,255,0.5)",
            }}
          >
            <X className="w-3 h-3" />
            <span>Exit</span>
          </button>
        )}
      </div>
    </div>
  );
}
