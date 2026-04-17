import { useState, useEffect, useCallback } from "react";
import { resumeActiveSession } from "../services/studySessionService";
import {
  getWeakTopics,
  getMistakeQuestions,
  getDueReviewQuestions,
  getSavedForReviewQuestions,
} from "../services/studyProgressService";
import { getPublishedTopics, getQuestionsByTopic } from "../services/studyContentService";
import { studyDb } from "../storage/studyDb";
import type { StudySession, StudyTopic, UserTopicProgress } from "../types/study";

export interface ContinueAction {
  type: "resume_session" | "due_review" | "weak_topic" | "recently_active" | "quick_drill";
  label: string;
  sessionId?: string;
  topicId?: string;
}

export interface QuickDrillCounts {
  totalAvailable: number;
  weakTopicCount: number;
}

export interface StudyHomeData {
  isLoading: boolean;
  activeSession: StudySession | null;
  continueAction: ContinueAction | null;
  weakTopics: UserTopicProgress[];
  topics: StudyTopic[];
  topicProgressMap: Record<string, UserTopicProgress>;
  weakSpotCountMap: Record<string, number>;
  quickDrillCounts: QuickDrillCounts;
  recentlyStudiedTopics: UserTopicProgress[];
  mistakeCount: number;
  dueReviewCount: number;
  savedReviewCount: number;
  refresh: () => void;
}

export function useStudyHome(): StudyHomeData {
  const [isLoading, setIsLoading] = useState(true);
  const [activeSession, setActiveSession] = useState<StudySession | null>(null);
  const [continueAction, setContinueAction] = useState<ContinueAction | null>(null);
  const [weakTopics, setWeakTopics] = useState<UserTopicProgress[]>([]);
  const [topics, setTopics] = useState<StudyTopic[]>([]);
  const [quickDrillCounts, setQuickDrillCounts] = useState<QuickDrillCounts>({ totalAvailable: 0, weakTopicCount: 0 });
  const [recentlyStudiedTopics, setRecentlyStudiedTopics] = useState<UserTopicProgress[]>([]);
  const [topicProgressMap, setTopicProgressMap] = useState<Record<string, UserTopicProgress>>({});
  const [weakSpotCountMap, setWeakSpotCountMap] = useState<Record<string, number>>({});
  const [mistakeCount, setMistakeCount] = useState(0);
  const [dueReviewCount, setDueReviewCount] = useState(0);
  const [savedReviewCount, setSavedReviewCount] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);

      try {
        const [
          session,
          weak,
          publishedTopics,
          mistakes,
          dueIds,
          savedIds,
          allProgress,
          allPublishedQuestions,
          allQuestionStates,
        ] = await Promise.all([
          resumeActiveSession(),
          getWeakTopics(5),
          getPublishedTopics(),
          getMistakeQuestions(),
          getDueReviewQuestions(),
          getSavedForReviewQuestions(),
          studyDb.userTopicProgress.toArray(),
          studyDb.questions.filter((q) => q.isPublished).toArray(),
          studyDb.userQuestionStates.toArray(),
        ]);

        if (cancelled) return;

        setActiveSession(session);
        setWeakTopics(weak);
        setTopics(publishedTopics);
        setMistakeCount(mistakes.length);
        setDueReviewCount(dueIds.length);
        setSavedReviewCount(savedIds.length);

        setQuickDrillCounts({
          totalAvailable: allPublishedQuestions.length,
          weakTopicCount: weak.length,
        });

        const questionTopicIndex: Record<string, string> = {};
        for (const q of allPublishedQuestions) {
          questionTopicIndex[q.id] = q.topicId;
        }
        const spotMap: Record<string, number> = {};
        for (const state of allQuestionStates) {
          if (state.mistakeCount > 0) {
            const tid = questionTopicIndex[state.questionId];
            if (tid) spotMap[tid] = (spotMap[tid] ?? 0) + 1;
          }
        }
        setWeakSpotCountMap(spotMap);

        const progressMap: Record<string, UserTopicProgress> = {};
        for (const p of allProgress) {
          progressMap[p.topicId] = p;
        }
        setTopicProgressMap(progressMap);

        const recentlyStudied = allProgress
          .filter((p) => p.lastStudiedAt)
          .sort((a, b) => (b.lastStudiedAt || "").localeCompare(a.lastStudiedAt || ""))
          .slice(0, 5);
        setRecentlyStudiedTopics(recentlyStudied);

        if (session) {
          setContinueAction({
            type: "resume_session",
            label: "Continue your session",
            sessionId: session.id,
          });
        } else if (dueIds.length > 0) {
          setContinueAction({
            type: "due_review",
            label: `Review ${dueIds.length} due question${dueIds.length === 1 ? "" : "s"}`,
          });
        } else if (weak.length > 0) {
          setContinueAction({
            type: "weak_topic",
            label: "Practice your weakest topic",
            topicId: weak[0].topicId,
          });
        } else if (recentlyStudied.length > 0) {
          setContinueAction({
            type: "recently_active",
            label: "Continue recent topic",
            topicId: recentlyStudied[0].topicId,
          });
        } else {
          setContinueAction({
            type: "quick_drill",
            label: "Start a quick drill",
          });
        }
      } catch (err) {
        console.error("Failed to load study home data:", err);
      }

      if (!cancelled) setIsLoading(false);
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return {
    isLoading,
    activeSession,
    continueAction,
    weakTopics,
    topics,
    topicProgressMap,
    weakSpotCountMap,
    quickDrillCounts,
    recentlyStudiedTopics,
    mistakeCount,
    dueReviewCount,
    savedReviewCount,
    refresh,
  };
}
