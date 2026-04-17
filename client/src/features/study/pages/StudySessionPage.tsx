import { useState, useCallback, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { FeatureGate } from "@/components/FeatureGate";
import { hasFeatureAccessForUser } from "@shared/subscriptions";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, RotateCcw, Flame, Zap, ChevronRight, BookOpen, Trophy, ChevronsRight, Radar, Lock,
} from "lucide-react";
import { SessionHeader } from "../components/SessionHeader";
import { SessionProgressBar } from "../components/SessionProgressBar";
import { QuestionRenderer } from "../components/QuestionRenderer";
import { QuestionFeedback } from "../components/QuestionFeedback";
import { ReviewActionBar } from "../components/ReviewActionBar";
import { SessionXPToast } from "../components/SessionXPToast";
import { CorrectFlash } from "../components/CorrectFlash";
import { ScoreResultAnimation } from "../components/ScoreResultAnimation";
import { getAvatarVariants } from "../utils/avatarVariants";
import { XPProgressBar } from "../components/XPProgressBar";
import { AvatarPreview } from "../components/AvatarPreview";
import { useStudySession } from "../hooks/useStudySession";
import { useStudyGamification } from "../hooks/useStudyGamification";
import { useStudyAvatar } from "../hooks/useStudyAvatar";
import {
  getAccuracyMedal, getLevelInfo, getXPForNextLevel, getGamificationProfile,
} from "../services/studyGamificationService";
import { checkAndAwardBadges, type StudyBadge } from "../services/studyBadgesService";
import { markSavedForReview } from "../services/studyProgressService";
import { getTopicById } from "../services/studyContentService";
import { createSession } from "../services/studySessionService";
import { useQuestionQueue } from "../hooks/useQuestionQueue";
import { studyDb } from "../storage/studyDb";
import type { StudySessionMode, QuestionDifficulty } from "../types/study";

interface StudySessionPageProps {
  sessionId: string;
}

const RESULT_HEADLINES: Record<StudySessionMode, string[]> = {
  quick_drill: ["Training Complete", "Quick Win Secured", "Drill Done"],
  mistakes: ["Revenge Complete!", "Mistakes Conquered", "Battle Won"],
  mock_exam: ["Mock Challenge Done", "Exam Simulation Complete"],
  oral: ["Oral Prep Complete!", "Verbal Challenge Done"],
  review: ["Review Mission Done", "Knowledge Reinforced"],
  topic: ["Training Complete", "Session Cleared"],
  continue: ["Session Complete"],
  boss_challenge: ["Boss Cleared!", "Boss Defeated!", "Hard Mode Conquered!"],
  radar_plot: ["Radar Cleared!", "CPA Mastered!", "Scope Session Complete", "Rule 19 Conquered!"],
};

const FLAWLESS_HEADLINES = ["Flawless Performance!", "No-Miss Round!", "Absolutely Flawless!"];
const HIGH_SCORE_HEADLINES = ["Outstanding Work!", "Excellent Session!", "High Accuracy!"];
const LOW_SCORE_HEADLINES = ["Keep Pushing!", "Room to Grow", "Stay the Course"];

function getResultHeadline(mode: StudySessionMode, accuracy: number, noMiss: boolean): string {
  if (noMiss) return FLAWLESS_HEADLINES[Math.floor(Math.random() * FLAWLESS_HEADLINES.length)];
  if (accuracy >= 85) return HIGH_SCORE_HEADLINES[Math.floor(Math.random() * HIGH_SCORE_HEADLINES.length)];
  if (accuracy < 45) return LOW_SCORE_HEADLINES[Math.floor(Math.random() * LOW_SCORE_HEADLINES.length)];
  const lines = RESULT_HEADLINES[mode] || RESULT_HEADLINES.topic;
  return lines[Math.floor(Math.random() * lines.length)];
}

const MODE_LABELS: Record<StudySessionMode, string> = {
  quick_drill: "Quick Fire",
  mistakes: "Mistake Revenge",
  mock_exam: "Mock Challenge",
  oral: "Oral Prep",
  review: "Review Mission",
  topic: "Topic Session",
  continue: "Session",
  boss_challenge: "Boss Challenge",
  radar_plot: "Radar & Rule 19",
};

export function StudySessionPage({ sessionId }: StudySessionPageProps) {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const {
    phase,
    session,
    currentQuestion,
    currentAnswer,
    isLastQuestion,
    submitAnswer,
    skipCurrentQuestion,
    goNext,
    goPrev,
    finishSession,
    error,
  } = useStudySession(sessionId);

  const { profile: gamProfile, awardCorrect, awardIncorrect, recordSessionComplete } = useStudyGamification();
  const { avatar, hasAvatar } = useStudyAvatar();
  const { buildQueue } = useQuestionQueue();

  const [isSaved, setIsSaved] = useState(false);
  const [topicLabel, setTopicLabel] = useState<string>("");
  const [radarOnlyFilter, setRadarOnlyFilter] = useState(false);
  const startTimeRef = useRef<number>(Date.now());
  const questionRef = useRef<HTMLDivElement>(null);
  const [combo, setCombo] = useState(0);
  const [lastXPEarned, setLastXPEarned] = useState<number | null>(null);
  const [xpToast, setXPToast] = useState<number | null>(null);
  const [xpTriggerId, setXPTriggerId] = useState(0);
  const [sessionXPTotal, setSessionXPTotal] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const resultRecordedRef = useRef(false);
  const [flashVisible, setFlashVisible] = useState(false);
  const [flashCorrect, setFlashCorrect] = useState(false);
  const pendingSubmitRef = useRef<{ answer: unknown; isCorrect: boolean; timeSpentMs: number; confidence?: 1 | 2 | 3 | 4 } | null>(null);
  const levelBeforeRef = useRef<number | null>(null);
  const xpBeforeRef = useRef<number | null>(null);
  const [newBadges, setNewBadges] = useState<StudyBadge[]>([]);
  const [resultHeadline, setResultHeadline] = useState("");

  useEffect(() => {
    startTimeRef.current = Date.now();
    if (questionRef.current) {
      questionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [currentQuestion?.id]);

  useEffect(() => {
    if (session && session.topicIds.length > 0) {
      getTopicById(session.topicIds[0]).then((t) => {
        if (t) setTopicLabel(t.title);
      });
    }
  }, [session?.topicIds[0]]);

  useEffect(() => {
    if (currentQuestion) {
      studyDb.userQuestionStates.get(currentQuestion.id).then((state) => {
        setIsSaved(state?.savedForReview || false);
      });
    }
  }, [currentQuestion?.id]);

  useEffect(() => {
    if (gamProfile && levelBeforeRef.current === null) {
      levelBeforeRef.current = gamProfile.currentLevel;
      xpBeforeRef.current = gamProfile.totalXP;
    }
  }, [gamProfile]);

  useEffect(() => {
    if (phase === "results" && session && !resultRecordedRef.current) {
      resultRecordedRef.current = true;
      const total = session.correctCount + session.incorrectCount;
      const accuracy = total > 0 ? (session.correctCount / total) * 100 : 0;
      const noMiss = session.incorrectCount === 0 && total >= 5;
      setResultHeadline(getResultHeadline(session.mode, accuracy, noMiss));

      recordSessionComplete(session.correctCount, session.correctCount + session.incorrectCount, session.mode === "boss_challenge").then(async (xp) => {
        setSessionXPTotal((prev) => prev + xp);
        const updatedProfile = await getGamificationProfile();
        const earned = await checkAndAwardBadges({ profile: updatedProfile, session });
        setNewBadges(earned);
      });
    }
  }, [phase, session]);

  const handleSubmit = useCallback(async (answer: unknown, isCorrect: boolean) => {
    const timeSpentMs = Date.now() - startTimeRef.current;
    pendingSubmitRef.current = { answer, isCorrect, timeSpentMs };
    setFlashCorrect(isCorrect);
    setFlashVisible(true);

    if (isCorrect) {
      const newCombo = combo + 1;
      setCombo(newCombo);
      if (newCombo > bestCombo) setBestCombo(newCombo);
      const xpEarned = await awardCorrect(newCombo);
      setLastXPEarned(xpEarned);
      setSessionXPTotal((prev) => prev + xpEarned);
      setXPToast(xpEarned);
      setXPTriggerId((prev) => prev + 1);
      setTimeout(() => setXPToast(null), 800);
    } else {
      setCombo(0);
      setLastXPEarned(null);
      await awardIncorrect();
    }
  }, [combo, bestCombo, awardCorrect, awardIncorrect]);

  const handleOralSubmit = useCallback(async (rating: 1 | 2 | 3 | 4) => {
    const timeSpentMs = Date.now() - startTimeRef.current;
    const isCorrect = rating >= 3;
    pendingSubmitRef.current = { answer: rating, isCorrect, timeSpentMs, confidence: rating };
    setFlashCorrect(isCorrect);
    setFlashVisible(true);

    if (isCorrect) {
      const newCombo = combo + 1;
      setCombo(newCombo);
      if (newCombo > bestCombo) setBestCombo(newCombo);
      const xpEarned = await awardCorrect(newCombo);
      setLastXPEarned(xpEarned);
      setSessionXPTotal((prev) => prev + xpEarned);
      setXPToast(xpEarned);
      setXPTriggerId((prev) => prev + 1);
      setTimeout(() => setXPToast(null), 800);
    } else {
      setCombo(0);
      setLastXPEarned(null);
      await awardIncorrect();
    }
  }, [combo, bestCombo, awardCorrect, awardIncorrect]);

  const handleToggleSave = useCallback(async () => {
    if (!currentQuestion) return;
    const newVal = !isSaved;
    await markSavedForReview(currentQuestion.id, newVal);
    setIsSaved(newVal);
  }, [currentQuestion, isSaved]);

  const handleContinue = useCallback(async () => {
    if (isLastQuestion) {
      await finishSession();
    } else {
      await goNext();
    }
  }, [isLastQuestion, finishSession, goNext]);

  const handleSkip = useCallback(async () => {
    await skipCurrentQuestion();
  }, [skipCurrentQuestion]);

  const handleFlashDismiss = useCallback(async () => {
    setFlashVisible(false);
    const pending = pendingSubmitRef.current;
    if (pending) {
      pendingSubmitRef.current = null;
      await submitAnswer(pending.answer, pending.isCorrect, pending.confidence, pending.timeSpentMs);
    }
  }, [submitAnswer]);

  const handlePracticeSimilar = useCallback(() => {
    if (session && session.topicIds.length > 0) {
      navigate(`/study/topic/${session.topicIds[0]}`);
    } else {
      navigate("/study");
    }
  }, [session, navigate]);

  const handlePlayAgain = useCallback(async () => {
    if (!session) return;
    try {
      const settings = {
        topicIds: session.topicIds,
        oralOnly: session.mode === "oral",
        radarOnly: session.mode === "radar_plot" ? radarOnlyFilter : undefined,
      };
      const { questionIds, topicIds } = await buildQueue(
        session.mode === "continue" ? "topic" : session.mode,
        settings
      );
      if (questionIds.length === 0) {
        navigate(session.topicIds.length > 0 ? `/study/topic/${session.topicIds[0]}` : "/study");
        return;
      }
      const newSession = await createSession(session.mode, questionIds, topicIds, settings);
      navigate(`/study/session/${newSession.id}`);
    } catch {
      navigate(session.topicIds.length > 0 ? `/study/topic/${session.topicIds[0]}` : "/study");
    }
  }, [session, buildQueue, navigate, radarOnlyFilter]);

  const handleGoHarder = useCallback(async () => {
    if (!session) return;
    try {
      const settings = {
        topicIds: session.topicIds,
        oralOnly: session.mode === "oral",
        radarOnly: session.mode === "radar_plot" ? radarOnlyFilter : undefined,
      };
      const { questionIds, topicIds } = await buildQueue(
        session.mode === "continue" ? "topic" : session.mode,
        settings
      );
      if (questionIds.length === 0) {
        navigate(session.topicIds.length > 0 ? `/study/topic/${session.topicIds[0]}` : "/study");
        return;
      }
      const allQs = await studyDb.questions.where("id").anyOf(questionIds).toArray();
      const byDiff = (diff: QuestionDifficulty) => allQs.filter(q => q.difficulty === diff).map(q => q.id);
      const hardIds = byDiff("hard");
      const medHardIds = [...hardIds, ...byDiff("medium")];
      const finalIds = hardIds.length >= 3 ? hardIds : medHardIds.length >= 3 ? medHardIds : questionIds;
      const newSession = await createSession(session.mode, finalIds, topicIds, settings);
      navigate(`/study/session/${newSession.id}`);
    } catch {
      navigate(session.topicIds.length > 0 ? `/study/topic/${session.topicIds[0]}` : "/study");
    }
  }, [session, buildQueue, navigate, radarOnlyFilter]);

  if (phase === "loading") {
    return (
      <div className="min-h-dvh p-4 space-y-4" style={{ background: "#020a18" }}>
        <div className="h-10 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
        <div className="h-3 rounded-full animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
        <div className="h-64 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="min-h-dvh p-4 text-center space-y-4 pt-20" style={{ background: "#020a18" }}>
        <p className="text-white/40 text-sm">{error}</p>
        <Button variant="outline" onClick={() => navigate("/study")}>Back to Study</Button>
      </div>
    );
  }

  if (phase === "results" && session) {
    const totalAnswered = session.correctCount + session.incorrectCount;
    const scorePercent = totalAnswered > 0 ? Math.round((session.correctCount / totalAnswered) * 100) : 0;
    const medal = getAccuracyMedal(scorePercent);
    const leveledUp = gamProfile && levelBeforeRef.current !== null && gamProfile.currentLevel > levelBeforeRef.current;
    const scoreRingColor = scorePercent >= 80 ? "#4ade80" : scorePercent >= 60 ? "#fbbf24" : "#f87171";

    const medalMeta = {
      gold:   { gradient: "linear-gradient(135deg, #fbbf24, #f59e0b)", glow: "rgba(245,158,11,0.5)", emoji: "🥇", label: "Gold Medal" },
      silver: { gradient: "linear-gradient(135deg, #e2e8f0, #94a3b8)", glow: "rgba(148,163,184,0.4)", emoji: "🥈", label: "Silver Medal" },
      bronze: { gradient: "linear-gradient(135deg, #f97316, #b45309)", glow: "rgba(249,115,22,0.4)", emoji: "🥉", label: "Bronze Medal" },
    };

    const newRankInfo = gamProfile ? getLevelInfo(gamProfile.currentLevel) : null;
    const newXPProgress = gamProfile ? getXPForNextLevel(gamProfile.totalXP, gamProfile.currentLevel) : null;

    const xpBeforeVal = xpBeforeRef.current ?? 0;
    const levelBeforeVal = levelBeforeRef.current ?? 1;
    const xpProgressBefore = getXPForNextLevel(xpBeforeVal, levelBeforeVal);
    const fromPercent = leveledUp
      ? 0
      : Math.min(100, Math.round((xpProgressBefore.xpInLevel / xpProgressBefore.xpNeeded) * 100));

    const modeLabel = MODE_LABELS[session.mode] ?? "Session";

    const avatarVariants = getAvatarVariants(scorePercent);

    return (
      <div className="relative min-h-dvh pb-24" style={{ background: "#020a18" }}>
        <ScoreResultAnimation scorePercent={scorePercent} hasAvatar={hasAvatar} />
        <div className="relative p-4 space-y-4" style={{ zIndex: 50 }}>

          {/* Mode label + headline + avatar */}
          <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-center pt-6 pb-2">
            <div
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 mb-3"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
            >
              <span className="text-[10px] font-black uppercase tracking-widest text-white/50">{modeLabel}</span>
            </div>

            <div className="flex justify-center mb-4">
              {hasAvatar && avatar ? (
                <motion.div
                  initial={avatarVariants.initial}
                  animate={avatarVariants.animate}
                  transition={avatarVariants.transition}
                >
                  {!avatarVariants.isDeflate && (
                    <motion.div
                      animate={{ y: [0, -22, 0] }}
                      transition={{ delay: 0.7, duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                    >
                      <AvatarPreview config={avatar} size={120} />
                    </motion.div>
                  )}
                  {avatarVariants.isDeflate && (
                    <AvatarPreview config={avatar} size={120} />
                  )}
                </motion.div>
              ) : (
                <motion.span
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.1, type: "spring", stiffness: 300, damping: 18 }}
                  className="text-6xl inline-block"
                >
                  🏆
                </motion.span>
              )}
            </div>

            <motion.h2
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="text-2xl font-black text-white tracking-tight"
            >
              {resultHeadline || "Session Complete!"}
            </motion.h2>
            {topicLabel && (
              <p className="text-sm text-white/40 mt-1">{topicLabel}</p>
            )}
          </motion.div>

          {/* Boss Cleared banner */}
          {session.mode === "boss_challenge" && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.12, type: "spring", stiffness: 300, damping: 20 }}
              className="rounded-2xl p-5 text-center relative overflow-hidden"
              style={{
                background: "linear-gradient(135deg, #2a1500 0%, #3d2000 50%, #2a1500 100%)",
                border: "2px solid rgba(245,158,11,0.65)",
                boxShadow: "0 0 48px rgba(245,158,11,0.3), 0 8px 24px rgba(0,0,0,0.5)",
              }}
            >
              <div
                className="absolute inset-0 pointer-events-none"
                style={{ background: "radial-gradient(circle at 50% -10%, rgba(245,158,11,0.22) 0%, transparent 65%)" }}
              />
              <div className="relative z-10">
                <motion.div
                  initial={{ scale: 0, rotate: -30 }}
                  animate={{ scale: [0, 1.4, 1], rotate: 0 }}
                  transition={{ delay: 0.25, duration: 0.55, type: "spring" }}
                  className="text-5xl mb-2 select-none"
                >
                  💀
                </motion.div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "rgba(245,158,11,0.6)" }}>
                  Boss Defeated
                </p>
                <p className="text-2xl font-black tracking-tight" style={{ color: "#fbbf24" }}>
                  Boss Cleared!
                </p>
                <p className="text-xs mt-1.5" style={{ color: "rgba(245,158,11,0.6)" }}>
                  +50 XP Bonus Reward
                </p>
              </div>
            </motion.div>
          )}

          {/* Level-up celebration — shown ABOVE main stats */}
          <AnimatePresence>
            {leveledUp && gamProfile && newRankInfo && (
              <motion.div
                initial={{ scale: 0.75, opacity: 0, y: -10 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ delay: 0.15, type: "spring", stiffness: 280, damping: 18 }}
                className="rounded-2xl p-5 text-center relative overflow-hidden"
                style={{
                  background: "linear-gradient(135deg, #001e3a 0%, #002d52 50%, #001e3a 100%)",
                  border: "2px solid rgba(56,189,248,0.6)",
                  boxShadow: "0 0 48px rgba(6,182,212,0.4), 0 8px 24px rgba(0,0,0,0.4)",
                }}
              >
                <div className="absolute inset-0 pointer-events-none"
                  style={{ background: "radial-gradient(circle at 50% 0%, rgba(6,182,212,0.2) 0%, transparent 70%)" }}
                />
                <div className="relative z-10">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: [0, 1.3, 1] }}
                    transition={{ delay: 0.3, duration: 0.5, type: "spring" }}
                    className="text-5xl mb-2"
                  >
                    ⬆️
                  </motion.div>
                  <p className="text-xs font-black uppercase tracking-widest text-cyan-300/70 mb-1">
                    Rank Up!
                  </p>
                  <p className="text-3xl font-black text-cyan-100 tracking-tight">
                    {newRankInfo.current.title}
                  </p>
                  <p className="text-sm text-cyan-300/60 mt-1">
                    Level {gamProfile.currentLevel} unlocked
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Score ring + stats */}
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            className="rounded-2xl p-5"
            style={{ background: "linear-gradient(160deg, #071428 0%, #0d1d3a 60%, #0a1a35 100%)", boxShadow: "0 4px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)" }}
          >
            <div className="flex items-center gap-5">
              <div className="relative shrink-0">
                <svg width="100" height="100" className="-rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="7" />
                  <motion.circle
                    cx="50" cy="50" r="42" fill="none" stroke={scoreRingColor}
                    strokeWidth="7" strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 42}
                    initial={{ strokeDashoffset: 2 * Math.PI * 42 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 42 * (1 - scorePercent / 100) }}
                    transition={{ delay: 0.4, duration: 1, ease: "easeOut" }}
                    style={{ filter: `drop-shadow(0 0 6px ${scoreRingColor})` }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-black text-white leading-none">{scorePercent}%</span>
                  <span className="text-[9px] text-white/40 uppercase tracking-wide">accuracy</span>
                </div>
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/40">Score</span>
                  <span className="text-lg font-black text-white tabular-nums">
                    {session.correctCount}
                    <span className="text-xs font-normal text-white/40">/{totalAnswered}</span>
                  </span>
                </div>
                <div className="h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/40">Correct</span>
                  <span className="text-lg font-black text-green-400 tabular-nums">{session.correctCount}</span>
                </div>
                <div className="h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/40">Incorrect</span>
                  <span className="text-lg font-black text-red-400 tabular-nums">{session.incorrectCount}</span>
                </div>
                {(session.skippedCount ?? 0) > 0 && (
                  <>
                    <div className="h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white/40">Skipped</span>
                      <span className="text-sm font-black text-white/40 tabular-nums">{session.skippedCount}</span>
                    </div>
                  </>
                )}
                {bestCombo >= 2 && (
                  <>
                    <div className="h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white/40">Best Combo</span>
                      <span className="text-sm font-black text-purple-400 tabular-nums">{bestCombo}× 🔥</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </motion.div>

          {/* Medal */}
          {medal && (
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.45, type: "spring", stiffness: 260, damping: 18 }}
              className="rounded-2xl p-5 text-center relative overflow-hidden"
              style={{ background: medalMeta[medal].gradient, boxShadow: `0 0 40px ${medalMeta[medal].glow}, 0 8px 24px rgba(0,0,0,0.4)` }}
            >
              <div className="absolute inset-0 pointer-events-none"
                style={{ background: "radial-gradient(circle at 30% 30%, rgba(255,255,255,0.18) 0%, transparent 60%)" }}
              />
              <div className="relative z-10">
                <div className="text-4xl mb-1">{medalMeta[medal].emoji}</div>
                <p className="text-white font-black text-lg tracking-wide">{medalMeta[medal].label}</p>
                <p className="text-white/70 text-sm">{scorePercent}% accuracy</p>
              </div>
            </motion.div>
          )}

          {/* XP earned + animated XP bar */}
          {sessionXPTotal > 0 && gamProfile && (
            <motion.div
              initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.6, type: "spring", stiffness: 200 }}
              className="rounded-2xl p-5 relative overflow-hidden"
              style={{
                background: "linear-gradient(135deg, #1a1200 0%, #2a1e00 50%, #1a1200 100%)",
                border: "1px solid rgba(245,158,11,0.35)",
                boxShadow: "0 0 32px rgba(245,158,11,0.2), 0 4px 20px rgba(0,0,0,0.4)",
              }}
            >
              <div className="absolute inset-0 pointer-events-none"
                style={{ background: "radial-gradient(circle at 50% 0%, rgba(245,158,11,0.15) 0%, transparent 70%)" }}
              />
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-400" style={{ filter: "drop-shadow(0 0 6px #f59e0b)" }} />
                    <span className="text-xs font-black uppercase tracking-widest text-amber-400/80">XP Earned</span>
                  </div>
                  <motion.span
                    initial={{ scale: 0.6 }} animate={{ scale: 1 }}
                    transition={{ delay: 0.75, type: "spring", stiffness: 300 }}
                    className="text-3xl font-black text-amber-400 tabular-nums"
                    style={{ textShadow: "0 0 20px rgba(245,158,11,0.8)" }}
                  >
                    +{sessionXPTotal}
                  </motion.span>
                </div>

                {/* Animated XP bar: before → after */}
                {newXPProgress && newRankInfo && (
                  <XPProgressBar
                    xpInLevel={newXPProgress.xpInLevel}
                    xpNeeded={newXPProgress.xpNeeded}
                    levelTitle={newRankInfo.current.title}
                    totalXP={gamProfile.totalXP}
                    nextLevelTitle={newRankInfo.next?.title}
                    animateFromPercent={fromPercent}
                  />
                )}

                {gamProfile.currentStreak > 0 && (
                  <div className="mt-3 flex items-center justify-center">
                    <div
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full"
                      style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.25)" }}
                    >
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                      <span className="text-xs font-bold text-orange-300">{gamProfile.currentStreak} day streak</span>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Newly earned badges */}
          <AnimatePresence>
            {newBadges.length > 0 && (
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.8, type: "spring", stiffness: 200 }}
                className="rounded-2xl p-5 space-y-3"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
              >
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-black uppercase tracking-widest text-amber-400/80">
                    {newBadges.length === 1 ? "Badge Unlocked!" : "Badges Unlocked!"}
                  </span>
                </div>
                <div className="space-y-2">
                  {newBadges.map((badge, i) => (
                    <motion.div
                      key={badge.id}
                      initial={{ x: -20, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ delay: 0.85 + i * 0.1, type: "spring" }}
                      className="flex items-center gap-3 rounded-xl p-3"
                      style={{
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.07)",
                      }}
                    >
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                        style={{
                          background: badge.gradient,
                          boxShadow: `0 0 16px ${badge.glow}`,
                        }}
                      >
                        {badge.emoji}
                      </div>
                      <div>
                        <p className="text-sm font-black text-white">{badge.label}</p>
                        <p className="text-xs text-white/40">{badge.description}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Action buttons */}
          <motion.div
            initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.9 }}
            className="space-y-2.5 pt-1"
          >
            {/* Radar-only filter toggle — shown only for radar_plot sessions */}
            {session.mode === "radar_plot" && (
              <button
                onClick={() => setRadarOnlyFilter((v) => !v)}
                className="w-full flex items-center justify-between rounded-xl px-4 py-3 transition-all"
                style={{
                  background: radarOnlyFilter
                    ? "linear-gradient(135deg, rgba(6,182,212,0.18), rgba(6,182,212,0.08))"
                    : "rgba(255,255,255,0.04)",
                  border: radarOnlyFilter
                    ? "1px solid rgba(6,182,212,0.45)"
                    : "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <div className="flex items-center gap-2.5">
                  <Radar
                    className="w-4 h-4"
                    style={{ color: radarOnlyFilter ? "#22d3ee" : "rgba(255,255,255,0.35)" }}
                  />
                  <span
                    className="text-sm font-semibold"
                    style={{ color: radarOnlyFilter ? "#22d3ee" : "rgba(255,255,255,0.45)" }}
                  >
                    Scenarios Only
                  </span>
                </div>
                <div
                  className="w-10 h-5.5 rounded-full transition-all relative"
                  style={{
                    width: 40,
                    height: 22,
                    background: radarOnlyFilter ? "#06b6d4" : "rgba(255,255,255,0.1)",
                    boxShadow: radarOnlyFilter ? "0 0 10px rgba(6,182,212,0.5)" : "none",
                  }}
                >
                  <div
                    className="absolute top-0.5 rounded-full bg-white transition-all"
                    style={{
                      width: 18,
                      height: 18,
                      left: radarOnlyFilter ? 20 : 2,
                    }}
                  />
                </div>
              </button>
            )}

            {/* Primary CTA — Play Again or Upgrade prompt for Starter quick_drill */}
            {!hasFeatureAccessForUser(user, "full_study") && session.mode === "quick_drill" ? (
              <div
                className="w-full rounded-2xl p-4 space-y-3 text-center"
                style={{
                  background: "linear-gradient(135deg, rgba(245,158,11,0.12), rgba(239,68,68,0.08))",
                  border: "1px solid rgba(245,158,11,0.3)",
                }}
              >
                <p className="text-sm font-bold text-white">
                  🔓 Unlock unlimited practice
                </p>
                <p className="text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
                  That was your 5-question preview. Upgrade to Pro for unlimited sessions, all modes &amp; full OOW study.
                </p>
                <Button
                  onClick={() => navigate("/billing")}
                  className="w-full h-11 text-sm font-bold text-white border-0"
                  style={{
                    background: "linear-gradient(135deg, #f59e0b, #ef4444)",
                    boxShadow: "0 4px 20px rgba(239,68,68,0.35)",
                  }}
                >
                  Upgrade to Pro
                </Button>
              </div>
            ) : (
              <Button
                onClick={handlePlayAgain}
                className="w-full h-12 text-base font-bold gap-2 text-white border-0"
                style={{
                  background: "linear-gradient(135deg, #f59e0b, #ef4444)",
                  boxShadow: "0 4px 20px rgba(239,68,68,0.35)",
                }}
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </Button>
            )}

            {/* Secondary actions grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {!hasFeatureAccessForUser(user, "full_study") && session.mode === "quick_drill" ? (
                <Button
                  onClick={() => navigate("/billing")}
                  variant="outline"
                  className="gap-1.5 text-white/40 border-white/10 bg-white/5 hover:bg-white/10 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  Go Harder
                </Button>
              ) : (
                <Button
                  onClick={handleGoHarder}
                  variant="outline"
                  className="gap-1.5 text-white/70 border-white/10 bg-white/5 hover:bg-white/10"
                >
                  <ChevronRight className="w-4 h-4" />
                  Go Harder
                </Button>
              )}
              <Button
                onClick={() => navigate("/study/review")}
                variant="outline"
                className="gap-1.5 text-white/70 border-white/10 bg-white/5 hover:bg-white/10"
                disabled={session.incorrectCount === 0}
              >
                <BookOpen className="w-4 h-4" />
                Review Mistakes
              </Button>
            </div>

            <Button
              onClick={() => navigate("/study")}
              variant="outline"
              className="w-full gap-1.5 border hover:bg-cyan-500/10 hover:text-cyan-200/90"
              style={{
                background: "rgba(6,182,212,0.06)",
                borderColor: "rgba(6,182,212,0.22)",
                color: "rgba(165,243,252,0.72)",
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Study
            </Button>
          </motion.div>
        </div>
      </div>
    );
  }

  if (!session || !currentQuestion) {
    return (
      <div className="p-4 text-center pt-20" style={{ background: "#020a18", minHeight: "100dvh" }}>
        <p className="text-white/40">No question available</p>
        <Button variant="outline" onClick={() => navigate("/study")} className="mt-4">Back to Study</Button>
      </div>
    );
  }

  if (!hasFeatureAccessForUser(user, "full_study") && session.mode !== "quick_drill") {
    return <FeatureGate feature="full_study" />;
  }

  const isMockDeferred = session.mode === "mock_exam" && !session.sessionSettings.revealExplanationImmediately;

  return (
    <div className="min-h-dvh pb-24" style={{ background: "#020a18" }}>
      <div className="p-4 space-y-4">

        <SessionHeader
          mode={session.mode}
          topicLabel={topicLabel}
          currentIndex={session.currentIndex}
          totalQuestions={session.questionIds.length}
          combo={combo}
          sessionXP={sessionXPTotal}
          onBack={() => session.topicIds.length > 0 && session.mode === "topic" ? navigate(`/study/topic/${session.topicIds[0]}`) : navigate("/study")}
          onExit={() => session.topicIds.length > 0 && session.mode === "topic" ? navigate(`/study/topic/${session.topicIds[0]}`) : navigate("/study")}
          onGradient={true}
        />

        <SessionProgressBar
          currentIndex={session.currentIndex}
          totalQuestions={session.questionIds.length}
          correctCount={session.correctCount}
          incorrectCount={session.incorrectCount}
          mode={session.mode}
          onGradient={true}
        />

        {(phase === "question" || phase === "feedback") && (
          <div className="flex items-center justify-between -mt-1 mb-0">
            {/* Left: Prev button (always when not first question) */}
            {session.currentIndex > 0 ? (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                whileTap={{ scale: 0.93 }}
                onClick={goPrev}
                className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
                style={{
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "rgba(255,255,255,0.3)",
                }}
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Prev
              </motion.button>
            ) : (
              <div />
            )}

            {/* Right: Radar filter (radar + question only) + Skip (question only) */}
            <div className="flex items-center gap-2">
              {session.mode === "radar_plot" && phase === "question" && (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.4 }}
                  whileTap={{ scale: 0.93 }}
                  onClick={() => setRadarOnlyFilter((v) => !v)}
                  className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-all"
                  style={{
                    background: radarOnlyFilter
                      ? "rgba(6,182,212,0.15)"
                      : "rgba(255,255,255,0.05)",
                    border: radarOnlyFilter
                      ? "1px solid rgba(6,182,212,0.4)"
                      : "1px solid rgba(255,255,255,0.08)",
                    color: radarOnlyFilter ? "#22d3ee" : "rgba(255,255,255,0.3)",
                  }}
                >
                  <Radar className="w-3 h-3" />
                  Scenarios only
                </motion.button>
              )}
              {phase === "question" && (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                  whileTap={{ scale: 0.93 }}
                  onClick={handleSkip}
                  className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
                  style={{
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "rgba(255,255,255,0.3)",
                  }}
                >
                  Skip <ChevronsRight className="w-3.5 h-3.5" />
                </motion.button>
              )}
            </div>
          </div>
        )}

        <div ref={questionRef}>
          <QuestionRenderer
            key={currentQuestion.id}
            question={currentQuestion}
            disabled={phase === "feedback"}
            onSubmit={handleSubmit}
            onOralSubmit={handleOralSubmit}
            onGradient={true}
          />
        </div>

        {phase === "feedback" && currentAnswer && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            className="space-y-3"
          >
            <QuestionFeedback
              question={currentQuestion}
              answer={currentAnswer}
              deferred={isMockDeferred}
              xpEarned={lastXPEarned}
              combo={combo}
            />
            <ReviewActionBar
              isSavedForReview={isSaved}
              isLastQuestion={isLastQuestion}
              onToggleSaveForReview={handleToggleSave}
              onPracticeSimilar={handlePracticeSimilar}
              onContinue={handleContinue}
            />
          </motion.div>
        )}

        <SessionXPToast xp={flashVisible ? null : xpToast} triggerId={xpTriggerId} />
      </div>

      <CorrectFlash
        visible={flashVisible}
        isCorrect={flashCorrect}
        onDismiss={handleFlashDismiss}
        xpEarned={lastXPEarned}
        combo={combo}
        avatar={hasAvatar ? avatar : null}
      />
    </div>
  );
}
