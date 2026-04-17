import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLocation } from "wouter";
import {
  ShieldAlert, RotateCcw,
  Bookmark, BarChart3, BookOpen, ChevronRight, Map, ChevronDown, Trophy, Sliders, Zap, Lock,
} from "lucide-react";
import { colregsRules } from "../data/colregsRulesData";
import { motion, AnimatePresence } from "framer-motion";
import { StudyHeroPanel } from "../components/StudyHeroPanel";
import { AvatarCreator } from "../components/AvatarCreator";
import { StudyIntroAnimation } from "../components/StudyIntroAnimation";
import { StudyModuleCompletionOverlay } from "@/components/ModuleCompletionAnimation";
import { useStudyHome } from "../hooks/useStudyHome";
import { useStudyGamification } from "../hooks/useStudyGamification";
import { useStudyAvatar } from "../hooks/useStudyAvatar";
import { useQuestionQueue } from "../hooks/useQuestionQueue";
import { useAuth } from "@/hooks/use-auth";
import { FeatureGateInline } from "@/components/FeatureGate";
import { hasFeatureAccessForUser } from "@shared/subscriptions";
import { createSession } from "../services/studySessionService";
import { syllabusWorlds } from "../data/syllabusWorldsData";
import { studyDb } from "../storage/studyDb";
import type { SyllabusWorld, StudyTopic, UserTopicProgress } from "../types/study";

const MASTERED_TOPICS_KEY = "study_mastered_topics_v1";
const MASTERED_TOPICS_INIT_KEY = "study_mastered_topics_initialized_v1";
const PRESETS_KEY = "study_custom_presets_v1";

const WEAK_THRESHOLD = 0.6;

interface CustomTestPreset {
  id: string;
  name: string;
  topicIds: string[];
  questionCount: number;
  typeFilter: "all" | "mcq" | "oral";
  selectionMode?: "module" | "area";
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

interface TopicRow {
  topic: StudyTopic;
  mastery: number;
  attempted: boolean;
}

interface WorldData {
  world: SyllabusWorld;
  topics: TopicRow[];
  avgMasteryPct: number;
  startedCount: number;
}

// ── Section header ─────────────────────────────────────────────────────────────
function SectionHeader({ icon, label, meta }: { icon?: ReactNode; label: string; meta?: string }) {
  return (
    <div className="flex items-center gap-2 px-0.5 mb-4">
      {icon && <span className="opacity-70">{icon}</span>}
      <span className="text-[10px] font-black uppercase tracking-[0.18em]" style={{ color: "rgba(255,255,255,0.38)" }}>
        {label}
      </span>
      {meta && (
        <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.18)" }}>{meta}</span>
      )}
    </div>
  );
}

// ── InlineWorldCard ────────────────────────────────────────────────────────────
function InlineWorldCard({
  data,
  onTopicClick,
}: {
  data: WorldData;
  onTopicClick: (topicId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { world, topics, avgMasteryPct, startedCount } = data;

  const totalTopics = world.topicIds.length;
  const completedTopics = topics.filter((r) => r.attempted && r.mastery >= 0.8).length;
  const isComplete = completedTopics === totalTopics && totalTopics > 0;

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        background: `linear-gradient(135deg, rgba(255,255,255,0.035) 0%, rgba(255,255,255,0.02) 100%)`,
        border: `1px solid ${world.accentColor}22`,
        boxShadow: expanded ? `0 0 0 1px ${world.accentColor}18` : "none",
      }}
    >
      <motion.button
        className="w-full flex items-center gap-4 px-4 py-4 text-left"
        onClick={() => setExpanded((e) => !e)}
        whileTap={{ scale: 0.99 }}
      >
        {/* World icon */}
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 text-2xl"
          style={{
            background: world.gradient,
            boxShadow: `0 4px 16px ${world.accentColor}30`,
          }}
        >
          {world.emblem}
        </div>

        {/* World info */}
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-black text-white leading-tight">{world.title}</p>
          <p className="text-[11px] mt-0.5 leading-tight" style={{ color: "rgba(255,255,255,0.42)" }}>
            {world.subtitle}
          </p>

          {/* Progress bar */}
          <div className="mt-2.5 flex items-center gap-2">
            <div
              className="flex-1 h-1.5 rounded-full overflow-hidden"
              style={{ background: "rgba(255,255,255,0.07)" }}
            >
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${avgMasteryPct}%`,
                  background: `linear-gradient(90deg, ${world.accentColor}cc, ${world.accentColor})`,
                  boxShadow: avgMasteryPct > 0 ? `0 0 6px ${world.accentColor}60` : "none",
                }}
              />
            </div>
            <span
              className="text-[10px] font-black tabular-nums shrink-0"
              style={{ color: isComplete ? "#34d399" : world.accentColor }}
            >
              {isComplete ? "✓" : `${startedCount}/${totalTopics}`}
            </span>
          </div>

          {/* Game modes hint */}
          <div className="mt-2 flex items-center gap-1.5 flex-wrap">
            {["Quick Fire", "Weak Spot", "Mock Challenge"].map((mode) => (
              <span
                key={mode}
                className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  background: `${world.accentColor}12`,
                  color: `${world.accentColor}99`,
                  border: `1px solid ${world.accentColor}20`,
                }}
              >
                {mode}
              </span>
            ))}
            <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.18)" }}>+3 more</span>
          </div>
        </div>

        {/* Chevron */}
        <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="w-4 h-4 shrink-0" style={{ color: world.accentColor + "88" }} />
        </motion.div>
      </motion.button>

      {/* Expanded topics */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">
              <div className="h-px mb-3" style={{ background: `${world.accentColor}18` }} />
              <div className="space-y-1">
                {topics.map((row) => {
                  const isWeak = row.attempted && row.mastery < WEAK_THRESHOLD;
                  const isMastered = row.attempted && row.mastery >= 0.8;
                  const masteryPct = Math.round(row.mastery * 100);
                  return (
                    <motion.button
                      key={row.topic.id}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => onTopicClick(row.topic.id)}
                      className="w-full flex items-center gap-3 py-2.5 px-3 rounded-xl text-left transition-colors"
                      style={{ background: "rgba(255,255,255,0.03)" }}
                    >
                      <span className="text-sm shrink-0">{row.topic.emblem || "📘"}</span>
                      <span className="flex-1 min-w-0 text-[12px] font-medium text-white/75 truncate">
                        {row.topic.title}
                      </span>
                      {row.attempted ? (
                        <span
                          className="text-[10px] font-black tabular-nums shrink-0 px-1.5 py-0.5 rounded-full"
                          style={{
                            background: isMastered
                              ? "rgba(52,211,153,0.14)"
                              : isWeak
                              ? "rgba(251,191,36,0.14)"
                              : "rgba(255,255,255,0.07)",
                            color: isMastered ? "#34d399" : isWeak ? "#fbbf24" : "rgba(255,255,255,0.6)",
                          }}
                        >
                          {masteryPct}%
                        </span>
                      ) : (
                        <span className="text-[10px] text-white/18 shrink-0">—</span>
                      )}
                      <ChevronRight className="w-3 h-3 text-white/18 shrink-0" />
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function StudyHomePage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const {
    isLoading,
    weakTopics,
    quickDrillCounts,
    mistakeCount,
    activeSession,
  } = useStudyHome();
  const { buildQueue } = useQuestionQueue();
  const { profile, dailyMission, levelInfo, xpProgress, isLoading: gamLoading } = useStudyGamification();
  const { avatar, hasAvatar, isLoading: avatarLoading, save: saveAvatar } = useStudyAvatar();
  const [showAvatarCreator, setShowAvatarCreator] = useState(false);
  const [worldsData, setWorldsData] = useState<WorldData[]>([]);
  const [completionOverlay, setCompletionOverlay] = useState<{ show: boolean; topicTitle?: string }>({ show: false });
  const [savedPresets, setSavedPresets] = useState<CustomTestPreset[]>([]);

  useEffect(() => {
    setSavedPresets(loadPresets());
    const onStorage = () => setSavedPresets(loadPresets());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!avatarLoading && !hasAvatar) {
      setShowAvatarCreator(true);
    }
  }, [avatarLoading, hasAvatar]);

  useEffect(() => {
    async function loadWorlds() {
      const [allTopics, allProgress] = await Promise.all([
        studyDb.topics.filter((t) => t.isPublished).toArray(),
        studyDb.userTopicProgress.toArray(),
      ]);
      const progressMap: Record<string, UserTopicProgress> = {};
      for (const p of allProgress) progressMap[p.topicId] = p;

      const data = syllabusWorlds.map((world) => {
        const worldTopics = allTopics
          .filter((t) => world.topicIds.includes(t.id))
          .sort((a, b) => world.topicIds.indexOf(a.id) - world.topicIds.indexOf(b.id));

        const topicRows: TopicRow[] = worldTopics.map((topic) => {
          const prog = progressMap[topic.id];
          const mastery = prog?.masteryScore ?? 0;
          const attempted = (prog?.attemptedCount ?? 0) > 0;
          return { topic, mastery, attempted };
        });

        const startedCount = topicRows.filter((r) => r.attempted).length;
        const avgMastery =
          topicRows.length > 0
            ? topicRows.reduce((s, r) => s + r.mastery, 0) / topicRows.length
            : 0;

        return {
          world,
          topics: topicRows,
          avgMasteryPct: Math.round(avgMastery * 100),
          startedCount,
        };
      });

      setWorldsData(data);

      const currentMastered = new Set<string>();
      for (const world of data) {
        for (const row of world.topics) {
          if (row.attempted && row.mastery >= 0.8) {
            currentMastered.add(row.topic.id);
          }
        }
      }

      const alreadyInitialized = sessionStorage.getItem(MASTERED_TOPICS_INIT_KEY) === "1";
      const storedRaw = sessionStorage.getItem(MASTERED_TOPICS_KEY);
      const previousMastered: Set<string> = storedRaw ? new Set(JSON.parse(storedRaw)) : new Set();

      sessionStorage.setItem(MASTERED_TOPICS_KEY, JSON.stringify([...currentMastered]));
      sessionStorage.setItem(MASTERED_TOPICS_INIT_KEY, "1");

      if (alreadyInitialized) {
        let newlyMasteredTitle: string | undefined;
        for (const world of data) {
          for (const row of world.topics) {
            if (
              currentMastered.has(row.topic.id) &&
              !previousMastered.has(row.topic.id)
            ) {
              newlyMasteredTitle = row.topic.title;
              break;
            }
          }
          if (newlyMasteredTitle) break;
        }
        if (newlyMasteredTitle) {
          setCompletionOverlay({ show: true, topicTitle: newlyMasteredTitle });
        }
      }
    }
    loadWorlds();
  }, []);

  const startQuickDrill = useCallback(async (lastTopicIds?: string[]) => {
    const settings = lastTopicIds && lastTopicIds.length > 0
      ? { topicIds: lastTopicIds, questionCount: 5 }
      : { questionCount: 5 };
    const { questionIds, topicIds } = await buildQueue("quick_drill", settings);
    if (questionIds.length === 0) return;
    const session = await createSession("quick_drill", questionIds, topicIds, { questionCount: 5 });
    navigate(`/study/session/${session.id}`);
  }, [buildQueue, navigate]);

  const startMistakesSession = useCallback(async () => {
    const { questionIds, topicIds } = await buildQueue("mistakes", {});
    if (questionIds.length === 0) return;
    const session = await createSession("mistakes", questionIds, topicIds);
    navigate(`/study/session/${session.id}`);
  }, [buildQueue, navigate]);

  const startWeakTopicSession = useCallback(async () => {
    if (weakTopics.length === 0) return;
    const topicId = weakTopics[0].topicId;
    navigate(`/study/topic/${topicId}`);
  }, [weakTopics, navigate]);

  const launchPreset = useCallback(async (preset: CustomTestPreset) => {
    if (!hasFeatureAccessForUser(user, "full_study")) {
      navigate("/billing");
      return;
    }
    try {
      const topicIds = preset.topicIds;
      const questions = await studyDb.questions
        .filter((q) => {
          if (!q.isPublished) return false;
          if (!topicIds.includes(q.topicId)) return false;
          if (preset.typeFilter === "oral" && q.questionType !== "oral_prompt") return false;
          if (preset.typeFilter === "mcq" && q.questionType === "oral_prompt") return false;
          return true;
        })
        .toArray();
      if (questions.length === 0) return;
      const shuffled = [...questions].sort(() => Math.random() - 0.5);
      const picked = shuffled.slice(0, preset.questionCount);
      const session = await createSession("mock_exam", picked.map((q) => q.id), topicIds, { topicIds, questionCount: preset.questionCount });
      navigate(`/study/session/${session.id}`);
    } catch {
    }
  }, [user, navigate]);

  const handlePlay = useCallback(async () => {
    await startQuickDrill();
  }, [startQuickDrill]);

  const handleResume = useCallback(async () => {
    if (!hasFeatureAccessForUser(user, "full_study")) {
      navigate("/billing");
      return;
    }
    const resumeTopicIds = activeSession?.topicIds?.length ? activeSession.topicIds : undefined;
    await startQuickDrill(resumeTopicIds);
  }, [activeSession, startQuickDrill, user, navigate]);

  if (isLoading || gamLoading) {
    return (
      <div className="p-5 space-y-4" style={{ background: "#020a18", minHeight: "100dvh" }}>
        <div className="h-52 rounded-3xl animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
        <div className="h-14 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.05)" }} />
        <div className="h-14 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.04)" }} />
      </div>
    );
  }

  return (
    <>
      <StudyIntroAnimation />

      <div className="min-h-dvh" style={{ background: "#020a18" }}>
        <div className="px-4 pt-3 pb-28 space-y-6">

          {/* ── Top nav bar ── */}
          <div className="flex items-center gap-1.5 pt-1">
            {user?.fullName || user?.username ? (
              <span
                className="flex-1 text-lg font-extrabold truncate"
                style={{
                  background: "linear-gradient(90deg, #ffffff 0%, #60a5fa 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  filter: "drop-shadow(0 0 8px rgba(96,165,250,0.35))",
                  letterSpacing: "0.01em",
                }}
              >
                {user.fullName || user.username}
              </span>
            ) : (
              <div className="flex-1" />
            )}
            {(
              [
                { icon: <Bookmark className="w-3.5 h-3.5" />, label: "Review", href: "/study/review" },
                { icon: <BarChart3 className="w-3.5 h-3.5" />, label: "Progress", href: "/study/progress" },
                { icon: <Trophy className="w-3.5 h-3.5" />, label: "Board", href: "/study/progress?tab=leaderboard&scope=friends" },
              ] as const
            ).map(({ icon, label, href }) => (
              <button
                key={label}
                onClick={() => navigate(href)}
                className="flex items-center gap-1.5 text-[11px] font-semibold text-white/45 hover:text-white/75 transition-colors px-3 py-1.5 rounded-full"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                {icon}
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          {/* ── Hero panel ── */}
          {profile && levelInfo && xpProgress && (
            <StudyHeroPanel
              profile={profile}
              dailyMission={dailyMission}
              levelInfo={levelInfo}
              xpProgress={xpProgress}
              hasActiveSession={activeSession != null}
              onPlay={handlePlay}
              onResume={handleResume}
              resumeLocked={!hasFeatureAccessForUser(user, "full_study")}
              avatar={avatar}
              hasAvatar={hasAvatar}
              avatarIsLoading={avatarLoading}
              onEditAvatar={() => setShowAvatarCreator(true)}
            />
          )}

          {/* ── ORAL MOCK — standalone exam entry ── */}
          <FeatureGateInline feature="oral_mock">
          <motion.button
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate("/study/oral-mock")}
            className="w-full text-left rounded-2xl overflow-hidden"
            style={{
              background: "linear-gradient(145deg, #0d0b2a, #15104a, #1a1060)",
              border: "1px solid rgba(139,92,246,0.35)",
              boxShadow: "0 8px 32px rgba(99,102,241,0.22), inset 0 1px 0 rgba(255,255,255,0.07)",
            }}
          >
            <div className="px-5 pt-5 pb-4">
              {/* Badge */}
              <div className="mb-3">
                <span
                  className="text-[9px] font-black uppercase tracking-[0.2em] px-2.5 py-1 rounded-full"
                  style={{
                    background: "rgba(139,92,246,0.22)",
                    color: "rgba(196,181,253,0.9)",
                    border: "1px solid rgba(139,92,246,0.35)",
                  }}
                >
                  MCA Exam Simulation
                </span>
              </div>
              {/* Main content */}
              <div className="flex items-start gap-4">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 text-2xl"
                  style={{
                    background: "linear-gradient(135deg, rgba(99,102,241,0.3), rgba(139,92,246,0.2))",
                    boxShadow: "0 4px 16px rgba(99,102,241,0.3)",
                    border: "1px solid rgba(139,92,246,0.3)",
                  }}
                >
                  🎓
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[18px] font-black text-white leading-tight tracking-tight">Oral Mock</p>
                  <p className="text-[12px] mt-1.5 leading-relaxed" style={{ color: "rgba(196,181,253,0.65)" }}>
                    MCA examiner-style chain questioning<br />
                    Structured Q&amp;A · pressure modes · debrief &amp; readiness score
                  </p>
                </div>
              </div>
              {/* CTA row */}
              <div className="mt-4 flex items-center justify-between">
                <span className="text-[11px]" style={{ color: "rgba(196,181,253,0.4)" }}>
                  9 examiner chains · oral debrief
                </span>
                <div
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full"
                  style={{
                    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                    boxShadow: "0 2px 12px rgba(99,102,241,0.4)",
                  }}
                >
                  <span className="text-[12px] font-black text-white">Enter Exam</span>
                  <ChevronRight className="w-3.5 h-3.5 text-white/80" />
                </div>
              </div>
            </div>
          </motion.button>
          </FeatureGateInline>

          {/* ── YOUR OOW WORLDS ── */}
          <FeatureGateInline feature="full_study">
          <div>
            <SectionHeader
              icon={<span className="text-sm">🧭</span>}
              label="Your OOW Worlds"
              meta="tap to explore · 6 game modes"
            />
            <div className="space-y-3">
              {worldsData.length > 0
                ? worldsData.map((data) => (
                    <InlineWorldCard
                      key={data.world.id}
                      data={data}
                      onTopicClick={(topicId) => navigate(`/study/topic/${topicId}`)}
                    />
                  ))
                : syllabusWorlds.map((world, i) => (
                    <div
                      key={world.id}
                      className="h-[88px] rounded-2xl animate-pulse"
                      style={{ background: "rgba(255,255,255,0.04)", animationDelay: `${i * 80}ms` }}
                    />
                  ))}
            </div>
          </div>
          </FeatureGateInline>

          {/* ── MORE MODES ── */}
          <div>
            <SectionHeader label="More Modes" />

            {/* Make Your Own Test */}
            {(() => {
              const hasPro = hasFeatureAccessForUser(user, "full_study");
              return (
                <motion.button
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => hasPro ? navigate("/study/custom") : navigate("/billing")}
                  className="w-full flex items-center gap-4 rounded-2xl px-4 py-4 text-left relative overflow-hidden"
                  style={{
                    background: hasPro
                      ? "linear-gradient(135deg, rgba(26,127,227,0.13), rgba(6,182,212,0.07))"
                      : "rgba(255,255,255,0.04)",
                    border: hasPro ? "1px solid rgba(6,182,212,0.22)" : "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: hasPro ? "rgba(6,182,212,0.14)" : "rgba(255,255,255,0.07)" }}
                  >
                    <Sliders className="w-5 h-5" style={{ color: hasPro ? "#22d3ee" : "rgba(255,255,255,0.3)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[14px] font-black" style={{ color: hasPro ? "white" : "rgba(255,255,255,0.4)" }}>
                        Make Your Own Test
                      </p>
                      {!hasPro && (
                        <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold"
                          style={{ background: "rgba(245,158,11,0.18)", color: "#fbbf24" }}>
                          <Lock className="w-2.5 h-2.5" /> Pro
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] mt-0.5" style={{ color: "rgba(255,255,255,0.25)" }}>
                      Pick topics, question count &amp; type · save setups
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" style={{ color: hasPro ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.1)" }} />
                </motion.button>
              );
            })()}

            {/* Quick-launch saved presets */}
            {savedPresets.length > 0 && (
              <div className="mt-2 flex gap-2 overflow-x-auto pb-0.5" style={{ scrollbarWidth: "none" }}>
                {savedPresets.map((preset) => (
                  <motion.button
                    key={preset.id}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => launchPreset(preset)}
                    className="flex items-center gap-1.5 shrink-0 px-3 py-2 rounded-full text-left transition-all"
                    style={{
                      background: "rgba(6,182,212,0.08)",
                      border: "1px solid rgba(6,182,212,0.2)",
                    }}
                  >
                    <Zap className="w-3 h-3 shrink-0" style={{ color: "#22d3ee" }} />
                    <span className="text-[11px] font-bold" style={{ color: "rgba(255,255,255,0.7)" }}>
                      {preset.name}
                    </span>
                    <span className="text-[10px] shrink-0" style={{ color: "rgba(255,255,255,0.3)" }}>
                      {preset.questionCount}q
                    </span>
                  </motion.button>
                ))}
              </div>
            )}

            <div className="mt-2.5 flex gap-2">
              {/* Weak Spots pill */}
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={startWeakTopicSession}
                disabled={weakTopics.length === 0}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full"
                style={{
                  background: weakTopics.length === 0 ? "rgba(255,255,255,0.04)" : "rgba(251,146,60,0.11)",
                  border: weakTopics.length === 0 ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(251,146,60,0.28)",
                  opacity: weakTopics.length === 0 ? 0.45 : 1,
                }}
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" style={{ color: weakTopics.length === 0 ? "rgba(255,255,255,0.25)" : "#fdba74" }} />
                <span className="text-[12px] font-bold" style={{ color: weakTopics.length === 0 ? "rgba(255,255,255,0.35)" : "rgba(253,186,116,0.9)" }}>
                  Weak Spots
                </span>
                {weakTopics.length > 0 && (
                  <span
                    className="text-[10px] font-black px-1.5 py-px rounded-full ml-0.5"
                    style={{ background: "rgba(251,146,60,0.22)", color: "rgba(253,186,116,1)" }}
                  >
                    {weakTopics.length}
                  </span>
                )}
              </motion.button>

              {/* Mistakes pill */}
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={startMistakesSession}
                disabled={mistakeCount === 0}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full"
                style={{
                  background: mistakeCount === 0 ? "rgba(255,255,255,0.04)" : "rgba(244,114,182,0.11)",
                  border: mistakeCount === 0 ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(244,114,182,0.28)",
                  opacity: mistakeCount === 0 ? 0.45 : 1,
                }}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" style={{ color: mistakeCount === 0 ? "rgba(255,255,255,0.25)" : "#f9a8d4" }} />
                <span className="text-[12px] font-bold" style={{ color: mistakeCount === 0 ? "rgba(255,255,255,0.35)" : "rgba(249,168,212,0.9)" }}>
                  Mistakes
                </span>
                {mistakeCount > 0 && (
                  <span
                    className="text-[10px] font-black px-1.5 py-px rounded-full ml-0.5"
                    style={{ background: "rgba(244,114,182,0.22)", color: "rgba(249,168,212,1)" }}
                  >
                    {mistakeCount}
                  </span>
                )}
              </motion.button>
            </div>
          </div>

          {/* ── REFERENCE ── */}
          <div className="space-y-2.5">
            <SectionHeader
              icon={<BookOpen className="w-3.5 h-3.5 text-blue-400" />}
              label="Reference"
            />
            <motion.button
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/study/colregs-book")}
              className="w-full flex items-center gap-4 rounded-2xl px-4 py-4 text-left"
              style={{
                background: "linear-gradient(135deg, rgba(37,99,235,0.09), rgba(6,182,212,0.04))",
                border: "1px solid rgba(59,130,246,0.18)",
              }}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: "rgba(59,130,246,0.16)" }}
              >
                <BookOpen className="w-5 h-5 text-blue-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-black text-white">COLREGS Book</p>
                <p className="text-[11px] mt-0.5" style={{ color: "rgba(255,255,255,0.38)" }}>
                  {colregsRules.length} rules — browse, search &amp; bookmark
                </p>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0 text-white/18" />
            </motion.button>

            <motion.button
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.13 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate("/study/syllabus")}
              className="w-full flex items-center gap-4 rounded-2xl px-4 py-4 text-left"
              style={{
                background: "linear-gradient(135deg, rgba(5,150,105,0.09), rgba(4,120,87,0.04))",
                border: "1px solid rgba(16,185,129,0.16)",
              }}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: "rgba(16,185,129,0.14)" }}
              >
                <Map className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-black text-white">Full Syllabus Map</p>
                <p className="text-[11px] mt-0.5" style={{ color: "rgba(255,255,255,0.38)" }}>
                  9 syllabus areas — official MCA MSN 1858 oral reference
                </p>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0 text-white/18" />
            </motion.button>
          </div>

        </div>
      </div>

      <AnimatePresence>
        {showAvatarCreator && (
          <AvatarCreator
            key="avatar-creator-sheet"
            initialConfig={avatar ?? undefined}
            onSave={async (config) => {
              await saveAvatar(config);
              setShowAvatarCreator(false);
            }}
            onDismiss={() => setShowAvatarCreator(false)}
          />
        )}
      </AnimatePresence>

      <StudyModuleCompletionOverlay
        show={completionOverlay.show}
        topicTitle={completionOverlay.topicTitle}
        onDismissed={() => setCompletionOverlay({ show: false })}
      />
    </>
  );
}

