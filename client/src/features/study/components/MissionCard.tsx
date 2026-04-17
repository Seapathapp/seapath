import { motion } from "framer-motion";
import { CheckCircle2, Target } from "lucide-react";
import type { DailyMission } from "../types/study";

interface MissionCardProps {
  mission: DailyMission;
}

export function MissionCard({ mission }: MissionCardProps) {
  const percent = Math.min(100, Math.round((mission.current / mission.target) * 100));

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        background: mission.completed
          ? "linear-gradient(135deg, rgba(16,185,129,0.14), rgba(5,150,105,0.08))"
          : "rgba(255,255,255,0.055)",
        border: mission.completed
          ? "1px solid rgba(52,211,153,0.28)"
          : "1px solid rgba(255,255,255,0.07)",
      }}
    >
      <div className="px-4 py-3 flex items-center gap-3">
        {/* Icon */}
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{
            background: mission.completed
              ? "rgba(52,211,153,0.18)"
              : "rgba(245,158,11,0.14)",
          }}
        >
          {mission.completed ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : (
            <Target className="w-4 h-4 text-amber-400" />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Label row */}
          <div className="flex items-center justify-between mb-1">
            <span
              className="text-[9px] font-black uppercase tracking-[0.18em]"
              style={{ color: mission.completed ? "rgba(52,211,153,0.7)" : "rgba(245,158,11,0.7)" }}
            >
              Daily Mission
            </span>
            <span className="text-[9px] font-bold tabular-nums" style={{ color: "rgba(255,255,255,0.35)" }}>
              {mission.current}/{mission.target}
            </span>
          </div>

          {/* Mission title */}
          <p
            className="text-[12px] font-semibold leading-tight"
            style={{
              color: mission.completed ? "rgba(52,211,153,0.85)" : "rgba(255,255,255,0.9)",
              textDecoration: mission.completed ? "line-through" : "none",
            }}
          >
            {mission.title}
          </p>

          {/* Progress bar */}
          {!mission.completed && (
            <div
              className="mt-2 h-1.5 rounded-full overflow-hidden"
              style={{ background: "rgba(255,255,255,0.07)" }}
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${percent}%` }}
                transition={{ duration: 0.9, ease: "easeOut" }}
                className="h-full rounded-full relative overflow-hidden"
                style={{ background: "linear-gradient(90deg, #f59e0b, #f97316)" }}
              >
                <motion.div
                  className="absolute inset-0"
                  style={{
                    background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.32) 50%, transparent 100%)",
                  }}
                  animate={{ x: ["-100%", "200%"] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
                />
              </motion.div>
            </div>
          )}
        </div>

        {/* XP reward */}
        <div
          className="shrink-0 flex flex-col items-end"
          style={{ color: mission.completed ? "#34d399" : "#f59e0b" }}
        >
          <span className="text-[13px] font-black tabular-nums leading-none">+{mission.xpReward}</span>
          <span className="text-[9px] font-black uppercase tracking-wider opacity-60">XP</span>
        </div>
      </div>
    </div>
  );
}
