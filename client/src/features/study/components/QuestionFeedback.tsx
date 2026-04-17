import { Zap, CheckCircle2, XCircle, Flame } from "lucide-react";
import { motion } from "framer-motion";
import { SourceReferenceChip } from "./SourceReferenceChip";
import type { StudyQuestion, StudySessionAnswer } from "../types/study";

interface QuestionFeedbackProps {
  question: StudyQuestion;
  answer: StudySessionAnswer;
  deferred?: boolean;
  xpEarned?: number | null;
  combo?: number;
}

const CORRECT_MESSAGES = [
  "Perfect!",
  "Nailed it!",
  "Excellent!",
  "Outstanding!",
  "On fire!",
  "Keep it up!",
  "Brilliant!",
];

const INCORRECT_MESSAGES = [
  "Keep pushing — you'll get it.",
  "Good try — study the answer below.",
  "Not quite — review and move on.",
  "Learning moment — check the answer.",
];

function pickMessage(pool: string[], seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return pool[Math.abs(hash) % pool.length];
}

export function QuestionFeedback({ question, answer, deferred, xpEarned, combo }: QuestionFeedbackProps) {
  if (deferred) {
    return (
      <div
        className="rounded-2xl p-4 text-center"
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <p className="text-sm text-white/40">Feedback will be shown at the end of the exam.</p>
      </div>
    );
  }

  const isCorrect = answer.isCorrect;
  const message = isCorrect
    ? pickMessage(CORRECT_MESSAGES, question.id)
    : pickMessage(INCORRECT_MESSAGES, question.id);

  const borderColor = isCorrect ? "rgba(74,222,128,0.35)" : "rgba(248,113,113,0.35)";
  const bgColor = isCorrect ? "rgba(74,222,128,0.07)" : "rgba(248,113,113,0.07)";
  const glowColor = isCorrect ? "rgba(74,222,128,0.15)" : "rgba(248,113,113,0.15)";
  const iconColor = isCorrect ? "#4ade80" : "#f87171";
  const headingColor = isCorrect ? "#4ade80" : "#f87171";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 280, damping: 22 }}
      className="rounded-2xl overflow-hidden"
      style={{
        background: bgColor,
        border: `1px solid ${borderColor}`,
        boxShadow: `0 0 32px ${glowColor}, 0 4px 16px rgba(0,0,0,0.3)`,
      }}
    >
      <div className="p-4 space-y-3">

        {/* Correct/incorrect header row */}
        <div className="flex items-center justify-between gap-3">
          <motion.div
            className="flex items-center gap-2 min-w-0"
            initial={isCorrect ? { scale: 0.5 } : { x: -8 }}
            animate={isCorrect ? { scale: 1 } : { x: [8, -5, 3, 0] }}
            transition={isCorrect
              ? { type: "spring", stiffness: 400, damping: 10, delay: 0.05 }
              : { duration: 0.35, ease: "easeOut" }
            }
          >
            {isCorrect
              ? <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: iconColor }} />
              : <XCircle className="w-5 h-5 shrink-0" style={{ color: iconColor }} />
            }
            <span className="font-black text-sm tracking-tight truncate" style={{ color: headingColor }}>
              {message}
            </span>
          </motion.div>

          {/* XP + combo chips */}
          <div className="flex items-center gap-1.5 shrink-0">
            {isCorrect && xpEarned != null && xpEarned > 0 && (
              <motion.div
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.15, type: "spring", stiffness: 400, damping: 12 }}
                className="flex items-center gap-1 rounded-full px-2 py-0.5"
                style={{
                  background: "rgba(245,158,11,0.15)",
                  border: "1px solid rgba(245,158,11,0.35)",
                }}
              >
                <Zap className="w-3 h-3 text-amber-400" />
                <span className="text-[10px] font-black text-amber-300 tabular-nums">+{xpEarned}</span>
              </motion.div>
            )}
            {isCorrect && combo != null && combo >= 2 && (
              <motion.div
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.25, type: "spring", stiffness: 400, damping: 12 }}
                className="flex items-center gap-1 rounded-full px-2 py-0.5"
                style={{
                  background: "rgba(249,115,22,0.15)",
                  border: "1px solid rgba(249,115,22,0.35)",
                }}
              >
                <Flame className="w-3 h-3 text-orange-400" />
                <span className="text-[10px] font-black text-orange-300 tabular-nums">{combo}×</span>
              </motion.div>
            )}
          </div>
        </div>

        {/* Correct answer reveal for incorrect answers */}
        {!isCorrect && question.questionType === "single_choice" && question.correctAnswer && (
          <div
            className="rounded-xl p-3"
            style={{ background: "rgba(74,222,128,0.07)", border: "1px solid rgba(74,222,128,0.2)" }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-green-400/70 mb-1">Correct Answer</p>
            <p className="text-sm font-medium text-green-300">
              {question.options?.find((o) => o.id === question.correctAnswer)?.value || String(question.correctAnswer)}
            </p>
          </div>
        )}

        {!isCorrect && question.questionType === "multiple_select" && Array.isArray(question.correctAnswer) && (
          <div
            className="rounded-xl p-3"
            style={{ background: "rgba(74,222,128,0.07)", border: "1px solid rgba(74,222,128,0.2)" }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-green-400/70 mb-1.5">Correct Answers</p>
            <div className="space-y-1">
              {(question.correctAnswer as string[]).map((id) => (
                <p key={id} className="text-sm font-medium text-green-300">
                  • {question.options?.find((o) => o.id === id)?.value || id}
                </p>
              ))}
            </div>
          </div>
        )}

        {!isCorrect && question.questionType === "match_pairs" && question.matchPairs && (
          <div
            className="rounded-xl p-3 space-y-1"
            style={{ background: "rgba(74,222,128,0.07)", border: "1px solid rgba(74,222,128,0.2)" }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-green-400/70 mb-1.5">Correct Pairings</p>
            {question.matchPairs.map((pair) => (
              <div key={pair.id} className="flex items-center gap-2 text-xs text-white/60">
                <span>{pair.left}</span>
                <span className="text-green-400">→</span>
                <span>{pair.right}</span>
              </div>
            ))}
          </div>
        )}

        {!isCorrect && question.questionType === "categorize" && question.categorizeItems && question.categories && (
          <div
            className="rounded-xl p-3 space-y-1"
            style={{ background: "rgba(74,222,128,0.07)", border: "1px solid rgba(74,222,128,0.2)" }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-green-400/70 mb-1.5">Correct Categories</p>
            {question.categorizeItems.map((item) => {
              const cat = question.categories!.find((c) => c.id === item.correctCategoryId);
              return (
                <div key={item.id} className="flex items-center gap-2 text-xs text-white/60">
                  <span>{item.label}</span>
                  <span className="text-green-400">→</span>
                  <span>{cat?.label || item.correctCategoryId}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Explanation */}
        {question.explanation && (
          <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "10px" }}>
            <p className="text-xs text-white/55 leading-relaxed">{question.explanation}</p>
          </div>
        )}

        {/* Source reference */}
        {question.sourceReference && (
          <SourceReferenceChip reference={question.sourceReference} />
        )}

        {/* Oral confidence label */}
        {answer.confidenceRating && (
          <p className="text-[10px] text-white/30">
            Self-rated: {["", "Again", "Hard", "Good", "Easy"][answer.confidenceRating]}
          </p>
        )}
      </div>
    </motion.div>
  );
}
