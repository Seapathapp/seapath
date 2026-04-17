import { studyDb } from "../storage/studyDb";
import type { GamificationProfile, StudySession } from "../types/study";

const BADGES_KEY = "study_badges_earned";

export interface StudyBadge {
  id: string;
  label: string;
  description: string;
  emoji: string;
  gradient: string;
  glow: string;
}

export const STUDY_BADGE_DEFS: StudyBadge[] = [
  {
    id: "first_session",
    label: "First Session Complete",
    description: "Completed your first study session",
    emoji: "⚓",
    gradient: "linear-gradient(135deg, #1d4ed8, #0891b2)",
    glow: "rgba(29,78,216,0.5)",
  },
  {
    id: "streak_3",
    label: "3-Day Streak",
    description: "Studied 3 days in a row",
    emoji: "🔥",
    gradient: "linear-gradient(135deg, #ef4444, #f97316)",
    glow: "rgba(239,68,68,0.5)",
  },
  {
    id: "no_miss",
    label: "No-Miss Round",
    description: "Zero mistakes in a session of 5+ questions",
    emoji: "🎯",
    gradient: "linear-gradient(135deg, #16a34a, #15803d)",
    glow: "rgba(22,163,74,0.5)",
  },
  {
    id: "weak_spot",
    label: "Weak Spot Cleared",
    description: "Scored 80%+ accuracy in a topic or mistake session",
    emoji: "🛡️",
    gradient: "linear-gradient(135deg, #d97706, #b45309)",
    glow: "rgba(245,158,11,0.5)",
  },
  {
    id: "oral_arena",
    label: "Oral Arena First Clear",
    description: "Completed your first Oral Arena session",
    emoji: "🎙️",
    gradient: "linear-gradient(135deg, #0ea5e9, #1d4ed8)",
    glow: "rgba(14,165,233,0.5)",
  },
];

async function getEarnedBadgeIds(): Promise<string[]> {
  const meta = await studyDb.contentMeta.get(BADGES_KEY);
  if (!meta) return [];
  try {
    return JSON.parse(meta.value) as string[];
  } catch {
    return [];
  }
}

async function awardBadge(badgeId: string): Promise<void> {
  const existing = await getEarnedBadgeIds();
  if (existing.includes(badgeId)) return;
  const updated = [...existing, badgeId];
  await studyDb.contentMeta.put({
    key: BADGES_KEY,
    value: JSON.stringify(updated),
    updatedAt: new Date().toISOString(),
  });
}

export async function getAllEarnedBadges(): Promise<StudyBadge[]> {
  const ids = await getEarnedBadgeIds();
  return STUDY_BADGE_DEFS.filter((b) => ids.includes(b.id));
}

interface BadgeCheckParams {
  profile: GamificationProfile;
  session: StudySession;
}

export async function checkAndAwardBadges(params: BadgeCheckParams): Promise<StudyBadge[]> {
  const { profile, session } = params;
  const total = session.correctCount + session.incorrectCount;
  const accuracy = total > 0 ? session.correctCount / total : 0;
  const earnedIds = await getEarnedBadgeIds();
  const newlyEarned: StudyBadge[] = [];

  const isWeakSpotMode = session.mode === "topic" || session.mode === "mistakes";
  const candidates: { id: string; condition: boolean }[] = [
    { id: "first_session", condition: profile.totalSessionsCompleted >= 1 },
    { id: "streak_3", condition: profile.currentStreak >= 3 },
    { id: "no_miss", condition: session.incorrectCount === 0 && total >= 5 },
    { id: "weak_spot", condition: isWeakSpotMode && accuracy >= 0.8 && total >= 5 },
    { id: "oral_arena", condition: session.mode === "oral" },
  ];

  for (const candidate of candidates) {
    if (candidate.condition && !earnedIds.includes(candidate.id)) {
      await awardBadge(candidate.id);
      const def = STUDY_BADGE_DEFS.find((b) => b.id === candidate.id);
      if (def) newlyEarned.push(def);
    }
  }

  return newlyEarned;
}
