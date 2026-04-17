import { useState, useEffect, useCallback } from "react";
import { getAvatarConfig, saveAvatarConfig } from "../services/studyAvatarService";
import type { AvatarConfig } from "../types/study";

export interface UseStudyAvatarResult {
  avatar: AvatarConfig | null;
  hasAvatar: boolean;
  isLoading: boolean;
  save: (config: AvatarConfig) => Promise<void>;
  refresh: () => void;
}

export function useStudyAvatar(): UseStudyAvatarResult {
  const [avatar, setAvatar] = useState<AvatarConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setIsLoading(true);
      try {
        const config = await getAvatarConfig();
        if (!cancelled) setAvatar(config);
      } catch (err) {
        console.warn("[useStudyAvatar] Failed to load avatar config:", err);
      }
      if (!cancelled) setIsLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  const save = useCallback(async (config: AvatarConfig) => {
    await saveAvatarConfig(config);
    setAvatar(config);
  }, []);

  return {
    avatar,
    hasAvatar: avatar !== null,
    isLoading,
    save,
    refresh,
  };
}
