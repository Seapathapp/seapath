import { useState, useEffect, useCallback } from "react";
import { useLocation, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, Play, ChevronDown, ChevronUp, CheckSquare, Square, Sliders,
  Bookmark, Trash2, X,
} from "lucide-react";
import { syllabusWorlds } from "../data/syllabusWorldsData";
import { STUDY_AREAS } from "../data/studyAreaMapping";
import { studyDb } from "../storage/studyDb";
import { createSession } from "../services/studySessionService";
import type { StudyTopic } from "../types/study";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const QUESTION_COUNTS = [5, 10, 15, 20, 30, 50];

type QuestionTypeFilter = "all" | "mcq" | "oral";
type SelectionMode = "module" | "area";

const TYPE_OPTIONS: { value: QuestionTypeFilter; label: string; desc: string }[] = [
  { value: "all", label: "All Types", desc: "MCQ, oral & visual" },
  { value: "mcq", label: "MCQ Only", desc: "Multiple choice" },
  { value: "oral", label: "Oral Only", desc: "Spoken answer prompts" },
];

const PRESETS_KEY = "study_custom_presets_v1";

interface CustomTestPreset {
  id: string;
  name: string;
  topicIds: string[];
  questionCount: number;
  typeFilter: QuestionTypeFilter;
  selectionMode?: SelectionMode;
  areaIds?: string[];
  createdAt: number;
}

function loadPresets(): CustomTestPreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    return raw ? (JSON.parse(raw) as CustomTestPreset[]) : [];
  } catch {
    return [];
  }
}

function savePresets(presets: CustomTestPreset[]) {
  localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
}

export function CustomTestPage() {
  const [, navigate] = useLocation();

  const [allTopics, setAllTopics] = useState<StudyTopic[]>([]);
  const [selectedTopicIds, setSelectedTopicIds] = useState<Set<string>>(new Set());
  const [expandedWorlds, setExpandedWorlds] = useState<Set<string>>(new Set());
  const [questionCount, setQuestionCount] = useState(15);
  const [typeFilter, setTypeFilter] = useState<QuestionTypeFilter>("all");
  const [availableCount, setAvailableCount] = useState<number | null>(null);
  const [isBuilding, setIsBuilding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [noQuestions, setNoQuestions] = useState(false);
  const [selectionMode, setSelectionMode] = useState<SelectionMode>("module");
  const [presets, setPresets] = useState<CustomTestPreset[]>(loadPresets);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [presetName, setPresetName] = useState("");

  useEffect(() => {
    studyDb.topics
      .filter((t) => t.isPublished)
      .toArray()
      .then((topics) => {
        setAllTopics(topics);
        setIsLoading(false);
      });
  }, []);

  const toggleWorld = useCallback((worldId: string) => {
    const world = syllabusWorlds.find((w) => w.id === worldId);
    if (!world) return;
    const worldTopicIds = world.topicIds.filter((id) =>
      allTopics.some((t) => t.id === id)
    );
    const allSelected = worldTopicIds.every((id) => selectedTopicIds.has(id));
    setSelectedTopicIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        worldTopicIds.forEach((id) => next.delete(id));
      } else {
        worldTopicIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }, [allTopics, selectedTopicIds]);

  const toggleTopic = useCallback((topicId: string) => {
    setSelectedTopicIds((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) next.delete(topicId);
      else next.add(topicId);
      return next;
    });
  }, []);

  const toggleWorldExpand = useCallback((worldId: string) => {
    setExpandedWorlds((prev) => {
      const next = new Set(prev);
      if (next.has(worldId)) next.delete(worldId);
      else next.add(worldId);
      return next;
    });
  }, []);

  const toggleArea = useCallback((areaTopicIds: string[]) => {
    const validIds = areaTopicIds.filter((id) => allTopics.some((t) => t.id === id));
    const allSelected = validIds.every((id) => selectedTopicIds.has(id));
    setSelectedTopicIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        validIds.forEach((id) => next.delete(id));
      } else {
        validIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }, [allTopics, selectedTopicIds]);

  useEffect(() => {
    if (selectedTopicIds.size === 0) {
      setAvailableCount(null);
      return;
    }
    const topicIds = Array.from(selectedTopicIds);
    studyDb.questions
      .filter((q) => {
        if (!q.isPublished) return false;
        if (!topicIds.includes(q.topicId)) return false;
        if (typeFilter === "oral" && q.questionType !== "oral_prompt") return false;
        if (typeFilter === "mcq" && q.questionType === "oral_prompt") return false;
        return true;
      })
      .count()
      .then(setAvailableCount);
  }, [selectedTopicIds, typeFilter]);

  const handleStart = useCallback(async () => {
    if (selectedTopicIds.size === 0 || isBuilding) return;
    setIsBuilding(true);
    setNoQuestions(false);
    try {
      const topicIds = Array.from(selectedTopicIds);
      const questions = await studyDb.questions
        .filter((q) => {
          if (!q.isPublished) return false;
          if (!topicIds.includes(q.topicId)) return false;
          if (typeFilter === "oral" && q.questionType !== "oral_prompt") return false;
          if (typeFilter === "mcq" && q.questionType === "oral_prompt") return false;
          return true;
        })
        .toArray();

      if (questions.length === 0) {
        setNoQuestions(true);
        setIsBuilding(false);
        return;
      }

      const picked = shuffle(questions).slice(0, questionCount);
      const questionIds = picked.map((q) => q.id);
      const areaIds =
        selectionMode === "area"
          ? STUDY_AREAS.filter((area) =>
              area.topicIds.some((tid) => selectedTopicIds.has(tid))
            ).map((area) => area.id)
          : undefined;
      const settings = { topicIds, questionCount, ...(areaIds ? { areaIds } : {}) };
      const session = await createSession("mock_exam", questionIds, topicIds, settings);
      navigate(`/study/session/${session.id}`);
    } catch {
      setIsBuilding(false);
    }
  }, [selectedTopicIds, questionCount, typeFilter, selectionMode, navigate, isBuilding]);

  const handleSavePreset = useCallback(() => {
    const name = presetName.trim();
    if (!name || selectedTopicIds.size === 0) return;
    const areaIds =
      selectionMode === "area"
        ? STUDY_AREAS.filter((area) =>
            area.topicIds.some((tid) => selectedTopicIds.has(tid))
          ).map((area) => area.id)
        : undefined;
    const newPreset: CustomTestPreset = {
      id: Date.now().toString(),
      name,
      topicIds: Array.from(selectedTopicIds),
      questionCount,
      typeFilter,
      selectionMode,
      ...(areaIds ? { areaIds } : {}),
      createdAt: Date.now(),
    };
    const updated = [newPreset, ...presets].slice(0, 8);
    setPresets(updated);
    savePresets(updated);
    setShowSaveModal(false);
    setPresetName("");
  }, [presetName, selectedTopicIds, questionCount, typeFilter, selectionMode, presets]);

  const handleLoadPreset = useCallback((preset: CustomTestPreset) => {
    setSelectedTopicIds(new Set(preset.topicIds));
    setQuestionCount(preset.questionCount);
    setTypeFilter(preset.typeFilter);
    if (preset.selectionMode) setSelectionMode(preset.selectionMode);
  }, []);

  const handleDeletePreset = useCallback((presetId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = presets.filter((p) => p.id !== presetId);
    setPresets(updated);
    savePresets(updated);
  }, [presets]);

  const selectAll = useCallback(() => {
    setSelectedTopicIds(new Set(allTopics.map((t) => t.id)));
  }, [allTopics]);

  const clearAll = useCallback(() => {
    setSelectedTopicIds(new Set());
  }, []);

  const topicsForWorld = (worldId: string) =>
    syllabusWorlds
      .find((w) => w.id === worldId)
      ?.topicIds.map((id) => allTopics.find((t) => t.id === id))
      .filter((t): t is StudyTopic => t !== undefined) ?? [];

  const worldSelectionState = (worldId: string): "all" | "some" | "none" => {
    const wTopics = topicsForWorld(worldId);
    if (wTopics.length === 0) return "none";
    const selectedCount = wTopics.filter((t) => selectedTopicIds.has(t.id)).length;
    if (selectedCount === 0) return "none";
    if (selectedCount === wTopics.length) return "all";
    return "some";
  };

  const areaSelectionState = (topicIds: string[]): "all" | "some" | "none" => {
    const valid = topicIds.filter((id) => allTopics.some((t) => t.id === id));
    if (valid.length === 0) return "none";
    const sel = valid.filter((id) => selectedTopicIds.has(id)).length;
    if (sel === 0) return "none";
    if (sel === valid.length) return "all";
    return "some";
  };

  const canStart = selectedTopicIds.size > 0 && (availableCount ?? 0) > 0;
  const actualCount = availableCount !== null ? Math.min(questionCount, availableCount) : questionCount;

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(180deg, #060d1f 0%, #0a1628 100%)" }}>
      {/* Header */}
      <div
        className="sticky top-0 z-20 flex items-center gap-3 px-4 py-3"
        style={{
          background: "rgba(6,13,31,0.92)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <Link href="/study">
          <button className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-white/8 transition-colors">
            <ArrowLeft className="w-4 h-4 text-white/60" />
          </button>
        </Link>
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Sliders className="w-4 h-4 shrink-0" style={{ color: "#60a5fa" }} />
          <h1 className="text-[15px] font-black text-white tracking-tight">Make Your Own Test</h1>
        </div>
        {selectedTopicIds.size > 0 && (
          <button
            onClick={clearAll}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
            style={{ color: "rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.06)" }}
          >
            Clear
          </button>
        )}
      </div>

      <div className="px-4 py-5 space-y-6 pb-36">

        {/* Saved presets */}
        {presets.length > 0 && (
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.15em] mb-2.5" style={{ color: "rgba(255,255,255,0.35)" }}>
              Saved Setups
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
              {presets.map((preset) => (
                <div
                  key={preset.id}
                  role="group"
                  className="flex items-center gap-2 shrink-0 px-3 py-2 rounded-xl transition-all"
                  style={{
                    background: "rgba(96,165,250,0.09)",
                    border: "1px solid rgba(96,165,250,0.2)",
                    minWidth: 0,
                  }}
                >
                  <button
                    onClick={() => handleLoadPreset(preset)}
                    className="flex items-center gap-2 min-w-0"
                    aria-label={`Load preset: ${preset.name}`}
                  >
                    <Bookmark className="w-3 h-3 shrink-0" style={{ color: "#60a5fa" }} />
                    <span className="text-[12px] font-bold text-white/80 max-w-[120px] truncate">
                      {preset.name}
                    </span>
                    <span className="text-[10px] shrink-0" style={{ color: "rgba(255,255,255,0.3)" }}>
                      {preset.questionCount}q
                    </span>
                  </button>
                  <button
                    onClick={(e) => handleDeletePreset(preset.id, e)}
                    className="shrink-0 ml-0.5"
                    aria-label={`Delete preset: ${preset.name}`}
                  >
                    <Trash2 className="w-3 h-3" style={{ color: "rgba(255,255,255,0.25)" }} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Selection mode tabs */}
        <div>
          <div className="flex rounded-xl overflow-hidden" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
            {(["module", "area"] as SelectionMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setSelectionMode(mode)}
                className="flex-1 py-2.5 text-[12px] font-black tracking-tight transition-all"
                style={{
                  background: selectionMode === mode
                    ? "linear-gradient(135deg, rgba(26,127,227,0.35), rgba(6,182,212,0.25))"
                    : "transparent",
                  color: selectionMode === mode ? "#fff" : "rgba(255,255,255,0.38)",
                  borderRight: mode === "module" ? "1px solid rgba(255,255,255,0.07)" : "none",
                }}
              >
                {mode === "module" ? "By Module" : "By Area"}
              </button>
            ))}
          </div>
        </div>

        {/* Question Count */}
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.15em] mb-3" style={{ color: "rgba(255,255,255,0.35)" }}>
            Question Count
          </p>
          <div className="flex gap-2 flex-wrap">
            {QUESTION_COUNTS.map((count) => (
              <button
                key={count}
                onClick={() => setQuestionCount(count)}
                className="px-4 py-2 rounded-full text-[13px] font-bold transition-all"
                style={{
                  background: questionCount === count
                    ? "linear-gradient(135deg, #1a7fe3, #06b6d4)"
                    : "rgba(255,255,255,0.06)",
                  color: questionCount === count ? "#fff" : "rgba(255,255,255,0.45)",
                  border: questionCount === count ? "1px solid rgba(6,182,212,0.4)" : "1px solid rgba(255,255,255,0.08)",
                  boxShadow: questionCount === count ? "0 4px 14px rgba(6,182,212,0.25)" : "none",
                }}
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        {/* Question Type */}
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.15em] mb-3" style={{ color: "rgba(255,255,255,0.35)" }}>
            Question Type
          </p>
          <div className="grid grid-cols-3 gap-2">
            {TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setTypeFilter(opt.value)}
                className="flex flex-col items-center gap-1 px-2 py-3 rounded-xl transition-all"
                style={{
                  background: typeFilter === opt.value ? "rgba(96,165,250,0.14)" : "rgba(255,255,255,0.04)",
                  border: typeFilter === opt.value ? "1px solid rgba(96,165,250,0.4)" : "1px solid rgba(255,255,255,0.07)",
                }}
              >
                <span className="text-[12px] font-black" style={{ color: typeFilter === opt.value ? "#93c5fd" : "rgba(255,255,255,0.55)" }}>
                  {opt.label}
                </span>
                <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.25)" }}>
                  {opt.desc}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Topic / Area Selection */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-[11px] font-black uppercase tracking-[0.15em]" style={{ color: "rgba(255,255,255,0.35)" }}>
              {selectionMode === "module" ? "Topics" : "Areas"}
            </p>
            <div className="flex gap-2">
              <button
                onClick={selectAll}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-full"
                style={{ color: "rgba(96,165,250,0.8)", background: "rgba(96,165,250,0.1)", border: "1px solid rgba(96,165,250,0.2)" }}
              >
                Select all
              </button>
            </div>
          </div>

          {selectionMode === "area" ? (
            /* ── Area cards ── */
            <div className="grid grid-cols-2 gap-3">
              {STUDY_AREAS.map((area) => {
                const state = areaSelectionState(area.topicIds);
                const validTopicCount = area.topicIds.filter((id) =>
                  allTopics.some((t) => t.id === id)
                ).length;
                return (
                  <motion.button
                    key={area.id}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => toggleArea(area.topicIds)}
                    className="flex flex-col gap-2 p-4 rounded-2xl text-left transition-all"
                    style={{
                      background: state !== "none" ? area.bgColor : "rgba(255,255,255,0.03)",
                      border: state === "all"
                        ? `1.5px solid ${area.color}55`
                        : state === "some"
                        ? `1.5px solid ${area.color}33`
                        : "1px solid rgba(255,255,255,0.07)",
                      boxShadow: state !== "none" ? `0 0 16px ${area.color}15` : "none",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{area.emoji}</span>
                      {state === "all" ? (
                        <CheckSquare className="w-4 h-4" style={{ color: area.color }} />
                      ) : state === "some" ? (
                        <div className="w-4 h-4 rounded flex items-center justify-center" style={{ background: area.color + "33", border: `1.5px solid ${area.color}` }}>
                          <div className="w-2 h-2 rounded-sm" style={{ background: area.color }} />
                        </div>
                      ) : (
                        <Square className="w-4 h-4" style={{ color: "rgba(255,255,255,0.2)" }} />
                      )}
                    </div>
                    <div>
                      <p className="text-[13px] font-black" style={{ color: state !== "none" ? "#fff" : "rgba(255,255,255,0.65)" }}>
                        {area.label}
                      </p>
                      <p className="text-[10px] mt-0.5 leading-snug" style={{ color: "rgba(255,255,255,0.28)" }}>
                        {validTopicCount} topic{validTopicCount !== 1 ? "s" : ""}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          ) : (
            /* ── Module/world list ── */
            <div className="space-y-3">
              {isLoading ? (
                [0, 1, 2].map((i) => (
                  <div key={i} className="h-16 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.04)", animationDelay: `${i * 80}ms` }} />
                ))
              ) : (
                syllabusWorlds.map((world) => {
                  const wTopics = topicsForWorld(world.id);
                  const state = worldSelectionState(world.id);
                  const isExpanded = expandedWorlds.has(world.id);
                  const selectedInWorld = wTopics.filter((t) => selectedTopicIds.has(t.id)).length;

                  return (
                    <div
                      key={world.id}
                      className="rounded-2xl overflow-hidden"
                      style={{
                        border: state !== "none" ? "1px solid rgba(96,165,250,0.2)" : "1px solid rgba(255,255,255,0.07)",
                        background: state !== "none" ? "rgba(96,165,250,0.05)" : "rgba(255,255,255,0.03)",
                      }}
                    >
                      <div className="flex items-center gap-3 px-4 py-3">
                        <button onClick={() => toggleWorld(world.id)} className="shrink-0" aria-label={`Toggle ${world.title}`}>
                          {state === "all" ? (
                            <CheckSquare className="w-5 h-5" style={{ color: "#60a5fa" }} />
                          ) : state === "some" ? (
                            <div className="w-5 h-5 rounded flex items-center justify-center" style={{ background: "rgba(96,165,250,0.3)", border: "1.5px solid #60a5fa" }}>
                              <div className="w-2 h-2 rounded-sm" style={{ background: "#60a5fa" }} />
                            </div>
                          ) : (
                            <Square className="w-5 h-5" style={{ color: "rgba(255,255,255,0.2)" }} />
                          )}
                        </button>
                        <span className="text-lg shrink-0">{world.emblem}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-black text-white">{world.title}</p>
                          <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.3)" }}>
                            {selectedInWorld}/{wTopics.length} topics selected
                          </p>
                        </div>
                        <button
                          onClick={() => toggleWorldExpand(world.id)}
                          className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/8 transition-colors"
                        >
                          {isExpanded
                            ? <ChevronUp className="w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />
                            : <ChevronDown className="w-4 h-4" style={{ color: "rgba(255,255,255,0.3)" }} />}
                        </button>
                      </div>

                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="px-4 pb-3 space-y-1.5" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                              <div className="pt-2" />
                              {wTopics.map((topic) => {
                                const isSelected = selectedTopicIds.has(topic.id);
                                return (
                                  <button
                                    key={topic.id}
                                    onClick={() => toggleTopic(topic.id)}
                                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-all text-left"
                                    style={{
                                      background: isSelected ? "rgba(96,165,250,0.1)" : "rgba(255,255,255,0.03)",
                                      border: isSelected ? "1px solid rgba(96,165,250,0.25)" : "1px solid transparent",
                                    }}
                                  >
                                    {isSelected ? (
                                      <CheckSquare className="w-4 h-4 shrink-0" style={{ color: "#60a5fa" }} />
                                    ) : (
                                      <Square className="w-4 h-4 shrink-0" style={{ color: "rgba(255,255,255,0.2)" }} />
                                    )}
                                    <span className="text-[12px] font-semibold" style={{ color: isSelected ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.5)" }}>
                                      {topic.title}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Save setup button */}
        {selectedTopicIds.size > 0 && (
          <button
            onClick={() => setShowSaveModal(true)}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-[12px] font-bold transition-all"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "rgba(255,255,255,0.45)",
            }}
          >
            <Bookmark className="w-3.5 h-3.5" />
            Save this setup
          </button>
        )}
      </div>

      {/* Sticky start bar */}
      <div
        className="fixed bottom-0 left-0 right-0 z-30 px-4 pb-6 pt-4"
        style={{ background: "linear-gradient(0deg, rgba(6,13,31,1) 60%, rgba(6,13,31,0))" }}
      >
        {noQuestions && (
          <p className="text-center text-[11px] mb-2" style={{ color: "#f87171" }}>
            No questions found for this combination. Try different topics or type.
          </p>
        )}
        {!noQuestions && selectedTopicIds.size > 0 && availableCount !== null && (
          <p className="text-center text-[11px] mb-2.5" style={{ color: "rgba(255,255,255,0.35)" }}>
            {availableCount === 0
              ? "No questions available for this selection"
              : `${Math.min(questionCount, availableCount)} questions from ${selectedTopicIds.size} topic${selectedTopicIds.size !== 1 ? "s" : ""}`}
          </p>
        )}
        <motion.button
          whileTap={{ scale: canStart ? 0.97 : 1 }}
          onClick={handleStart}
          disabled={!canStart || isBuilding}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-black text-[15px] transition-all"
          style={{
            background: canStart ? "linear-gradient(135deg, #1a7fe3 0%, #06b6d4 100%)" : "rgba(255,255,255,0.07)",
            color: canStart ? "#fff" : "rgba(255,255,255,0.25)",
            boxShadow: canStart ? "0 8px 24px rgba(6,182,212,0.35)" : "none",
            cursor: canStart ? "pointer" : "not-allowed",
          }}
        >
          {isBuilding ? (
            <span>Building test…</span>
          ) : (
            <>
              <Play className="w-4 h-4" />
              <span>
                {selectedTopicIds.size === 0
                  ? "Select at least one topic"
                  : `Start ${actualCount}-Question Test`}
              </span>
            </>
          )}
        </motion.button>
      </div>

      {/* Save preset modal */}
      <AnimatePresence>
        {showSaveModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center pb-8 px-4"
            style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)" }}
            onClick={() => setShowSaveModal(false)}
          >
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              className="w-full max-w-md rounded-3xl p-5 space-y-4"
              style={{
                background: "linear-gradient(160deg, #0e1d35 0%, #111c33 100%)",
                border: "1px solid rgba(255,255,255,0.1)",
                boxShadow: "0 24px 64px rgba(0,0,0,0.6)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <p className="text-[15px] font-black text-white">Save Setup</p>
                <button onClick={() => setShowSaveModal(false)}>
                  <X className="w-4 h-4 text-white/40" />
                </button>
              </div>
              <input
                autoFocus
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSavePreset()}
                placeholder="e.g. COLREGs sprint, Exam Prep..."
                maxLength={40}
                className="w-full px-4 py-3 rounded-xl text-[13px] font-semibold text-white placeholder:text-white/25 outline-none"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.12)",
                }}
              />
              <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.3)" }}>
                {selectedTopicIds.size} topic{selectedTopicIds.size !== 1 ? "s" : ""} · {questionCount} questions · {typeFilter === "all" ? "all types" : typeFilter === "mcq" ? "MCQ only" : "oral only"}
              </p>
              <button
                onClick={handleSavePreset}
                disabled={!presetName.trim()}
                className="w-full py-3 rounded-xl text-[13px] font-black transition-all"
                style={{
                  background: presetName.trim() ? "linear-gradient(135deg, #1a7fe3, #06b6d4)" : "rgba(255,255,255,0.07)",
                  color: presetName.trim() ? "#fff" : "rgba(255,255,255,0.25)",
                  cursor: presetName.trim() ? "pointer" : "not-allowed",
                }}
              >
                Save Setup
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
