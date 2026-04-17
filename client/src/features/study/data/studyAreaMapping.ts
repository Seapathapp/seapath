export interface StudyArea {
  id: string;
  label: string;
  description: string;
  emoji: string;
  color: string;
  bgColor: string;
  topicIds: string[];
}

export const STUDY_AREAS: StudyArea[] = [
  {
    id: "navigation",
    label: "Navigation",
    description: "Chartwork, passage planning, tides, compass, AIS, watchkeeping",
    emoji: "🧭",
    color: "#60a5fa",
    bgColor: "rgba(96,165,250,0.12)",
    topicIds: [
      "topic-navigation",
      "topic-seamanship",
      "topic-watchkeeping",
      "topic-compass",
      "topic-notices-mariners",
      "topic-ais-topic",
    ],
  },
  {
    id: "colregs",
    label: "COLREGs",
    description: "Collision regulations, nav lights, buoyage, radar & Rule 19",
    emoji: "🚢",
    color: "#a78bfa",
    bgColor: "rgba(167,139,250,0.12)",
    topicIds: [
      "topic-colregs",
      "topic-nav-lights",
      "topic-buoyage",
      "topic-radar-plotting",
    ],
  },
  {
    id: "safety",
    label: "Safety",
    description: "MOB, fire, grounding, flooding, distress comms, GMDSS, SAR, survival",
    emoji: "⚠️",
    color: "#f87171",
    bgColor: "rgba(248,113,113,0.12)",
    topicIds: [
      "topic-fire-safety",
      "topic-man-overboard",
      "topic-collision-response",
      "topic-grounding",
      "topic-flooding",
      "topic-mechanical-damage",
      "topic-distress-comms",
      "topic-sar-iamsar",
      "topic-survival",
      "topic-emergency-drills",
      "topic-gmdss",
    ],
  },
  {
    id: "stability",
    label: "Stability",
    description: "Ship stability, GM, GZ curves, load lines, watertight integrity, seaworthiness",
    emoji: "⚖️",
    color: "#34d399",
    bgColor: "rgba(52,211,153,0.12)",
    topicIds: [
      "topic-stability",
      "topic-watertight",
      "topic-heavy-weather",
      "topic-seaworthiness",
    ],
  },
  {
    id: "meteorology",
    label: "Meteorology",
    description: "Weather systems, fronts, forecasting, Beaufort scale, fog",
    emoji: "🌩️",
    color: "#fbbf24",
    bgColor: "rgba(251,191,36,0.12)",
    topicIds: ["topic-meteorology"],
  },
  {
    id: "engineering",
    label: "Engineering & Law",
    description: "MARPOL, ISM, ISPS, legislation, health & safety, maritime law, crew management",
    emoji: "⚙️",
    color: "#fb923c",
    bgColor: "rgba(251,146,60,0.12)",
    topicIds: [
      "topic-marpol",
      "topic-sopep-garbage",
      "topic-legislative",
      "topic-health-safety",
      "topic-imo-conventions",
      "topic-ism-code",
      "topic-isps-code",
      "topic-business-law",
      "topic-ly3",
      "topic-musters-drills",
      "topic-salvage",
      "topic-safe-manning",
      "topic-crew-agreement",
    ],
  },
];
