import { studyDb } from "../storage/studyDb";
import { STUDY_CONTENT_VERSION } from "../storage/studyKeys";
import { seedTopics, seedSubtopics } from "../data/seedTopics";
import { seedQuestions } from "../data/seedQuestions";
import { seedQuestionsOOW } from "../data/seedQuestionsOOW";
import { seedOralChains } from "../data/seedOralChains";
import type { StudyTopic, StudyQuestion } from "../types/study";

const CURRENT_CONTENT_VERSION = "28";
const allSeedQuestions = [...seedQuestions, ...seedQuestionsOOW];

export async function initializeStudyContent(): Promise<void> {
  const storedVersion = localStorage.getItem(STUDY_CONTENT_VERSION);

  if (storedVersion === CURRENT_CONTENT_VERSION) {
    const topicCount = await studyDb.topics.count();
    const questionCount = await studyDb.questions.count();
    if (topicCount > 0 && questionCount > 0) {
      return;
    }
  }

  await studyDb.transaction("rw", [studyDb.topics, studyDb.subtopics, studyDb.questions, studyDb.contentMeta, studyDb.oralChains], async () => {
    await studyDb.topics.bulkPut(seedTopics);
    await studyDb.subtopics.bulkPut(seedSubtopics);

    for (const q of allSeedQuestions) {
      const existing = await studyDb.questions.get(q.id);
      if (!existing || existing.version < q.version) {
        await studyDb.questions.put(q);
      }
    }

    await studyDb.oralChains.bulkPut(seedOralChains);

    await studyDb.contentMeta.put({
      key: "contentVersion",
      value: CURRENT_CONTENT_VERSION,
      updatedAt: new Date().toISOString(),
    });
  });

  localStorage.setItem(STUDY_CONTENT_VERSION, CURRENT_CONTENT_VERSION);
}

export async function getPublishedTopics(): Promise<StudyTopic[]> {
  return studyDb.topics.filter((t) => t.isPublished).sortBy("order");
}

export async function getTopicById(topicId: string): Promise<StudyTopic | undefined> {
  return studyDb.topics.get(topicId);
}

export async function getQuestionsByTopic(topicId: string): Promise<StudyQuestion[]> {
  return studyDb.questions.where("topicId").equals(topicId).filter((q) => q.isPublished).toArray();
}

export async function getQuestionById(questionId: string): Promise<StudyQuestion | undefined> {
  return studyDb.questions.get(questionId);
}

export async function getQuestionsByIds(questionIds: string[]): Promise<StudyQuestion[]> {
  const questions = await studyDb.questions.bulkGet(questionIds);
  return questions.filter((q): q is StudyQuestion => q !== undefined);
}

export async function searchQuestions(query: string): Promise<StudyQuestion[]> {
  const lower = query.toLowerCase();
  return studyDb.questions
    .filter((q) => {
      if (!q.isPublished) return false;
      if (q.stem.toLowerCase().includes(lower)) return true;
      if (q.tags?.some((t) => t.toLowerCase().includes(lower))) return true;
      if (q.sourceReference?.toLowerCase().includes(lower)) return true;
      return false;
    })
    .toArray();
}

export async function getRelatedQuestions(questionId: string): Promise<StudyQuestion[]> {
  const question = await studyDb.questions.get(questionId);
  if (!question) return [];

  if (question.relatedQuestionIds && question.relatedQuestionIds.length > 0) {
    return getQuestionsByIds(question.relatedQuestionIds);
  }

  return studyDb.questions
    .where("topicId")
    .equals(question.topicId)
    .filter((q) => q.id !== questionId && q.isPublished)
    .limit(5)
    .toArray();
}
