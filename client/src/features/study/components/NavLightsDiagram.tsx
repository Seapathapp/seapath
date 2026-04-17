import type { NavLightsDiagramConfig, NavLightPoint } from "../types/study";

const W = 200;
const H = 260;

function lightColor(color: string): string {
  const c = color.toLowerCase();
  if (c === "red") return "#ff2020";
  if (c === "green") return "#00e060";
  if (c === "yellow") return "#ffe040";
  if (c === "white") return "#ffffff";
  return color;
}

function glowColor(color: string): string {
  const c = color.toLowerCase();
  if (c === "red") return "rgba(255,32,32,0.55)";
  if (c === "green") return "rgba(0,224,96,0.55)";
  if (c === "yellow") return "rgba(255,224,64,0.55)";
  if (c === "white") return "rgba(255,255,255,0.55)";
  return "rgba(255,255,255,0.55)";
}

function LightPoint({ light }: { light: NavLightPoint }) {
  const fill = lightColor(light.color);
  const glow = glowColor(light.color);
  const r = light.size ?? 7;

  return (
    <g>
      <circle
        cx={light.x}
        cy={light.y}
        r={r * 3.5}
        fill="transparent"
        style={{ filter: `blur(${r * 2}px)` }}
      />
      <circle
        cx={light.x}
        cy={light.y}
        r={r * 2.8}
        fill={glow}
        style={{ filter: `blur(${r * 1.5}px)` }}
      />
      <circle
        cx={light.x}
        cy={light.y}
        r={r * 1.6}
        fill={fill}
        opacity={0.35}
        style={{ filter: `blur(${r * 0.8}px)` }}
      />
      <circle
        cx={light.x}
        cy={light.y}
        r={r}
        fill={fill}
      />
      {light.label && (
        <text
          x={light.x}
          y={light.y + r + 12}
          fill="rgba(255,255,255,0.4)"
          fontSize="8"
          textAnchor="middle"
          fontFamily="system-ui, sans-serif"
        >
          {light.label}
        </text>
      )}
    </g>
  );
}

interface NavLightsDiagramProps {
  config: NavLightsDiagramConfig;
  className?: string;
}

export function NavLightsDiagram({ config, className }: NavLightsDiagramProps) {
  const w = config.width ?? W;
  const h = config.height ?? H;

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height="100%"
        style={{ background: "#07090f", borderRadius: "12px", display: "block" }}
      >
        <defs>
          <radialGradient id="bg-grad" cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#0d1120" />
            <stop offset="100%" stopColor="#07090f" />
          </radialGradient>
        </defs>
        <rect width={w} height={h} fill="url(#bg-grad)" />

        {config.lights.map((light, i) => (
          <LightPoint key={i} light={light} />
        ))}
      </svg>
      {config.label && (
        <p className="text-center text-[10px] text-white/30 mt-2 tracking-wide uppercase">
          {config.label}
        </p>
      )}
    </div>
  );
}

export const NAV_LIGHT_DIAGRAMS: Record<string, NavLightsDiagramConfig> = {
  PDV_HEAD_ON: {
    label: "Power-driven vessel — head-on",
    lights: [
      { x: 100, y: 68, color: "white", size: 7, label: "Masthead" },
      { x: 68,  y: 138, color: "red",   size: 6, label: "Port" },
      { x: 132, y: 138, color: "green", size: 6, label: "Stbd" },
    ],
  },

  PDV_HEAD_ON_LARGE: {
    label: "Power-driven vessel ≥50m — head-on",
    lights: [
      { x: 100, y: 52,  color: "white", size: 6, label: "Aft mast" },
      { x: 100, y: 82,  color: "white", size: 7, label: "Fwd mast" },
      { x: 65,  y: 148, color: "red",   size: 6, label: "Port" },
      { x: 135, y: 148, color: "green", size: 6, label: "Stbd" },
    ],
  },

  PDV_PORT: {
    label: "Power-driven vessel — port aspect",
    lights: [
      { x: 112, y: 70,  color: "white", size: 6, label: "Masthead" },
      { x: 72,  y: 135, color: "red",   size: 6, label: "Port" },
    ],
  },

  PDV_STARBOARD: {
    label: "Power-driven vessel — starboard aspect",
    lights: [
      { x: 88,  y: 70,  color: "white", size: 6, label: "Masthead" },
      { x: 128, y: 135, color: "green", size: 6, label: "Stbd" },
    ],
  },

  PDV_STERN: {
    label: "Power-driven vessel — stern aspect",
    lights: [
      { x: 100, y: 120, color: "white", size: 6, label: "Sternlight" },
    ],
  },

  SAILING_HEAD_ON: {
    label: "Sailing vessel — head-on (underway)",
    lights: [
      { x: 68,  y: 120, color: "red",   size: 6, label: "Port" },
      { x: 132, y: 120, color: "green", size: 6, label: "Stbd" },
    ],
  },

  VESSEL_AT_ANCHOR_SMALL: {
    label: "Vessel at anchor — under 50m",
    lights: [
      { x: 100, y: 110, color: "white", size: 7, label: "All-round" },
    ],
  },

  VESSEL_AT_ANCHOR_LARGE: {
    label: "Vessel at anchor — 50m or over",
    lights: [
      { x: 100, y: 80,  color: "white", size: 7, label: "Fwd (higher)" },
      { x: 100, y: 145, color: "white", size: 6, label: "Aft (lower)" },
    ],
  },

  VESSEL_AGROUND: {
    label: "Vessel aground",
    lights: [
      { x: 100, y: 60,  color: "white", size: 6, label: "Anchor" },
      { x: 100, y: 110, color: "red",   size: 6, label: "Aground ①" },
      { x: 100, y: 148, color: "red",   size: 6, label: "Aground ②" },
    ],
  },

  TOWING_HEAD_ON: {
    label: "Towing vessel — head-on (tow ≤200m)",
    lights: [
      { x: 100, y: 45,  color: "white",  size: 6, label: "Aft mast" },
      { x: 100, y: 75,  color: "white",  size: 6, label: "Fwd mast" },
      { x: 100, y: 105, color: "yellow", size: 6, label: "Towing" },
      { x: 65,  y: 160, color: "red",    size: 5, label: "Port" },
      { x: 135, y: 160, color: "green",  size: 5, label: "Stbd" },
    ],
  },

  RAM_MAKING_WAY: {
    label: "RAM — making way, head-on",
    lights: [
      { x: 100, y: 55,  color: "red",   size: 6, label: "RAM ①" },
      { x: 100, y: 90,  color: "white", size: 6, label: "RAM ②" },
      { x: 100, y: 125, color: "red",   size: 6, label: "RAM ③" },
      { x: 65,  y: 175, color: "red",   size: 5, label: "Port" },
      { x: 135, y: 175, color: "green", size: 5, label: "Stbd" },
    ],
  },

  NUC_HEAD_ON: {
    label: "NUC — not making way",
    lights: [
      { x: 100, y: 90,  color: "red", size: 7, label: "NUC ①" },
      { x: 100, y: 140, color: "red", size: 7, label: "NUC ②" },
    ],
  },

  NUC_MAKING_WAY: {
    label: "NUC — making way, head-on",
    lights: [
      { x: 100, y: 60,  color: "red",   size: 7, label: "NUC ①" },
      { x: 100, y: 95,  color: "red",   size: 7, label: "NUC ②" },
      { x: 65,  y: 160, color: "red",   size: 5, label: "Port" },
      { x: 135, y: 160, color: "green", size: 5, label: "Stbd" },
    ],
  },

  FISHING_HEAD_ON: {
    label: "Fishing vessel (not trawling) — head-on",
    lights: [
      { x: 100, y: 58,  color: "red",   size: 7, label: "Fishing ①" },
      { x: 100, y: 93,  color: "white", size: 7, label: "Fishing ②" },
      { x: 65,  y: 158, color: "red",   size: 5, label: "Port" },
      { x: 135, y: 158, color: "green", size: 5, label: "Stbd" },
    ],
  },

  TRAWLING_HEAD_ON: {
    label: "Trawling vessel — head-on",
    lights: [
      { x: 100, y: 58,  color: "green", size: 7, label: "Trawl ①" },
      { x: 100, y: 93,  color: "white", size: 7, label: "Trawl ②" },
      { x: 65,  y: 158, color: "red",   size: 5, label: "Port" },
      { x: 135, y: 158, color: "green", size: 5, label: "Stbd" },
    ],
  },

  PILOT_HEAD_ON: {
    label: "Pilot vessel — head-on",
    lights: [
      { x: 100, y: 58,  color: "white", size: 7, label: "Pilot ①" },
      { x: 100, y: 93,  color: "red",   size: 7, label: "Pilot ②" },
      { x: 65,  y: 158, color: "red",   size: 5, label: "Port" },
      { x: 135, y: 158, color: "green", size: 5, label: "Stbd" },
    ],
  },
};
