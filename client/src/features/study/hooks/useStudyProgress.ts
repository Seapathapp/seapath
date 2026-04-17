import { useState, useEffect, useCallback } from "react";
import { getStudyOverview, getWeakTopics } from "../services/studyProgressService";
import { getPublishedTopics } from "../services/studyContentService";
import type { StudyOverview, UserTopicProgress, StudyTopic } from "../types/study";

export interface StudyProgressData {
  isLoading: boolean;
  overview: StudyOverview | null;
  weakTopics: UserTopicProgress[];
  strongTopics: UserTopicProgress[];
  topics: StudyTopic[];
  refresh: () => void;
}

export function useStudyProgress(): StudyProgressData {
  const [isLoading, setIsLoading] = useState(true);
  const [overview, setOverview] = useState<StudyOverview | null>(null);
  const [weakTopics, setWeakTopics] = useState<UserTopicProgress[]>([]);
  const [strongTopics, setStrongTopics] = useState<UserTopicProgress[]>([]);
  const [topics, setTopics] = useState<StudyTopic[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);

      try {
        const [studyOverview, weak, publishedTopics] = await Promise.all([
          getStudyOverview(),
          getWeakTopics(3),
          getPublishedTopics(),
        ]);

        if (cancelled) return;

        setOverview(studyOverview);
        setWeakTopics(weak);
        setTopics(publishedTopics);

        const { studyDb } = await import("../storage/studyDb");
        const allProgress = await studyDb.userTopicProgress.toArray();
        const strong = allProgress
          .filter((p) => p.attemptedCount > 0 && p.accuracy > 0)
          .sort((a, b) => b.masteryScore - a.masteryScore || b.accuracy - a.accuracy)
          .slice(0, 3);

        if (!cancelled) {
          setStrongTopics(strong);
        }
      } catch (err) {
        console.error("Failed to load study progress:", err);
      }

      if (!cancelled) setIsLoading(false);
    }

    load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  return {
    isLoading,
    overview,
    weakTopics,
    strongTopics,
    topics,
    refresh,
  };
}
