import { getGamificationProfile } from "./studyGamificationService";

export async function syncStudyDataToServer(): Promise<void> {
  try {
    const profile = await getGamificationProfile();
    await fetch("/api/study/sync-xp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        totalXp: profile.totalXP,
        currentStreak: profile.currentStreak,
      }),
      credentials: "include",
    });
  } catch {
  }
}

export async function syncStudyDataFromServer(): Promise<void> {
}

export async function checkSyncStatus(): Promise<{ needsSync: boolean; lastSyncedAt: string | null }> {
  return { needsSync: false, lastSyncedAt: null };
}
