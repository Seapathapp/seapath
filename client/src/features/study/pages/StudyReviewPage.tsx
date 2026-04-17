import { useState, useCallback, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft, AlertTriangle, Bookmark, Clock, Target,
} from "lucide-react";
import { TopicProgressCard } from "../components/TopicProgressCard";
import { useQuestionQueue } from "../hooks/useQuestionQueue";
import { createSession } from "../services/studySessionService";
import {
  getMistakeQuestions, getDueReviewQuestions,
  getSavedForReviewQuestions, getWeakTopics,
} from "../services/studyProgressService";
import { getPublishedTopics } from "../services/studyContentService";
import { studyDb } from "../storage/studyDb";
import type { StudyTopic, StudyQuestion, UserTopicProgress, StudySessionSettings } from "../types/study";

type ReviewTab = "mistakes" | "saved" | "due" | "weak";

export function StudyReviewPage() {
  const [, navigate] = useLocation();
  const { buildQueue, buildSavedReviewQueue } = useQuestionQueue();
  const [activeTab, setActiveTab] = useState<ReviewTab>("mistakes");
  const [isLoading, setIsLoading] = useState(true);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const [savedQuestions, setSavedQuestions] = useState<StudyQuestion[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [weakTopics, setWeakTopics] = useState<UserTopicProgress[]>([]);
  const [topics, setTopics] = useState<StudyTopic[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      const [mistakes, savedIds, due, weak, allTopics] = await Promise.all([
        getMistakeQuestions(),
        getSavedForReviewQuestions(),
        getDueReviewQuestions(),
        getWeakTopics(10),
        getPublishedTopics(),
      ]);
      if (cancelled) return;
      setMistakeCount(mistakes.length);
      setSavedCount(savedIds.length);
      setDueCount(due.length);
      setWeakTopics(weak);
      setTopics(allTopics);
      if (savedIds.length > 0) {
        const questions = await studyDb.questions.bulkGet(savedIds);
        if (!cancelled) setSavedQuestions(questions.filter((q): q is StudyQuestion => q !== undefined));
      }
      setIsLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, []);

  const startMistakesSession = useCallback(async () => {
    const { questionIds, topicIds } = await buildQueue("mistakes", {});
    if (questionIds.length === 0) return;
    const session = await createSession("mistakes", questionIds, topicIds);
    navigate(`/study/session/${session.id}`);
  }, [buildQueue, navigate]);

  const startSavedSession = useCallback(async () => {
    const { questionIds, topicIds } = await buildSavedReviewQueue();
    if (questionIds.length === 0) return;
    const session = await createSession("review", questionIds, topicIds);
    navigate(`/study/session/${session.id}`);
  }, [buildSavedReviewQueue, navigate]);

  const startDueSession = useCallback(async () => {
    const { questionIds, topicIds } = await buildQueue("review", {});
    if (questionIds.length === 0) return;
    const session = await createSession("review", questionIds, topicIds);
    navigate(`/study/session/${session.id}`);
  }, [buildQueue, navigate]);

  const startWeakTopicSession = useCallback(async (topicId: string) => {
    const settings: StudySessionSettings = { topicIds: [topicId] };
    const { questionIds, topicIds: resolvedTopicIds } = await buildQueue("topic", settings);
    if (questionIds.length === 0) return;
    const session = await createSession("topic", questionIds, resolvedTopicIds, settings);
    navigate(`/study/session/${session.id}`);
  }, [buildQueue, navigate]);

  const tabs: { key: ReviewTab; label: string; count: number; icon: React.ReactNode; accent: string }[] = [
    { key: "mistakes", label: "Mistakes", count: mistakeCount, icon: <AlertTriangle className="w-4 h-4" />, accent: "#ef4444" },
    { key: "saved",    label: "Saved",    count: savedCount,   icon: <Bookmark className="w-4 h-4" />,        accent: "#3b82f6" },
    { key: "due",      label: "Due",      count: dueCount,     icon: <Clock className="w-4 h-4" />,           accent: "#f59e0b" },
    { key: "weak",     label: "Weak",     count: weakTopics.length, icon: <Target className="w-4 h-4" />,     accent: "#f97316" },
  ];

  if (isLoading) {
    return (
      <div className="min-h-dvh p-4 space-y-4" style={{ background: "#020a18" }}>
        <div className="h-8 rounded-lg animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
        <div className="h-32 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
      </div>
    );
  }

  return (
    <div className="min-h-dvh" style={{ background: "#020a18" }}>
      <div className="p-4 space-y-5 pb-28">
        {/* Header */}
        <div className="flex items-center gap-2 pt-1">
          <Link
            href="/study"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white transition-colors"
            style={{ background: "rgba(255,255,255,0.07)" }}
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="text-lg font-black text-white">Review Centre</h1>
        </div>

        {/* Tabs */}
        <div
          className="grid grid-cols-4 gap-1 p-1 rounded-2xl"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className="flex flex-col items-center gap-0.5 py-2.5 px-1 rounded-xl text-xs font-medium transition-all duration-200"
                style={{
                  background: active ? "rgba(255,255,255,0.09)" : "transparent",
                  color: active ? tab.accent : "rgba(255,255,255,0.4)",
                  boxShadow: active ? "inset 0 1px 0 rgba(255,255,255,0.08)" : "none",
                }}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span className="text-[9px] font-black">{tab.count}</span>
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        {activeTab === "mistakes" && (
          <div
            className="rounded-2xl p-5 space-y-4"
            style={{ background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.2)" }}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              <p className="text-sm font-bold text-white">Mistake Questions</p>
            </div>
            {mistakeCount === 0 ? (
              <p className="text-xs text-white/40">No mistakes yet. Keep studying!</p>
            ) : (
              <>
                <p className="text-xs text-white/50">
                  {mistakeCount} question{mistakeCount !== 1 ? "s" : ""} answered incorrectly
                </p>
                <button
                  onClick={startMistakesSession}
                  className="w-full h-11 rounded-xl text-sm font-bold text-white"
                  style={{ background: "linear-gradient(135deg, #dc2626, #9f1239)" }}
                >
                  Practice {mistakeCount} Mistake{mistakeCount !== 1 ? "s" : ""}
                </button>
              </>
            )}
          </div>
        )}

        {activeTab === "saved" && (
          <div
            className="rounded-2xl p-5 space-y-4"
            style={{ background: "rgba(59,130,246,0.07)", border: "1px solid rgba(59,130,246,0.2)" }}
          >
            <div className="flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-blue-400" />
              <p className="text-sm font-bold text-white">Saved for Review</p>
            </div>
            {savedCount === 0 ? (
              <p className="text-xs text-white/40">No saved questions. Bookmark questions during study sessions.</p>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2">
                  {savedQuestions.map((q) => {
                    const topic = topics.find((t) => t.id === q.topicId);
                    return (
                      <div
                        key={q.id}
                        className="flex items-start gap-3 py-2.5 px-3 rounded-xl"
                        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-white leading-snug line-clamp-2">{q.stem}</p>
                          <div className="flex items-center gap-2 mt-1.5">
                            {topic && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(59,130,246,0.2)", color: "#93c5fd" }}>
                                {topic.title}
                              </span>
                            )}
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}>
                              {q.difficulty}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button
                  onClick={startSavedSession}
                  className="w-full h-11 rounded-xl text-sm font-bold text-white"
                  style={{ background: "linear-gradient(135deg, #2563eb, #1d4ed8)" }}
                >
                  Study {savedCount} Saved Question{savedCount !== 1 ? "s" : ""}
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === "due" && (
          <div
            className="rounded-2xl p-5 space-y-4"
            style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.2)" }}
          >
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" />
              <p className="text-sm font-bold text-white">Due Reviews</p>
            </div>
            {dueCount === 0 ? (
              <p className="text-xs text-white/40">No reviews due right now. Check back later.</p>
            ) : (
              <>
                <p className="text-xs text-white/50">
                  {dueCount} question{dueCount !== 1 ? "s" : ""} due for spaced review
                </p>
                <button
                  onClick={startDueSession}
                  className="w-full h-11 rounded-xl text-sm font-bold text-white"
                  style={{ background: "linear-gradient(135deg, #d97706, #b45309)" }}
                >
                  Review {dueCount} Due Question{dueCount !== 1 ? "s" : ""}
                </button>
              </>
            )}
          </div>
        )}

        {activeTab === "weak" && (
          <div className="space-y-3">
            {weakTopics.length === 0 ? (
              <div
                className="rounded-2xl p-5"
                style={{ background: "rgba(249,115,22,0.07)", border: "1px solid rgba(249,115,22,0.2)" }}
              >
                <p className="text-xs text-white/40">No weak topics identified yet. Study more to see areas for improvement.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {weakTopics.map((wp) => {
                  const topic = topics.find((t) => t.id === wp.topicId);
                  if (!topic) return null;
                  return (
                    <TopicProgressCard
                      key={wp.topicId}
                      topic={topic}
                      progress={wp}
                      onStartSession={() => startWeakTopicSession(wp.topicId)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
