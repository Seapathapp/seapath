interface SessionProgressBarProps {
  currentIndex?: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  mode?: string;
  onGradient?: boolean;
}

export function SessionProgressBar({
  totalQuestions, correctCount, incorrectCount,
}: SessionProgressBarProps) {
  const answeredCount = correctCount + incorrectCount;
  const progressPercent = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  return (
    <div className="px-1 space-y-1.5">
      {/* Count pill + stats */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {correctCount > 0 && (
            <span className="text-[10px] font-bold text-green-400 tabular-nums">
              ✓ {correctCount}
            </span>
          )}
          {incorrectCount > 0 && (
            <span className="text-[10px] font-bold text-red-400 tabular-nums">
              ✗ {incorrectCount}
            </span>
          )}
        </div>
        <div
          className="rounded-full px-2 py-0.5"
          style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.1)" }}
        >
          <span className="text-[10px] font-bold text-white/70 tabular-nums">
            {answeredCount}/{totalQuestions}
          </span>
        </div>
      </div>

      {/* Progress bar with gradient + glow */}
      <div
        className="relative h-2.5 rounded-full overflow-hidden"
        style={{ background: "rgba(255,255,255,0.08)" }}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${progressPercent}%`,
            background: "linear-gradient(90deg, #1d4ed8, #3b82f6, #06b6d4)",
            boxShadow: progressPercent > 0 ? "0 0 8px rgba(59,130,246,0.6), 0 0 16px rgba(6,182,212,0.3)" : "none",
          }}
        />
      </div>
    </div>
  );
}
