import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SingleChoiceQuestion } from "./renderers/SingleChoiceQuestion";
import { MultipleSelectQuestion } from "./renderers/MultipleSelectQuestion";
import { MatchPairsQuestion } from "./renderers/MatchPairsQuestion";
import { CategorizeQuestion } from "./renderers/CategorizeQuestion";
import { OralPromptQuestion } from "./renderers/OralPromptQuestion";
import { NavLightsRecognitionQuestion } from "./renderers/NavLightsRecognitionQuestion";
import { NavLightsArcQuestion } from "./renderers/NavLightsArcQuestion";
import { BuoyageRecognitionQuestion } from "./renderers/BuoyageRecognitionQuestion";
import { RadarPlottingQuestion } from "./renderers/RadarPlottingQuestion";
import type { StudyQuestion } from "../types/study";

interface QuestionRendererProps {
  question: StudyQuestion;
  disabled: boolean;
  onSubmit: (answer: unknown, isCorrect: boolean) => void;
  onOralSubmit?: (rating: 1 | 2 | 3 | 4) => void;
  onGradient?: boolean;
}

function checkAnswer(question: StudyQuestion, answer: unknown): boolean {
  switch (question.questionType) {
    case "single_choice":
      return answer === question.correctAnswer;
    case "multiple_select": {
      const submitted = (answer as string[]).sort();
      const correct = (question.correctAnswer as string[]).sort();
      return submitted.length === correct.length && submitted.every((v, i) => v === correct[i]);
    }
    case "match_pairs": {
      const pairs = answer as Record<string, string>;
      if (!question.matchPairs) return false;
      return question.matchPairs.every((p) => pairs[p.id] === p.id);
    }
    case "categorize": {
      const assignments = answer as Record<string, string>;
      if (!question.categorizeItems) return false;
      return question.categorizeItems.every((item) => assignments[item.id] === item.correctCategoryId);
    }
    case "nav_lights_recognition":
      return false;
    case "nav_lights_arc":
      return false;
    default:
      return false;
  }
}

const DIFFICULTY_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  easy:   { bg: "rgba(74,222,128,0.1)",  text: "#4ade80", border: "rgba(74,222,128,0.25)" },
  medium: { bg: "rgba(251,191,36,0.1)",  text: "#fbbf24", border: "rgba(251,191,36,0.25)" },
  hard:   { bg: "rgba(248,113,113,0.1)", text: "#f87171", border: "rgba(248,113,113,0.25)" },
};

export function QuestionRenderer({ question, disabled, onSubmit, onOralSubmit, onGradient }: QuestionRendererProps) {
  const [singleValue, setSingleValue] = useState<string | null>(null);
  const [multiValue, setMultiValue] = useState<string[]>([]);
  const [matchValue, setMatchValue] = useState<Record<string, string>>({});
  const [categorizeValue, setCategorizeValue] = useState<Record<string, string>>({});
  const [oralRevealed, setOralRevealed] = useState(false);

  if (question.questionType === "nav_lights_recognition") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="rounded-2xl overflow-hidden"
        style={{
          background: "linear-gradient(160deg, rgba(10,12,24,0.95) 0%, rgba(7,9,15,0.98) 100%)",
          border: "1px solid rgba(129,140,248,0.18)",
          boxShadow: "0 4px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(129,140,248,0.08)",
        }}
      >
        <NavLightsRecognitionQuestion
          question={question}
          disabled={disabled}
          onSubmit={onSubmit}
        />
      </motion.div>
    );
  }

  if (question.questionType === "nav_lights_arc") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="rounded-2xl overflow-hidden"
        style={{
          background: "linear-gradient(160deg, rgba(10,12,24,0.95) 0%, rgba(7,9,15,0.98) 100%)",
          border: "1px solid rgba(129,140,248,0.18)",
          boxShadow: "0 4px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(129,140,248,0.08)",
        }}
      >
        <NavLightsArcQuestion
          question={question}
          disabled={disabled}
          onSubmit={onSubmit}
        />
      </motion.div>
    );
  }

  if (question.questionType === "buoyage_recognition") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="rounded-2xl overflow-hidden"
        style={{
          background: "linear-gradient(160deg, rgba(15,8,4,0.97) 0%, rgba(8,5,2,0.99) 100%)",
          border: "1px solid rgba(251,146,60,0.18)",
          boxShadow: "0 4px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(251,146,60,0.08)",
        }}
      >
        <BuoyageRecognitionQuestion
          question={question}
          disabled={disabled}
          onSubmit={onSubmit}
        />
      </motion.div>
    );
  }

  if (question.questionType === "radar_scenario") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="rounded-2xl overflow-hidden"
        style={{
          background: "linear-gradient(160deg, rgba(2,12,8,0.98) 0%, rgba(1,6,4,0.99) 100%)",
          border: "1px solid rgba(0,200,100,0.18)",
          boxShadow: "0 4px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(0,200,100,0.06)",
        }}
      >
        <RadarPlottingQuestion
          question={question}
          disabled={disabled}
          onSubmit={onSubmit}
        />
      </motion.div>
    );
  }

  const handleSubmit = () => {
    let answer: unknown;
    switch (question.questionType) {
      case "single_choice":  answer = singleValue; break;
      case "multiple_select": answer = multiValue; break;
      case "match_pairs":    answer = matchValue; break;
      case "categorize":     answer = categorizeValue; break;
      default: return;
    }
    const isCorrect = checkAnswer(question, answer);
    onSubmit(answer, isCorrect);
  };

  const canSubmit = (() => {
    switch (question.questionType) {
      case "single_choice":   return singleValue !== null;
      case "multiple_select": return multiValue.length > 0;
      case "match_pairs":     return question.matchPairs ? Object.keys(matchValue).length === question.matchPairs.length : false;
      case "categorize":      return question.categorizeItems ? Object.keys(categorizeValue).length === question.categorizeItems.length : false;
      case "oral_prompt":     return false;
      default:                return false;
    }
  })();

  const diffStyle = DIFFICULTY_STYLES[question.difficulty] ?? DIFFICULTY_STYLES.medium;

  const correctAnswerForDisplay = disabled
    ? (question.questionType === "single_choice" ? (question.correctAnswer as string | null) : null)
    : null;

  const correctAnswersForDisplay = disabled && question.questionType === "multiple_select"
    ? (question.correctAnswer as string[] | null)
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-2xl"
      style={{
        overflow: "clip",
        background: "linear-gradient(160deg, rgba(255,255,255,0.055) 0%, rgba(255,255,255,0.03) 100%)",
        border: "1px solid rgba(255,255,255,0.1)",
        boxShadow: "0 4px 24px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.06)",
      }}
    >
      {/* Question stem area — sticky on mobile so it stays visible while answers scroll */}
      <div
        className="p-5 space-y-4 sticky top-0 z-10 rounded-t-2xl md:static md:rounded-none"
        style={{ background: "linear-gradient(160deg, #0e1022 0%, #0b0e1d 100%)" }}
      >
        {/* Difficulty badge */}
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

        {/* Stem */}
        <h3 className="text-base font-semibold text-white leading-relaxed">
          {question.stem}
        </h3>

        {/* Image */}
        {question.mediaUrl && (
          <div className="rounded-xl overflow-hidden flex items-center justify-center min-h-[200px]"
            style={{ background: "rgba(0,0,0,0.3)" }}>
            <img src={question.mediaUrl} alt="Question diagram" className="w-full max-h-[420px] object-contain" />
          </div>
        )}
      </div>

      {/* Divider */}
      <div style={{ height: "1px", background: "rgba(255,255,255,0.06)" }} />

      {/* Answer options area */}
      <div className="p-5 space-y-4">
        {question.questionType === "single_choice" && (
          <SingleChoiceQuestion
            question={question}
            value={singleValue}
            onChange={setSingleValue}
            disabled={disabled}
            correctAnswer={correctAnswerForDisplay}
          />
        )}

        {question.questionType === "multiple_select" && (
          <MultipleSelectQuestion
            question={question}
            value={multiValue}
            onChange={setMultiValue}
            disabled={disabled}
            correctAnswers={correctAnswersForDisplay}
          />
        )}

        {question.questionType === "match_pairs" && (
          <MatchPairsQuestion
            question={question}
            value={matchValue}
            onChange={setMatchValue}
            disabled={disabled}
          />
        )}

        {question.questionType === "categorize" && (
          <CategorizeQuestion
            question={question}
            value={categorizeValue}
            onChange={setCategorizeValue}
            disabled={disabled}
          />
        )}

        {question.questionType === "oral_prompt" && (
          <OralPromptQuestion
            question={question}
            revealed={oralRevealed}
            onReveal={() => setOralRevealed(true)}
            onSelfRate={(rating) => onOralSubmit?.(rating)}
          />
        )}

        {/* Submit button — animated when ready */}
        {question.questionType !== "oral_prompt" && !disabled && (
          <AnimatePresence>
            <motion.button
              key={canSubmit ? "active" : "inactive"}
              onClick={canSubmit ? handleSubmit : undefined}
              animate={canSubmit ? { scale: [1, 1.02, 1] } : {}}
              transition={canSubmit ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" } : {}}
              className="w-full h-13 rounded-xl font-bold text-base py-3.5 transition-all"
              style={canSubmit ? {
                background: "linear-gradient(135deg, #1d4ed8, #0891b2)",
                color: "#ffffff",
                border: "none",
                boxShadow: "0 4px 20px rgba(29,78,216,0.45), 0 0 0 1px rgba(6,182,212,0.4)",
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
          </AnimatePresence>
        )}
      </div>
    </motion.div>
  );
}
