interface BuoyageDiagramProps {
  buoyKey: string;
  className?: string;
}

interface TopmarkConfig {
  type: "two_cones_up" | "two_cones_down" | "two_cones_btb" | "two_cones_ptp" | "two_balls" | "sphere" | "x" | "single_cone" | "single_can" | "none";
  color: string;
  secondColor?: string;
}

interface BodyBand {
  color: string;
  from: number;
  to: number;
}

interface BuoyConfig {
  shape: "can" | "conical" | "pillar" | "sphere_buoy";
  bands: BodyBand[];
  stripes?: { color1: string; color2: string; count: number };
  topmark: TopmarkConfig;
  lightColor?: string;
  regionLabel?: string;
  compassLabel?: string;
  borderColor?: string;
}

const DARK = "#0f172a";
const CARDINAL_BLACK = "#1e293b";
const CARDINAL_YELLOW = "#f59e0b";
const RED = "#dc2626";
const GREEN = "#16a34a";
const WHITE = "#f8fafc";
const YELLOW = "#eab308";

const BUOY_CONFIGS: Record<string, BuoyConfig> = {
  port_lateral_a: {
    shape: "can",
    bands: [{ color: RED, from: 0, to: 1 }],
    topmark: { type: "single_can", color: RED },
    lightColor: "#fca5a5",
    regionLabel: "IALA A",
    borderColor: "#991b1b",
  },
  starboard_lateral_a: {
    shape: "conical",
    bands: [{ color: GREEN, from: 0, to: 1 }],
    topmark: { type: "single_cone", color: GREEN },
    lightColor: "#86efac",
    regionLabel: "IALA A",
    borderColor: "#14532d",
  },
  port_lateral_b: {
    shape: "can",
    bands: [{ color: GREEN, from: 0, to: 1 }],
    topmark: { type: "single_can", color: GREEN },
    lightColor: "#86efac",
    regionLabel: "IALA B",
    borderColor: "#14532d",
  },
  starboard_lateral_b: {
    shape: "conical",
    bands: [{ color: RED, from: 0, to: 1 }],
    topmark: { type: "single_cone", color: RED },
    lightColor: "#fca5a5",
    regionLabel: "IALA B",
    borderColor: "#991b1b",
  },
  preferred_starboard_a: {
    shape: "can",
    bands: [
      { color: RED, from: 0, to: 0.4 },
      { color: GREEN, from: 0.4, to: 0.6 },
      { color: RED, from: 0.6, to: 1 },
    ],
    topmark: { type: "single_can", color: RED },
    lightColor: "#fca5a5",
    regionLabel: "IALA A",
    borderColor: "#991b1b",
  },
  preferred_port_a: {
    shape: "conical",
    bands: [
      { color: GREEN, from: 0, to: 0.4 },
      { color: RED, from: 0.4, to: 0.6 },
      { color: GREEN, from: 0.6, to: 1 },
    ],
    topmark: { type: "single_cone", color: GREEN },
    lightColor: "#86efac",
    regionLabel: "IALA A",
    borderColor: "#14532d",
  },
  north_cardinal: {
    shape: "pillar",
    bands: [
      { color: CARDINAL_BLACK, from: 0, to: 0.5 },
      { color: CARDINAL_YELLOW, from: 0.5, to: 1 },
    ],
    topmark: { type: "two_cones_up", color: CARDINAL_BLACK },
    lightColor: "#fef9c3",
    compassLabel: "N",
    borderColor: "#78350f",
  },
  south_cardinal: {
    shape: "pillar",
    bands: [
      { color: CARDINAL_YELLOW, from: 0, to: 0.5 },
      { color: CARDINAL_BLACK, from: 0.5, to: 1 },
    ],
    topmark: { type: "two_cones_down", color: CARDINAL_BLACK },
    lightColor: "#fef9c3",
    compassLabel: "S",
    borderColor: "#78350f",
  },
  east_cardinal: {
    shape: "pillar",
    bands: [
      { color: CARDINAL_BLACK, from: 0, to: 0.25 },
      { color: CARDINAL_YELLOW, from: 0.25, to: 0.75 },
      { color: CARDINAL_BLACK, from: 0.75, to: 1 },
    ],
    topmark: { type: "two_cones_btb", color: CARDINAL_BLACK },
    lightColor: "#fef9c3",
    compassLabel: "E",
    borderColor: "#78350f",
  },
  west_cardinal: {
    shape: "pillar",
    bands: [
      { color: CARDINAL_YELLOW, from: 0, to: 0.25 },
      { color: CARDINAL_BLACK, from: 0.25, to: 0.75 },
      { color: CARDINAL_YELLOW, from: 0.75, to: 1 },
    ],
    topmark: { type: "two_cones_ptp", color: CARDINAL_BLACK },
    lightColor: "#fef9c3",
    compassLabel: "W",
    borderColor: "#78350f",
  },
  isolated_danger: {
    shape: "pillar",
    bands: [
      { color: CARDINAL_BLACK, from: 0, to: 0.33 },
      { color: RED, from: 0.33, to: 0.67 },
      { color: CARDINAL_BLACK, from: 0.67, to: 1 },
    ],
    topmark: { type: "two_balls", color: CARDINAL_BLACK },
    lightColor: "#fca5a5",
    borderColor: "#7f1d1d",
  },
  safe_water: {
    shape: "sphere_buoy",
    bands: [],
    stripes: { color1: RED, color2: WHITE, count: 8 },
    topmark: { type: "sphere", color: RED },
    lightColor: "#fca5a5",
    borderColor: "#991b1b",
  },
  special_mark: {
    shape: "can",
    bands: [{ color: YELLOW, from: 0, to: 1 }],
    topmark: { type: "x", color: YELLOW },
    lightColor: "#fef08a",
    borderColor: "#854d0e",
  },
};

function renderTopmark(cfg: TopmarkConfig, cx: number, mastTopY: number): JSX.Element {
  const c = cfg.color;
  const y0 = mastTopY;

  switch (cfg.type) {
    case "two_cones_up":
      return (
        <g>
          <polygon points={`${cx},${y0 - 36} ${cx - 12},${y0 - 16} ${cx + 12},${y0 - 16}`} fill={c} />
          <polygon points={`${cx},${y0 - 18} ${cx - 12},${y0 + 2} ${cx + 12},${y0 + 2}`} fill={c} />
        </g>
      );
    case "two_cones_down":
      return (
        <g>
          <polygon points={`${cx - 12},${y0 - 36} ${cx + 12},${y0 - 36} ${cx},${y0 - 16}`} fill={c} />
          <polygon points={`${cx - 12},${y0 - 18} ${cx + 12},${y0 - 18} ${cx},${y0 + 2}`} fill={c} />
        </g>
      );
    case "two_cones_btb":
      return (
        <g>
          <polygon points={`${cx},${y0 - 36} ${cx - 12},${y0 - 16} ${cx + 12},${y0 - 16}`} fill={c} />
          <polygon points={`${cx - 12},${y0 - 16} ${cx + 12},${y0 - 16} ${cx},${y0 + 4}`} fill={c} />
        </g>
      );
    case "two_cones_ptp":
      return (
        <g>
          <polygon points={`${cx - 12},${y0 - 36} ${cx + 12},${y0 - 36} ${cx},${y0 - 16}`} fill={c} />
          <polygon points={`${cx},${y0 - 16} ${cx - 12},${y0 + 4} ${cx + 12},${y0 + 4}`} fill={c} />
        </g>
      );
    case "two_balls":
      return (
        <g>
          <circle cx={cx} cy={y0 - 28} r={9} fill={c} />
          <circle cx={cx} cy={y0 - 10} r={9} fill={c} />
        </g>
      );
    case "sphere":
      return <circle cx={cx} cy={y0 - 18} r={12} fill={c} filter="url(#buoyGlow)" />;
    case "x":
      return (
        <g stroke={c} strokeWidth="4.5" strokeLinecap="round">
          <line x1={cx - 11} y1={y0 - 33} x2={cx + 11} y2={y0 - 11} />
          <line x1={cx + 11} y1={y0 - 33} x2={cx - 11} y2={y0 - 11} />
        </g>
      );
    case "single_cone":
      return (
        <polygon points={`${cx},${y0 - 26} ${cx - 10},${y0 - 4} ${cx + 10},${y0 - 4}`} fill={c} />
      );
    case "single_can":
      return (
        <g>
          <rect x={cx - 9} y={y0 - 28} width={18} height={22} rx={3} ry={3} fill={c} />
          <ellipse cx={cx} cy={y0 - 28} rx={9} ry={3.5} fill={c} opacity={0.8} />
        </g>
      );
    default:
      return <g />;
  }
}

function CanBody({ bands, cx, bodyTop, bodyH, borderColor }: {
  bands: BodyBand[]; cx: number; bodyTop: number; bodyH: number; borderColor?: string;
}) {
  const w = 58;
  const left = cx - w / 2;
  const rx = 7;

  return (
    <g>
      <defs>
        <clipPath id="canClip">
          <rect x={left} y={bodyTop} width={w} height={bodyH} rx={rx} ry={rx} />
        </clipPath>
      </defs>
      {bands.map((band, i) => (
        <rect
          key={i}
          x={left}
          y={bodyTop + band.from * bodyH}
          width={w}
          height={(band.to - band.from) * bodyH}
          fill={band.color}
          clipPath="url(#canClip)"
        />
      ))}
      <rect
        x={left} y={bodyTop} width={w} height={bodyH}
        rx={rx} ry={rx} fill="none"
        stroke={borderColor ?? "rgba(255,255,255,0.18)"} strokeWidth="1.5"
      />
      <ellipse cx={cx} cy={bodyTop + 3} rx={w / 2 - 2} ry={5}
        fill="rgba(255,255,255,0.10)" />
    </g>
  );
}

function ConicalBody({ bands, cx, bodyTop, bodyH, borderColor }: {
  bands: BodyBand[]; cx: number; bodyTop: number; bodyH: number; borderColor?: string;
}) {
  const baseW = 60;
  const left = cx - baseW / 2;

  return (
    <g>
      <defs>
        <clipPath id="conClip">
          <polygon
            points={`${cx},${bodyTop} ${left},${bodyTop + bodyH} ${left + baseW},${bodyTop + bodyH}`}
          />
        </clipPath>
      </defs>
      {bands.map((band, i) => {
        const yStart = bodyTop + band.from * bodyH;
        const yEnd = bodyTop + band.to * bodyH;
        const leftAtStart = cx - (baseW / 2) * (band.from * 0.95 + 0.05);
        const leftAtEnd = cx - (baseW / 2) * (band.to * 0.95 + 0.05);
        const rightAtStart = cx + (baseW / 2) * (band.from * 0.95 + 0.05);
        const rightAtEnd = cx + (baseW / 2) * (band.to * 0.95 + 0.05);
        return (
          <polygon
            key={i}
            points={`${leftAtStart},${yStart} ${rightAtStart},${yStart} ${rightAtEnd},${yEnd} ${leftAtEnd},${yEnd}`}
            fill={band.color}
            clipPath="url(#conClip)"
          />
        );
      })}
      <polygon
        points={`${cx},${bodyTop} ${left},${bodyTop + bodyH} ${left + baseW},${bodyTop + bodyH}`}
        fill="none"
        stroke={borderColor ?? "rgba(255,255,255,0.18)"} strokeWidth="1.5"
      />
    </g>
  );
}

function PillarBody({ bands, cx, bodyTop, bodyH, borderColor }: {
  bands: BodyBand[]; cx: number; bodyTop: number; bodyH: number; borderColor?: string;
}) {
  const w = 30;
  const left = cx - w / 2;

  return (
    <g>
      <defs>
        <clipPath id="pillarClip">
          <rect x={left} y={bodyTop} width={w} height={bodyH} />
        </clipPath>
      </defs>
      {bands.map((band, i) => (
        <rect
          key={i}
          x={left}
          y={bodyTop + band.from * bodyH}
          width={w}
          height={(band.to - band.from) * bodyH}
          fill={band.color}
          clipPath="url(#pillarClip)"
        />
      ))}
      <circle cx={cx} cy={bodyTop} r={16} fill={bands[0]?.color ?? DARK}
        stroke={borderColor ?? "rgba(255,255,255,0.18)"} strokeWidth="1.5" />
      <rect
        x={left} y={bodyTop} width={w} height={bodyH}
        fill="none"
        stroke={borderColor ?? "rgba(255,255,255,0.18)"} strokeWidth="1.5"
      />
    </g>
  );
}

function SphereBody({ stripes, cx, bodyTop, bodyH, borderColor }: {
  stripes?: { color1: string; color2: string; count: number };
  cx: number; bodyTop: number; bodyH: number; borderColor?: string;
}) {
  const r = bodyH / 2;
  const cy = bodyTop + r;

  if (stripes) {
    const { color1, color2, count } = stripes;
    const sliceW = (r * 2) / count;
    const sections = Array.from({ length: count }, (_, i) => ({
      x: cx - r + i * sliceW,
      color: i % 2 === 0 ? color1 : color2,
    }));

    return (
      <g>
        <defs>
          <clipPath id="sphereClip">
            <circle cx={cx} cy={cy} r={r} />
          </clipPath>
        </defs>
        <circle cx={cx} cy={cy} r={r} fill={color2} />
        {sections.map((s, i) => (
          <rect key={i} x={s.x} y={cy - r} width={sliceW} height={r * 2}
            fill={s.color} clipPath="url(#sphereClip)" />
        ))}
        <circle cx={cx} cy={cy} r={r} fill="none"
          stroke={borderColor ?? "rgba(255,255,255,0.18)"} strokeWidth="1.5" />
        <ellipse cx={cx - r * 0.25} cy={cy - r * 0.3} rx={r * 0.2} ry={r * 0.12}
          fill="rgba(255,255,255,0.18)" transform={`rotate(-30 ${cx} ${cy})`} />
      </g>
    );
  }

  return (
    <circle cx={cx} cy={cy} r={r} fill={DARK}
      stroke={borderColor ?? "rgba(255,255,255,0.18)"} strokeWidth="1.5" />
  );
}

export function BuoyageDiagram({ buoyKey, className }: BuoyageDiagramProps) {
  const cfg = BUOY_CONFIGS[buoyKey];

  const VB_W = 200;
  const VB_H = 310;
  const cx = VB_W / 2;

  const waterY = 240;
  const bodyH = 80;
  const bodyTop = waterY - bodyH;
  const mastTop = bodyTop - 6;
  const mastTopY = mastTop;
  const mooringY = waterY + 20;

  if (!cfg) {
    return (
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={className}>
        <rect width={VB_W} height={VB_H} fill="#0b1424" />
        <text x={cx} y={VB_H / 2} textAnchor="middle" fill="rgba(255,255,255,0.3)" fontSize="12">
          Unknown buoy type
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="skyGrad" cx="50%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#060c1a" />
        </radialGradient>
        <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0c2a4a" />
          <stop offset="100%" stopColor="#071524" />
        </linearGradient>
        <linearGradient id="mastGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="50%" stopColor="rgba(255,255,255,0.25)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.08)" />
        </linearGradient>
        <filter id="buoyGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
        <filter id="lightGlow">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Sky background */}
      <rect width={VB_W} height={VB_H} fill="url(#skyGrad)" />

      {/* Subtle star dots */}
      {[[28, 24], [72, 18], [140, 32], [170, 14], [55, 48], [158, 55], [30, 70]].map(([sx, sy], i) => (
        <circle key={i} cx={sx} cy={sy} r={0.9} fill="rgba(255,255,255,0.35)" />
      ))}

      {/* Water */}
      <rect x={0} y={waterY} width={VB_W} height={VB_H - waterY} fill="url(#waterGrad)" />
      {/* Water surface shimmer */}
      <line x1={0} y1={waterY} x2={VB_W} y2={waterY}
        stroke="rgba(100,160,220,0.3)" strokeWidth="1.5" />
      <line x1={20} y1={waterY + 5} x2={70} y2={waterY + 5}
        stroke="rgba(100,160,220,0.1)" strokeWidth="1" />
      <line x1={110} y1={waterY + 8} x2={170} y2={waterY + 8}
        stroke="rgba(100,160,220,0.1)" strokeWidth="1" />

      {/* Mooring chain */}
      <line x1={cx} y1={waterY} x2={cx} y2={mooringY + 10}
        stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeDasharray="3 2" />
      <circle cx={cx} cy={mooringY + 14} r={3} fill="rgba(255,255,255,0.25)" />

      {/* Buoy body */}
      {cfg.shape === "can" && (
        <CanBody bands={cfg.bands} cx={cx} bodyTop={bodyTop} bodyH={bodyH} borderColor={cfg.borderColor} />
      )}
      {cfg.shape === "conical" && (
        <ConicalBody bands={cfg.bands} cx={cx} bodyTop={bodyTop} bodyH={bodyH} borderColor={cfg.borderColor} />
      )}
      {cfg.shape === "pillar" && (
        <PillarBody bands={cfg.bands} cx={cx} bodyTop={bodyTop} bodyH={bodyH} borderColor={cfg.borderColor} />
      )}
      {cfg.shape === "sphere_buoy" && (
        <SphereBody stripes={cfg.stripes} cx={cx} bodyTop={bodyTop} bodyH={bodyH} borderColor={cfg.borderColor} />
      )}

      {/* Mast */}
      {cfg.topmark.type !== "none" && (
        <line x1={cx} y1={bodyTop} x2={cx} y2={mastTopY - 38}
          stroke="url(#mastGrad)" strokeWidth="2.5" />
      )}

      {/* Topmark */}
      {cfg.topmark.type !== "none" && renderTopmark(cfg.topmark, cx, mastTopY - 38)}

      {/* Light glow */}
      {cfg.lightColor && (
        <circle cx={cx} cy={bodyTop - 10} r={5} fill={cfg.lightColor}
          opacity={0.85} filter="url(#lightGlow)" />
      )}

      {/* Region label (corner badge) */}
      {cfg.regionLabel && (
        <g>
          <rect x={8} y={8} width={46} height={18} rx={5}
            fill="rgba(0,0,0,0.55)" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <text x={31} y={21} textAnchor="middle" fill="rgba(255,255,255,0.7)"
            fontSize="9" fontWeight="700" fontFamily="system-ui, sans-serif">
            {cfg.regionLabel}
          </text>
        </g>
      )}

      {/* Compass direction label for cardinals */}
      {cfg.compassLabel && (
        <g>
          <circle cx={cx} cy={VB_H - 26} r={16}
            fill="rgba(0,0,0,0.55)" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <text x={cx} y={VB_H - 20} textAnchor="middle" fill={CARDINAL_YELLOW}
            fontSize="14" fontWeight="900" fontFamily="system-ui, sans-serif">
            {cfg.compassLabel}
          </text>
        </g>
      )}
    </svg>
  );
}
