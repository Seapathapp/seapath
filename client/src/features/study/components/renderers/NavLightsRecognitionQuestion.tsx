import { useState } from "react";
import type { CSSProperties } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, Target } from "lucide-react";
import { NavLightsDiagram } from "../NavLightsDiagram";
import { markSavedForReview } from "../../services/studyProgressService";
import type {
  StudyQuestion,
  NavLightsClassification,
  NavLightsVesselType,
  NavLightsLength,
  NavLightsAspect,
  NavLightsSpecial,
  NavLightsUnderway,
  NavLightsMakingWay,
  NavLightsOther,
} from "../../types/study";

interface Props {
  question: StudyQuestion;
  disabled: boolean;
  onSubmit: (answer: unknown, isCorrect: boolean) => void;
}

type PartialClassification = Partial<NavLightsClassification>;

interface FieldDef {
  key: keyof NavLightsClassification;
  label: string;
  weight: number;
  color: string;
  options: { value: string; label: string }[];
}

const FIELD_DEFS: FieldDef[] = [
  {
    key: "vesselType",
    label: "Vessel Type",
    weight: 30,
    color: "#818cf8",
    options: [
      { value: "power_driven", label: "Power-driven" },
      { value: "sailing",      label: "Sailing" },
      { value: "any",          label: "Unknown" },
    ],
  },
  {
    key: "length",
    label: "Length",
    weight: 5,
    color: "#94a3b8",
    options: [
      { value: "over_50m",  label: "≥50 m" },
      { value: "under_50m", label: "<50 m" },
      { value: "over_20m",  label: ">20 m" },
      { value: "unknown",   label: "Unknown" },
    ],
  },
  {
    key: "aspect",
    label: "Aspect",
    weight: 20,
    color: "#22d3ee",
    options: [
      { value: "head_on",   label: "Head-on" },
      { value: "port",      label: "Port" },
      { value: "starboard", label: "Starboard" },
      { value: "stern",     label: "Stern" },
      { value: "any",       label: "Unknown" },
    ],
  },
  {
    key: "special",
    label: "Special Circumstances",
    weight: 15,
    color: "#fb923c",
    options: [
      { value: "none",    label: "None" },
      { value: "aground", label: "Aground" },
      { value: "towing",  label: "Towing" },
      { value: "ram",     label: "RAM" },
      { value: "anchor",  label: "Anchor" },
      { value: "fishing", label: "Fishing" },
      { value: "nuc",     label: "NUC" },
      { value: "unknown", label: "Unknown" },
    ],
  },
  {
    key: "underway",
    label: "Underway",
    weight: 15,
    color: "#4ade80",
    options: [
      { value: "yes",     label: "Yes" },
      { value: "no",      label: "No" },
      { value: "unknown", label: "Unknown" },
    ],
  },
  {
    key: "makingWay",
    label: "Making Way",
    weight: 15,
    color: "#f472b6",
    options: [
      { value: "making_way",          label: "Making way" },
      { value: "probably_making_way", label: "Probably making way" },
      { value: "not_making_way",      label: "Not making way" },
      { value: "unknown",             label: "Unknown" },
    ],
  },
  {
    key: "other",
    label: "Other",
    weight: 5,
    color: "#a78bfa",
    options: [
      { value: "none",            label: "None" },
      { value: "at_anchor",       label: "At anchor" },
      { value: "nuc_from_astern", label: "NUC from astern" },
      { value: "unknown",         label: "Unknown" },
    ],
  },
];

function scoreClassification(
  answer: NavLightsClassification,
  correct: NavLightsClassification
): number {
  let total = 0;
  for (const field of FIELD_DEFS) {
    if (correct[field.key] === "any" || answer[field.key] === correct[field.key]) {
      total += field.weight;
    }
  }
  return Math.min(100, total);
}

function labelFor(fieldKey: keyof NavLightsClassification, value: string): string {
  if (value === "any") return "Indeterminate";
  const field = FIELD_DEFS.find((f) => f.key === fieldKey);
  const opt = field?.options.find((o) => o.value === value);
  return opt?.label ?? value;
}

function ScoreRing({ score }: { score: number }) {
  const r = 36;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);
  const color = score === 100 ? "#4ade80" : score >= 60 ? "#fbbf24" : "#f87171";

  return (
    <div className="relative flex items-center justify-center">
      <svg width="88" height="88" viewBox="0 0 88 88">
        <circle cx="44" cy="44" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
        <motion.circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transform="rotate(-90 44 44)"
          transition={{ duration: 0.8, ease: "easeOut" }}
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-black text-white leading-none">{score}%</span>
        <span className="text-[8px] text-white/40 uppercase tracking-wide">score</span>
      </div>
    </div>
  );
}

export function NavLightsRecognitionQuestion({ question, disabled, onSubmit }: Props) {
  const [, navigate] = useLocation();
  const [classification, setClassification] = useState<PartialClassification>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [savedForReview, setSavedForReview] = useState(false);

  const correct = question.navLightsData?.correctClassification;
  const diagram = question.navLightsData?.diagramConfig;

  const allSelected =
    classification.vesselType !== undefined &&
    classification.length !== undefined &&
    classification.aspect !== undefined &&
    classification.special !== undefined &&
    classification.underway !== undefined &&
    classification.makingWay !== undefined &&
    classification.other !== undefined;

  function handleChipClick(key: keyof NavLightsClassification, value: string) {
    if (submitted || disabled) return;
    setClassification((prev) => ({ ...prev, [key]: value }));
  }

  function handleClassify() {
    if (!allSelected || !correct || submitted) return;
    const fullAnswer = classification as NavLightsClassification;
    const s = scoreClassification(fullAnswer, correct);
    setScore(s);
    setSubmitted(true);
    onSubmit(fullAnswer, s === 100);
  }

  async function handleSaveForReview() {
    await markSavedForReview(question.id, true);
    setSavedForReview(true);
  }

  const canClassify = allSelected && !submitted && !disabled;

  return (
    <div className="space-y-0">
      {/* Difficulty badges only — no stem text for recognition questions */}
      <div className="px-5 pt-5 pb-2 flex items-center gap-2">
        <span
          className="text-[10px] font-black uppercase tracking-wider rounded-full px-2.5 py-0.5"
          style={{
            background: "rgba(129,140,248,0.12)",
            color: "#818cf8",
            border: "1px solid rgba(129,140,248,0.3)",
          }}
        >
          Recognition
        </span>
        <span
          className="text-[10px] font-black uppercase tracking-wider rounded-full px-2.5 py-0.5"
          style={{
            background:
              question.difficulty === "hard"
                ? "rgba(248,113,113,0.1)"
                : question.difficulty === "medium"
                ? "rgba(251,191,36,0.1)"
                : "rgba(74,222,128,0.1)",
            color:
              question.difficulty === "hard"
                ? "#f87171"
                : question.difficulty === "medium"
                ? "#fbbf24"
                : "#4ade80",
            border: `1px solid ${
              question.difficulty === "hard"
                ? "rgba(248,113,113,0.25)"
                : question.difficulty === "medium"
                ? "rgba(251,191,36,0.25)"
                : "rgba(74,222,128,0.25)"
            }`,
          }}
        >
          {question.difficulty}
        </span>
      </div>

      {/* Diagram panel — label and per-light labels stripped so no hints are shown */}
      {diagram && (
        <div
          className="mx-5 mb-4 rounded-2xl overflow-hidden"
          style={{
            background: "#07090f",
            border: "1px solid rgba(129,140,248,0.25)",
            boxShadow: "0 0 40px rgba(129,140,248,0.08)",
          }}
        >
          <NavLightsDiagram
            config={{
              ...diagram,
              label: undefined,
              lights: diagram.lights.map((l) => ({ ...l, label: undefined })),
            }}
            className="w-full"
          />
        </div>
      )}

      <div style={{ height: "1px", margin: "0 20px", background: "rgba(255,255,255,0.06)" }} />

      {/* Classification fields */}
      <div className="px-5 pt-4 pb-3 space-y-4">
        {FIELD_DEFS.map((field) => {
          const selected = classification[field.key];
          return (
            <div key={field.key}>
              <div className="flex items-center gap-2 mb-2">
                <span
                  className="text-[10px] font-black uppercase tracking-wider"
                  style={{ color: field.color }}
                >
                  {field.label}
                </span>
                <span className="text-[9px] text-white/20">{field.weight}%</span>
                {submitted && correct && (
                  <span className="ml-auto">
                    {(correct[field.key] === "any" || classification[field.key] === correct[field.key]) ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-400" />
                    )}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {field.options.map((opt) => {
                  const isSelected = selected === opt.value;
                  const isCorrectVal = submitted && correct && correct[field.key] === opt.value;
                  const isWrongSelected = submitted && isSelected && !isCorrectVal;

                  let chipStyle: CSSProperties = {};
                  if (isCorrectVal && submitted) {
                    chipStyle = {
                      background: "rgba(74,222,128,0.15)",
                      border: "1px solid rgba(74,222,128,0.5)",
                      color: "#4ade80",
                      boxShadow: "0 0 8px rgba(74,222,128,0.2)",
                    };
                  } else if (isWrongSelected) {
                    chipStyle = {
                      background: "rgba(248,113,113,0.15)",
                      border: "1px solid rgba(248,113,113,0.5)",
                      color: "#f87171",
                    };
                  } else if (isSelected) {
                    chipStyle = {
                      background: `${field.color}22`,
                      border: `1px solid ${field.color}`,
                      color: field.color,
                      boxShadow: `0 0 8px ${field.color}33`,
                    };
                  } else {
                    chipStyle = {
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      color: "rgba(255,255,255,0.4)",
                    };
                  }

                  return (
                    <motion.button
                      key={opt.value}
                      whileTap={submitted || disabled ? {} : { scale: 0.92 }}
                      onClick={() => handleChipClick(field.key, opt.value)}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all"
                      style={{
                        ...chipStyle,
                        cursor: submitted || disabled ? "default" : "pointer",
                      }}
                    >
                      {opt.label}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Submit button */}
      {!submitted && (
        <div className="px-5 pb-5 pt-1">
          <motion.button
            onClick={canClassify ? handleClassify : undefined}
            animate={canClassify ? { scale: [1, 1.015, 1] } : {}}
            transition={canClassify ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : {}}
            className="w-full rounded-xl py-3.5 font-bold text-base transition-all"
            style={
              canClassify
                ? {
                    background: "linear-gradient(135deg, #1d4ed8, #0891b2)",
                    color: "#fff",
                    border: "none",
                    boxShadow: "0 4px 20px rgba(29,78,216,0.45), 0 0 0 1px rgba(6,182,212,0.4)",
                    cursor: "pointer",
                  }
                : {
                    background: "rgba(255,255,255,0.05)",
                    color: "rgba(255,255,255,0.2)",
                    border: "1px solid rgba(255,255,255,0.07)",
                    cursor: "not-allowed",
                  }
            }
          >
            <div className="flex items-center justify-center gap-2">
              <Target className="w-4 h-4" />
              Classify Vessel
            </div>
          </motion.button>
        </div>
      )}

      {/* Results panel */}
      <AnimatePresence>
        {submitted && correct && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mx-5 mb-5 rounded-2xl overflow-hidden"
            style={{
              background:
                score === 100
                  ? "rgba(74,222,128,0.06)"
                  : score >= 60
                  ? "rgba(251,191,36,0.06)"
                  : "rgba(248,113,113,0.06)",
              border: `1px solid ${
                score === 100
                  ? "rgba(74,222,128,0.25)"
                  : score >= 60
                  ? "rgba(251,191,36,0.25)"
                  : "rgba(248,113,113,0.25)"
              }`,
            }}
          >
            <div className="p-4 space-y-4">
              {/* Score ring + headline */}
              <div className="flex items-center gap-4">
                <ScoreRing score={score} />
                <div>
                  <p
                    className="text-base font-black"
                    style={{
                      color: score === 100 ? "#4ade80" : score >= 60 ? "#fbbf24" : "#f87171",
                    }}
                  >
                    {score === 100
                      ? "Perfect Classification!"
                      : score >= 60
                      ? "Almost — review missed fields"
                      : "Incorrect — study the breakdown"}
                  </p>
                  <p className="text-xs text-white/40 mt-0.5">
                    {score === 100 ? "All fields correct" : "Must be 100% to count as correct"}
                  </p>
                </div>
              </div>

              {/* Field-by-field table */}
              <div
                className="rounded-xl overflow-hidden"
                style={{ border: "1px solid rgba(255,255,255,0.07)" }}
              >
                <div
                  className="grid text-[9px] font-black uppercase tracking-wider px-3 py-2"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    gridTemplateColumns: "1fr 1fr 1fr auto",
                    color: "rgba(255,255,255,0.3)",
                  }}
                >
                  <span>Field</span>
                  <span>Your answer</span>
                  <span>Correct</span>
                  <span></span>
                </div>

                {FIELD_DEFS.map((field, i) => {
                  const yourVal = (classification as NavLightsClassification)[field.key];
                  const correctVal = correct[field.key];
                  const isRight = correctVal === "any" || yourVal === correctVal;

                  return (
                    <div
                      key={field.key}
                      className="grid items-center px-3 py-2"
                      style={{
                        gridTemplateColumns: "1fr 1fr 1fr auto",
                        background:
                          i % 2 === 0
                            ? "rgba(255,255,255,0.015)"
                            : "transparent",
                        borderTop: i > 0 ? "1px solid rgba(255,255,255,0.04)" : "none",
                      }}
                    >
                      <span
                        className="text-[10px] font-semibold"
                        style={{ color: field.color }}
                      >
                        {field.label}
                      </span>
                      <span
                        className="text-[10px]"
                        style={{ color: isRight ? "#4ade80" : "#f87171" }}
                      >
                        {labelFor(field.key, yourVal)}
                      </span>
                      <span className="text-[10px] text-green-300/80">
                        {labelFor(field.key, correctVal)}
                      </span>
                      <span>
                        {isRight ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-400" />
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Explanation */}
              {question.explanation && (
                <div
                  className="rounded-xl p-3"
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.07)",
                  }}
                >
                  <p className="text-[9px] font-black uppercase tracking-wider text-white/30 mb-1.5">
                    Explanation
                  </p>
                  <p className="text-xs text-white/60 leading-relaxed">
                    {question.explanation}
                  </p>
                </div>
              )}

              {/* Source ref */}
              {question.sourceReference && (
                <span
                  className="text-[10px] px-2.5 py-1 rounded-full font-mono"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "rgba(255,255,255,0.35)",
                  }}
                >
                  {question.sourceReference}
                </span>
              )}

              {/* Action buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSaveForReview}
                  disabled={savedForReview}
                  className="flex-1 text-[11px] font-semibold rounded-lg px-3 py-1.5 transition-all"
                  style={
                    savedForReview
                      ? {
                          background: "rgba(129,140,248,0.12)",
                          color: "#818cf8",
                          border: "1px solid rgba(129,140,248,0.3)",
                        }
                      : {
                          background: "rgba(255,255,255,0.05)",
                          color: "rgba(255,255,255,0.4)",
                          border: "1px solid rgba(255,255,255,0.1)",
                          cursor: "pointer",
                        }
                  }
                >
                  {savedForReview ? "Saved ✓" : "Add to Review"}
                </button>
                <button
                  onClick={() =>
                    navigate(
                      question.topicId
                        ? `/study/topic/${question.topicId}`
                        : "/study"
                    )
                  }
                  className="flex-1 text-[11px] font-semibold rounded-lg px-3 py-1.5 transition-all"
                  style={{
                    background: "rgba(59,130,246,0.15)",
                    color: "#93c5fd",
                    border: "1px solid rgba(59,130,246,0.3)",
                    cursor: "pointer",
                  }}
                >
                  Practice Similar
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
