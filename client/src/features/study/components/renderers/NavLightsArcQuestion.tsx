import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle } from "lucide-react";
import { NavLightsArcDiagram } from "../NavLightsArcDiagram";
import type { StudyQuestion } from "../../types/study";

interface Props {
  question: StudyQuestion;
  disabled: boolean;
  onSubmit: (answer: unknown, isCorrect: boolean) => void;
}

const DIFFICULTY_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  easy:   { bg: "rgba(74,222,128,0.1)",  text: "#4ade80", border: "rgba(74,222,128,0.25)" },
  medium: { bg: "rgba(251,191,36,0.1)",  text: "#fbbf24", border: "rgba(251,191,36,0.25)" },
  hard:   { bg: "rgba(248,113,113,0.1)", text: "#f87171", border: "rgba(248,113,113,0.25)" },
};

export function NavLightsArcQuestion({ question, disabled, onSubmit }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const arcData = question.navLightsArcData;
  if (!arcData) return null;

  const diffStyle = DIFFICULTY_STYLES[question.difficulty] ?? DIFFICULTY_STYLES.medium;
  const correct = arcData.correctAnswer;
  const isCorrect = selected === correct;

  function handleSubmit() {
    if (!selected || submitted) return;
    setSubmitted(true);
    onSubmit(selected, selected === correct);
  }

  function chipStyle(optionId: string): React.CSSProperties {
    if (!submitted) {
      const isSelected = selected === optionId;
      return {
        background: isSelected
          ? "linear-gradient(135deg, rgba(79,70,229,0.45), rgba(124,58,237,0.45))"
          : "rgba(255,255,255,0.05)",
        border: isSelected
          ? "1.5px solid rgba(129,140,248,0.7)"
          : "1.5px solid rgba(255,255,255,0.1)",
        color: isSelected ? "#e0e7ff" : "rgba(255,255,255,0.65)",
        cursor: disabled ? "not-allowed" : "pointer",
        transition: "all 0.18s",
      };
    }
    if (optionId === correct) {
      return {
        background: "rgba(74,222,128,0.18)",
        border: "1.5px solid rgba(74,222,128,0.6)",
        color: "#4ade80",
        cursor: "default",
      };
    }
    if (optionId === selected) {
      return {
        background: "rgba(248,113,113,0.15)",
        border: "1.5px solid rgba(248,113,113,0.5)",
        color: "#f87171",
        cursor: "default",
      };
    }
    return {
      background: "rgba(255,255,255,0.03)",
      border: "1.5px solid rgba(255,255,255,0.07)",
      color: "rgba(255,255,255,0.3)",
      cursor: "default",
    };
  }

  return (
    <div className="flex flex-col gap-0">
      <div className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <span
            className="text-[10px] font-black uppercase tracking-wider rounded-full px-2.5 py-0.5"
            style={{
              background: diffStyle.bg,
              color: diffStyle.text,
              border: `1px solid ${diffStyle.border}`,
            }}
          >
            {question.difficulty}
          </span>
        </div>
        <h3 className="text-base font-semibold text-white leading-relaxed">
          {question.stem}
        </h3>
      </div>

      <div style={{ height: "1px", background: "rgba(255,255,255,0.06)" }} />

      <div className="flex flex-col items-center py-5 px-4 gap-5"
        style={{ background: "rgba(6,8,20,0.6)" }}>
        <NavLightsArcDiagram arcs={arcData.arcs} size={200} />

        <div className="grid grid-cols-2 gap-2.5 w-full max-w-xs">
          {arcData.options.map((opt) => (
            <motion.button
              key={opt.id}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                if (disabled || submitted) return;
                setSelected(opt.id);
              }}
              className="rounded-xl px-3 py-3 text-sm font-bold text-center"
              style={chipStyle(opt.id)}
            >
              <span className="flex items-center justify-center gap-1.5">
                {submitted && opt.id === correct && (
                  <CheckCircle2 size={14} className="flex-shrink-0" />
                )}
                {submitted && opt.id === selected && opt.id !== correct && (
                  <XCircle size={14} className="flex-shrink-0" />
                )}
                {opt.label}
              </span>
            </motion.button>
          ))}
        </div>

        <AnimatePresence>
          {!submitted && !disabled && (
            <motion.button
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              onClick={handleSubmit}
              disabled={!selected}
              className="w-full max-w-xs h-12 rounded-xl font-bold text-base py-3"
              style={selected ? {
                background: "linear-gradient(135deg, #1d4ed8, #0891b2)",
                color: "#ffffff",
                border: "none",
                boxShadow: "0 4px 20px rgba(29,78,216,0.4)",
                cursor: "pointer",
              } : {
                background: "rgba(255,255,255,0.06)",
                color: "rgba(255,255,255,0.25)",
                border: "1px solid rgba(255,255,255,0.08)",
                cursor: "not-allowed",
              }}
            >
              Submit Answer
            </motion.button>
          )}
        </AnimatePresence>

        {submitted && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-xs rounded-xl p-4 text-sm"
            style={{
              background: isCorrect ? "rgba(74,222,128,0.1)" : "rgba(248,113,113,0.1)",
              border: `1px solid ${isCorrect ? "rgba(74,222,128,0.3)" : "rgba(248,113,113,0.3)"}`,
            }}
          >
            <div className="flex items-center gap-2 mb-2">
              {isCorrect
                ? <CheckCircle2 size={16} className="text-green-400 flex-shrink-0" />
                : <XCircle size={16} className="text-red-400 flex-shrink-0" />}
              <span className={`font-bold text-sm ${isCorrect ? "text-green-400" : "text-red-400"}`}>
                {isCorrect ? "Correct!" : "Incorrect"}
              </span>
            </div>
            {question.explanation && (
              <p className="text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.65)" }}>
                {question.explanation}
              </p>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
