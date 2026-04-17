import type { NavLightsArcConfig } from "../types/study";

interface Props {
  arcs: NavLightsArcConfig[];
  size?: number;
}

function polarToXY(cx: number, cy: number, r: number, nauticalDeg: number): [number, number] {
  const svgAngle = nauticalDeg - 90;
  const rad = (svgAngle * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arcSectorPath(cx: number, cy: number, r: number, startAngle: number, sweep: number): string {
  if (sweep >= 360) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.001} ${cy - r} Z`;
  }
  const [x1, y1] = polarToXY(cx, cy, r, startAngle);
  const [x2, y2] = polarToXY(cx, cy, r, startAngle + sweep);
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(3)} ${y1.toFixed(3)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(3)} ${y2.toFixed(3)} Z`;
}

const COLOR_MAP: Record<string, { fill: string; glow: string }> = {
  white:  { fill: "rgba(255,255,255,0.85)", glow: "rgba(255,255,255,0.35)" },
  red:    { fill: "rgba(255,80,80,0.85)",   glow: "rgba(255,80,80,0.35)" },
  green:  { fill: "rgba(72,220,120,0.85)",  glow: "rgba(72,220,120,0.35)" },
  yellow: { fill: "rgba(255,210,60,0.85)",  glow: "rgba(255,210,60,0.35)" },
};

const TICK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function NavLightsArcDiagram({ arcs, size = 220 }: Props) {
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.42;
  const innerR = size * 0.12;
  const hullRx = size * 0.065;
  const hullRy = size * 0.12;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      style={{ display: "block", margin: "0 auto" }}
    >
      <defs>
        {arcs.map((arc, i) => {
          const col = COLOR_MAP[arc.color] ?? COLOR_MAP.white;
          return (
            <filter key={`glow-${i}`} id={`glow-${i}`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation={arc.highlighted ? "6" : "3"} result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          );
        })}
      </defs>

      <circle cx={cx} cy={cy} r={outerR + 6} fill="rgba(6,8,20,0.97)" />
      <circle cx={cx} cy={cy} r={outerR + 6} fill="none" stroke="rgba(129,140,248,0.18)" strokeWidth="1" />

      <circle cx={cx} cy={cy} r={outerR} fill="rgba(15,20,40,0.6)" stroke="rgba(255,255,255,0.08)" strokeWidth="0.5" />

      {TICK_ANGLES.map((angle) => {
        const [x1, y1] = polarToXY(cx, cy, outerR - 4, angle);
        const [x2, y2] = polarToXY(cx, cy, outerR + 1, angle);
        return (
          <line key={angle} x1={x1} y1={y1} x2={x2} y2={y2}
            stroke="rgba(255,255,255,0.2)" strokeWidth="0.8" />
        );
      })}

      {arcs.map((arc, i) => {
        const col = COLOR_MAP[arc.color] ?? COLOR_MAP.white;
        const pathD = arcSectorPath(cx, cy, outerR, arc.startAngle, arc.sweep);
        return (
          <g key={i} filter={`url(#glow-${i})`}>
            <path
              d={pathD}
              fill={arc.highlighted ? col.fill : col.fill.replace("0.85", "0.45")}
              stroke={arc.highlighted ? col.fill : "none"}
              strokeWidth={arc.highlighted ? "1.5" : "0"}
            />
          </g>
        );
      })}

      <circle cx={cx} cy={cy} r={innerR} fill="rgba(20,25,50,0.9)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8" />

      <ellipse cx={cx} cy={cy} rx={hullRx} ry={hullRy}
        fill="rgba(50,60,100,0.85)" stroke="rgba(129,140,248,0.5)" strokeWidth="1" />

      <polygon
        points={`${cx},${cy - hullRy - 6} ${cx - 4},${cy - hullRy + 2} ${cx + 4},${cy - hullRy + 2}`}
        fill="rgba(200,210,255,0.8)"
      />

      <text x={cx} y={cy - outerR - 10} textAnchor="middle" fill="rgba(255,255,255,0.55)"
        fontSize={size * 0.055} fontFamily="monospace">
        AHEAD
      </text>
      <text x={cx} y={cy + outerR + 16} textAnchor="middle" fill="rgba(255,255,255,0.35)"
        fontSize={size * 0.048} fontFamily="monospace">
        ASTERN
      </text>
    </svg>
  );
}
