import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, Timer, ChevronRight } from "lucide-react";
import type { StudyQuestion } from "../../types/study";

interface OralPromptQuestionProps {
  question: StudyQuestion;
  revealed: boolean;
  onReveal: () => void;
  onSelfRate: (rating: 1 | 2 | 3 | 4) => void;
}

const RATE_OPTIONS: {
  value: 1 | 2 | 3 | 4;
  label: string;
  bg: string;
  border: string;
  text: string;
  glow: string;
}[] = [
  {
    value: 1, label: "Again",
    bg: "rgba(239,68,68,0.15)", border: "rgba(239,68,68,0.4)",
    text: "#f87171", glow: "rgba(239,68,68,0.2)",
  },
  {
    value: 2, label: "Hard",
    bg: "rgba(249,115,22,0.15)", border: "rgba(249,115,22,0.4)",
    text: "#fb923c", glow: "rgba(249,115,22,0.2)",
  },
  {
    value: 3, label: "Good",
    bg: "rgba(34,197,94,0.15)", border: "rgba(34,197,94,0.4)",
    text: "#4ade80", glow: "rgba(34,197,94,0.2)",
  },
  {
    value: 4, label: "Easy",
    bg: "rgba(6,182,212,0.15)", border: "rgba(6,182,212,0.4)",
    text: "#22d3ee", glow: "rgba(6,182,212,0.2)",
  },
];

const COUNTDOWN_SECONDS = 90;

function formatTimerDisplay(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function OralPromptQuestion({ question, revealed, onReveal, onSelfRate }: OralPromptQuestionProps) {
  // Timer starts immediately when question mounts — no manual "Start" click needed
  const [timeLeft, setTimeLeft] = useState(COUNTDOWN_SECONDS);
  const [timerKey, setTimerKey] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (revealed) return;
    setTimeLeft(COUNTDOWN_SECONDS);
    intervalRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(intervalRef.current!);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [revealed, timerKey]);

  // Reset restarts the countdown by bumping timerKey (re-runs the effect)
  const handleResetTimer = () => { setTimerKey((k) => k + 1); };

  const timerPercent = (timeLeft / COUNTDOWN_SECONDS) * 100;
  const timerColor = timeLeft > 45 ? "#22d3ee" : timeLeft > 20 ? "#fbbf24" : "#f87171";

  if (!question.oralPrompt) return null;

  return (
    <div className="space-y-4">
      {/* Challenge card */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl p-5 relative overflow-hidden"
        style={{
          background: "linear-gradient(135deg, rgba(6,182,212,0.08) 0%, rgba(8,145,178,0.05) 100%)",
          border: "1px solid rgba(6,182,212,0.25)",
          boxShadow: "0 0 24px rgba(6,182,212,0.08), inset 0 1px 0 rgba(6,182,212,0.15)",
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(circle at 10% 10%, rgba(6,182,212,0.12) 0%, transparent 60%)" }}
        />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-3">
            <div
              className="rounded-full px-2 py-0.5"
              style={{ background: "rgba(6,182,212,0.15)", border: "1px solid rgba(6,182,212,0.3)" }}
            >
              <span className="text-[9px] font-black uppercase tracking-widest text-cyan-400">Oral Challenge</span>
            </div>
          </div>
          <p className="text-base font-medium text-white leading-relaxed">{question.oralPrompt.promptText}</p>
        </div>
      </motion.div>

      {/* Pre-reveal: timer + reveal button */}
      <AnimatePresence>
        {!revealed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3"
          >
            {/* Timer — starts immediately on question mount */}
            <div className="flex flex-col items-center gap-2">
              <div className="relative w-20 h-20">
                <svg width="80" height="80" className="-rotate-90">
                  <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
                  <motion.circle
                    cx="40" cy="40" r="34" fill="none"
                    stroke={timerColor}
                    strokeWidth="4" strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 34}
                    strokeDashoffset={2 * Math.PI * 34 * (1 - timerPercent / 100)}
                    style={{ filter: `drop-shadow(0 0 4px ${timerColor})` }}
                    transition={{ duration: 0.5 }}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-sm font-black tabular-nums" style={{ color: timerColor }}>{formatTimerDisplay(timeLeft)}</span>
                </div>
              </div>
              {timeLeft === 0 ? (
                <Button
                  onClick={handleResetTimer}
                  size="sm"
                  className="gap-1.5 text-white border-0"
                  style={{ background: "rgba(6,182,212,0.2)", border: "1px solid rgba(6,182,212,0.35)" }}
                >
                  <Timer className="w-4 h-4 text-cyan-400" />
                  Reset Timer
                </Button>
              ) : (
                <p className="text-xs text-white/40">Think through your answer</p>
              )}
            </div>

            {/* Reveal button */}
            <Button
              onClick={onReveal}
              className="w-full h-12 gap-2 font-bold text-white border-0"
              style={{
                background: "linear-gradient(135deg, rgba(6,182,212,0.3) 0%, rgba(8,145,178,0.3) 100%)",
                border: "1px solid rgba(6,182,212,0.4)",
                boxShadow: "0 4px 16px rgba(6,182,212,0.15)",
              }}
            >
              <Eye className="w-5 h-5 text-cyan-300" />
              Reveal Model Answer
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Post-reveal: model answer + self-rating */}
      <AnimatePresence>
        {revealed && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            className="space-y-4"
          >
            {/* Model answer card */}
            <div
              className="rounded-2xl p-4 space-y-3"
              style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              <div className="flex items-center gap-2">
                <ChevronRight className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">Model Answer</span>
              </div>
              <p className="text-sm text-white/80 leading-relaxed">{question.oralPrompt.modelAnswer}</p>
              {question.oralPrompt.keyPoints && question.oralPrompt.keyPoints.length > 0 && (
                <div className="space-y-1 pt-1" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/30 pt-2">Key Points</p>
                  {question.oralPrompt.keyPoints.map((point, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="text-cyan-400 mt-0.5 text-xs">•</span>
                      <span className="text-xs text-white/60 leading-relaxed">{point}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Self-rating */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-center text-white/50 uppercase tracking-wider">How did you do?</p>
              <div className="grid grid-cols-4 gap-2">
                {RATE_OPTIONS.map((opt) => (
                  <motion.button
                    key={opt.value}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => onSelfRate(opt.value)}
                    className="rounded-xl py-3 text-xs font-black transition-all"
                    style={{
                      background: opt.bg,
                      border: `1px solid ${opt.border}`,
                      color: opt.text,
                      boxShadow: `0 4px 12px ${opt.glow}`,
                    }}
                  >
                    {opt.label}
                  </motion.button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
