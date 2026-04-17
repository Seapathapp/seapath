import { studyDb } from "../storage/studyDb";
import type { UserQuestionState, StudyQuestion } from "../types/study";

export interface ReviewSummary {
  mistakeQuestionIds: string[];
  savedForReviewIds: string[];
  dueReviewIds: string[];
  mistakeCount: number;
  savedCount: number;
  dueCount: number;
}

export async function getReviewSummary(): Promise<ReviewSummary> {
  const now = new Date().toISOString();
  const allStates = await studyDb.userQuestionStates.toArray();

  const mistakeStates = allStates
    .filter((s) => s.mistakeCount > 0)
    .sort((a, b) => b.mistakeCount - a.mistakeCount);

  const savedStates = allStates.filter((s) => s.savedForReview);

  const dueStates = allStates.filter(
    (s) => s.nextReviewAt && s.nextReviewAt <= now && s.status !== "mastered"
  );

  return {
    mistakeQuestionIds: mistakeStates.map((s) => s.questionId),
    savedForReviewIds: savedStates.map((s) => s.questionId),
    dueReviewIds: dueStates.map((s) => s.questionId),
    mistakeCount: mistakeStates.length,
    savedCount: savedStates.length,
    dueCount: dueStates.length,
  };
}

export async function getQuestionWithState(
  questionId: string
): Promise<{ question: StudyQuestion; state: UserQuestionState | null } | null> {
  const question = await studyDb.questions.get(questionId);
  if (!question) return null;

  const state = (await studyDb.userQuestionStates.get(questionId)) || null;
  return { question, state };
}

export async function getQuestionsWithStates(
  questionIds: string[]
): Promise<Array<{ question: StudyQuestion; state: UserQuestionState | null }>> {
  const results: Array<{ question: StudyQuestion; state: UserQuestionState | null }> = [];

  for (const id of questionIds) {
    const item = await getQuestionWithState(id);
    if (item) results.push(item);
  }

  return results;
}

export async function getWeakTopicQuestionIds(topicId: string): Promise<string[]> {
  const questions = await studyDb.questions
    .where("topicId")
    .equals(topicId)
    .filter((q) => q.isPublished)
    .toArray();

  const questionIds = questions.map((q) => q.id);
  const states = await studyDb.userQuestionStates.bulkGet(questionIds);

  const weakIds: string[] = [];
  for (let i = 0; i < questionIds.length; i++) {
    const state = states[i];
    if (!state || state.status === "new" || state.mistakeCount > 0 || state.status === "learning") {
      weakIds.push(questionIds[i]);
    }
  }

  return weakIds;
}
