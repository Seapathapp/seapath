import { useState, useEffect, useCallback } from "react";
import {
  loadSession,
  submitAnswer as submitAnswerService,
  advanceSession,
  retreatSession,
  skipQuestion as skipQuestionService,
  completeSession,
  getNextQuestion,
  getSessionAnswer,
} from "../services/studySessionService";
import type { StudySession, StudyQuestion, StudySessionAnswer } from "../types/study";

export type SessionPhase = "loading" | "question" | "feedback" | "results";

export interface UseStudySessionResult {
  phase: SessionPhase;
  session: StudySession | null;
  currentQuestion: StudyQuestion | null;
  currentAnswer: StudySessionAnswer | null;
  isLastQuestion: boolean;
  submitAnswer: (answer: unknown, isCorrect: boolean, confidence?: 1 | 2 | 3 | 4, timeSpentMs?: number) => Promise<void>;
  skipCurrentQuestion: () => Promise<void>;
  goNext: () => Promise<void>;
  goPrev: () => Promise<void>;
  finishSession: () => Promise<void>;
  error: string | null;
}

export function useStudySession(sessionId: string | null): UseStudySessionResult {
  const [phase, setPhase] = useState<SessionPhase>("loading");
  const [session, setSession] = useState<StudySession | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<StudyQuestion | null>(null);
  const [currentAnswer, setCurrentAnswer] = useState<StudySessionAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isLastQuestion = session
    ? session.currentIndex >= session.questionIds.length - 1
    : false;

  useEffect(() => {
    if (!sessionId) {
      setPhase("loading");
      return;
    }

    let cancelled = false;

    async function init() {
      try {
        const loaded = await loadSession(sessionId!);
        if (cancelled) return;

        if (!loaded) {
          setError("Session not found");
          setPhase("results");
          return;
        }

        if (loaded.isFinished) {
          setSession(loaded);
          setPhase("results");
          return;
        }

        if (loaded.questionIds.length === 0) {
          setSession(loaded);
          setError("No questions in this session");
          setPhase("results");
          return;
        }

        setSession(loaded);

        const existingAnswer = await getSessionAnswer(
          loaded.id,
          loaded.questionIds[loaded.currentIndex]
        );

        if (existingAnswer) {
          const question = await getNextQuestion(loaded);
          setCurrentQuestion(question);
          setCurrentAnswer(existingAnswer);
          setPhase("feedback");
        } else {
          const question = await getNextQuestion(loaded);
          setCurrentQuestion(question);
          setCurrentAnswer(null);
          setPhase("question");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load session");
          setPhase("results");
        }
      }
    }

    init();
    return () => { cancelled = true; };
  }, [sessionId]);

  const submitAnswerFn = useCallback(
    async (
      answer: unknown,
      isCorrect: boolean,
      confidence?: 1 | 2 | 3 | 4,
      timeSpentMs?: number
    ) => {
      if (!session || !currentQuestion) return;

      const updated = await submitAnswerService(
        session.id,
        currentQuestion.id,
        answer,
        isCorrect,
        confidence,
        timeSpentMs
      );

      const savedAnswer = await getSessionAnswer(session.id, currentQuestion.id);

      setSession(updated);
      setCurrentAnswer(savedAnswer || null);

      const isMockDeferred =
        session.mode === "mock_exam" &&
        !session.sessionSettings.revealExplanationImmediately;

      if (isMockDeferred) {
        if (updated.currentIndex >= updated.questionIds.length - 1) {
          setPhase("feedback");
        } else {
          const advanced = await advanceSession(session.id);
          setSession(advanced);
          const nextQ = await getNextQuestion(advanced);
          setCurrentQuestion(nextQ);
          setCurrentAnswer(null);
          setPhase("question");
        }
      } else {
        setPhase("feedback");
      }
    },
    [session, currentQuestion]
  );

  const goPrev = useCallback(async () => {
    if (!session || session.currentIndex <= 0) return;

    const retreated = await retreatSession(session.id);
    setSession(retreated);
    const prevQ = await getNextQuestion(retreated);
    setCurrentQuestion(prevQ);

    const existingAnswer = await getSessionAnswer(
      retreated.id,
      retreated.questionIds[retreated.currentIndex]
    );
    setCurrentAnswer(existingAnswer || null);
    setPhase(existingAnswer ? "feedback" : "question");
  }, [session]);

  const goNext = useCallback(async () => {
    if (!session) return;

    if (session.currentIndex >= session.questionIds.length - 1) {
      const completed = await completeSession(session.id);
      setSession(completed);
      setPhase("results");
      return;
    }

    const advanced = await advanceSession(session.id);
    setSession(advanced);
    const nextQ = await getNextQuestion(advanced);
    setCurrentQuestion(nextQ);
    setCurrentAnswer(null);
    setPhase("question");
  }, [session]);

  const skipCurrentQuestion = useCallback(async () => {
    if (!session) return;
    const updated = await skipQuestionService(session.id);
    setSession(updated);
    if (updated.isFinished) {
      setPhase("results");
    } else {
      const nextQ = await getNextQuestion(updated);
      setCurrentQuestion(nextQ);
      setCurrentAnswer(null);
      setPhase("question");
    }
  }, [session]);

  const finishSession = useCallback(async () => {
    if (!session) return;
    const completed = await completeSession(session.id);
    setSession(completed);
    setPhase("results");
  }, [session]);

  return {
    phase,
    session,
    currentQuestion,
    currentAnswer,
    isLastQuestion,
    submitAnswer: submitAnswerFn,
    skipCurrentQuestion,
    goNext,
    goPrev,
    finishSession,
    error,
  };
}
