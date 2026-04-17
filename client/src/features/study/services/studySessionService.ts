import { studyDb } from "../storage/studyDb";
import { STUDY_ACTIVE_SESSION_ID } from "../storage/studyKeys";
import { updateUserQuestionState, recomputeTopicProgress } from "./studyProgressService";
import type {
  StudySession,
  StudySessionAnswer,
  StudySessionMode,
  StudySessionSettings,
  StudyQuestion,
} from "../types/study";

function generateId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function createSession(
  mode: StudySessionMode,
  questionIds: string[],
  topicIds: string[],
  settings: StudySessionSettings = {}
): Promise<StudySession> {
  const session: StudySession = {
    id: generateId(),
    mode,
    topicIds,
    questionIds,
    currentIndex: 0,
    startedAt: new Date().toISOString(),
    isFinished: false,
    score: 0,
    correctCount: 0,
    incorrectCount: 0,
    skippedCount: 0,
    sessionSettings: settings,
  };

  await studyDb.studySessions.put(session);
  localStorage.setItem(STUDY_ACTIVE_SESSION_ID, session.id);
  return session;
}

export async function loadSession(
  sessionId: string
): Promise<StudySession | undefined> {
  return studyDb.studySessions.get(sessionId);
}

export async function saveSession(session: StudySession): Promise<void> {
  await studyDb.studySessions.put(session);
}

export async function resumeActiveSession(): Promise<StudySession | null> {
  const activeId = localStorage.getItem(STUDY_ACTIVE_SESSION_ID);
  if (!activeId) return null;

  const session = await studyDb.studySessions.get(activeId);
  if (!session || session.isFinished) {
    localStorage.removeItem(STUDY_ACTIVE_SESSION_ID);
    return null;
  }

  return session;
}

export async function completeSession(sessionId: string): Promise<StudySession> {
  const session = await studyDb.studySessions.get(sessionId);
  if (!session) throw new Error(`Session not found: ${sessionId}`);

  session.isFinished = true;
  session.completedAt = new Date().toISOString();

  const answeredCount = session.correctCount + session.incorrectCount;
  if (answeredCount > 0) {
    session.score = Math.round((session.correctCount / answeredCount) * 100);
  } else {
    session.score = 0;
  }

  await studyDb.studySessions.put(session);

  const activeId = localStorage.getItem(STUDY_ACTIVE_SESSION_ID);
  if (activeId === sessionId) {
    localStorage.removeItem(STUDY_ACTIVE_SESSION_ID);
  }

  const uniqueTopicIds = Array.from(new Set(session.topicIds));
  for (const topicId of uniqueTopicIds) {
    await recomputeTopicProgress(topicId);
  }

  return session;
}

export async function submitAnswer(
  sessionId: string,
  questionId: string,
  answer: unknown,
  isCorrect: boolean,
  confidence?: 1 | 2 | 3 | 4,
  timeSpentMs?: number
): Promise<StudySession> {
  const session = await studyDb.studySessions.get(sessionId);
  if (!session) throw new Error(`Session not found: ${sessionId}`);

  const existingAnswer = await studyDb.studySessionAnswers.get([sessionId, questionId]);

  const sessionAnswer: StudySessionAnswer = {
    sessionId,
    questionId,
    submittedAt: new Date().toISOString(),
    answer,
    isCorrect,
    confidenceRating: confidence,
    timeSpentMs,
  };

  await studyDb.studySessionAnswers.put(sessionAnswer);

  if (!existingAnswer) {
    await updateUserQuestionState(questionId, isCorrect, confidence);

    if (isCorrect) {
      session.correctCount += 1;
    } else {
      session.incorrectCount += 1;
    }
  }

  session.score =
    session.questionIds.length > 0
      ? Math.round(
          (session.correctCount /
            (session.correctCount + session.incorrectCount)) *
            100
        )
      : 0;

  await studyDb.studySessions.put(session);
  return session;
}

export async function advanceSession(sessionId: string): Promise<StudySession> {
  const session = await studyDb.studySessions.get(sessionId);
  if (!session) throw new Error(`Session not found: ${sessionId}`);

  if (session.currentIndex < session.questionIds.length - 1) {
    session.currentIndex += 1;
  }

  await studyDb.studySessions.put(session);
  return session;
}

export async function retreatSession(sessionId: string): Promise<StudySession> {
  const session = await studyDb.studySessions.get(sessionId);
  if (!session) throw new Error(`Session not found: ${sessionId}`);

  if (session.currentIndex > 0) {
    session.currentIndex -= 1;
  }

  await studyDb.studySessions.put(session);
  return session;
}

export async function skipQuestion(sessionId: string): Promise<StudySession> {
  const session = await studyDb.studySessions.get(sessionId);
  if (!session) throw new Error(`Session not found: ${sessionId}`);

  session.skippedCount = (session.skippedCount ?? 0) + 1;

  if (session.currentIndex < session.questionIds.length - 1) {
    session.currentIndex += 1;
    await studyDb.studySessions.put(session);
    return session;
  }

  session.isFinished = true;
  session.completedAt = new Date().toISOString();
  const answeredCount = session.correctCount + session.incorrectCount;
  session.score = answeredCount > 0 ? Math.round((session.correctCount / answeredCount) * 100) : 0;
  await studyDb.studySessions.put(session);
  localStorage.removeItem(STUDY_ACTIVE_SESSION_ID);
  const uniqueTopicIds = Array.from(new Set(session.topicIds));
  for (const topicId of uniqueTopicIds) {
    await recomputeTopicProgress(topicId);
  }
  return session;
}

export async function getNextQuestion(
  session: StudySession
): Promise<StudyQuestion | null> {
  if (session.currentIndex >= session.questionIds.length) {
    return null;
  }

  const questionId = session.questionIds[session.currentIndex];
  const question = await studyDb.questions.get(questionId);
  return question || null;
}

export async function getSessionResults(
  sessionId: string
): Promise<{ session: StudySession; answers: StudySessionAnswer[] } | null> {
  const session = await studyDb.studySessions.get(sessionId);
  if (!session) return null;

  const answers = await studyDb.studySessionAnswers
    .where("sessionId")
    .equals(sessionId)
    .toArray();

  return { session, answers };
}

export async function getSessionAnswer(
  sessionId: string,
  questionId: string
): Promise<StudySessionAnswer | undefined> {
  return studyDb.studySessionAnswers.get([sessionId, questionId]);
}
