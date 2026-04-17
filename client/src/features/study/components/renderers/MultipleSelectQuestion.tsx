import { motion } from "framer-motion";
import { Check } from "lucide-react";
import type { StudyQuestion } from "../../types/study";

interface MultipleSelectQuestionProps {
  question: StudyQuestion;
  value: string[];
  onChange: (value: string[]) => void;
  disabled: boolean;
  onGradient?: boolean;
  correctAnswers?: string[] | null;
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

export function MultipleSelectQuestion({
  question, value, onChange, disabled, correctAnswers,
}: MultipleSelectQuestionProps) {
  if (!question.options) return null;

  const toggleOption = (optionId: string) => {
    if (value.includes(optionId)) {
      onChange(value.filter((id) => id !== optionId));
    } else {
      onChange([...value, optionId]);
    }
  };

  return (
    <div className="space-y-2.5">
      <p className="text-[11px] font-medium text-white/40 uppercase tracking-wider mb-1">Select all that apply</p>
      {question.options.map((option, index) => {
        const isSelected = value.includes(option.id);
        const isCorrect = disabled && correctAnswers != null && correctAnswers.includes(option.id);
        const isWrong = disabled && isSelected && !isCorrect && correctAnswers != null;

        let borderColor = "rgba(255,255,255,0.1)";
        let bgColor = "rgba(255,255,255,0.04)";
        let labelBg = "rgba(255,255,255,0.1)";
        let labelColor = "#ffffff80";
        let textColor = "#ffffff80";
        let boxShadow = "none";

        if (isSelected && !disabled) {
          borderColor = "rgba(59,130,246,0.7)";
          bgColor = "rgba(59,130,246,0.12)";
          labelBg = "rgba(59,130,246,0.8)";
          labelColor = "#ffffff";
          textColor = "#ffffff";
          boxShadow = "0 0 0 1px rgba(59,130,246,0.5), 0 4px 16px rgba(59,130,246,0.2)";
        } else if (isCorrect) {
          borderColor = "rgba(74,222,128,0.6)";
          bgColor = "rgba(74,222,128,0.08)";
          labelBg = "rgba(74,222,128,0.3)";
          labelColor = "#4ade80";
          textColor = "#4ade80";
          boxShadow = "0 0 0 1px rgba(74,222,128,0.3)";
        } else if (isWrong) {
          borderColor = "rgba(248,113,113,0.5)";
          bgColor = "rgba(248,113,113,0.06)";
          labelBg = "rgba(248,113,113,0.2)";
          labelColor = "#f87171";
          textColor = "#f87171";
        }

        return (
          <motion.button
            key={option.id}
            type="button"
            disabled={disabled}
            onClick={() => toggleOption(option.id)}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04, duration: 0.2 }}
            whileTap={!disabled ? { scale: 0.98 } : {}}
            className="w-full text-left rounded-xl transition-all flex items-center gap-3 p-3.5"
            style={{
              background: bgColor,
              border: `1px solid ${borderColor}`,
              boxShadow,
              cursor: disabled ? "default" : "pointer",
            }}
          >
            <span
              className="flex items-center justify-center w-8 h-8 rounded-lg text-xs font-black shrink-0 transition-all"
              style={{ background: labelBg, color: labelColor }}
            >
              {(isSelected && !disabled) ? <Check className="w-4 h-4" /> : OPTION_LETTERS[index]}
            </span>
            <span className="text-sm font-medium leading-snug transition-colors" style={{ color: textColor }}>
              {option.value}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
