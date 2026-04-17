import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Flame, Play, ArrowRight, Zap, Pencil, Star, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { XPProgressBar } from "./XPProgressBar";
import { MissionCard } from "./MissionCard";
import { AvatarPreview } from "./AvatarPreview";
import type { GamificationProfile, DailyMission, LevelThreshold, AvatarConfig } from "../types/study";

interface StudyHeroPanelProps {
  profile: GamificationProfile;
  dailyMission: DailyMission | null;
  levelInfo: { current: LevelThreshold; next: LevelThreshold | undefined };
  xpProgress: { xpInLevel: number; xpNeeded: number };
  hasActiveSession: boolean;
  onPlay: () => void;
  onResume: () => void;
  resumeLocked?: boolean;
  avatar: AvatarConfig | null;
  hasAvatar: boolean;
  avatarIsLoading: boolean;
  onEditAvatar: () => void;
}

const LAUNCH_LINES = [
  "Ready? Let's go!",
  "Full steam ahead!",
  "Set sail, captain!",
  "Anchors aweigh!",
];

export function StudyHeroPanel({
  profile,
  dailyMission,
  levelInfo,
  xpProgress,
  hasActiveSession,
  onPlay,
  onResume,
  resumeLocked = false,
  avatar,
  hasAvatar,
  avatarIsLoading,
  onEditAvatar,
}: StudyHeroPanelProps) {
  const rankTitle = levelInfo.current.title;
  const nextRankTitle = levelInfo.next?.title;

  const [showLaunch, setShowLaunch] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchLine] = useState(() => LAUNCH_LINES[Math.floor(Math.random() * LAUNCH_LINES.length)]);

  const handlePlayClick = useCallback(() => {
    if (isLaunching) return;
    if (hasAvatar && avatar) {
      setIsLaunching(true);
      setShowLaunch(true);
      setTimeout(() => {
        setShowLaunch(false);
        setIsLaunching(false);
        onPlay();
      }, 1100);
    } else {
      onPlay();
    }
  }, [hasAvatar, avatar, isLaunching, onPlay]);

  return (
    <>
      {/* Session-launch avatar moment */}
      <AnimatePresence>
        {showLaunch && avatar && (
          <motion.div
            className="fixed inset-0 z-[60] flex flex-col items-center justify-center pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {/* Scrim */}
            <div className="absolute inset-0 bg-black/70" />
            {/* Content */}
            <motion.div
              className="relative z-10 flex flex-col items-center gap-4"
              initial={{ scale: 0.75, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.85, y: -10 }}
              transition={{ type: "spring", bounce: 0.4, duration: 0.5 }}
            >
              <AvatarPreview config={avatar} size={160} />
              <motion.div
                className="text-center"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.18 }}
              >
                <p
                  className="text-2xl font-black tracking-tight"
                  style={{
                    background: "linear-gradient(90deg, #ffffff 0%, #60a5fa 100%)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  {launchLine}
                </p>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className="relative rounded-3xl overflow-hidden"
        style={{
          background: "linear-gradient(160deg, #081530 0%, #0e2040 45%, #0b1c38 100%)",
          boxShadow: "0 12px 48px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.07), inset 0 -1px 0 rgba(0,0,0,0.3)",
          border: "1px solid rgba(59,130,246,0.12)",
        }}
      >
        {/* Background glows */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div
            className="absolute top-0 right-0 w-56 h-56 rounded-full"
            style={{
              background: "radial-gradient(circle, rgba(245,158,11,0.14) 0%, transparent 65%)",
              transform: "translate(30%, -30%)",
            }}
          />
          <div
            className="absolute bottom-0 left-0 w-48 h-48 rounded-full"
            style={{
              background: "radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 65%)",
              transform: "translate(-30%, 30%)",
            }}
          />
          <div
            className="absolute top-1/2 left-1/2 w-full h-px"
            style={{
              background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.04), transparent)",
              transform: "translateY(-50%)",
            }}
          />
        </div>

        <div className="relative z-10 p-6 space-y-5">

          {/* Top row: avatar + identity + edit */}
          <div className="flex items-start gap-4">
            {/* Avatar slot */}
            {!avatarIsLoading && (
              <button
                onClick={onEditAvatar}
                className="relative shrink-0 group"
                aria-label="Edit avatar"
              >
                {hasAvatar && avatar ? (
                  <motion.div
                    animate={{ y: [0, -10, 0] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                  >
                    <AvatarPreview config={avatar} size={100} />
                  </motion.div>
                ) : (
                  <div
                    className="w-[96px] h-[131px] rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all"
                    style={{
                      border: "1.5px dashed rgba(245,158,11,0.45)",
                      background: "rgba(245,158,11,0.04)",
                    }}
                  >
                    <span className="text-2xl text-amber-400/40">+</span>
                    <span className="text-[8px] font-black uppercase tracking-wider text-amber-400/40">Create</span>
                  </div>
                )}
                <div
                  className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                  style={{ background: "linear-gradient(135deg, #f59e0b, #ef4444)" }}
                >
                  <Pencil className="w-3 h-3 text-white" />
                </div>
              </button>
            )}

            {/* Identity column */}
            <div className="flex-1 min-w-0 pt-1">
              {/* Rank chip */}
              <div className="mb-3">
                <div
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5"
                  style={{
                    background: "linear-gradient(135deg, rgba(59,130,246,0.22), rgba(6,182,212,0.14))",
                    border: "1px solid rgba(59,130,246,0.38)",
                    boxShadow: "0 0 14px rgba(59,130,246,0.18)",
                  }}
                >
                  <Star className="w-3 h-3 text-blue-300" fill="currentColor" />
                  <span className="text-[11px] font-black text-blue-100 uppercase tracking-wider">
                    {rankTitle}
                  </span>
                  <span
                    className="text-[10px] font-bold tabular-nums ml-0.5"
                    style={{ color: "rgba(147,197,253,0.55)" }}
                  >
                    Lv {profile.currentLevel}
                  </span>
                </div>
              </div>

              {/* Stats row */}
              <div className="flex items-center gap-2">
                <div
                  className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5"
                  style={{
                    background: "rgba(80,40,10,0.45)",
                    border: "1px solid rgba(180,110,50,0.25)",
                  }}
                >
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-[11px] font-bold tabular-nums" style={{ color: "rgba(255,200,140,0.9)" }}>
                    {profile.currentStreak}d
                  </span>
                </div>
                <div
                  className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5"
                  style={{
                    background: "rgba(20,50,100,0.5)",
                    border: "1px solid rgba(59,130,246,0.22)",
                  }}
                >
                  <Zap className="w-3 h-3 text-blue-300" />
                  <span className="text-[11px] font-bold text-white/75 tabular-nums">
                    {profile.totalXP.toLocaleString()} XP
                  </span>
                </div>
              </div>
            </div>

            {/* Edit icon top-right */}
            {hasAvatar && (
              <button
                onClick={onEditAvatar}
                className="text-white/20 hover:text-white/55 transition-colors mt-0.5 p-1 rounded-lg hover:bg-white/05"
                aria-label="Edit avatar"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Divider */}
          <div style={{ height: "1px", background: "rgba(255,255,255,0.06)" }} />

          {/* XP progress */}
          <XPProgressBar
            xpInLevel={xpProgress.xpInLevel}
            xpNeeded={xpProgress.xpNeeded}
            levelTitle={rankTitle}
            totalXP={profile.totalXP}
            nextLevelTitle={nextRankTitle}
          />

          {/* Mission */}
          {dailyMission && <MissionCard mission={dailyMission} />}

          {/* Play CTA */}
          <motion.div whileTap={{ scale: 0.975 }}>
            <Button
              onClick={handlePlayClick}
              className="w-full text-[15px] font-black gap-2.5 border-0 text-white relative rounded-2xl tracking-wide"
              style={{
                height: 52,
                background: "linear-gradient(135deg, #1a48d0, #0781a8)",
                boxShadow: "0 6px 28px rgba(26,72,208,0.45), inset 0 1px 0 rgba(255,255,255,0.12)",
              }}
            >
              <Play className="w-5 h-5" fill="currentColor" />
              Quick Start
            </Button>
          </motion.div>

          {/* Resume Training — only when an active session exists */}
          {hasActiveSession && (
            <motion.div whileTap={{ scale: 0.975 }}>
              {resumeLocked ? (
                <button
                  onClick={onResume}
                  className="w-full flex items-center justify-center gap-1.5 text-[13px] font-bold tracking-wide rounded-xl"
                  style={{
                    height: 38,
                    background: "rgba(110,231,183,0.04)",
                    border: "1px solid rgba(110,231,183,0.14)",
                    color: "rgba(255,255,255,0.35)",
                  }}
                >
                  <Lock className="w-3.5 h-3.5" />
                  Resume Training
                </button>
              ) : (
                <button
                  onClick={onResume}
                  className="w-full flex items-center justify-center gap-1.5 text-[13px] font-bold tracking-wide rounded-xl text-white"
                  style={{
                    height: 38,
                    background: "rgba(110,231,183,0.07)",
                    border: "1px solid rgba(110,231,183,0.28)",
                  }}
                >
                  <ArrowRight className="w-4 h-4" style={{ color: "#6ee7b7" }} />
                  Resume Training
                </button>
              )}
            </motion.div>
          )}

          {/* Avatar creation prompt */}
          {!avatarIsLoading && !hasAvatar && (
            <button
              onClick={onEditAvatar}
              className="w-full text-center text-xs font-medium transition-colors py-1"
              style={{ color: "rgba(245,158,11,0.45)" }}
            >
              + Create your crew identity
            </button>
          )}
        </div>
      </div>
    </>
  );
}
