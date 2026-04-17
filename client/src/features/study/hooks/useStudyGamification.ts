import { useState, useEffect, useCallback } from "react";
import {
  getGamificationProfile,
  recordCorrectAnswer,
  recordIncorrectAnswer,
  recordSessionComplete as recordSessionCompleteService,
  checkAndCompleteDailyMission,
  getDailyMission,
  getLevelInfo,
  getXPForNextLevel,
} from "../services/studyGamificationService";
import { syncStudyDataToServer } from "../services/studySyncService";
import type { GamificationProfile, DailyMission, LevelThreshold } from "../types/study";

export interface UseStudyGamificationResult {
  profile: GamificationProfile | null;
  dailyMission: DailyMission | null;
  levelInfo: { current: LevelThreshold; next: LevelThreshold | undefined } | null;
  xpProgress: { xpInLevel: number; xpNeeded: number } | null;
  isLoading: boolean;
  awardCorrect: (comboCount: number) => Promise<number>;
  awardIncorrect: () => Promise<void>;
  recordSessionComplete: (correct: number, total: number, isBossChallenge?: boolean) => Promise<number>;
  refresh: () => void;
}

export function useStudyGamification(): UseStudyGamificationResult {
  const [profile, setProfile] = useState<GamificationProfile | null>(null);
  const [dailyMission, setDailyMission] = useState<DailyMission | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      try {
        const p = await getGamificationProfile();
        if (cancelled) return;
        setProfile(p);
        setDailyMission(getDailyMission(p));
      } catch (err) {
        console.error("Failed to load gamification profile:", err);
      }
      if (!cancelled) setIsLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  const awardCorrect = useCallback(async (comboCount: number): Promise<number> => {
    const { profile: updated, xpEarned } = await recordCorrectAnswer(comboCount);
    setProfile(updated);
    setDailyMission(getDailyMission(updated));
    const missionResult = await checkAndCompleteDailyMission();
    if (missionResult.completed) {
      setProfile(missionResult.profile);
      setDailyMission(getDailyMission(missionResult.profile));
      return xpEarned + missionResult.xpEarned;
    }
    return xpEarned;
  }, []);

  const awardIncorrect = useCallback(async () => {
    const updated = await recordIncorrectAnswer();
    setProfile(updated);
    setDailyMission(getDailyMission(updated));
    const missionResult = await checkAndCompleteDailyMission();
    if (missionResult.completed) {
      setProfile(missionResult.profile);
      setDailyMission(getDailyMission(missionResult.profile));
    }
  }, []);

  const recordSessionCompleteFn = useCallback(async (correct: number, total: number, isBossChallenge = false): Promise<number> => {
    const { profile: updated, xpEarned } = await recordSessionCompleteService(correct, total, isBossChallenge);
    setProfile(updated);
    setDailyMission(getDailyMission(updated));
    syncStudyDataToServer().catch(() => {});
    return xpEarned;
  }, []);

  const levelInfo = profile ? getLevelInfo(profile.currentLevel) : null;
  const xpProgress = profile ? getXPForNextLevel(profile.totalXP, profile.currentLevel) : null;

  return {
    profile,
    dailyMission,
    levelInfo,
    xpProgress,
    isLoading,
    awardCorrect,
    awardIncorrect,
    recordSessionComplete: recordSessionCompleteFn,
    refresh,
  };
}
