import { studyDb } from "../storage/studyDb";
import type {
  UserTopicProgress,
  UserQuestionState,
  StudyOverview,
  StudyTopic,
} from "../types/study";

function computeSRS(
  state: UserQuestionState,
  isCorrect: boolean,
  confidence?: 1 | 2 | 3 | 4
): Pick<UserQuestionState, "easeFactor" | "intervalDays" | "nextReviewAt" | "status"> {
  let { easeFactor, intervalDays } = state;
  const correctAttempts = state.correctAttempts + (isCorrect ? 1 : 0);

  let status: UserQuestionState["status"];

  if (!isCorrect) {
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    intervalDays = 1;
    status = "learning";
  } else if (confidence === 1 || confidence === 2) {
    intervalDays = Math.max(1, intervalDays);
    status = "review";
  } else if (confidence === 3) {
    easeFactor = Math.max(1.3, easeFactor + 0.1);
    if (intervalDays === 0) {
      intervalDays = 1;
    } else if (intervalDays === 1) {
      intervalDays = 3;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    status = intervalDays >= 3 ? "review" : "learning";
  } else if (confidence === 4) {
    easeFactor = Math.max(1.3, easeFactor + 0.25);
    if (intervalDays === 0) {
      intervalDays = 3;
    } else if (intervalDays <= 1) {
      intervalDays = 7;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor * 1.3);
    }
    if (correctAttempts >= 3 && intervalDays >= 21) {
      status = "mastered";
    } else {
      status = "review";
    }
  } else {
    if (intervalDays === 0) {
      intervalDays = 1;
    } else if (intervalDays === 1) {
      intervalDays = 3;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    status = intervalDays >= 3 ? "review" : "learning";
  }

  const nextReviewAt = new Date(
    Date.now() + intervalDays * 24 * 60 * 60 * 1000
  ).toISOString();

  return { easeFactor, intervalDays, nextReviewAt, status };
}

export async function getUserTopicProgress(
  topicId: string
): Promise<UserTopicProgress | undefined> {
  return studyDb.userTopicProgress.get(topicId);
}

export async function updateUserQuestionState(
  questionId: string,
  isCorrect: boolean,
  confidence?: 1 | 2 | 3 | 4
): Promise<UserQuestionState> {
  const now = new Date().toISOString();
  let state = await studyDb.userQuestionStates.get(questionId);

  if (!state) {
    state = {
      questionId,
      status: "new",
      attempts: 0,
      correctAttempts: 0,
      savedForReview: false,
      mistakeCount: 0,
      easeFactor: 2.5,
      intervalDays: 0,
    };
  }

  const srs = computeSRS(state, isCorrect, confidence);

  const updated: UserQuestionState = {
    ...state,
    attempts: state.attempts + 1,
    correctAttempts: state.correctAttempts + (isCorrect ? 1 : 0),
    lastSeenAt: now,
    lastAnsweredAt: now,
    lastResult: isCorrect ? "correct" : "incorrect",
    confidenceRating: confidence,
    mistakeCount: state.mistakeCount + (isCorrect ? 0 : 1),
    easeFactor: srs.easeFactor,
    intervalDays: srs.intervalDays,
    nextReviewAt: srs.nextReviewAt,
    status: srs.status,
  };

  await studyDb.userQuestionStates.put(updated);
  return updated;
}

export async function recomputeTopicProgress(topicId: string): Promise<UserTopicProgress> {
  const questions = await studyDb.questions
    .where("topicId")
    .equals(topicId)
    .filter((q) => q.isPublished)
    .toArray();

  const questionIds = questions.map((q) => q.id);
  const states = await studyDb.userQuestionStates.bulkGet(questionIds);
  const validStates = states.filter((s): s is UserQuestionState => s !== undefined);

  const attemptedCount = validStates.filter((s) => s.attempts > 0).length;
  const correctCount = validStates.reduce((sum, s) => sum + s.correctAttempts, 0);
  const totalAttempts = validStates.reduce((sum, s) => sum + s.attempts, 0);
  const accuracy = totalAttempts > 0 ? correctCount / totalAttempts : 0;
  const masteredCount = validStates.filter((s) => s.status === "mastered").length;
  const masteryScore = questions.length > 0 ? masteredCount / questions.length : 0;

  const now = new Date().toISOString();
  const dueReviewCount = validStates.filter(
    (s) => s.nextReviewAt && s.nextReviewAt <= now && s.status !== "mastered"
  ).length;

  const weaknessScore = computeWeaknessScore(accuracy, validStates, dueReviewCount);

  const lastStudied = validStates
    .map((s) => s.lastAnsweredAt)
    .filter((d): d is string => d !== undefined)
    .sort()
    .reverse()[0];

  const progress: UserTopicProgress = {
    topicId,
    masteryScore,
    accuracy,
    attemptedCount,
    correctCount,
    weaknessScore,
    lastStudiedAt: lastStudied,
    dueReviewCount,
  };

  await studyDb.userTopicProgress.put(progress);
  return progress;
}

function computeWeaknessScore(
  accuracy: number,
  states: UserQuestionState[],
  dueReviewCount: number
): number {
  const accuracyPenalty = (1 - accuracy) * 40;
  const mistakePenalty = Math.min(
    30,
    states.reduce((sum, s) => sum + s.mistakeCount, 0) * 3
  );
  const duePenalty = Math.min(30, dueReviewCount * 5);
  return Math.min(100, accuracyPenalty + mistakePenalty + duePenalty);
}

export async function getWeakTopics(limit: number = 5): Promise<UserTopicProgress[]> {
  const allProgress = await studyDb.userTopicProgress.toArray();
  return allProgress
    .filter((p) => p.attemptedCount > 0)
    .sort((a, b) => b.weaknessScore - a.weaknessScore)
    .slice(0, limit);
}

export async function getSavedForReviewQuestions(): Promise<string[]> {
  const states = await studyDb.userQuestionStates
    .filter((s) => s.savedForReview)
    .toArray();
  return states.map((s) => s.questionId);
}

export async function getMistakeQuestions(): Promise<string[]> {
  const states = await studyDb.userQuestionStates
    .filter((s) => s.mistakeCount > 0)
    .toArray();
  return states
    .sort((a, b) => b.mistakeCount - a.mistakeCount)
    .map((s) => s.questionId);
}

export async function getDueReviewQuestions(now?: string): Promise<string[]> {
  const cutoff = now || new Date().toISOString();
  const states = await studyDb.userQuestionStates
    .filter((s) => {
      if (!s.nextReviewAt) return false;
      if (s.status === "mastered") return false;
      return s.nextReviewAt <= cutoff;
    })
    .toArray();
  return states.map((s) => s.questionId);
}

export async function markSavedForReview(
  questionId: string,
  saved: boolean
): Promise<void> {
  const state = await studyDb.userQuestionStates.get(questionId);
  if (state) {
    state.savedForReview = saved;
    await studyDb.userQuestionStates.put(state);
  } else {
    await studyDb.userQuestionStates.put({
      questionId,
      status: "new",
      attempts: 0,
      correctAttempts: 0,
      savedForReview: saved,
      mistakeCount: 0,
      easeFactor: 2.5,
      intervalDays: 0,
    });
  }
}

export async function getStudyOverview(): Promise<StudyOverview> {
  const allStates = await studyDb.userQuestionStates.toArray();
  const attempted = allStates.filter((s) => s.attempts > 0);
  const totalCorrect = attempted.reduce((sum, s) => sum + s.correctAttempts, 0);
  const totalAttempts = attempted.reduce((sum, s) => sum + s.attempts, 0);

  const now = new Date().toISOString();
  const dueReviewCount = allStates.filter(
    (s) => s.nextReviewAt && s.nextReviewAt <= now && s.status !== "mastered"
  ).length;

  const weakTopics = await getWeakTopics(10);
  const topics = await studyDb.topics.filter((t) => t.isPublished).toArray();

  const recentSessions = await studyDb.studySessions
    .orderBy("startedAt")
    .reverse()
    .limit(5)
    .toArray();

  return {
    totalAttempted: attempted.length,
    totalCorrect,
    accuracy: totalAttempts > 0 ? totalCorrect / totalAttempts : 0,
    masteredCount: allStates.filter((s) => s.status === "mastered").length,
    dueReviewCount,
    weakTopicCount: weakTopics.length,
    topicCount: topics.length,
    recentSessions,
  };
}
