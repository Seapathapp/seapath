import { motion } from "framer-motion";
import type { RadarContact, RadarStabilisationMode } from "../types/study";

const SIZE = 300;
const CX = SIZE / 2;
const CY = SIZE / 2;
const MAX_R = SIZE / 2 - 16;
const RINGS = 6;

function nmToPixels(nm: number, scaleNm: number): number {
  return (nm / scaleNm) * MAX_R;
}

function polarToXY(bearing: number, rangeNm: number, scaleNm: number): { x: number; y: number } {
  const r = nmToPixels(rangeNm, scaleNm);
  const rad = ((bearing - 90) * Math.PI) / 180;
  return {
    x: CX + r * Math.cos(rad),
    y: CY + r * Math.sin(rad),
  };
}

function rotatedTriangle(cx: number, cy: number, course: number): string {
  const s = 10;
  const basePoints = [
    { x: 0, y: -s },
    { x: -s * 0.6, y: s * 0.6 },
    { x: s * 0.6, y: s * 0.6 },
  ];
  const rad = (course * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  return basePoints
    .map((p) => {
      const rx = p.x * cosA - p.y * sinA;
      const ry = p.x * sinA + p.y * cosA;
      return `${cx + rx},${cy + ry}`;
    })
    .join(" ");
}

interface RadarScopeProps {
  ownShipCourse: number;
  scaleNm: number;
  contacts: RadarContact[];
  showVectors?: boolean;
  vectorMinutes?: number;
  fogTheme?: boolean;
  stabilisationMode?: RadarStabilisationMode;
}

export function RadarScope({ ownShipCourse, scaleNm, contacts, showVectors = true, vectorMinutes = 6, fogTheme = false, stabilisationMode }: RadarScopeProps) {
  const ringStep = scaleNm / RINGS;

  const gridColor = fogTheme ? "rgba(255,160,0,0.22)" : "rgba(0,255,80,0.18)";
  const gridColorMajor = fogTheme ? "rgba(255,160,0,0.16)" : "rgba(0,255,80,0.16)";
  const gridColorMinor = fogTheme ? "rgba(255,160,0,0.07)" : "rgba(0,255,80,0.07)";
  const labelColor = fogTheme ? "rgba(255,180,0,0.6)" : "rgba(0,255,80,0.55)";
  const northColor = fogTheme ? "#ffb300" : "#00ff50";
  const bgColor1 = fogTheme ? "#1a0e00" : "#021a0c";
  const bgColor2 = fogTheme ? "#0d0700" : "#010d06";
  const bgColor3 = fogTheme ? "#080400" : "#000802";
  const glowColor = fogTheme ? "rgba(255,140,0,0.22)" : "rgba(0,255,80,0.22)";
  const glowOuter = fogTheme ? "rgba(255,140,0,0.1)" : "rgba(0,255,80,0.1)";
  const bgGradId = fogTheme ? "radar-bg-fog" : "radar-bg";

  return (
    <div className="flex flex-col items-center w-full">
      {/* Radar circle */}
      <div
        style={{
          width: SIZE,
          height: SIZE,
          borderRadius: "50%",
          overflow: "hidden",
          background: `radial-gradient(circle, ${bgColor1} 0%, ${bgColor2} 60%, ${bgColor3} 100%)`,
          boxShadow: `0 0 0 3px ${glowColor}, 0 0 40px ${glowOuter}, inset 0 0 60px rgba(0,0,0,0.6)`,
        }}
      >
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ display: "block" }}>
          <defs>
            <radialGradient id={bgGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={bgColor1} />
              <stop offset="60%" stopColor={bgColor2} />
              <stop offset="100%" stopColor={bgColor3} />
            </radialGradient>
            <clipPath id="radar-clip">
              <circle cx={CX} cy={CY} r={MAX_R} />
            </clipPath>
          </defs>

          <circle cx={CX} cy={CY} r={MAX_R} fill={`url(#${bgGradId})`} />

          {/* Fog overlay for Rule 19 */}
          {fogTheme && (
            <circle cx={CX} cy={CY} r={MAX_R} fill="rgba(255,200,80,0.03)" />
          )}

          {/* Range rings */}
          {Array.from({ length: RINGS }, (_, i) => i + 1).map((ring) => {
            const r = nmToPixels(ring * ringStep, scaleNm);
            return (
              <g key={ring}>
                <circle cx={CX} cy={CY} r={r} fill="none" stroke={gridColor} strokeWidth="0.8" />
                <text x={CX + 10} y={CY - r + 12} fill={labelColor} fontSize="8" fontFamily="monospace" fontWeight="bold">
                  {ring * ringStep % 1 === 0 ? ring * ringStep : (ring * ringStep).toFixed(1)} NM
                </text>
              </g>
            );
          })}

          {/* Bearing lines */}
          {Array.from({ length: 36 }, (_, i) => i * 10).map((bearing) => {
            const isMajor = bearing % 30 === 0;
            const rad = ((bearing - 90) * Math.PI) / 180;
            const innerR = isMajor ? 0 : MAX_R * 0.93;
            const x1 = CX + innerR * Math.cos(rad);
            const y1 = CY + innerR * Math.sin(rad);
            const x2 = CX + MAX_R * Math.cos(rad);
            const y2 = CY + MAX_R * Math.sin(rad);
            const lx = CX + (MAX_R + 10) * Math.cos(rad);
            const ly = CY + (MAX_R + 10) * Math.sin(rad);
            return (
              <g key={bearing}>
                <line
                  x1={isMajor ? CX : x1}
                  y1={isMajor ? CY : y1}
                  x2={x2}
                  y2={y2}
                  stroke={isMajor ? gridColorMajor : gridColorMinor}
                  strokeWidth={isMajor ? "0.6" : "0.3"}
                />
                {isMajor && (
                  <text x={lx} y={ly + 3} fill={labelColor} fontSize="8" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
                    {bearing.toString().padStart(3, "0")}
                  </text>
                )}
              </g>
            );
          })}

          {/* North marker */}
          <text x={CX} y={9} fill={northColor} fontSize="10" textAnchor="middle" fontFamily="monospace" fontWeight="bold">
            N
          </text>

          {/* Stabilisation mode badge */}
          {stabilisationMode && (
            <g>
              <rect
                x={6}
                y={6}
                width={stabilisationMode === "sea" ? 52 : 58}
                height={16}
                rx={3}
                fill={stabilisationMode === "sea" ? "rgba(0,200,255,0.18)" : "rgba(245,158,11,0.18)"}
                stroke={stabilisationMode === "sea" ? "rgba(0,200,255,0.55)" : "rgba(245,158,11,0.55)"}
                strokeWidth={0.8}
              />
              <text
                x={11}
                y={17}
                fill={stabilisationMode === "sea" ? "#00c8ff" : "#fbbf24"}
                fontSize="7.5"
                fontFamily="monospace"
                fontWeight="bold"
                letterSpacing="0.5"
              >
                {stabilisationMode === "sea" ? "SEA STAB" : "GND STAB"}
              </text>
            </g>
          )}

          {/* Own ship heading line */}
          {(() => {
            const rad = ((ownShipCourse - 90) * Math.PI) / 180;
            const x2 = CX + MAX_R * Math.cos(rad);
            const y2 = CY + MAX_R * Math.sin(rad);
            return (
              <line
                x1={CX}
                y1={CY}
                x2={x2}
                y2={y2}
                stroke="rgba(0,200,255,0.65)"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
            );
          })()}

          {/* Contact tracks */}
          {contacts.map((contact, i) => {
            const p0 = polarToXY(contact.bearingT0, contact.rangeT0, scaleNm);
            const p6 = polarToXY(contact.bearingT6, contact.rangeT6, scaleNm);

            const rmDx = p6.x - p0.x;
            const rmDy = p6.y - p0.y;
            const rmLen = Math.sqrt(rmDx * rmDx + rmDy * rmDy);

            const truRad = ((contact.trueCourse - 90) * Math.PI) / 180;
            const trueVecLen = nmToPixels(contact.trueSpeed * (vectorMinutes / 60), scaleNm);
            const tvx = p6.x + trueVecLen * Math.cos(truRad);
            const tvy = p6.y + trueVecLen * Math.sin(truRad);

            return (
              <g key={i} clipPath="url(#radar-clip)">
                {/* Relative motion trail */}
                <line x1={p0.x} y1={p0.y} x2={p6.x} y2={p6.y} stroke="rgba(255,220,0,0.7)" strokeWidth="1.8" strokeDasharray="5 3" />

                {/* Relative motion vector extension */}
                {showVectors && rmLen > 2 && (
                  <line
                    x1={p6.x}
                    y1={p6.y}
                    x2={p6.x + rmDx * 1.5}
                    y2={p6.y + rmDy * 1.5}
                    stroke="rgba(255,220,0,0.25)"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />
                )}

                {/* True vector */}
                {showVectors && (
                  <>
                    <line x1={p6.x} y1={p6.y} x2={tvx} y2={tvy} stroke="rgba(255,100,255,0.75)" strokeWidth="1.5" />
                    {trueVecLen > 4 && (
                      <circle cx={tvx} cy={tvy} r={2.5} fill="#ff64ff" />
                    )}
                  </>
                )}

                {/* T0 blip */}
                <circle cx={p0.x} cy={p0.y} r={6} fill="rgba(255,220,0,0.2)" />
                <circle cx={p0.x} cy={p0.y} r={4} fill="#ffd700" />
                <text x={p0.x + 8} y={p0.y - 5} fill="#ffd700" fontSize="9" fontFamily="monospace" fontWeight="bold">
                  {i + 1}
                </text>

                {/* T6 blip (pulsing) */}
                <motion.circle
                  cx={p6.x}
                  cy={p6.y}
                  r={6}
                  fill="rgba(255,140,0,0.25)"
                  animate={{ r: [6, 9, 6], opacity: [0.6, 1, 0.6] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                />
                <circle cx={p6.x} cy={p6.y} r={4} fill="#ff8c00" />
                <text x={p6.x + 8} y={p6.y - 5} fill="#ff8c00" fontSize="9" fontFamily="monospace" fontWeight="bold">
                  T6
                </text>
              </g>
            );
          })}

          {/* Own ship triangle */}
          <polygon
            points={rotatedTriangle(CX, CY, ownShipCourse)}
            fill="rgba(0,220,255,0.95)"
            stroke="#00e5ff"
            strokeWidth="1"
          />

          {/* Outer ring */}
          <circle cx={CX} cy={CY} r={MAX_R} fill="none" stroke="rgba(0,255,80,0.35)" strokeWidth="2" />
        </svg>
      </div>

      {/* Legend / Key — full width rectangular box */}
      <div
        className="mt-3 rounded-lg px-4 py-3"
        style={{
          width: "100%",
          maxWidth: 360,
          background: "rgba(0,20,10,0.85)",
          border: "1px solid rgba(0,255,80,0.2)",
        }}
      >
        <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "rgba(0,255,80,0.7)" }}>
          Key
        </p>
        <div className="grid grid-cols-3 gap-x-3 gap-y-2.5">
          <LegendItem color="#00c8ff" type="dashed" label={`HDG ${ownShipCourse.toString().padStart(3, "0")}°`} />
          <LegendItem color="#ffd700" type="dotted" label="Rel. motion" />
          {showVectors && <LegendItem color="#ff64ff" type="solid" label="True vector" />}
          <LegendItem color="#00e5ff" type="triangle" label="Own ship" />
          <LegendItem color="#ff8c00" type="blip" label="Contact" />
          <LegendItem color="#00ff50" type="ring" label="Range ring" />
        </div>
      </div>
    </div>
  );
}

function LegendItem({ color, label, type }: {
  color: string;
  label: string;
  type: "dashed" | "dotted" | "solid" | "triangle" | "blip" | "ring";
}) {
  return (
    <div className="flex items-center gap-1.5">
      <svg width="18" height="12" viewBox="0 0 18 12" className="shrink-0">
        {type === "dashed" && (
          <line x1="0" y1="6" x2="18" y2="6" stroke={color} strokeWidth="2.5" strokeDasharray="4 3" />
        )}
        {type === "dotted" && (
          <line x1="0" y1="6" x2="18" y2="6" stroke={color} strokeWidth="2.5" strokeDasharray="4 3" />
        )}
        {type === "solid" && (
          <>
            <line x1="0" y1="6" x2="15" y2="6" stroke={color} strokeWidth="2" />
            <circle cx="16" cy="6" r="2" fill={color} />
          </>
        )}
        {type === "triangle" && (
          <polygon points="9,1 4,11 14,11" fill={color} />
        )}
        {type === "blip" && (
          <>
            <circle cx="9" cy="6" r="5" fill={color} opacity="0.3" />
            <circle cx="9" cy="6" r="3.5" fill={color} />
          </>
        )}
        {type === "ring" && (
          <circle cx="9" cy="6" r="5" fill="none" stroke={color} strokeWidth="1.5" />
        )}
      </svg>
      <span className="text-[11px] font-semibold" style={{ color: "rgba(255,255,255,0.8)" }}>
        {label}
      </span>
    </div>
  );
}
