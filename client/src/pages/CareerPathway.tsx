import React from "react";
import { useTheme } from "@/hooks/use-theme";

interface Stage {
  id: string;
  step: string;
  title: string;
  meta: string;
  courses: string[];
  cert: string;
  certSub: string;
  accentFrom: string;
  accentTo: string;
  glowLight: string;
  glowDark: string;
}

const stages: Stage[] = [
  {
    id: "stcw",
    step: "01",
    title: "STCW Foundation",
    meta: "Required for all crew before going to sea",
    courses: [
      "Fire Fighting & Fire Prevention",
      "Personal Safety & Social Responsibilities",
      "Personal Survival Techniques",
      "Elementary First Aid",
      "Proficiency in Security Awareness",
    ],
    cert: "STCW Basic Safety",
    certSub: "Mandatory entry requirement",
    accentFrom: "#3b82f6",
    accentTo: "#0ea5e9",
    glowLight: "rgba(59,130,246,0.12)",
    glowDark: "rgba(59,130,246,0.28)",
  },
  {
    id: "oow",
    step: "02",
    title: "Officer of the Watch",
    meta: "36 months sea service · RYA Yachtmaster Offshore",
    courses: [
      "Efficient Deck Hand (EDH)",
      "General Ships Knowledge",
      "OOW Navigation & Radar",
      "Proficiency in Survival Craft & Rescue Boats",
      "GMDSS GOC Radio",
      "ECDIS",
      "HELM — Operational Level",
      "Complete Training Record Book",
      "MCA Oral Examination",
    ],
    cert: "MCA OOW Certificate",
    certSub: "Yachts under 3,000 GT",
    accentFrom: "#06b6d4",
    accentTo: "#0891b2",
    glowLight: "rgba(6,182,212,0.12)",
    glowDark: "rgba(6,182,212,0.28)",
  },
  {
    id: "cm",
    step: "03",
    title: "Chief Mate",
    meta: "No additional sea time required from OOW",
    courses: [
      "RYA Yachtmaster Ocean",
      "Proficiency in Medical First Aid",
      "HELM — Management Level",
      "Advanced Fire Fighting",
      "MCA Endorsement Application",
    ],
    cert: "MCA Chief Mate Certificate",
    certSub: "Yachts under 3,000 GT",
    accentFrom: "#818cf8",
    accentTo: "#6366f1",
    glowLight: "rgba(129,140,248,0.12)",
    glowDark: "rgba(129,140,248,0.28)",
  },
];

const masterCourses = [
  "Stability — Master Yachts",
  "Business & Law — Master Yachts",
  "Navigation, Radar & ARPA Simulator",
  "Seamanship & Meteorology — Master Yachts",
  "Proficiency in Medical Care",
  "HELM — Management Level",
  "MCA Celestial Navigation & Written Exam",
  "MCA Oral Examination",
];

function CoursePill({
  text,
  accentFrom,
  theme,
}: {
  text: string;
  accentFrom: string;
  theme: string;
}) {
  const isLight = theme === "light";
  return (
    <div className="flex items-start gap-2">
      <div
        className="w-1 h-1 rounded-full shrink-0 mt-[5px]"
        style={{ background: accentFrom, opacity: 0.75 }}
      />
      <span
        className="text-[12px] leading-snug"
        style={{ color: isLight ? "rgba(51,65,85,0.85)" : "rgba(203,213,225,0.85)" }}
      >
        {text}
      </span>
    </div>
  );
}

function ConnectorArrow({ theme }: { theme: string }) {
  const isLight = theme === "light";
  const lineColor = isLight ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.12)";
  const arrowColor = isLight ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.2)";
  return (
    <>
      {/* Horizontal connector — desktop */}
      <div className="hidden sm:flex items-center self-stretch px-1 shrink-0">
        <div className="flex items-center">
          <div
            className="h-px"
            style={{ width: 20, background: lineColor }}
          />
          <svg width="7" height="11" viewBox="0 0 7 11" fill="none">
            <path
              d="M1 1L6 5.5L1 10"
              stroke={arrowColor}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {/* Vertical connector — mobile */}
      <div className="flex sm:hidden flex-col items-center py-1 shrink-0">
        <div
          className="w-px"
          style={{ height: 20, background: lineColor }}
        />
        <svg width="11" height="7" viewBox="0 0 11 7" fill="none">
          <path
            d="M1 1L5.5 6L10 1"
            stroke={arrowColor}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </>
  );
}

function StageCard({
  stage,
  theme,
  below,
}: {
  stage: Stage;
  theme: string;
  below?: React.ReactNode;
}) {
  const isLight = theme === "light";
  const isNight = theme === "night";

  const cardBg = isLight
    ? "rgba(255,255,255,0.9)"
    : isNight
    ? "rgba(30,4,4,0.7)"
    : "rgba(255,255,255,0.04)";

  const cardBorder = isLight
    ? `${stage.accentFrom}30`
    : isNight
    ? "rgba(180,40,40,0.2)"
    : "rgba(255,255,255,0.07)";

  const glow = isLight ? stage.glowLight : stage.glowDark;

  const metaColor = isLight
    ? "rgba(71,85,105,0.85)"
    : isNight
    ? "rgba(200,100,100,0.7)"
    : "rgba(148,163,184,0.85)";

  const certBg = isLight
    ? `${stage.accentFrom}10`
    : `${stage.accentFrom}18`;

  const certSubColor = isLight
    ? "rgba(71,85,105,0.7)"
    : "rgba(148,163,184,0.75)";

  return (
    <div className="flex items-start gap-0 w-full sm:w-auto">
      <div className="flex flex-col w-full sm:w-auto">
        <div
          className="flex flex-col rounded-2xl overflow-hidden shrink-0 w-full sm:w-56"
          style={{
            background: cardBg,
            border: `1px solid ${cardBorder}`,
            boxShadow: `0 0 36px ${glow}, 0 1px 3px rgba(0,0,0,${isLight ? "0.06" : "0.2"})`,
          }}
        >
          {/* Top accent strip */}
          <div
            className="w-full h-[3px] shrink-0"
            style={{
              background: `linear-gradient(90deg, ${stage.accentFrom}, ${stage.accentTo})`,
            }}
          />

          <div className="flex flex-col px-4 pt-4 pb-4 gap-3">
            {/* Stage label + title */}
            <div>
              <div
                className="text-[10.5px] font-bold tracking-[0.2em] uppercase mb-1.5"
                style={{ color: stage.accentFrom }}
              >
                Stage {stage.step}
              </div>
              <div
                className="font-bold text-[14.5px] leading-tight tracking-tight"
                style={{ color: isLight ? "#0f172a" : isNight ? "rgba(255,200,200,0.9)" : "white" }}
              >
                {stage.title}
              </div>
              <div
                className="text-[11px] leading-snug mt-1"
                style={{ color: metaColor }}
              >
                {stage.meta}
              </div>
            </div>

            {/* Divider */}
            <div
              className="w-full h-px"
              style={{
                background: isLight
                  ? "rgba(0,0,0,0.06)"
                  : "rgba(255,255,255,0.06)",
              }}
            />

            {/* Course list */}
            <div className="flex flex-col gap-[6px]">
              {stage.courses.map((course, i) => (
                <CoursePill
                  key={i}
                  text={course}
                  accentFrom={stage.accentFrom}
                  theme={theme}
                />
              ))}
            </div>

            {/* Spacer */}
            <div className="flex-1" />

            {/* Cert badge */}
            <div
              className="rounded-xl px-3 py-2.5 text-center"
              style={{
                background: certBg,
                border: `1px solid ${stage.accentFrom}35`,
              }}
            >
              <div
                className="text-[10px] font-bold uppercase tracking-widest mb-0.5"
                style={{ color: stage.accentFrom }}
              >
                Certification
              </div>
              <div
                className="font-bold text-[12.5px] leading-tight"
                style={{ color: isLight ? "#0f172a" : isNight ? "rgba(255,200,200,0.9)" : "white" }}
              >
                {stage.cert}
              </div>
              <div className="text-[10.5px] mt-0.5" style={{ color: certSubColor }}>
                {stage.certSub}
              </div>
            </div>
          </div>
        </div>

        {below}
      </div>
    </div>
  );
}

function MedicalMiniCard({ theme }: { theme: string }) {
  const isLight = theme === "light";
  const isNight = theme === "night";
  return (
    <div
      className="rounded-xl overflow-hidden mt-2 shrink-0 w-full sm:w-56"
      style={{
        background: isLight
          ? "rgba(20,184,166,0.07)"
          : isNight
          ? "rgba(20,100,90,0.15)"
          : "rgba(20,184,166,0.08)",
        border: `1px solid rgba(20,184,166,${isLight ? "0.25" : "0.22"})`,
        boxShadow: "0 0 16px rgba(20,184,166,0.10)",
      }}
    >
      <div
        className="w-full h-[2px]"
        style={{ background: "linear-gradient(90deg, #14b8a6, #0d9488)" }}
      />
      <div className="flex items-center gap-3 px-4 py-2.5">
        <div
          className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold"
          style={{
            background: "rgba(20,184,166,0.18)",
            border: "1px solid rgba(20,184,166,0.35)",
            color: "#14b8a6",
          }}
        >
          +
        </div>
        <div>
          <div
            className="font-semibold text-[12px] leading-tight"
            style={{ color: isLight ? "#0f172a" : isNight ? "rgba(255,200,200,0.9)" : "white" }}
          >
            ENG 1 Medical
          </div>
          <div
            className="text-[10.5px] mt-0.5"
            style={{ color: "rgba(20,184,166,0.8)" }}
          >
            MCA approved doctor · required before sea service
          </div>
        </div>
      </div>
    </div>
  );
}

function MasterStageCard({ theme }: { theme: string }) {
  const isLight = theme === "light";
  const isNight = theme === "night";

  const cardBg = isLight
    ? "rgba(255,255,255,0.9)"
    : isNight
    ? "rgba(30,4,4,0.7)"
    : "rgba(255,255,255,0.025)";

  const cardBorder = isLight
    ? "rgba(251,191,36,0.3)"
    : isNight
    ? "rgba(180,40,40,0.2)"
    : "rgba(255,255,255,0.07)";

  const divider = isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.06)";
  const headingColor = isLight ? "#0f172a" : isNight ? "rgba(255,200,200,0.9)" : "white";
  const metaColor = isLight ? "rgba(71,85,105,0.8)" : isNight ? "rgba(200,100,100,0.6)" : "rgba(148,163,184,0.7)";

  return (
    <div className="flex items-start w-full sm:w-auto">
      <div
        className="rounded-2xl overflow-hidden shrink-0 w-full sm:w-96"
        style={{
          background: cardBg,
          border: `1px solid ${cardBorder}`,
          boxShadow: `0 0 48px rgba(251,191,36,${isLight ? "0.10" : "0.18"}), 0 1px 3px rgba(0,0,0,${isLight ? "0.06" : "0.2"})`,
        }}
      >
        {/* Dual-colour top strip */}
        <div className="flex w-full h-[3px] shrink-0">
          <div
            className="flex-1"
            style={{ background: "linear-gradient(90deg, #fbbf24, #f59e0b)" }}
          />
          <div
            className="flex-1"
            style={{ background: "linear-gradient(90deg, #f97316, #ef4444)" }}
          />
        </div>

        <div className="px-5 pt-4 pb-2">
          <div
            className="text-[10.5px] font-bold tracking-[0.2em] uppercase mb-1"
            style={{ color: "#fbbf24" }}
          >
            Stage 04 · Master
          </div>
          <div className="font-bold text-[14.5px] leading-tight" style={{ color: headingColor }}>
            Shared Training Modules
          </div>
          <div className="text-[11px] mt-0.5" style={{ color: metaColor }}>
            Both pathways complete the same course list
          </div>
        </div>

        <div className="mx-5 my-3 h-px" style={{ background: divider }} />

        {/* Shared courses */}
        <div className="px-5 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-[6px]">
          {masterCourses.map((course, i) => (
            <div key={i} className="flex items-start gap-2">
              <div
                className="w-1 h-1 rounded-full shrink-0 mt-[5px]"
                style={{ background: "#fbbf24", opacity: 0.75 }}
              />
              <span
                className="text-[12px] leading-snug"
                style={{ color: isLight ? "rgba(51,65,85,0.85)" : "rgba(203,213,225,0.85)" }}
              >
                {course}
              </span>
            </div>
          ))}
        </div>

        <div className="mx-5 h-px" style={{ background: divider }} />

        {/* "Two routes" label */}
        <div className="flex items-center gap-3 px-5 py-2">
          <div className="flex-1 h-px" style={{ background: divider }} />
          <span
            className="text-[9.5px] uppercase tracking-widest font-semibold"
            style={{ color: isLight ? "rgba(71,85,105,0.5)" : "rgba(148,163,184,0.45)" }}
          >
            two routes to qualify
          </span>
          <div className="flex-1 h-px" style={{ background: divider }} />
        </div>

        {/* Route A + B */}
        <div className="flex flex-col sm:flex-row gap-3 px-5 pb-5">
          {/* Route A — 500GT */}
          <div
            className="flex-1 rounded-xl px-3 py-3"
            style={{
              background: isLight ? "rgba(251,191,36,0.09)" : "rgba(251,191,36,0.10)",
              border: "1px solid rgba(251,191,36,0.32)",
            }}
          >
            <div
              className="text-[9.5px] font-bold uppercase tracking-widest mb-1"
              style={{ color: "#fbbf24" }}
            >
              Route A
            </div>
            <div className="font-bold text-[13.5px] leading-tight" style={{ color: headingColor }}>
              Master 500GT
            </div>
            <div className="mt-2 h-px" style={{ background: "rgba(251,191,36,0.18)" }} />
            <div className="mt-2 space-y-1">
              <div className="text-[11px]" style={{ color: metaColor }}>
                <span className="font-semibold" style={{ color: headingColor }}>12 months</span> as OOW
              </div>
              <div className="text-[11px]" style={{ color: metaColor }}>
                <span className="font-semibold" style={{ color: headingColor }}>120 days</span> watchkeeping
              </div>
            </div>
            <div
              className="mt-3 rounded-lg px-2 py-1.5 text-center"
              style={{
                background: isLight ? "rgba(251,191,36,0.13)" : "rgba(251,191,36,0.14)",
                border: "1px solid rgba(251,191,36,0.28)",
              }}
            >
              <div className="font-bold text-[11.5px]" style={{ color: headingColor }}>
                MCA Master 500GT
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: "#fbbf24" }}>
                Yachts under 500 GT
              </div>
            </div>
          </div>

          {/* Route B — 3000GT */}
          <div
            className="flex-1 rounded-xl px-3 py-3"
            style={{
              background: isLight ? "rgba(249,115,22,0.09)" : "rgba(249,115,22,0.10)",
              border: "1px solid rgba(249,115,22,0.32)",
            }}
          >
            <div
              className="text-[9.5px] font-bold uppercase tracking-widest mb-1"
              style={{ color: "#f97316" }}
            >
              Route B
            </div>
            <div className="font-bold text-[13.5px] leading-tight" style={{ color: headingColor }}>
              Master 3000GT
            </div>
            <div className="mt-2 h-px" style={{ background: "rgba(249,115,22,0.18)" }} />
            <div className="mt-2 space-y-1">
              <div className="text-[11px]" style={{ color: metaColor }}>
                <span className="font-semibold" style={{ color: headingColor }}>24 months</span> as OOW
              </div>
              <div className="text-[11px]" style={{ color: metaColor }}>
                <span className="font-semibold" style={{ color: headingColor }}>240 days</span> watchkeeping
              </div>
            </div>
            <div
              className="mt-3 rounded-lg px-2 py-1.5 text-center"
              style={{
                background: isLight ? "rgba(249,115,22,0.13)" : "rgba(249,115,22,0.14)",
                border: "1px solid rgba(249,115,22,0.28)",
              }}
            >
              <div className="font-bold text-[11.5px]" style={{ color: headingColor }}>
                MCA Master 3000GT
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: "#f97316" }}>
                Yachts under 3,000 GT
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CareerPathway({ embedded = false }: { embedded?: boolean }) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const isNight = theme === "night";

  const pageBg = isLight
    ? "linear-gradient(160deg, #f1f5fb 0%, #e8eef8 60%, #edf2f9 100%)"
    : isNight
    ? "linear-gradient(160deg, #0d0202 0%, #120303 40%, #0a0101 100%)"
    : "linear-gradient(160deg, #030d1a 0%, #040f1e 40%, #050b15 100%)";

  const labelColor = isLight
    ? "rgba(71,85,105,0.7)"
    : isNight
    ? "rgba(180,80,80,0.7)"
    : "rgba(6,182,212,0.8)";

  const headingColor = isLight ? "#0f172a" : isNight ? "rgba(255,200,200,0.9)" : "white";
  const subtitleColor = isLight ? "rgba(71,85,105,0.65)" : isNight ? "rgba(180,80,80,0.6)" : "rgba(148,163,184,0.6)";

  const pillBg = isLight ? "rgba(0,0,0,0.04)" : "rgba(255,255,255,0.05)";
  const pillBorder = isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.08)";

  const dotColor = isNight ? "#b91c1c" : "#3b82f6";
  const dotGlow = isNight ? "#b91c1c" : "#3b82f6";

  const noteColor = isLight ? "rgba(100,116,139,0.6)" : isNight ? "rgba(120,40,40,0.7)" : "rgba(100,116,139,0.6)";

  const breadcrumbStages = [
    { title: "STCW", color: "#3b82f6" },
    { title: "OOW", color: "#06b6d4" },
    { title: "Chief Mate", color: "#818cf8" },
    { title: "Master", color: "#fbbf24" },
  ];

  const stageCards = (
    <>
      {/* Breadcrumb stage row */}
      <div className={embedded ? "mb-4" : "px-6 sm:px-10 mb-5 shrink-0"}>
        <div className="flex items-center gap-0 flex-wrap gap-y-2">
          {breadcrumbStages.map((s, i) => (
            <React.Fragment key={s.title}>
              <div className="flex items-center gap-1.5">
                <div
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    background: isNight ? "#b91c1c" : s.color,
                    boxShadow: `0 0 8px ${isNight ? "#b91c1c" : s.color}`,
                  }}
                />
                <span
                  className="text-[11px] font-semibold"
                  style={{ color: isNight ? "#b91c1c" : s.color }}
                >
                  {s.title}
                </span>
              </div>
              {i < breadcrumbStages.length - 1 && (
                <div
                  className="h-px mx-3"
                  style={{
                    background: isLight ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.07)",
                    minWidth: 16,
                    maxWidth: 44,
                  }}
                />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Stage cards — horizontally scrollable on sm+, stacked on mobile */}
      <div className={embedded ? "overflow-x-auto pb-2" : "flex-1 overflow-x-auto px-6 sm:px-10 pb-8"}>
        <div className="flex flex-col sm:flex-row sm:items-start sm:min-w-[1080px]">
          {stages.map((stage) => (
            <React.Fragment key={stage.id}>
              <StageCard
                stage={stage}
                theme={theme}
                below={stage.id === "stcw" ? <MedicalMiniCard theme={theme} /> : undefined}
              />
              <ConnectorArrow theme={theme} />
            </React.Fragment>
          ))}
          <MasterStageCard theme={theme} />
        </div>

        <p className="mt-4 text-[11px] text-center" style={{ color: noteColor }}>
          All pathways subject to MCA requirements. Sea time logged and verified via SeaPath.
        </p>
      </div>
    </>
  );

  if (embedded) {
    return <div className="font-sans flex flex-col">{stageCards}</div>;
  }

  return (
    <div className="min-h-screen font-sans flex flex-col" style={{ background: pageBg }}>
      {/* Header */}
      <div className="px-6 sm:px-10 pt-8 pb-6 flex items-end justify-between shrink-0 flex-wrap gap-4">
        <div>
          <div
            className="text-[10.5px] font-semibold uppercase tracking-[0.22em] mb-2"
            style={{ color: labelColor }}
          >
            SeaPath · MCA Compliance
          </div>
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-tight leading-none"
            style={{ color: headingColor }}
          >
            Deck Officer
            <span className="ml-3 font-light" style={{ color: subtitleColor }}>
              Career Pathway
            </span>
          </h1>
          <p className="text-sm mt-2" style={{ color: subtitleColor }}>
            Deckhand → Master 3,000 GT — MCA certified route
          </p>
        </div>

        <div
          className="flex items-center gap-2 px-4 py-2 rounded-full text-[12px] font-medium shrink-0"
          style={{ background: pillBg, border: `1px solid ${pillBorder}`, color: headingColor }}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ background: dotColor, boxShadow: `0 0 8px ${dotGlow}` }}
          />
          4 Stages · MCA Regulated
        </div>
      </div>

      {stageCards}
    </div>
  );
}
