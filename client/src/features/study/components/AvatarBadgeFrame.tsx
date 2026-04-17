import { AvatarPreview } from "./AvatarPreview";
import type { AvatarConfig, FrameStyle } from "../types/study";

const FRAME_GRADIENTS: Record<FrameStyle, string> = {
  default: "linear-gradient(135deg, #1d4ed8, #0891b2)",
  gold: "linear-gradient(135deg, #f59e0b, #d97706)",
  fire: "linear-gradient(135deg, #ef4444, #f97316)",
  ocean: "linear-gradient(135deg, #0ea5e9, #06b6d4)",
  anchor: "linear-gradient(135deg, #64748b, #94a3b8)",
};

const FRAME_GLOW: Record<FrameStyle, string> = {
  default: "rgba(29,78,216,0.5)",
  gold: "rgba(245,158,11,0.55)",
  fire: "rgba(239,68,68,0.55)",
  ocean: "rgba(14,165,233,0.5)",
  anchor: "rgba(148,163,184,0.4)",
};

interface AvatarBadgeFrameProps {
  config: AvatarConfig;
  size?: "sm" | "md" | "lg";
  glowing?: boolean;
}

const SIZE_MAP = {
  sm: { outer: 40, inner: 34, avatar: 30, border: 3 },
  md: { outer: 72, inner: 64, avatar: 56, border: 4 },
  lg: { outer: 96, inner: 86, avatar: 76, border: 5 },
};

function AnchorOverlay({ size }: { size: number }) {
  const s = size / 40;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none" }}
    >
      <path
        d="M 20 2 L 23 6 L 20 4 L 17 6 Z"
        fill="#94a3b8"
        opacity="0.9"
      />
      <circle cx="20" cy="5" r="2.5" fill="none" stroke="#94a3b8" strokeWidth="1" />
      <path
        d="M 3 20 Q 6 35 20 38 Q 34 35 37 20"
        fill="none"
        stroke="#94a3b8"
        strokeWidth="1.5"
        opacity="0.7"
      />
    </svg>
  );
}

export function AvatarBadgeFrame({ config, size = "md", glowing = false }: AvatarBadgeFrameProps) {
  const dims = SIZE_MAP[size];
  const frameStyle = config.frameStyle ?? "default";
  const gradient = FRAME_GRADIENTS[frameStyle];
  const glow = FRAME_GLOW[frameStyle];
  const isAnchor = frameStyle === "anchor";
  const isFire = frameStyle === "fire";
  const isGold = frameStyle === "gold";

  return (
    <div
      style={{
        width: dims.outer,
        height: dims.outer,
        borderRadius: "50%",
        background: gradient,
        padding: dims.border,
        boxShadow: glowing
          ? `0 0 16px ${glow}, 0 0 32px ${glow}`
          : `0 0 ${isFire || isGold ? "10px" : "8px"} ${glow}`,
        flexShrink: 0,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
      }}
    >
      <div
        style={{
          width: dims.inner,
          height: dims.inner,
          borderRadius: "50%",
          background: "linear-gradient(135deg, #1a1a2e, #0f3460)",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AvatarPreview config={config} size={dims.avatar} />
      </div>
      {isAnchor && size !== "sm" && <AnchorOverlay size={dims.outer} />}
    </div>
  );
}
