import { motion } from "framer-motion";

interface XPProgressBarProps {
  xpInLevel: number;
  xpNeeded: number;
  levelTitle: string;
  totalXP: number;
  nextLevelTitle?: string;
  animateFromPercent?: number;
}

export function XPProgressBar({
  xpInLevel,
  xpNeeded,
  levelTitle,
  totalXP,
  nextLevelTitle,
  animateFromPercent,
}: XPProgressBarProps) {
  const percent = Math.min(100, Math.round((xpInLevel / xpNeeded) * 100));
  const fromPercent = animateFromPercent ?? 0;

  return (
    <div className="w-full space-y-1.5">
      {/* Labels */}
      <div className="flex items-center justify-between">
        <span
          className="text-[11px] font-black uppercase tracking-widest"
          style={{ color: "rgba(245,158,11,0.8)" }}
        >
          {levelTitle}
        </span>
        <span className="text-[11px] font-bold tabular-nums" style={{ color: "rgba(255,255,255,0.45)" }}>
          {totalXP.toLocaleString()} XP
        </span>
      </div>

      {/* Bar track */}
      <div
        className="relative h-2 rounded-full overflow-hidden"
        style={{ background: "rgba(255,255,255,0.07)" }}
      >
        {/* Glow layer behind bar */}
        <motion.div
          initial={{ width: `${fromPercent}%` }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 1.2, ease: "easeOut", delay: animateFromPercent !== undefined ? 0.3 : 0 }}
          className="absolute inset-y-0 left-0 rounded-full"
          style={{
            background: "linear-gradient(90deg, rgba(245,158,11,0.45), rgba(239,68,68,0.25))",
            filter: "blur(4px)",
            top: "-2px",
            height: "calc(100% + 4px)",
          }}
        />
        {/* Main fill */}
        <motion.div
          initial={{ width: `${fromPercent}%` }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 1.2, ease: "easeOut", delay: animateFromPercent !== undefined ? 0.3 : 0 }}
          className="absolute inset-y-0 left-0 rounded-full overflow-hidden"
          style={{ background: "linear-gradient(90deg, #f59e0b, #f97316)" }}
        >
          {/* Shimmer */}
          <motion.div
            className="absolute inset-0"
            style={{
              background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.38) 50%, transparent 100%)",
            }}
            animate={{ x: ["-100%", "200%"] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut", repeatDelay: 1.5 }}
          />
        </motion.div>
      </div>

      {/* Footer: dots + label */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="w-1 h-1 rounded-full transition-all duration-500"
              style={{
                background: (i / 5) * 100 < percent ? "#f59e0b" : "rgba(255,255,255,0.12)",
                transform: (i / 5) * 100 < percent ? "scale(1.2)" : "scale(1)",
              }}
            />
          ))}
        </div>
        <span className="text-[9px] tabular-nums" style={{ color: "rgba(255,255,255,0.3)" }}>
          {xpInLevel} / {xpNeeded}{nextLevelTitle ? ` → ${nextLevelTitle}` : ""}
        </span>
      </div>
    </div>
  );
}
