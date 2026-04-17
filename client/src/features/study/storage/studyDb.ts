import Dexie, { type Table } from "dexie";
import type {
  StudyTopic,
  StudySubtopic,
  StudyQuestion,
  UserTopicProgress,
  UserQuestionState,
  StudySession,
  StudySessionAnswer,
  OralChain,
  OralMockSession,
} from "../types/study";

export interface ContentMeta {
  key: string;
  value: string;
  updatedAt: string;
}

const BASE_STORES = {
  topics: "id, slug, pathway, order",
  subtopics: "id, topicId, slug, order",
  questions: "id, slug, topicId, subtopicId, questionType, difficulty, *tags",
  userTopicProgress: "topicId",
  userQuestionStates: "questionId, status, nextReviewAt",
  studySessions: "id, mode, startedAt, isFinished",
  studySessionAnswers: "[sessionId+questionId], sessionId",
  contentMeta: "key",
};

class StudyDatabase extends Dexie {
  topics!: Table<StudyTopic, string>;
  subtopics!: Table<StudySubtopic, string>;
  questions!: Table<StudyQuestion, string>;
  userTopicProgress!: Table<UserTopicProgress, string>;
  userQuestionStates!: Table<UserQuestionState, string>;
  studySessions!: Table<StudySession, string>;
  studySessionAnswers!: Table<StudySessionAnswer, [string, string]>;
  contentMeta!: Table<ContentMeta, string>;
  oralChains!: Table<OralChain, string>;
  oralMockSessions!: Table<OralMockSession, string>;

  constructor() {
    super("SeaPathStudy");
    this.version(1).stores(BASE_STORES);
    this.version(2).stores({
      ...BASE_STORES,
      oralMockSessions: "id, startedAt, pressureLevel, worldFilter",
    });
    this.version(3).stores({
      ...BASE_STORES,
      oralMockSessions: "id, startedAt, pressureLevel, worldFilter",
      oralChains: "id, world",
    });
  }
}

export const studyDb = new StudyDatabase();
