import { AvatarPreview } from "./AvatarPreview";
import type { AvatarConfig, FrameStyle } from "../types/study";

const FRAME_GLOW: Record<FrameStyle, string> = {
  default: "rgba(29,78,216,0.55)",
  gold:    "rgba(245,158,11,0.6)",
  fire:    "rgba(239,68,68,0.6)",
  ocean:   "rgba(14,165,233,0.55)",
  anchor:  "rgba(148,163,184,0.45)",
};

const FRAME_GRADIENT: Record<FrameStyle, string> = {
  default: "linear-gradient(135deg, #1d4ed8, #0891b2)",
  gold:    "linear-gradient(135deg, #f59e0b, #d97706)",
  fire:    "linear-gradient(135deg, #ef4444, #f97316)",
  ocean:   "linear-gradient(135deg, #0ea5e9, #06b6d4)",
  anchor:  "linear-gradient(135deg, #64748b, #94a3b8)",
};

const SIZE_MAP = {
  sm:  { w: 40,  h: 55,  avatar: 36,  pad: 2, radius: 6 },
  md:  { w: 68,  h: 93,  avatar: 60,  pad: 4, radius: 8 },
  lg:  { w: 96,  h: 131, avatar: 84,  pad: 5, radius: 10 },
};

interface CharacterCardProps {
  config: AvatarConfig;
  size?: "sm" | "md" | "lg";
  glowing?: boolean;
}

export function CharacterCard({ config, size = "md", glowing = false }: CharacterCardProps) {
  const dims = SIZE_MAP[size];
  const frameStyle = config.frameStyle ?? "default";

  return (
    <div
      style={{
        width: dims.w,
        height: dims.h,
        borderRadius: dims.radius,
        background: FRAME_GRADIENT[frameStyle],
        padding: dims.pad,
        flexShrink: 0,
        boxShadow: glowing
          ? `0 0 18px ${FRAME_GLOW[frameStyle]}, 0 0 6px rgba(0,0,0,0.6)`
          : `0 2px 10px rgba(0,0,0,0.4)`,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: dims.radius - 2,
          background: "radial-gradient(ellipse at 45% 30%, #f0f9ff 0%, #dbeafe 55%, #bfdbfe 100%)",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AvatarPreview config={config} size={dims.avatar} />
      </div>
    </div>
  );
}
