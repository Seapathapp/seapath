import { useCallback } from "react";
import { studyDb } from "../storage/studyDb";
import {
  getMistakeQuestions,
  getDueReviewQuestions,
  getSavedForReviewQuestions,
  getWeakTopics,
} from "../services/studyProgressService";
import type { StudySessionMode, StudySessionSettings } from "../types/study";

function shuffle<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function getTopicQuestionIds(
  topicIds: string[],
  oralOnly?: boolean,
  radarOnly?: boolean
): Promise<string[]> {
  const questions = await studyDb.questions
    .filter((q) => {
      if (!q.isPublished) return false;
      if (!topicIds.includes(q.topicId)) return false;
      if (oralOnly && q.questionType !== "oral_prompt") return false;
      if (radarOnly && q.questionType !== "radar_scenario") return false;
      return true;
    })
    .toArray();
  return questions.map((q) => q.id);
}

async function getRadarQuestionIds(): Promise<string[]> {
  const questions = await studyDb.questions
    .filter((q) => q.isPublished && q.topicId === "topic-radar-plotting")
    .toArray();
  return questions.map((q) => q.id);
}

async function getAllPublishedQuestionIds(oralOnly?: boolean): Promise<string[]> {
  const questions = await studyDb.questions
    .filter((q) => {
      if (!q.isPublished) return false;
      if (oralOnly && q.questionType !== "oral_prompt") return false;
      return true;
    })
    .toArray();
  return questions.map((q) => q.id);
}

export function useQuestionQueue() {
  const buildQueue = useCallback(
    async (
      mode: StudySessionMode,
      settings: StudySessionSettings = {}
    ): Promise<{ questionIds: string[]; topicIds: string[] }> => {
      const { topicIds = [], questionCount, oralOnly, radarOnly } = settings;

      switch (mode) {
        case "topic":
        case "boss_challenge": {
          if (topicIds.length === 0) {
            return { questionIds: [], topicIds: [] };
          }
          const ids = await getTopicQuestionIds(topicIds, oralOnly, radarOnly);
          const limited = questionCount ? shuffle(ids).slice(0, questionCount) : shuffle(ids);
          return { questionIds: limited, topicIds };
        }

        case "quick_drill": {
          const count = questionCount || 5;
          let pool: string[];
          let resolvedTopicIds: string[];

          if (topicIds.length > 0) {
            pool = await getTopicQuestionIds(topicIds, undefined, radarOnly);
            resolvedTopicIds = topicIds;
          } else {
            const weakTopicProgress = await getWeakTopics(3);
            if (weakTopicProgress.length > 0) {
              const weakTopicIds = weakTopicProgress.map((p) => p.topicId);
              const weakPool = await getTopicQuestionIds(weakTopicIds);

              if (weakPool.length >= count) {
                pool = weakPool;
                resolvedTopicIds = weakTopicIds;
              } else {
                const allPool = await getAllPublishedQuestionIds();
                const weakSet = new Set(weakPool);
                const rest = allPool.filter((id) => !weakSet.has(id));
                pool = [...weakPool, ...shuffle(rest)];
                resolvedTopicIds = (
                  await studyDb.topics.filter((t) => t.isPublished).toArray()
                ).map((t) => t.id);
              }
            } else {
              pool = await getAllPublishedQuestionIds();
              resolvedTopicIds = (
                await studyDb.topics.filter((t) => t.isPublished).toArray()
              ).map((t) => t.id);
            }
          }

          return {
            questionIds: shuffle(pool).slice(0, count),
            topicIds: resolvedTopicIds,
          };
        }

        case "mistakes": {
          const mistakeIds = await getMistakeQuestions();

          if (topicIds.length > 0) {
            const questions = await studyDb.questions.bulkGet(mistakeIds);
            const topicFiltered = questions
              .filter((q): q is NonNullable<typeof q> => q !== undefined && topicIds.includes(q.topicId))
              .map((q) => q.id);
            const limited = questionCount ? topicFiltered.slice(0, questionCount) : topicFiltered;
            return { questionIds: limited, topicIds };
          }

          const limited = questionCount ? mistakeIds.slice(0, questionCount) : mistakeIds;
          const questions = await studyDb.questions.bulkGet(limited);
          const resolvedTopicIds = Array.from(new Set(
            questions.filter((q): q is NonNullable<typeof q> => q !== undefined).map((q) => q.topicId)
          ));
          return { questionIds: limited, topicIds: resolvedTopicIds };
        }

        case "review": {
          const dueIds = await getDueReviewQuestions();
          const limited = questionCount
            ? dueIds.slice(0, questionCount)
            : dueIds;

          const questions = await studyDb.questions.bulkGet(limited);
          const resolvedTopicIds = Array.from(new Set(
              questions.filter((q) => q !== undefined).map((q) => q!.topicId)
            ));
          return { questionIds: limited, topicIds: resolvedTopicIds };
        }

        case "mock_exam": {
          const count = questionCount || 30;
          const { worldId } = settings;
          if (worldId) {
            const worldTopics = await studyDb.topics
              .filter((t) => t.isPublished && t.world === worldId)
              .toArray();
            const worldTopicIds = worldTopics.map((t) => t.id);
            const pool = await getTopicQuestionIds(worldTopicIds, oralOnly);
            return {
              questionIds: shuffle(pool).slice(0, count),
              topicIds: worldTopicIds,
            };
          }
          if (topicIds.length > 0) {
            const pool = await getTopicQuestionIds(topicIds, oralOnly);
            return {
              questionIds: shuffle(pool).slice(0, count),
              topicIds,
            };
          }
          const pool = await getAllPublishedQuestionIds();
          const allTopics = (
            await studyDb.topics.filter((t) => t.isPublished).toArray()
          ).map((t) => t.id);
          return {
            questionIds: shuffle(pool).slice(0, count),
            topicIds: allTopics,
          };
        }

        case "oral": {
          let pool: string[];
          if (topicIds.length > 0) {
            pool = await getTopicQuestionIds(topicIds, true);
          } else {
            pool = await getAllPublishedQuestionIds(true);
          }
          const resolvedTopicIds =
            topicIds.length > 0
              ? topicIds
              : (
                  await studyDb.topics
                    .filter((t) => t.isPublished)
                    .toArray()
                ).map((t) => t.id);
          const limited = questionCount
            ? shuffle(pool).slice(0, questionCount)
            : shuffle(pool);
          return { questionIds: limited, topicIds: resolvedTopicIds };
        }

        case "continue": {
          const dueIds = await getDueReviewQuestions();
          if (dueIds.length > 0) {
            const limited = dueIds.slice(0, questionCount || 10);
            const questions = await studyDb.questions.bulkGet(limited);
            const resolvedTopicIds = Array.from(new Set(
                questions.filter((q) => q !== undefined).map((q) => q!.topicId)
              ));
            return { questionIds: limited, topicIds: resolvedTopicIds };
          }

          const pool = await getAllPublishedQuestionIds();
          const allTopics = (
            await studyDb.topics.filter((t) => t.isPublished).toArray()
          ).map((t) => t.id);
          return {
            questionIds: shuffle(pool).slice(0, questionCount || 10),
            topicIds: allTopics,
          };
        }

        case "radar_plot": {
          const ids = await getRadarQuestionIds();
          const limited = questionCount ? shuffle(ids).slice(0, questionCount) : shuffle(ids);
          return { questionIds: limited, topicIds: ["topic-radar-plotting"] };
        }

        default:
          return { questionIds: [], topicIds: [] };
      }
    },
    []
  );

  const buildSavedReviewQueue = useCallback(async (): Promise<{
    questionIds: string[];
    topicIds: string[];
  }> => {
    const savedIds = await getSavedForReviewQuestions();
    const questions = await studyDb.questions.bulkGet(savedIds);
    const resolvedTopicIds = Array.from(new Set(
        questions.filter((q) => q !== undefined).map((q) => q!.topicId)
      ));
    return { questionIds: savedIds, topicIds: resolvedTopicIds };
  }, []);

  return { buildQueue, buildSavedReviewQueue };
}
