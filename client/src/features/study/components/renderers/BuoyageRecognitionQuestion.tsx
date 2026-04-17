import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, Anchor } from "lucide-react";
import { BuoyageDiagram } from "../BuoyageDiagram";
import { markSavedForReview } from "../../services/studyProgressService";
import type {
  StudyQuestion,
  BuoyageClassification,
} from "../../types/study";

interface Props {
  question: StudyQuestion;
  disabled: boolean;
  onSubmit: (answer: unknown, isCorrect: boolean) => void;
}

type PartialBuoyage = Partial<BuoyageClassification>;

interface FieldDef {
  key: keyof BuoyageClassification;
  label: string;
  emoji: string;
  weight: number;
  color: string;
  options: { value: string; label: string }[];
}

const FIELD_DEFS: FieldDef[] = [
  {
    key: "buoyType",
    label: "What type of buoy is this?",
    emoji: "⚓",
    weight: 30,
    color: "#818cf8",
    options: [
      { value: "port_lateral", label: "Port lateral" },
      { value: "starboard_lateral", label: "Starboard lateral" },
      { value: "preferred_channel_to_starboard", label: "Preferred channel → starboard" },
      { value: "preferred_channel_to_port", label: "Preferred channel → port" },
      { value: "north_cardinal", label: "North cardinal" },
      { value: "east_cardinal", label: "East cardinal" },
      { value: "south_cardinal", label: "South cardinal" },
      { value: "west_cardinal", label: "West cardinal" },
      { value: "isolated_danger", label: "Isolated danger" },
      { value: "safe_water", label: "Safe water" },
      { value: "special_mark", label: "Special mark" },
    ],
  },
  {
    key: "meaning",
    label: "What does this mark mean?",
    emoji: "🧭",
    weight: 25,
    color: "#22d3ee",
    options: [
      { value: "port_side_of_channel", label: "Port side of channel" },
      { value: "starboard_side_of_channel", label: "Starboard side of channel" },
      { value: "safe_water_all_around", label: "Safe water all around" },
      { value: "danger_with_safe_water_around", label: "Isolated danger — safe water around" },
      { value: "special_area", label: "Special area or feature" },
      { value: "safe_water_north", label: "Safe water lies north" },
      { value: "safe_water_east", label: "Safe water lies east" },
      { value: "safe_water_south", label: "Safe water lies south" },
      { value: "safe_water_west", label: "Safe water lies west" },
      { value: "preferred_channel_indicated", label: "Preferred channel indicated" },
    ],
  },
  {
    key: "sideToPass",
    label: "Which side should you pass?",
    emoji: "🚢",
    weight: 20,
    color: "#4ade80",
    options: [
      { value: "keep_to_port", label: "Keep the mark to port" },
      { value: "keep_to_starboard", label: "Keep the mark to starboard" },
      { value: "pass_north", label: "Pass to the north" },
      { value: "pass_east", label: "Pass to the east" },
      { value: "pass_south", label: "Pass to the south" },
      { value: "pass_west", label: "Pass to the west" },
      { value: "safe_all_around", label: "Safe in all directions" },
      { value: "not_applicable", label: "Not applicable" },
    ],
  },
  {
    key: "region",
    label: "Which IALA region?",
    emoji: "🌍",
    weight: 10,
    color: "#fb923c",
    options: [
      { value: "iala_a", label: "IALA Region A\n(Europe, Africa, Asia, Oceania)" },
      { value: "iala_b", label: "IALA Region B\n(Americas, Japan, Philippines, Korea)" },
      { value: "unknown", label: "Same in both regions" },
    ],
  },
  {
    key: "topmark",
    label: "What topmark does it carry?",
    emoji: "🔺",
    weight: 10,
    color: "#f472b6",
    options: [
      { value: "single_can", label: "Single can (cylinder) ▬" },
      { value: "single_cone_up", label: "Single cone pointing up ▲" },
      { value: "two_cones_up", label: "Two cones point up ▲▲" },
      { value: "two_cones_down", label: "Two cones point down ▽▽" },
      { value: "two_cones_base_to_base", label: "Two cones base-to-base ◇" },
      { value: "two_cones_point_to_point", label: "Two cones point-to-point ⧖" },
      { value: "two_black_spheres", label: "Two black spheres ●●" },
      { value: "red_sphere", label: "Red sphere ●" },
      { value: "x_shape", label: "X shape" },
      { value: "none_unknown", label: "None or unknown" },
    ],
  },
  {
    key: "lightCharacteristic",
    label: "What is the light characteristic?",
    emoji: "💡",
    weight: 5,
    color: "#fbbf24",
    options: [
      { value: "q", label: "Q — Quick flashing" },
      { value: "vq", label: "VQ — Very quick flashing" },
      { value: "lfl", label: "LFl — Long flash" },
      { value: "fl2", label: "Fl(2) — Group flashing 2" },
      { value: "iso", label: "Iso — Isophase" },
      { value: "occ", label: "Occ — Occulting" },
      { value: "mo_a", label: "Mo(A) — Morse code A" },
      { value: "none_unknown", label: "None or not shown" },
    ],
  },
];

function scoreBuoyage(answer: BuoyageClassification, correct: BuoyageClassification): number {
  let total = 0;
  for (const field of FIELD_DEFS) {
    const correctVal = correct[field.key];
    const answerVal = answer[field.key];
    if (correctVal === "unknown" || answerVal === correctVal) {
      total += field.weight;
    }
  }
  return Math.min(100, total);
}

function labelFor(key: keyof BuoyageClassification, value: string): string {
  const field = FIELD_DEFS.find((f) => f.key === key);
  const opt = field?.options.find((o) => o.value === value);
  return opt?.label.replace(/\n.*/, "") ?? value;
}

function ScoreRing({ score }: { score: number }) {
  const r = 48;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);
  const color = score >= 70 ? "#4ade80" : score >= 40 ? "#fbbf24" : "#f87171";

  return (
    <div className="relative flex items-center justify-center">
      <svg width="116" height="116" viewBox="0 0 116 116">
        <circle cx="58" cy="58" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="8" />
        <motion.circle
          cx="58" cy="58" r={r}
          fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transform="rotate(-90 58 58)"
          transition={{ duration: 1, ease: "easeOut" }}
          style={{ filter: `drop-shadow(0 0 8px ${color})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-black text-white leading-none">{score}%</span>
        <span className="text-[9px] text-white/40 uppercase tracking-wider">score</span>
      </div>
    </div>
  );
}

export function BuoyageRecognitionQuestion({ question, disabled, onSubmit }: Props) {
  const [step, setStep] = useState(0);
  const [classification, setClassification] = useState<PartialBuoyage>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [savedForReview, setSavedForReview] = useState(false);
  const [pendingValue, setPendingValue] = useState<string | null>(null);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);

  const correct = question.buoyageData?.correctClassification;
  const diagram = question.buoyageData?.diagramConfig;

  const currentField = FIELD_DEFS[step];

  useEffect(() => {
    if (disabled) return;
    if (pendingValue === null) return;
    const timer = setTimeout(() => {
      const next = step + 1;
      if (next >= FIELD_DEFS.length) {
        const fullAnswer = { ...classification } as BuoyageClassification;
        if (correct) {
          const s = scoreBuoyage(fullAnswer, correct);
          setScore(s);
          setSubmitted(true);
          onSubmit(fullAnswer, s >= 70);
        }
      } else {
        setSlideDir(1);
        setStep(next);
      }
      setPendingValue(null);
    }, 380);
    return () => clearTimeout(timer);
  }, [pendingValue, step, classification, correct, disabled, onSubmit]);

  function handleSelect(value: string) {
    if (submitted || disabled || pendingValue !== null) return;
    setClassification((prev) => ({ ...prev, [currentField.key]: value }));
    setPendingValue(value);
  }

  async function handleSave() {
    await markSavedForReview(question.id, true);
    setSavedForReview(true);
  }

  const answeredFields = Object.keys(classification).length;
  const progressPct = submitted ? 100 : (answeredFields / FIELD_DEFS.length) * 100;

  if (submitted) {
    const isGood = score >= 70;

    return (
      <div className="space-y-0">
        {/* Header */}
        <div className="px-5 pt-5 pb-3 flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider rounded-full px-2.5 py-0.5"
            style={{ background: "rgba(251,146,60,0.12)", color: "#fb923c", border: "1px solid rgba(251,146,60,0.3)" }}>
            Buoyage
          </span>
          <span className="text-[10px] font-black uppercase tracking-wider rounded-full px-2.5 py-0.5"
            style={{
              background: question.difficulty === "hard" ? "rgba(248,113,113,0.1)" : question.difficulty === "medium" ? "rgba(251,191,36,0.1)" : "rgba(74,222,128,0.1)",
              color: question.difficulty === "hard" ? "#f87171" : question.difficulty === "medium" ? "#fbbf24" : "#4ade80",
              border: `1px solid ${question.difficulty === "hard" ? "rgba(248,113,113,0.25)" : question.difficulty === "medium" ? "rgba(251,191,36,0.25)" : "rgba(74,222,128,0.25)"}`,
            }}>
            {question.difficulty}
          </span>
        </div>

        {/* Diagram — smaller in results */}
        {diagram && (
          <div className="mx-5 mb-4 rounded-2xl overflow-hidden" style={{ height: 160, background: "#07090f", border: "1px solid rgba(251,146,60,0.2)" }}>
            <BuoyageDiagram buoyKey={diagram.buoyKey} className="w-full h-full" />
          </div>
        )}

        {/* Score reveal */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 280, damping: 22 }}
          className="mx-5 mb-3 rounded-2xl overflow-hidden"
          style={{
            background: isGood ? "rgba(74,222,128,0.06)" : "rgba(248,113,113,0.06)",
            border: `1px solid ${isGood ? "rgba(74,222,128,0.3)" : "rgba(248,113,113,0.3)"}`,
            boxShadow: `0 0 32px ${isGood ? "rgba(74,222,128,0.12)" : "rgba(248,113,113,0.12)"}`,
          }}
        >
          <div className="p-4">
            <div className="flex items-center gap-4 mb-4">
              <ScoreRing score={score} />
              <div className="flex-1">
                <motion.p
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 }}
                  className="font-black text-xl text-white leading-tight"
                >
                  {score === 100 ? "Perfect!" : score >= 70 ? "Well done!" : score >= 40 ? "Partial credit" : "Keep studying"}
                </motion.p>
                <p className="text-xs text-white/40 mt-0.5">
                  {isGood ? "Buoy classified correctly" : "Review the correct answers below"}
                </p>
              </div>
            </div>

            {/* Field breakdown */}
            <div className="space-y-2 mb-4">
              {FIELD_DEFS.map((field, i) => {
                const userVal = (classification as BuoyageClassification)[field.key];
                const correctVal = correct![field.key];
                const ok = correctVal === "unknown" || userVal === correctVal;
                return (
                  <motion.div
                    key={field.key}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.07 }}
                    className="flex items-center justify-between rounded-xl px-3 py-2"
                    style={{ background: ok ? "rgba(74,222,128,0.06)" : "rgba(248,113,113,0.06)" }}
                  >
                    <div className="flex items-center gap-2">
                      {ok
                        ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0" />
                        : <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                      }
                      <span className="text-xs font-semibold" style={{ color: field.color }}>
                        {field.emoji} {field.label.replace(/\?.*/, "").trim()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-right">
                      {!ok && (
                        <span className="text-[10px] text-red-400/60 line-through">
                          {labelFor(field.key, userVal as string)}
                        </span>
                      )}
                      <span className={`text-[11px] font-bold ${ok ? "text-green-400" : "text-green-300"}`}>
                        {labelFor(field.key, correctVal as string)}
                      </span>
                      <span className="text-[9px] text-white/25">{ok ? `+${field.weight}` : "+0"}</span>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Explanation */}
            {question.explanation && (
              <div className="border-t border-white/[0.06] pt-3 mb-3">
                <p className="text-xs text-white/55 leading-relaxed">{question.explanation}</p>
              </div>
            )}

            {/* Source + actions */}
            {question.sourceReference && (
              <p className="text-[10px] text-white/25 mb-3">{question.sourceReference}</p>
            )}

            <div className="flex gap-2">
              <button
                onClick={handleSave}
                disabled={savedForReview}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all"
                style={{
                  background: savedForReview ? "rgba(74,222,128,0.1)" : "rgba(255,255,255,0.06)",
                  border: `1px solid ${savedForReview ? "rgba(74,222,128,0.3)" : "rgba(255,255,255,0.1)"}`,
                  color: savedForReview ? "#4ade80" : "rgba(255,255,255,0.5)",
                }}
              >
                <Anchor className="w-3.5 h-3.5" />
                {savedForReview ? "Saved" : "Save for Review"}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {/* Header */}
      <div className="px-5 pt-5 pb-3 flex items-center gap-2">
        <span className="text-[10px] font-black uppercase tracking-wider rounded-full px-2.5 py-0.5"
          style={{ background: "rgba(251,146,60,0.12)", color: "#fb923c", border: "1px solid rgba(251,146,60,0.3)" }}>
          Buoyage
        </span>
        <span className="text-[10px] font-black uppercase tracking-wider rounded-full px-2.5 py-0.5"
          style={{
            background: question.difficulty === "hard" ? "rgba(248,113,113,0.1)" : question.difficulty === "medium" ? "rgba(251,191,36,0.1)" : "rgba(74,222,128,0.1)",
            color: question.difficulty === "hard" ? "#f87171" : question.difficulty === "medium" ? "#fbbf24" : "#4ade80",
            border: `1px solid ${question.difficulty === "hard" ? "rgba(248,113,113,0.25)" : question.difficulty === "medium" ? "rgba(251,191,36,0.25)" : "rgba(74,222,128,0.25)"}`,
          }}>
          {question.difficulty}
        </span>
      </div>

      {/* Diagram */}
      {diagram && (
        <div
          className="mx-5 mb-4 rounded-2xl overflow-hidden"
          style={{
            background: "#07090f",
            border: "1px solid rgba(251,146,60,0.2)",
            boxShadow: "0 0 40px rgba(251,146,60,0.06)",
            height: 200,
          }}
        >
          <BuoyageDiagram buoyKey={diagram.buoyKey} className="w-full h-full" />
        </div>
      )}

      {/* Progress stepper */}
      <div className="px-5 mb-4">
        <div className="flex items-center gap-1.5 mb-2">
          {FIELD_DEFS.map((f, i) => {
            const done = classification[f.key] !== undefined;
            const active = i === step;
            return (
              <motion.div
                key={f.key}
                animate={{
                  width: active ? 28 : done ? 16 : 8,
                  background: active ? f.color : done ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.12)",
                }}
                transition={{ duration: 0.3 }}
                className="h-1.5 rounded-full"
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-white/30 uppercase tracking-wider">
            Question {step + 1} of {FIELD_DEFS.length}
          </span>
          <span className="text-[10px] font-semibold text-white/30">
            {Math.round(progressPct)}% complete
          </span>
        </div>
      </div>

      {/* Step question card */}
      <div className="px-5 pb-5">
        <AnimatePresence mode="wait" custom={slideDir}>
          <motion.div
            key={step}
            custom={slideDir}
            initial={{ opacity: 0, x: slideDir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: slideDir * -30 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            {/* Field question */}
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-lg">{currentField.emoji}</span>
                <span className="text-sm font-black text-white/90 leading-snug">
                  {currentField.label}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[10px] font-black uppercase tracking-wider"
                  style={{ color: currentField.color }}
                >
                  {currentField.key.replace(/([A-Z])/g, " $1").trim()}
                </span>
                <span className="text-[9px] text-white/25 font-semibold">
                  {currentField.weight}% of score
                </span>
              </div>
            </div>

            {/* Answer cards */}
            <div className="space-y-2">
              {currentField.options.map((opt, i) => {
                const isSelected = classification[currentField.key] === opt.value;
                const isPending = pendingValue === opt.value;

                return (
                  <motion.button
                    key={opt.value}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    whileTap={submitted || disabled || pendingValue !== null ? {} : { scale: 0.98 }}
                    onClick={() => handleSelect(opt.value)}
                    className="w-full text-left rounded-2xl px-4 py-3.5 transition-all"
                    style={isSelected || isPending ? {
                      background: `${currentField.color}20`,
                      border: `2px solid ${currentField.color}`,
                      boxShadow: `0 0 20px ${currentField.color}25`,
                      cursor: "default",
                    } : pendingValue !== null ? {
                      background: "rgba(255,255,255,0.03)",
                      border: "1.5px solid rgba(255,255,255,0.07)",
                      color: "rgba(255,255,255,0.25)",
                      cursor: "default",
                    } : {
                      background: "rgba(255,255,255,0.05)",
                      border: "1.5px solid rgba(255,255,255,0.1)",
                      cursor: "pointer",
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center transition-all"
                        style={isSelected || isPending ? {
                          borderColor: currentField.color,
                          background: currentField.color,
                        } : {
                          borderColor: "rgba(255,255,255,0.2)",
                          background: "transparent",
                        }}
                      >
                        {(isSelected || isPending) && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="w-2 h-2 rounded-full bg-white"
                          />
                        )}
                      </div>
                      <div>
                        {opt.label.includes("\n") ? (
                          <>
                            <p className="text-sm font-bold leading-tight"
                              style={{ color: isSelected || isPending ? currentField.color : "rgba(255,255,255,0.85)" }}>
                              {opt.label.split("\n")[0]}
                            </p>
                            <p className="text-[11px] mt-0.5"
                              style={{ color: isSelected || isPending ? `${currentField.color}99` : "rgba(255,255,255,0.35)" }}>
                              {opt.label.split("\n")[1]}
                            </p>
                          </>
                        ) : (
                          <p className="text-sm font-bold leading-tight"
                            style={{ color: isSelected || isPending ? currentField.color : "rgba(255,255,255,0.85)" }}>
                            {opt.label}
                          </p>
                        )}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
