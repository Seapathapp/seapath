import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, Crosshair, ChevronRight } from "lucide-react";
import { RadarScope } from "../RadarScope";
import type { StudyQuestion, RadarEncounterType, RadarAction, RadarContactPosition, R19SoundSignal, RadarStabilisationMode } from "../../types/study";

interface Props {
  question: StudyQuestion;
  disabled: boolean;
  onSubmit: (answer: unknown, isCorrect: boolean) => void;
}

const ENCOUNTER_OPTIONS: { value: RadarEncounterType; label: string }[] = [
  { value: "head_on",          label: "Head-on" },
  { value: "crossing_give_way", label: "Crossing (give-way)" },
  { value: "crossing_stand_on", label: "Crossing (stand-on)" },
  { value: "overtaking",        label: "Overtaking" },
  { value: "no_risk",           label: "No risk of collision" },
];

const ACTION_OPTIONS: { value: RadarAction; label: string }[] = [
  { value: "alter_course_starboard",    label: "Alter course to starboard" },
  { value: "alter_course_port",         label: "Alter course to port" },
  { value: "reduce_speed",              label: "Reduce speed" },
  { value: "stop_engines",              label: "Stop engines / go astern" },
  { value: "maintain_course_and_speed", label: "Maintain course and speed" },
  { value: "sound_signal",              label: "Sound appropriate signal" },
];

const POSITION_OPTIONS: { value: RadarContactPosition; label: string; sub: string }[] = [
  { value: "forward_of_beam", label: "Forward of the beam", sub: "Bearing 000°–089° or 271°–360° relative" },
  { value: "abeam",           label: "Abeam",               sub: "Bearing ~090° or ~270° relative" },
  { value: "abaft_beam",      label: "Abaft the beam",      sub: "Bearing 091°–269° relative (astern side)" },
];

const ENCOUNTER_LABEL: Record<RadarEncounterType, string> = {
  head_on: "Head-on",
  crossing_give_way: "Crossing (give-way)",
  crossing_stand_on: "Crossing (stand-on)",
  overtaking: "Overtaking",
  no_risk: "No risk of collision",
};

const ACTION_LABEL: Record<RadarAction, string> = {
  alter_course_starboard: "Alter course to starboard",
  alter_course_port: "Alter course to port",
  reduce_speed: "Reduce speed",
  stop_engines: "Stop engines / go astern",
  maintain_course_and_speed: "Maintain course and speed",
  sound_signal: "Sound appropriate signal",
};

const POSITION_LABEL: Record<RadarContactPosition, string> = {
  forward_of_beam: "Forward of the beam",
  abeam: "Abeam",
  abaft_beam: "Abaft the beam",
};

function seededShuffle<T>(arr: T[], seed: string): T[] {
  const shuffled = [...arr];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (Math.imul(31, h) + seed.charCodeAt(i)) | 0;
  for (let i = shuffled.length - 1; i > 0; i--) {
    h = (Math.imul(1664525, h) + 1013904223) | 0;
    const j = Math.abs(h) % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

const R19_DISTRACTORS: Record<RadarContactPosition, RadarAction[]> = {
  forward_of_beam: ["alter_course_port", "maintain_course_and_speed", "stop_engines"],
  abeam:           ["alter_course_port", "maintain_course_and_speed", "stop_engines"],
  abaft_beam:      ["alter_course_starboard", "alter_course_port", "reduce_speed"],
};

const SOUND_SIGNAL_OPTIONS: { value: R19SoundSignal; label: string; sub: string }[] = [
  {
    value: "one_prolonged",
    label: "One prolonged blast every 2 minutes",
    sub: "Rule 35(a) — power-driven vessel underway, making way",
  },
  {
    value: "two_prolonged",
    label: "Two prolonged blasts every 2 minutes (2-second gap)",
    sub: "Rule 35(b) — power-driven vessel underway, not making way",
  },
  {
    value: "one_prolonged_two_short",
    label: "One prolonged + two short blasts every 2 minutes",
    sub: "Rule 35(c) — sailing vessel, RAM, NUC or vessel constrained by draught",
  },
];

const SOUND_SIGNAL_LABEL: Record<R19SoundSignal, string> = {
  one_prolonged: "One prolonged blast every 2 min (Rule 35a)",
  two_prolonged: "Two prolonged blasts every 2 min (Rule 35b)",
  one_prolonged_two_short: "One prolonged + two short blasts every 2 min (Rule 35c)",
};

function getR19McqOptions(
  correctAction: RadarAction,
  position: RadarContactPosition,
  seed: string,
): { value: RadarAction; label: string }[] {
  const distractors = R19_DISTRACTORS[position]
    .filter((d) => d !== correctAction)
    .slice(0, 3);
  return seededShuffle([correctAction, ...distractors], seed).map((v) => ({
    value: v,
    label: ACTION_LABEL[v],
  }));
}

function ScoreRing({ score }: { score: number }) {
  const r = 36;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);
  const color = score >= 70 ? "#4ade80" : score >= 40 ? "#fbbf24" : "#f87171";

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

const STABILISATION_OPTIONS: { value: RadarStabilisationMode; label: string; sub: string }[] = [
  { value: "sea", label: "Sea-stabilised (SEA STAB)", sub: "Referenced to water — uses log speed + gyro heading" },
  { value: "ground", label: "Ground-stabilised (GND STAB)", sub: "Referenced to ground — uses GPS course/speed over ground" },
];

const STAB_LABEL: Record<RadarStabilisationMode, string> = {
  sea: "Sea-stabilised (SEA STAB)",
  ground: "Ground-stabilised (GND STAB)",
};

export function RadarPlottingQuestion({ question, disabled, onSubmit }: Props) {
  const isRule19Init = !!(question.radarScenarioData?.correctContactPosition);
  const isStabInit = !!(question.radarScenarioData?.correctStabilisationMode);
  const [stage, setStage] = useState<"encounter" | "position" | "action" | "sound_signal" | "stabilisation">(
    isRule19Init ? "position" : isStabInit ? "stabilisation" : "encounter"
  );
  const [selectedEncounter, setSelectedEncounter] = useState<RadarEncounterType | null>(null);
  const [selectedAction, setSelectedAction] = useState<RadarAction | null>(null);
  const [selectedPosition, setSelectedPosition] = useState<RadarContactPosition | null>(null);
  const [selectedR19Action, setSelectedR19Action] = useState<RadarAction | null>(null);
  const [selectedSoundSignal, setSelectedSoundSignal] = useState<R19SoundSignal | null>(null);
  const [selectedStabilisationMode, setSelectedStabilisationMode] = useState<RadarStabilisationMode | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const data = question.radarScenarioData!;
  if (!question.radarScenarioData) return null;

  const isRule19 = !!(data.correctContactPosition);
  const isStabilisation = !!(data.correctStabilisationMode);

  // ── Standard (COLREGs clear-visibility) scoring ──────────────────────────
  const encounterCorrect = selectedEncounter === data.correctEncounterType;
  const actionCorrect = selectedAction === data.correctAction;
  const bothCorrect = encounterCorrect && actionCorrect;
  const standardScore = (encounterCorrect ? 50 : 0) + (actionCorrect ? 50 : 0);

  // ── Rule 19 scoring ───────────────────────────────────────────────────────
  const positionCorrect = selectedPosition === data.correctContactPosition;
  const correctPrimaryAction: RadarAction | null = data.correctActions?.[0] ?? null;
  const r19ActionCorrect = selectedR19Action !== null && selectedR19Action === correctPrimaryAction;
  const soundSignalCorrect = data.correctSoundSignal
    ? selectedSoundSignal === data.correctSoundSignal
    : selectedSoundSignal !== null;
  const r19AllCorrect = positionCorrect && r19ActionCorrect && soundSignalCorrect;
  const r19Score = (positionCorrect ? 40 : 0) + (r19ActionCorrect ? 40 : 0) + (soundSignalCorrect ? 20 : 0);

  // ── Rule 19 MCQ options (4 choices: correct + 3 distractors, seeded shuffle) ──
  const r19McqOptions =
    data.correctContactPosition && correctPrimaryAction
      ? getR19McqOptions(correctPrimaryAction, data.correctContactPosition, question.id)
      : [];

  // ── Stabilisation scoring ─────────────────────────────────────────────────
  const stabCorrect = selectedStabilisationMode === data.correctStabilisationMode;
  const stabScore = stabCorrect ? 100 : 0;

  const finalScore = isStabilisation ? stabScore : isRule19 ? r19Score : standardScore;
  const finalCorrect = isStabilisation ? stabCorrect : isRule19 ? r19AllCorrect : bothCorrect;

  // ── Chip styles ───────────────────────────────────────────────────────────
  const chipBase: React.CSSProperties = {
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.14)",
    color: "rgba(255,255,255,0.75)",
    cursor: "pointer",
  };
  const chipActive: React.CSSProperties = {
    background: "rgba(0,200,255,0.12)",
    border: "1px solid rgba(0,200,255,0.5)",
    color: "#00c8ff",
    boxShadow: "0 0 8px rgba(0,200,255,0.2)",
  };
  const chipActiveAmber: React.CSSProperties = {
    background: "rgba(245,158,11,0.15)",
    border: "1px solid rgba(245,158,11,0.5)",
    color: "#fbbf24",
    boxShadow: "0 0 8px rgba(245,158,11,0.2)",
  };
  const chipCorrect: React.CSSProperties = {
    background: "rgba(74,222,128,0.15)",
    border: "1px solid rgba(74,222,128,0.5)",
    color: "#4ade80",
    boxShadow: "0 0 8px rgba(74,222,128,0.2)",
  };
  const chipWrong: React.CSSProperties = {
    background: "rgba(248,113,113,0.15)",
    border: "1px solid rgba(248,113,113,0.5)",
    color: "#f87171",
  };

  // Encounter chips (standard)
  function encounterChipStyle(value: RadarEncounterType): React.CSSProperties {
    const isSelected = selectedEncounter === value;
    if (submitted) {
      if (value === data.correctEncounterType) return chipCorrect;
      if (isSelected && !encounterCorrect) return chipWrong;
      return { ...chipBase, opacity: 0.4, cursor: "default" };
    }
    if (isSelected) return { ...chipActive, cursor: stage === "encounter" ? "pointer" : "default" };
    return { ...chipBase, cursor: stage === "encounter" && !disabled ? "pointer" : "default" };
  }

  // Action chips (standard)
  function actionChipStyle(value: RadarAction): React.CSSProperties {
    const isSelected = selectedAction === value;
    if (submitted) {
      if (value === data.correctAction) return chipCorrect;
      if (isSelected && !actionCorrect) return chipWrong;
      return { ...chipBase, opacity: 0.4, cursor: "default" };
    }
    if (isSelected) return chipActive;
    return chipBase;
  }

  // Position chips (Rule 19)
  function positionChipStyle(value: RadarContactPosition): React.CSSProperties {
    const isSelected = selectedPosition === value;
    if (submitted) {
      if (value === data.correctContactPosition) return chipCorrect;
      if (isSelected && !positionCorrect) return chipWrong;
      return { ...chipBase, opacity: 0.4, cursor: "default" };
    }
    if (isSelected) return { ...chipActiveAmber, cursor: stage === "position" ? "pointer" : "default" };
    return { ...chipBase, cursor: stage === "position" && !disabled ? "pointer" : "default" };
  }

  // Sound signal chips (Rule 19 Stage 3)
  const effectiveCorrectSignal: R19SoundSignal | undefined = data.correctSoundSignal ?? selectedSoundSignal ?? undefined;
  function soundSignalChipStyle(value: R19SoundSignal): React.CSSProperties {
    const isSelected = selectedSoundSignal === value;
    if (submitted) {
      if (value === effectiveCorrectSignal) return chipCorrect;
      if (isSelected) return chipWrong;
      return { ...chipBase, opacity: 0.35, cursor: "default" };
    }
    if (isSelected) return { ...chipActiveAmber, cursor: stage === "sound_signal" ? "pointer" : "default" };
    return { ...chipBase, cursor: stage === "sound_signal" && !disabled ? "pointer" : "default" };
  }

  // Single-select action chips (Rule 19 MCQ)
  function r19McqChipStyle(value: RadarAction): React.CSSProperties {
    const isSelected = selectedR19Action === value;
    if (submitted) {
      if (value === correctPrimaryAction) return chipCorrect;
      if (isSelected) return chipWrong;
      return { ...chipBase, opacity: 0.35, cursor: "default" };
    }
    if (isSelected) return { ...chipActiveAmber, cursor: stage === "action" ? "pointer" : "default" };
    return { ...chipBase, cursor: stage === "action" && !disabled ? "pointer" : "default" };
  }

  // Stabilisation chips
  function stabChipStyle(value: RadarStabilisationMode): React.CSSProperties {
    const isSelected = selectedStabilisationMode === value;
    if (submitted) {
      if (value === data.correctStabilisationMode) return chipCorrect;
      if (isSelected && !stabCorrect) return chipWrong;
      return { ...chipBase, opacity: 0.4, cursor: "default" };
    }
    if (isSelected) return { ...chipActive, cursor: stage === "stabilisation" ? "pointer" : "default" };
    return { ...chipBase, cursor: stage === "stabilisation" && !disabled ? "pointer" : "default" };
  }

  // ── Handlers ──────────────────────────────────────────────────────────────
  function handleEncounterSelect(value: RadarEncounterType) {
    if (submitted || disabled) return;
    setSelectedEncounter(value);
  }
  function handleConfirmEncounter() {
    if (!selectedEncounter || submitted || disabled) return;
    setStage("action");
  }
  function handleActionSelect(value: RadarAction) {
    if (submitted || disabled) return;
    setSelectedAction(value);
  }
  function handleSubmitStandard() {
    if (!selectedEncounter || !selectedAction || submitted || disabled) return;
    setSubmitted(true);
    const s = (selectedEncounter === data.correctEncounterType ? 50 : 0) + (selectedAction === data.correctAction ? 50 : 0);
    onSubmit({ encounter: selectedEncounter, action: selectedAction }, s >= 100);
  }

  function handlePositionSelect(value: RadarContactPosition) {
    if (submitted || disabled) return;
    setSelectedPosition(value);
  }
  function handleConfirmPosition() {
    if (!selectedPosition || submitted || disabled) return;
    setStage("action");
  }
  function handleR19ActionSelect(value: RadarAction) {
    if (submitted || disabled || stage !== "action") return;
    setSelectedR19Action(value);
  }
  function handleR19ConfirmAction() {
    if (!selectedR19Action || submitted || disabled) return;
    setStage("sound_signal");
  }
  function handleSoundSignalSelect(value: R19SoundSignal) {
    if (submitted || disabled || stage !== "sound_signal") return;
    setSelectedSoundSignal(value);
  }
  function handleSubmitR19() {
    if (!selectedPosition || !selectedR19Action || !selectedSoundSignal || submitted || disabled) return;
    setSubmitted(true);
    const p = selectedPosition === data.correctContactPosition;
    const a = selectedR19Action === correctPrimaryAction;
    const s = data.correctSoundSignal ? selectedSoundSignal === data.correctSoundSignal : true;
    onSubmit({ position: selectedPosition, action: selectedR19Action, soundSignal: selectedSoundSignal }, p && a && s);
  }

  function handleStabilisationSelect(value: RadarStabilisationMode) {
    if (submitted || disabled) return;
    setSelectedStabilisationMode(value);
  }
  function handleSubmitStabilisation() {
    if (!selectedStabilisationMode || submitted || disabled) return;
    setSubmitted(true);
    onSubmit({ stabilisationMode: selectedStabilisationMode }, selectedStabilisationMode === data.correctStabilisationMode);
  }

  const amberAccent = "rgba(245,158,11,0.5)";
  const cyanAccent = "rgba(0,200,255,0.5)";

  return (
    <div className="space-y-0">
      {/* Top bar: Rule 19 badge OR stabilisation badge OR standard badge + difficulty + own ship */}
      <div className={`px-4 flex items-center gap-2 flex-wrap pt-4 pb-2`}>
        {isRule19 ? (
          <div
            className="flex items-center gap-1.5 rounded-full px-3 py-1"
            style={{ background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.4)" }}
          >
            <span className="text-[11px]">🌫</span>
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#fbbf24" }}>
              Restricted Visibility · Rule 19
            </span>
          </div>
        ) : isStabilisation ? (
          <div
            className="flex items-center gap-1.5 rounded-full px-3 py-1"
            style={{ background: "rgba(0,200,255,0.1)", border: "1px solid rgba(0,200,255,0.3)" }}
          >
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#00c8ff" }}>
              Radar Stabilisation
            </span>
          </div>
        ) : (
          <div
            className="flex items-center gap-1.5 rounded-full px-3 py-1"
            style={{ background: "rgba(0,200,255,0.1)", border: "1px solid rgba(0,200,255,0.3)" }}
          >
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#00c8ff" }}>
              Radar Plotting
            </span>
          </div>
        )}
        <span
          className="text-[10px] font-black capitalize rounded-full px-2.5 py-1"
          style={{
            background:
              question.difficulty === "hard" ? "rgba(248,113,113,0.1)"
              : question.difficulty === "medium" ? "rgba(251,191,36,0.1)"
              : "rgba(74,222,128,0.1)",
            color:
              question.difficulty === "hard" ? "#f87171"
              : question.difficulty === "medium" ? "#fbbf24"
              : "#4ade80",
            border: `1px solid ${
              question.difficulty === "hard" ? "rgba(248,113,113,0.25)"
              : question.difficulty === "medium" ? "rgba(251,191,36,0.25)"
              : "rgba(74,222,128,0.25)"
            }`,
          }}
        >
          {question.difficulty === "hard" ? "Hard" : question.difficulty === "medium" ? "Medium" : "Easy"}
        </span>
        <span className="text-[10px] text-white/30 font-mono ml-auto">
          {data.scaleNm} NM · HDG {data.ownShipCourse.toString().padStart(3, "0")}° · {data.ownShipSpeed} kn
        </span>
      </div>

      {/* Radar scope — full width */}
      <div className="flex justify-center px-4 pt-1 pb-2">
        <RadarScope
          ownShipCourse={data.ownShipCourse}
          scaleNm={data.scaleNm}
          contacts={data.contacts}
          fogTheme={isRule19}
          stabilisationMode={data.stabilisationMode}
        />
      </div>

      {/* CPA / TCPA strip below radar — hidden for stabilisation questions */}
      {!isStabilisation && (() => {
        const accent = isRule19 ? "rgba(245,158,11,0.9)" : "rgba(0,200,255,0.9)";
        const bg     = isRule19 ? "rgba(245,158,11,0.08)" : "rgba(0,200,255,0.07)";
        const border = isRule19 ? "rgba(245,158,11,0.25)" : "rgba(0,200,255,0.22)";
        const hasPerContactCpa = data.contacts.length > 1 && data.contacts.every(c => c.cpaNm !== undefined && c.tcpaMin !== undefined);

        if (hasPerContactCpa) {
          return (
            <div className="grid grid-cols-2 gap-3 px-5 pb-4">
              {data.contacts.map((c, i) => (
                <div key={i} className="rounded-xl px-3 py-2.5" style={{ background: bg, border: `1px solid ${border}` }}>
                  <p className="text-[10px] font-black uppercase tracking-widest mb-2.5" style={{ color: accent }}>
                    Target {i + 1}
                  </p>
                  <div className="space-y-2">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: accent }}>CPA</p>
                      <p className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.55)" }}>Closest approach</p>
                      <p className="text-base font-black text-white mt-0.5">{c.cpaNm!.toFixed(1)} NM</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: accent }}>TCPA</p>
                      <p className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.55)" }}>Time to CPA</p>
                      <p className="text-base font-black text-white mt-0.5">{c.tcpaMin!.toFixed(0)} min</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          );
        }

        return (
          <div className="flex gap-3 px-5 pb-4">
            {[
              { label: "CPA",  sub: "Closest Point of Approach", value: `${data.cpaNm.toFixed(1)} NM` },
              { label: "TCPA", sub: "Time to CPA",               value: `${data.tcpaMin.toFixed(0)} min` },
            ].map((s) => (
              <div
                key={s.label}
                className="flex-1 rounded-xl px-3 py-2.5 flex items-center gap-3"
                style={{ background: bg, border: `1px solid ${border}` }}
              >
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: accent }}>{s.label}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.55)" }}>{s.sub}</p>
                </div>
                <span className="text-base font-black text-white ml-auto">{s.value}</span>
              </div>
            ))}
          </div>
        );
      })()}

      <div style={{ height: "1px", margin: "0 20px", background: "rgba(255,255,255,0.06)" }} />

      {/* ── RULE 19 LAYOUT ── */}
      {isRule19 ? (
        <>
          {/* Stage 1: Contact position */}
          <div className="px-5 pt-4 pb-3">
            <div className="flex items-center gap-2 mb-3">
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0"
                style={{
                  background: stage === "position" && !submitted ? "rgba(245,158,11,0.2)" : "rgba(255,255,255,0.06)",
                  color: stage === "position" && !submitted ? "#fbbf24" : "rgba(255,255,255,0.3)",
                  border: `1px solid ${stage === "position" && !submitted ? amberAccent : "rgba(255,255,255,0.1)"}`,
                }}
              >
                1
              </div>
              <span
                className="text-[11px] font-black uppercase tracking-wider"
                style={{ color: stage === "position" && !submitted ? "#fbbf24" : "rgba(255,255,255,0.65)" }}
              >
                Contact position relative to beam
              </span>
              {submitted && (
                <span className="ml-auto">
                  {positionCorrect ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <XCircle className="w-4 h-4 text-red-400" />}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              {POSITION_OPTIONS.map((opt) => (
                <motion.button
                  key={opt.value}
                  whileTap={submitted || disabled || stage !== "position" ? {} : { scale: 0.98 }}
                  onClick={() => handlePositionSelect(opt.value)}
                  className="w-full rounded-xl px-3 py-2.5 text-left transition-all"
                  style={positionChipStyle(opt.value)}
                >
                  <p className="text-[12px] font-bold leading-tight">{opt.label}</p>
                  <p className="text-[10px] opacity-80 mt-0.5">{opt.sub}</p>
                </motion.button>
              ))}
            </div>

            {!submitted && stage === "position" && (
              <div className="mt-3">
                <motion.button
                  onClick={selectedPosition ? handleConfirmPosition : undefined}
                  animate={selectedPosition ? { scale: [1, 1.015, 1] } : {}}
                  transition={selectedPosition ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : {}}
                  className="w-full rounded-xl py-2.5 font-bold text-sm transition-all flex items-center justify-center gap-2"
                  style={
                    selectedPosition
                      ? { background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.4)", color: "#fbbf24", cursor: "pointer" }
                      : { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.2)", cursor: "not-allowed" }
                  }
                >
                  Confirm & next <ChevronRight className="w-4 h-4" />
                </motion.button>
              </div>
            )}
          </div>

          {/* Stage 2: Rule 19 single-choice action */}
          <AnimatePresence>
            {(stage === "action" || submitted) && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="px-5 pb-3"
              >
                <div style={{ height: "1px", marginBottom: "16px", background: "rgba(255,255,255,0.06)" }} />

                <div className="flex items-center gap-2 mb-3">
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0"
                    style={{
                      background: stage === "action" && !submitted ? "rgba(245,158,11,0.2)" : "rgba(255,255,255,0.06)",
                      color: stage === "action" && !submitted ? "#fbbf24" : "rgba(255,255,255,0.3)",
                      border: `1px solid ${stage === "action" && !submitted ? amberAccent : "rgba(255,255,255,0.1)"}`,
                    }}
                  >
                    2
                  </div>
                  <span
                    className="text-[11px] font-black uppercase tracking-wider"
                    style={{ color: stage === "action" && !submitted ? "#fbbf24" : "rgba(255,255,255,0.65)" }}
                  >
                    Own ship action
                  </span>
                  {submitted && (
                    <span className="ml-auto">
                      {r19ActionCorrect ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <XCircle className="w-4 h-4 text-red-400" />}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {r19McqOptions.map((opt) => (
                    <motion.button
                      key={opt.value}
                      whileTap={submitted || disabled ? {} : { scale: 0.98 }}
                      onClick={() => handleR19ActionSelect(opt.value)}
                      className="w-full rounded-xl px-3 py-2.5 text-left transition-all"
                      style={r19McqChipStyle(opt.value)}
                    >
                      <p className="text-[12px] font-bold leading-tight">{opt.label}</p>
                    </motion.button>
                  ))}
                </div>

                {!submitted && stage === "action" && (
                  <div className="mt-3">
                    <motion.button
                      onClick={selectedR19Action ? handleR19ConfirmAction : undefined}
                      animate={selectedR19Action ? { scale: [1, 1.015, 1] } : {}}
                      transition={selectedR19Action ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : {}}
                      className="w-full rounded-xl py-2.5 font-bold text-sm transition-all flex items-center justify-center gap-2"
                      style={
                        selectedR19Action
                          ? { background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.4)", color: "#fbbf24", cursor: "pointer" }
                          : { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.2)", cursor: "not-allowed" }
                      }
                    >
                      Confirm & next <ChevronRight className="w-4 h-4" />
                    </motion.button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Stage 3: Sound signals */}
          <AnimatePresence>
            {(stage === "sound_signal" || submitted) && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="px-5 pb-3"
              >
                <div style={{ height: "1px", marginBottom: "16px", background: "rgba(255,255,255,0.06)" }} />

                <div className="flex items-center gap-2 mb-3">
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0"
                    style={{
                      background: stage === "sound_signal" && !submitted ? "rgba(245,158,11,0.2)" : "rgba(255,255,255,0.06)",
                      color: stage === "sound_signal" && !submitted ? "#fbbf24" : "rgba(255,255,255,0.3)",
                      border: `1px solid ${stage === "sound_signal" && !submitted ? amberAccent : "rgba(255,255,255,0.1)"}`,
                    }}
                  >
                    3
                  </div>
                  <span
                    className="text-[11px] font-black uppercase tracking-wider"
                    style={{ color: stage === "sound_signal" && !submitted ? "#fbbf24" : "rgba(255,255,255,0.65)" }}
                  >
                    Sound signals
                  </span>
                  {submitted && (
                    <span className="ml-auto">
                      {soundSignalCorrect ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <XCircle className="w-4 h-4 text-red-400" />}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {SOUND_SIGNAL_OPTIONS.map((opt) => (
                    <motion.button
                      key={opt.value}
                      whileTap={submitted || disabled ? {} : { scale: 0.98 }}
                      onClick={() => handleSoundSignalSelect(opt.value)}
                      className="w-full rounded-xl px-3 py-2.5 text-left transition-all"
                      style={soundSignalChipStyle(opt.value)}
                    >
                      <p className="text-[12px] font-bold leading-tight">{opt.label}</p>
                      <p className="text-[10px] opacity-80 mt-0.5">{opt.sub}</p>
                    </motion.button>
                  ))}
                </div>

                {!submitted && (
                  <div className="mt-3">
                    <motion.button
                      onClick={selectedSoundSignal ? handleSubmitR19 : undefined}
                      animate={selectedSoundSignal ? { scale: [1, 1.015, 1] } : {}}
                      transition={selectedSoundSignal ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : {}}
                      className="w-full rounded-xl py-3 font-bold text-base transition-all flex items-center justify-center gap-2"
                      style={
                        selectedSoundSignal
                          ? { background: "linear-gradient(135deg, #3d1f00, #4a2a00)", border: "1px solid rgba(245,158,11,0.4)", color: "#fbbf24", boxShadow: "0 4px 20px rgba(245,158,11,0.2)", cursor: "pointer" }
                          : { background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.2)", cursor: "not-allowed" }
                      }
                    >
                      <Crosshair className="w-4 h-4" />
                      Submit Answer
                    </motion.button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Rule 19 feedback panel */}
          <AnimatePresence>
            {submitted && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mx-5 mb-5 rounded-2xl overflow-hidden"
                style={{
                  background: r19AllCorrect ? "rgba(74,222,128,0.06)" : r19Score > 0 ? "rgba(251,191,36,0.06)" : "rgba(248,113,113,0.06)",
                  border: `1px solid ${r19AllCorrect ? "rgba(74,222,128,0.25)" : r19Score > 0 ? "rgba(251,191,36,0.25)" : "rgba(248,113,113,0.25)"}`,
                }}
              >
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-4">
                    <ScoreRing score={r19Score} />
                    <div>
                      <p className="text-base font-black" style={{ color: r19AllCorrect ? "#4ade80" : r19Score > 0 ? "#fbbf24" : "#f87171" }}>
                        {r19AllCorrect ? "Correct!" : r19Score > 0 ? "Partially Correct" : "Incorrect"}
                      </p>
                      <p className="text-xs text-white/60 mt-0.5">{data.colregsRule}</p>
                    </div>
                  </div>

                  {/* CPA / TCPA */}
                  <div className="grid grid-cols-2 gap-2 rounded-xl p-3" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
                    <div className="text-center">
                      <p className="text-[9px] font-black uppercase tracking-wider text-white/30 mb-0.5">CPA</p>
                      <p className="text-sm font-black text-white">{data.cpaNm.toFixed(1)} NM</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[9px] font-black uppercase tracking-wider text-white/30 mb-0.5">TCPA</p>
                      <p className="text-sm font-black text-white">{data.tcpaMin.toFixed(0)} min</p>
                    </div>
                  </div>

                  {/* Results table */}
                  <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.07)" }}>
                    <div className="grid text-[9px] font-black uppercase tracking-wider px-3 py-2"
                      style={{ background: "rgba(255,255,255,0.04)", gridTemplateColumns: "1fr 1fr 1fr auto", color: "rgba(255,255,255,0.3)" }}>
                      <span>Stage</span><span>Your answer</span><span>Correct</span><span />
                    </div>
                    {/* Position row */}
                    <div className="grid items-center px-3 py-2" style={{ gridTemplateColumns: "1fr 1fr 1fr auto", background: "rgba(255,255,255,0.015)" }}>
                      <span className="text-[10px] font-semibold text-amber-400">Position</span>
                      <span className="text-[10px]" style={{ color: positionCorrect ? "#4ade80" : "#f87171" }}>
                        {selectedPosition ? POSITION_LABEL[selectedPosition] : "—"}
                      </span>
                      <span className="text-[10px] text-green-300/80">
                        {data.correctContactPosition ? POSITION_LABEL[data.correctContactPosition] : "—"}
                      </span>
                      <span>{positionCorrect ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}</span>
                    </div>
                    {/* Action row */}
                    <div className="px-3 py-2" style={{ borderTop: "1px solid rgba(255,255,255,0.04)" }}>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] font-semibold text-amber-400 shrink-0">Action</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px]" style={{ color: r19ActionCorrect ? "#4ade80" : "#f87171" }}>
                            {selectedR19Action ? ACTION_LABEL[selectedR19Action] : "—"}
                          </p>
                          <p className="text-[10px] text-green-300/80 mt-0.5">
                            {correctPrimaryAction ? ACTION_LABEL[correctPrimaryAction] : "—"}
                          </p>
                        </div>
                        <span className="shrink-0">{r19ActionCorrect ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}</span>
                      </div>
                    </div>
                    {/* Sound signal row */}
                    <div className="px-3 py-2" style={{ borderTop: "1px solid rgba(255,255,255,0.04)" }}>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] font-semibold text-amber-400 shrink-0">Fog signal</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px]" style={{ color: soundSignalCorrect ? "#4ade80" : "#f87171" }}>
                            {selectedSoundSignal ? SOUND_SIGNAL_LABEL[selectedSoundSignal] : "—"}
                          </p>
                          <p className="text-[10px] text-green-300/80 mt-0.5">
                            {effectiveCorrectSignal ? SOUND_SIGNAL_LABEL[effectiveCorrectSignal] : "—"}
                          </p>
                        </div>
                        <span className="shrink-0">{soundSignalCorrect ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}</span>
                      </div>
                    </div>
                  </div>

                  {/* Explanation */}
                  <div className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                    <p className="text-[10px] font-black uppercase tracking-wider text-white/30 mb-1">Explanation</p>
                    <p className="text-xs text-white/80 leading-relaxed">{data.explanation}</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      ) : isStabilisation ? (
        <>
          {/* ── STABILISATION LAYOUT ── */}
          <div className="px-5 pt-4 pb-3">
            <div className="flex items-center gap-2 mb-3">
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0"
                style={{
                  background: !submitted ? "rgba(0,200,255,0.2)" : "rgba(255,255,255,0.06)",
                  color: !submitted ? "#00c8ff" : "rgba(255,255,255,0.3)",
                  border: `1px solid ${!submitted ? cyanAccent : "rgba(255,255,255,0.1)"}`,
                }}
              >
                1
              </div>
              <span
                className="text-[11px] font-black uppercase tracking-wider"
                style={{ color: !submitted ? "#00c8ff" : "rgba(255,255,255,0.65)" }}
              >
                Identify the stabilisation mode
              </span>
              {submitted && (
                <span className="ml-auto">
                  {stabCorrect ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <XCircle className="w-4 h-4 text-red-400" />}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              {STABILISATION_OPTIONS.map((opt) => (
                <motion.button
                  key={opt.value}
                  whileTap={submitted || disabled ? {} : { scale: 0.98 }}
                  onClick={() => handleStabilisationSelect(opt.value)}
                  className="w-full rounded-xl px-3 py-2.5 text-left transition-all"
                  style={stabChipStyle(opt.value)}
                >
                  <p className="text-[12px] font-bold leading-tight">{opt.label}</p>
                  <p className="text-[10px] opacity-80 mt-0.5">{opt.sub}</p>
                </motion.button>
              ))}
            </div>

            {!submitted && (
              <div className="mt-3">
                <motion.button
                  onClick={selectedStabilisationMode ? handleSubmitStabilisation : undefined}
                  animate={selectedStabilisationMode ? { scale: [1, 1.015, 1] } : {}}
                  transition={selectedStabilisationMode ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : {}}
                  className="w-full rounded-xl py-3 font-bold text-base transition-all flex items-center justify-center gap-2"
                  style={
                    selectedStabilisationMode
                      ? { background: "linear-gradient(135deg, #0e4f6b, #1a3a6b)", border: "1px solid rgba(0,200,255,0.4)", color: "#00c8ff", boxShadow: "0 4px 20px rgba(0,200,255,0.2)", cursor: "pointer" }
                      : { background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.2)", cursor: "not-allowed" }
                  }
                >
                  <Crosshair className="w-4 h-4" />
                  Submit Answer
                </motion.button>
              </div>
            )}
          </div>

          {/* Stabilisation feedback panel */}
          <AnimatePresence>
            {submitted && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mx-5 mb-5 rounded-2xl overflow-hidden"
                style={{
                  background: stabCorrect ? "rgba(74,222,128,0.06)" : "rgba(248,113,113,0.06)",
                  border: `1px solid ${stabCorrect ? "rgba(74,222,128,0.25)" : "rgba(248,113,113,0.25)"}`,
                }}
              >
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-4">
                    <ScoreRing score={stabScore} />
                    <div>
                      <p className="text-base font-black" style={{ color: stabCorrect ? "#4ade80" : "#f87171" }}>
                        {stabCorrect ? "Correct!" : "Incorrect"}
                      </p>
                      <p className="text-xs text-white/60 mt-0.5">{data.colregsRule}</p>
                    </div>
                  </div>

                  <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.07)" }}>
                    <div className="grid text-[9px] font-black uppercase tracking-wider px-3 py-2"
                      style={{ background: "rgba(255,255,255,0.04)", gridTemplateColumns: "1fr 1fr auto", color: "rgba(255,255,255,0.3)" }}>
                      <span>Your answer</span><span>Correct</span><span />
                    </div>
                    <div className="grid items-center px-3 py-2" style={{ gridTemplateColumns: "1fr 1fr auto", background: "rgba(255,255,255,0.015)" }}>
                      <span className="text-[10px]" style={{ color: stabCorrect ? "#4ade80" : "#f87171" }}>
                        {selectedStabilisationMode ? STAB_LABEL[selectedStabilisationMode] : "—"}
                      </span>
                      <span className="text-[10px] text-green-300/80">
                        {data.correctStabilisationMode ? STAB_LABEL[data.correctStabilisationMode] : "—"}
                      </span>
                      <span>{stabCorrect ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}</span>
                    </div>
                  </div>

                  <div className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                    <p className="text-[10px] font-black uppercase tracking-wider text-white/30 mb-1">Explanation</p>
                    <p className="text-xs text-white/80 leading-relaxed">{data.explanation}</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      ) : (
        <>
          {/* ── STANDARD COLREGs LAYOUT ── */}

          {/* Stage 1: Encounter type */}
          <div className="px-5 pt-4 pb-3">
            <div className="flex items-center gap-2 mb-3">
              <div
                className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0"
                style={{
                  background: stage === "encounter" && !submitted ? "rgba(0,200,255,0.2)" : "rgba(255,255,255,0.06)",
                  color: stage === "encounter" && !submitted ? "#00c8ff" : "rgba(255,255,255,0.3)",
                  border: `1px solid ${stage === "encounter" && !submitted ? cyanAccent : "rgba(255,255,255,0.1)"}`,
                }}
              >
                1
              </div>
              <span className="text-[11px] font-black uppercase tracking-wider" style={{ color: stage === "encounter" && !submitted ? "#00c8ff" : "rgba(255,255,255,0.65)" }}>
                Classify the encounter
              </span>
              {submitted && (
                <span className="ml-auto">
                  {encounterCorrect ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <XCircle className="w-4 h-4 text-red-400" />}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ENCOUNTER_OPTIONS.map((opt) => (
                <motion.button
                  key={opt.value}
                  whileTap={submitted || disabled || stage !== "encounter" ? {} : { scale: 0.92 }}
                  onClick={() => handleEncounterSelect(opt.value)}
                  className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all"
                  style={encounterChipStyle(opt.value)}
                >
                  {opt.label}
                </motion.button>
              ))}
            </div>

            {!submitted && stage === "encounter" && (
              <div className="mt-3">
                <motion.button
                  onClick={selectedEncounter ? handleConfirmEncounter : undefined}
                  animate={selectedEncounter ? { scale: [1, 1.015, 1] } : {}}
                  transition={selectedEncounter ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : {}}
                  className="w-full rounded-xl py-2.5 font-bold text-sm transition-all flex items-center justify-center gap-2"
                  style={
                    selectedEncounter
                      ? { background: "rgba(0,200,255,0.15)", border: "1px solid rgba(0,200,255,0.4)", color: "#00c8ff", cursor: "pointer" }
                      : { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.2)", cursor: "not-allowed" }
                  }
                >
                  Confirm & next
                  <ChevronRight className="w-4 h-4" />
                </motion.button>
              </div>
            )}
          </div>

          {/* Stage 2: Action (standard) */}
          <AnimatePresence>
            {(stage === "action" || submitted) && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="px-5 pb-3"
              >
                <div style={{ height: "1px", marginBottom: "16px", background: "rgba(255,255,255,0.06)" }} />

                <div className="flex items-center gap-2 mb-3">
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black shrink-0"
                    style={{
                      background: stage === "action" && !submitted ? "rgba(0,200,255,0.2)" : "rgba(255,255,255,0.06)",
                      color: stage === "action" && !submitted ? "#00c8ff" : "rgba(255,255,255,0.3)",
                      border: `1px solid ${stage === "action" && !submitted ? cyanAccent : "rgba(255,255,255,0.1)"}`,
                    }}
                  >
                    2
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-wider" style={{ color: stage === "action" && !submitted ? "#00c8ff" : "rgba(255,255,255,0.65)" }}>
                    Select own ship action
                  </span>
                  {submitted && (
                    <span className="ml-auto">
                      {actionCorrect ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <XCircle className="w-4 h-4 text-red-400" />}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ACTION_OPTIONS.map((opt) => (
                    <motion.button
                      key={opt.value}
                      whileTap={submitted || disabled ? {} : { scale: 0.92 }}
                      onClick={() => handleActionSelect(opt.value)}
                      className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all"
                      style={actionChipStyle(opt.value)}
                    >
                      {opt.label}
                    </motion.button>
                  ))}
                </div>

                {!submitted && (
                  <div className="mt-3">
                    <motion.button
                      onClick={selectedAction ? handleSubmitStandard : undefined}
                      animate={selectedAction ? { scale: [1, 1.015, 1] } : {}}
                      transition={selectedAction ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : {}}
                      className="w-full rounded-xl py-3 font-bold text-base transition-all flex items-center justify-center gap-2"
                      style={
                        selectedAction
                          ? { background: "linear-gradient(135deg, #0e4f6b, #1a3a6b)", border: "1px solid rgba(0,200,255,0.4)", color: "#00c8ff", boxShadow: "0 4px 20px rgba(0,200,255,0.2)", cursor: "pointer" }
                          : { background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.2)", cursor: "not-allowed" }
                      }
                    >
                      <Crosshair className="w-4 h-4" />
                      Submit Answer
                    </motion.button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Standard feedback panel */}
          <AnimatePresence>
            {submitted && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mx-5 mb-5 rounded-2xl overflow-hidden"
                style={{
                  background: bothCorrect ? "rgba(74,222,128,0.06)" : encounterCorrect || actionCorrect ? "rgba(251,191,36,0.06)" : "rgba(248,113,113,0.06)",
                  border: `1px solid ${bothCorrect ? "rgba(74,222,128,0.25)" : encounterCorrect || actionCorrect ? "rgba(251,191,36,0.25)" : "rgba(248,113,113,0.25)"}`,
                }}
              >
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-4">
                    <ScoreRing score={standardScore} />
                    <div>
                      <p className="text-base font-black" style={{ color: bothCorrect ? "#4ade80" : encounterCorrect || actionCorrect ? "#fbbf24" : "#f87171" }}>
                        {bothCorrect ? "Correct!" : encounterCorrect || actionCorrect ? "Partially Correct" : "Incorrect"}
                      </p>
                      <p className="text-xs text-white/60 mt-0.5">{data.colregsRule}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl p-3" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
                    <div className="text-center">
                      <p className="text-[9px] font-black uppercase tracking-wider text-white/30 mb-0.5">CPA</p>
                      <p className="text-sm font-black text-white">{data.cpaNm.toFixed(1)} NM</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[9px] font-black uppercase tracking-wider text-white/30 mb-0.5">TCPA</p>
                      <p className="text-sm font-black text-white">{data.tcpaMin.toFixed(0)} min</p>
                    </div>
                  </div>

                  <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.07)" }}>
                    <div className="grid text-[9px] font-black uppercase tracking-wider px-3 py-2"
                      style={{ background: "rgba(255,255,255,0.04)", gridTemplateColumns: "1fr 1fr 1fr auto", color: "rgba(255,255,255,0.3)" }}>
                      <span>Stage</span><span>Your answer</span><span>Correct</span><span />
                    </div>
                    <div className="grid items-center px-3 py-2" style={{ gridTemplateColumns: "1fr 1fr 1fr auto", background: "rgba(255,255,255,0.015)" }}>
                      <span className="text-[10px] font-semibold text-cyan-400">Encounter</span>
                      <span className="text-[10px]" style={{ color: encounterCorrect ? "#4ade80" : "#f87171" }}>
                        {selectedEncounter ? ENCOUNTER_LABEL[selectedEncounter] : "—"}
                      </span>
                      <span className="text-[10px] text-green-300/80">
                        {data.correctEncounterType ? ENCOUNTER_LABEL[data.correctEncounterType] : "—"}
                      </span>
                      <span>{encounterCorrect ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}</span>
                    </div>
                    <div className="grid items-center px-3 py-2" style={{ gridTemplateColumns: "1fr 1fr 1fr auto", borderTop: "1px solid rgba(255,255,255,0.04)" }}>
                      <span className="text-[10px] font-semibold text-cyan-400">Action</span>
                      <span className="text-[10px]" style={{ color: actionCorrect ? "#4ade80" : "#f87171" }}>
                        {selectedAction ? ACTION_LABEL[selectedAction] : "—"}
                      </span>
                      <span className="text-[10px] text-green-300/80">
                        {data.correctAction ? ACTION_LABEL[data.correctAction] : "—"}
                      </span>
                      <span>{actionCorrect ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}</span>
                    </div>
                  </div>

                  <div className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                    <p className="text-[10px] font-black uppercase tracking-wider text-white/30 mb-1">Explanation</p>
                    <p className="text-xs text-white/80 leading-relaxed">{data.explanation}</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
