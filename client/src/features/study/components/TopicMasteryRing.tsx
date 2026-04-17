interface TopicMasteryRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
}

function getRingColor(percent: number): string {
  if (percent >= 90) return "#eab308";
  if (percent >= 60) return "#3b82f6";
  if (percent >= 30) return "#22c55e";
  return "#94a3b8";
}

function getRingBgColor(percent: number): string {
  if (percent >= 90) return "rgba(234, 179, 8, 0.15)";
  if (percent >= 60) return "rgba(59, 130, 246, 0.15)";
  if (percent >= 30) return "rgba(34, 197, 94, 0.15)";
  return "rgba(148, 163, 184, 0.15)";
}

export function TopicMasteryRing({ percent, size = 80, strokeWidth = 6 }: TopicMasteryRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percent / 100) * circumference;
  const color = getRingColor(percent);
  const bgColor = getRingBgColor(percent);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={bgColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span
        className="absolute text-sm font-bold tabular-nums"
        style={{ color }}
      >
        {percent}%
      </span>
    </div>
  );
}
