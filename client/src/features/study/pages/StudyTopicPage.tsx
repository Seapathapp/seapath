import { useState, useEffect, useCallback } from "react";
import { useLocation, Link } from "wouter";
import {
  ArrowLeft, BarChart2, Clock, Radar, Play, ChevronDown, ChevronUp,
} from "lucide-react";
import { TopicMasteryRing } from "../components/TopicMasteryRing";
import { getTopicById, getQuestionsByTopic } from "../services/studyContentService";
import { recomputeTopicProgress } from "../services/studyProgressService";
import { getTopicTier } from "../services/studyGamificationService";
import { createSession } from "../services/studySessionService";
import { useQuestionQueue } from "../hooks/useQuestionQueue";
import { studyDb } from "../storage/studyDb";
import type { StudyTopic, StudySubtopic, UserTopicProgress, StudySessionSettings } from "../types/study";

interface StudyTopicPageProps {
  topicId: string;
}

const GRADIENT_PALETTES = [
  "linear-gradient(135deg, #1e3a8a, #1d4ed8)",
  "linear-gradient(135deg, #3b0764, #6d28d9)",
  "linear-gradient(135deg, #7c2d12, #b45309)",
  "linear-gradient(135deg, #052e16, #166534)",
  "linear-gradient(135deg, #4c0519, #be123c)",
  "linear-gradient(135deg, #0c4a6e, #0e7490)",
];

function topicGradient(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = (hash * 31 + title.charCodeAt(i)) & 0xffffffff;
  return GRADIENT_PALETTES[Math.abs(hash) % GRADIENT_PALETTES.length];
}

export function StudyTopicPage({ topicId }: StudyTopicPageProps) {
  const [, navigate] = useLocation();
  const [topic, setTopic] = useState<StudyTopic | null>(null);
  const [progress, setProgress] = useState<UserTopicProgress | null>(null);
  const [subtopics, setSubtopics] = useState<StudySubtopic[]>([]);
  const [questionCount, setQuestionCount] = useState(0);
  const [subAccuracyMap, setSubAccuracyMap] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [radarOnlyFilter, setRadarOnlyFilter] = useState(false);
  const [areasExpanded, setAreasExpanded] = useState(false);
  const { buildQueue } = useQuestionQueue();
  const isRadarTopic = topicId === "topic-radar-plotting";

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      try {
        const [t, questions, subs] = await Promise.all([
          getTopicById(topicId),
          getQuestionsByTopic(topicId),
          studyDb.subtopics.where("topicId").equals(topicId).filter((s) => s.isPublished).sortBy("order"),
        ]);
        if (cancelled) return;
        setTopic(t || null);
        setQuestionCount(questions.length);
        setSubtopics(subs);

        const questionIds = questions.map((q) => q.id);
        const states = await studyDb.userQuestionStates.bulkGet(questionIds);
        const validStates = states.filter((s) => s !== undefined);

        const stateById: Record<string, typeof validStates[0]> = {};
        for (const s of validStates) stateById[s!.questionId] = s;

        const accMap: Record<string, number> = {};
        for (const sub of subs) {
          const subQIds = questions.filter((q) => q.subtopicId === sub.id).map((q) => q.id);
          const subStates = subQIds.map((id) => stateById[id]).filter(Boolean);
          const totalAttempts = subStates.reduce((sum, s) => sum + s!.attempts, 0);
          const correctAttempts = subStates.reduce((sum, s) => sum + s!.correctAttempts, 0);
          accMap[sub.id] = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : -1;
        }

        if (!cancelled) setSubAccuracyMap(accMap);

        const prog = await recomputeTopicProgress(topicId);
        if (!cancelled) setProgress(prog);
      } catch (err) {
        console.error("Failed to load topic:", err);
      }
      if (!cancelled) setIsLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [topicId]);

  const startSession = useCallback(async (mode: "topic" | "quick_drill" | "mistakes" | "oral") => {
    const settings: StudySessionSettings = { topicIds: [topicId] };
    if (mode === "quick_drill") settings.questionCount = 5;
    if (mode === "oral") settings.oralOnly = true;
    if (isRadarTopic && radarOnlyFilter && mode !== "oral") settings.radarOnly = true;
    const { questionIds, topicIds } = await buildQueue(mode, settings);
    if (questionIds.length === 0) return;
    const session = await createSession(mode, questionIds, topicIds, settings);
    navigate(`/study/session/${session.id}`);
  }, [topicId, buildQueue, navigate, isRadarTopic, radarOnlyFilter]);

  if (isLoading || !topic) {
    return (
      <div className="min-h-dvh" style={{ background: "#020a18" }}>
        <div className="h-52 animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
        <div className="p-4 space-y-3">
          <div className="h-24 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
          <div className="h-12 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
          <div className="h-36 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
        </div>
      </div>
    );
  }

  const mastery = progress ? Math.round(progress.masteryScore * 100) : 0;
  const accuracy = progress ? Math.round(progress.accuracy * 100) : 0;
  const tier = getTopicTier(mastery);
  const isWeak = progress ? progress.weaknessScore > 50 : false;
  const worldName = topic.worldName ?? topic.title;
  const emblem = topic.emblem ?? "📚";
  const gradient = topicGradient(topic.title);

  const hasWeakAreas = subtopics.some((s) => {
    const acc = subAccuracyMap[s.id];
    return acc !== undefined && acc >= 0 && acc < 70;
  });
  const areaLabel = hasWeakAreas ? "Weak Areas" : "Topic Areas";

  const sortedSubtopics = [...subtopics].sort((a, b) => {
    const accA = subAccuracyMap[a.id] ?? 100;
    const accB = subAccuracyMap[b.id] ?? 100;
    return accA - accB;
  });

  return (
    <div className="min-h-dvh" style={{ background: "#020a18" }}>

      {/* ── PREMIUM HERO HEADER ─────────────────────────────────────────── */}
      <div className="relative overflow-hidden" style={{ background: gradient, minHeight: 220 }}>

        {/* Radial glow behind emblem */}
        <div className="absolute inset-0 pointer-events-none" style={{
          background: "radial-gradient(ellipse 70% 55% at 50% 38%, rgba(255,255,255,0.10) 0%, transparent 70%)",
        }} />

        {/* Bottom fade to page bg */}
        <div className="absolute inset-0 pointer-events-none" style={{
          background: "linear-gradient(to bottom, rgba(0,0,0,0.08) 0%, rgba(2,10,24,1) 100%)",
        }} />

        {/* Subtle diagonal shimmer lines */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div style={{
            position: "absolute", top: "-30%", left: "15%", width: "1px", height: "160%",
            background: "linear-gradient(to bottom, transparent, rgba(255,255,255,0.06), transparent)",
            transform: "rotate(-20deg)",
          }} />
          <div style={{
            position: "absolute", top: "-30%", right: "22%", width: "1px", height: "160%",
            background: "linear-gradient(to bottom, transparent, rgba(255,255,255,0.04), transparent)",
            transform: "rotate(-20deg)",
          }} />
        </div>

        {/* Back button */}
        <Link
          href="/study"
          className="absolute top-4 left-4 w-9 h-9 rounded-full flex items-center justify-center text-white z-20"
          style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.1)" }}
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        {/* Hero content */}
        <div className="relative z-10 flex flex-col items-center pt-10 pb-6 px-4">

          {/* Emblem with glow ring */}
          <div className="relative mb-3">
            <div className="absolute inset-0 rounded-full pointer-events-none" style={{
              boxShadow: "0 0 32px 10px rgba(255,255,255,0.12)",
              borderRadius: "50%",
            }} />
            <span className="text-6xl leading-none select-none block">{emblem}</span>
          </div>

          <p className="text-[10px] font-black uppercase tracking-[0.18em] mb-1"
             style={{ color: "rgba(255,255,255,0.5)", letterSpacing: "0.2em" }}>
            {worldName}
          </p>
          <h1 className="text-xl font-black text-white tracking-tight">{topic.title}</h1>

          {/* Rank badge */}
          <div className="flex items-center gap-2.5 mt-3">
            <span
              className="text-[10px] font-black uppercase tracking-wider px-3 py-1.5 rounded-full"
              style={{
                background: tier.bg,
                color: tier.color,
                border: `1px solid ${tier.border}`,
                boxShadow: `0 2px 12px ${tier.border}55`,
              }}
            >
              {tier.emoji} {tier.label}
            </span>
            {tier.nextLabel && (
              <span className="text-[10px] font-medium" style={{ color: "rgba(255,255,255,0.35)" }}>
                → {tier.nextLabel} at {tier.nextPercent}%
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4 pb-28">

        {/* ── COMPACT STATS ROW ──────────────────────────────────────────── */}
        <div className="flex items-center gap-4 px-1">
          <TopicMasteryRing percent={mastery} size={64} strokeWidth={5} />
          <div className="flex-1">
            <div className="flex gap-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wide text-white/30">Accuracy</p>
                <p className="text-base font-black text-white leading-tight">{accuracy}%</p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wide text-white/30">Done</p>
                <p className="text-base font-black text-white leading-tight">{progress?.attemptedCount ?? 0}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wide text-white/30">Total</p>
                <p className="text-base font-black text-white leading-tight">{questionCount}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 mt-1.5">
              {(progress?.dueReviewCount ?? 0) > 0 && (
                <span className="flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: "rgba(245,158,11,0.18)", color: "#fbbf24", border: "1px solid rgba(245,158,11,0.28)" }}>
                  <Clock className="w-2.5 h-2.5" />
                  {progress!.dueReviewCount} due
                </span>
              )}
              {isWeak && (
                <span className="flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: "rgba(239,68,68,0.15)", color: "#f87171", border: "1px solid rgba(239,68,68,0.28)" }}>
                  <BarChart2 className="w-2.5 h-2.5" />
                  Weak area
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ── HERO CTA ──────────────────────────────────────────────────── */}
        <button
          onClick={() => startSession("topic")}
          className="w-full rounded-2xl flex items-center justify-center gap-3 font-black text-white"
          style={{
            height: 68,
            background: "linear-gradient(135deg, #1d4ed8 0%, #0891b2 100%)",
            boxShadow: "0 4px 24px rgba(14,116,178,0.40), 0 1px 0 rgba(255,255,255,0.12) inset",
            fontSize: "1rem",
            letterSpacing: "-0.01em",
          }}
        >
          <Play className="w-5 h-5 fill-white" />
          Start Training
        </button>

        {/* Radar-only filter toggle — only on radar plotting topic */}
        {isRadarTopic && (
          <button
            onClick={() => setRadarOnlyFilter((v) => !v)}
            className="w-full rounded-xl px-4 py-3 flex items-center gap-3 transition-all"
            style={{
              background: radarOnlyFilter ? "rgba(0,200,255,0.1)" : "rgba(255,255,255,0.04)",
              border: radarOnlyFilter ? "1px solid rgba(0,200,255,0.35)" : "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <Radar
              className="w-4 h-4 shrink-0"
              style={{ color: radarOnlyFilter ? "#00c8ff" : "rgba(255,255,255,0.3)" }}
            />
            <div className="flex-1 text-left">
              <p
                className="text-xs font-bold leading-tight"
                style={{ color: radarOnlyFilter ? "#00c8ff" : "rgba(255,255,255,0.6)" }}
              >
                Radar Plotting Only
              </p>
              <p className="text-[10px] leading-tight mt-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>
                {radarOnlyFilter ? "Sessions will only include radar scenario questions" : "Sessions include all question types"}
              </p>
            </div>
            <div
              className="w-9 h-5 rounded-full relative shrink-0 transition-all"
              style={{
                background: radarOnlyFilter ? "rgba(0,200,255,0.5)" : "rgba(255,255,255,0.1)",
                border: radarOnlyFilter ? "1px solid rgba(0,200,255,0.7)" : "1px solid rgba(255,255,255,0.15)",
              }}
            >
              <div
                className="absolute top-0.5 w-4 h-4 rounded-full transition-all"
                style={{
                  background: radarOnlyFilter ? "#00c8ff" : "rgba(255,255,255,0.4)",
                  left: radarOnlyFilter ? "calc(100% - 18px)" : "2px",
                }}
              />
            </div>
          </button>
        )}

        {/* ── TOPIC / WEAK AREAS (collapsible) ─────────────────────────── */}
        {subtopics.length > 0 && (
          <div
            className="rounded-2xl overflow-hidden"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            {/* Collapsible header */}
            <button
              onClick={() => setAreasExpanded((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3"
            >
              <span className="text-[10px] font-black uppercase tracking-widest text-white/35">
                {areaLabel}
              </span>
              <span className="flex items-center gap-1.5">
                {hasWeakAreas && (
                  <span
                    className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: "rgba(239,68,68,0.15)", color: "#f87171", border: "1px solid rgba(239,68,68,0.28)" }}
                  >
                    {sortedSubtopics.filter((s) => {
                      const a = subAccuracyMap[s.id];
                      return a !== undefined && a >= 0 && a < 70;
                    }).length} weak
                  </span>
                )}
                {areasExpanded
                  ? <ChevronUp className="w-4 h-4 text-white/30" />
                  : <ChevronDown className="w-4 h-4 text-white/30" />
                }
              </span>
            </button>

            {/* Expandable list */}
            {areasExpanded && (
              <div className="px-4 pb-3 space-y-0.5">
                {sortedSubtopics.map((sub, i) => {
                  const acc = subAccuracyMap[sub.id];
                  const hasData = acc !== undefined && acc >= 0;
                  const isWeakSub = hasData && acc < 70;
                  return (
                    <div
                      key={sub.id}
                      className="flex items-center gap-2.5 py-2"
                      style={{ borderBottom: i < sortedSubtopics.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none" }}
                    >
                      <span
                        className="w-5 h-5 rounded-full text-[9px] font-bold flex items-center justify-center shrink-0"
                        style={{
                          background: isWeakSub ? "rgba(239,68,68,0.18)" : "rgba(255,255,255,0.07)",
                          color: isWeakSub ? "#f87171" : "rgba(255,255,255,0.45)",
                        }}
                      >
                        {i + 1}
                      </span>
                      <span className="flex-1 text-xs leading-snug" style={{ color: isWeakSub ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.6)" }}>
                        {sub.title}
                      </span>
                      {hasData ? (
                        <span
                          className="text-[9px] font-bold tabular-nums px-1.5 py-0.5 rounded-full"
                          style={{
                            background: isWeakSub ? "rgba(239,68,68,0.15)" : "rgba(74,222,128,0.12)",
                            color: isWeakSub ? "#f87171" : "#4ade80",
                          }}
                        >
                          {acc}%
                        </span>
                      ) : (
                        <span className="text-[9px] text-white/20">–</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {topic.description && (
          <p className="text-[11px] text-white/30 leading-relaxed">{topic.description}</p>
        )}
      </div>
    </div>
  );
}
