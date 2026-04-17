import { studyDb } from "../storage/studyDb";
import type { GamificationProfile, DailyMission } from "../types/study";
import { LEVEL_THRESHOLDS } from "../types/study";

const PROFILE_KEY = "gamification_profile";

function getToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultProfile(): GamificationProfile {
  return {
    totalXP: 0,
    currentLevel: 1,
    currentStreak: 0,
    bestStreak: 0,
    lastStudyDate: null,
    dailyGoalCompleted: false,
    dailyGoalDate: null,
    dailyQuestionsAnswered: 0,
    dailyMissionsCompleted: 0,
    totalSessionsCompleted: 0,
    totalCorrectAnswers: 0,
  };
}

export async function getGamificationProfile(): Promise<GamificationProfile> {
  const meta = await studyDb.contentMeta.get(PROFILE_KEY);
  if (!meta) return defaultProfile();
  try {
    const profile: GamificationProfile = JSON.parse(meta.value);
    const today = getToday();
    if (profile.dailyGoalDate !== today) {
      profile.dailyGoalCompleted = false;
      profile.dailyGoalDate = today;
      profile.dailyQuestionsAnswered = 0;
    }
    return profile;
  } catch {
    return defaultProfile();
  }
}

async function saveProfile(profile: GamificationProfile): Promise<void> {
  await studyDb.contentMeta.put({
    key: PROFILE_KEY,
    value: JSON.stringify(profile),
    updatedAt: new Date().toISOString(),
  });
}

export function computeLevel(xp: number): number {
  let level = 1;
  for (const t of LEVEL_THRESHOLDS) {
    if (xp >= t.xpRequired) {
      level = t.level;
    } else {
      break;
    }
  }
  return level;
}

export function getLevelInfo(level: number) {
  const current = LEVEL_THRESHOLDS.find((t) => t.level === level) || LEVEL_THRESHOLDS[0];
  const next = LEVEL_THRESHOLDS.find((t) => t.level === level + 1);
  return { current, next };
}

export function getXPForNextLevel(totalXP: number, level: number): { xpInLevel: number; xpNeeded: number } {
  const { current, next } = getLevelInfo(level);
  if (!next) return { xpInLevel: totalXP - current.xpRequired, xpNeeded: 1 };
  return {
    xpInLevel: totalXP - current.xpRequired,
    xpNeeded: next.xpRequired - current.xpRequired,
  };
}

function updateStreak(profile: GamificationProfile): void {
  const today = getToday();
  if (profile.lastStudyDate === today) return;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  if (profile.lastStudyDate === yesterdayStr) {
    profile.currentStreak += 1;
  } else {
    profile.currentStreak = 1;
  }

  if (profile.currentStreak > profile.bestStreak) {
    profile.bestStreak = profile.currentStreak;
  }

  profile.lastStudyDate = today;
}

export async function awardXP(amount: number): Promise<GamificationProfile> {
  const profile = await getGamificationProfile();
  profile.totalXP += amount;
  profile.currentLevel = computeLevel(profile.totalXP);
  await saveProfile(profile);
  return profile;
}

export async function recordCorrectAnswer(comboCount: number): Promise<{ profile: GamificationProfile; xpEarned: number }> {
  const profile = await getGamificationProfile();
  updateStreak(profile);

  let xpEarned = 10;
  if (comboCount >= 3) {
    xpEarned += 5;
  }

  profile.totalXP += xpEarned;
  profile.currentLevel = computeLevel(profile.totalXP);
  profile.totalCorrectAnswers += 1;
  profile.dailyQuestionsAnswered += 1;

  await saveProfile(profile);
  return { profile, xpEarned };
}

export async function recordIncorrectAnswer(): Promise<GamificationProfile> {
  const profile = await getGamificationProfile();
  updateStreak(profile);
  profile.dailyQuestionsAnswered += 1;
  await saveProfile(profile);
  return profile;
}

export async function recordSessionComplete(
  correctCount: number,
  totalCount: number,
  isBossChallenge = false
): Promise<{ profile: GamificationProfile; xpEarned: number }> {
  const profile = await getGamificationProfile();
  updateStreak(profile);

  let xpEarned = 25;
  if (isBossChallenge) xpEarned += 50;

  profile.totalXP += xpEarned;
  profile.totalSessionsCompleted += 1;
  profile.currentLevel = computeLevel(profile.totalXP);

  await saveProfile(profile);
  return { profile, xpEarned };
}

export async function checkAndCompleteDailyMission(): Promise<{ completed: boolean; xpEarned: number; profile: GamificationProfile }> {
  const profile = await getGamificationProfile();
  const mission = getDailyMission(profile);

  if (mission.completed || profile.dailyGoalCompleted) {
    return { completed: false, xpEarned: 0, profile };
  }

  if (mission.current >= mission.target) {
    profile.dailyGoalCompleted = true;
    profile.dailyMissionsCompleted += 1;
    const xpEarned = mission.xpReward;
    profile.totalXP += xpEarned;
    profile.currentLevel = computeLevel(profile.totalXP);
    await saveProfile(profile);
    return { completed: true, xpEarned, profile };
  }

  return { completed: false, xpEarned: 0, profile };
}

export function getDailyMission(profile: GamificationProfile): DailyMission {
  const today = getToday();
  const seed = today.split("-").join("");
  const missionIndex = parseInt(seed) % 4;

  const missions: Omit<DailyMission, "current" | "completed">[] = [
    { id: "answer_10", title: "Answer 10 questions", target: 10, xpReward: 50 },
    { id: "answer_5", title: "Answer 5 questions", target: 5, xpReward: 30 },
    { id: "answer_15", title: "Answer 15 questions", target: 15, xpReward: 75 },
    { id: "answer_20", title: "Answer 20 questions", target: 20, xpReward: 100 },
  ];

  const base = missions[missionIndex];
  return {
    ...base,
    current: Math.min(profile.dailyQuestionsAnswered, base.target),
    completed: profile.dailyGoalCompleted,
  };
}

export function getAccuracyMedal(scorePercent: number): "gold" | "silver" | "bronze" | null {
  if (scorePercent >= 95) return "gold";
  if (scorePercent >= 80) return "silver";
  if (scorePercent >= 60) return "bronze";
  return null;
}

export function getMasteryRank(masteryPercent: number): { rank: string; color: string } {
  if (masteryPercent >= 90) return { rank: "Expert", color: "text-yellow-500" };
  if (masteryPercent >= 70) return { rank: "Proficient", color: "text-blue-500" };
  if (masteryPercent >= 40) return { rank: "Competent", color: "text-green-500" };
  return { rank: "Novice", color: "text-muted-foreground" };
}

export interface TopicTier {
  label: "Mastered" | "Gold" | "Silver" | "Bronze" | "Recruit";
  color: string;
  bg: string;
  border: string;
  emoji: string;
  nextLabel: string;
  nextPercent: number;
}

export function getTopicTier(masteryPercent: number): TopicTier {
  if (masteryPercent >= 100) {
    return { label: "Mastered", color: "#f59e0b", bg: "rgba(245,158,11,0.18)", border: "rgba(245,158,11,0.45)", emoji: "🏆", nextLabel: "", nextPercent: 100 };
  }
  if (masteryPercent >= 75) {
    return { label: "Gold", color: "#f59e0b", bg: "rgba(245,158,11,0.15)", border: "rgba(245,158,11,0.35)", emoji: "🥇", nextLabel: "Mastered", nextPercent: 100 };
  }
  if (masteryPercent >= 50) {
    return { label: "Silver", color: "#94a3b8", bg: "rgba(148,163,184,0.15)", border: "rgba(148,163,184,0.3)", emoji: "🥈", nextLabel: "Gold", nextPercent: 75 };
  }
  if (masteryPercent >= 25) {
    return { label: "Bronze", color: "#cd7f32", bg: "rgba(205,127,50,0.15)", border: "rgba(205,127,50,0.35)", emoji: "🥉", nextLabel: "Silver", nextPercent: 50 };
  }
  return { label: "Recruit", color: "#64748b", bg: "rgba(100,116,139,0.1)", border: "rgba(100,116,139,0.2)", emoji: "⚓", nextLabel: "Bronze", nextPercent: 25 };
}
