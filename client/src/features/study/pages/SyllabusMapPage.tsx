import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, ChevronDown, ChevronRight, BookOpen, ExternalLink, CheckCircle2, Circle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

const STORAGE_KEY = "syllabus_objectives_v1";

function loadLocalCompletions(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalCompletions(map: Record<string, boolean>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

interface SyllabusItem {
  id: string;
  number: number;
  title: string;
  summary: string;
  accentColor: string;
  accentBg: string;
  topics: string[];
  studyTopicId?: string;
}

const MCA_SYLLABUS: SyllabusItem[] = [
  {
    id: "navigation",
    number: 1,
    title: "Navigation",
    summary: "Chart work, passage planning, position fixing, electronic systems, radar and meteorology",
    accentColor: "#60a5fa",
    accentBg: "rgba(96,165,250,0.1)",
    topics: [
      "Chart work — symbols, projections, and Admiralty publications",
      "Compasses — magnetic and gyro, correction of courses and bearings",
      "Passage planning — appraisal, planning, execution, monitoring",
      "Tidal calculations — heights, streams, tidal diamonds",
      "Position fixing — traditional and electronic methods",
      "Electronic navigation — ECDIS, GPS, AIS operation and limitations",
      "Radar — operation, performance, plotting, ARPA, collision avoidance",
      "Meteorology — weather systems, fronts, forecasting, tropical revolving storms",
      "Bridge watchkeeping — STCW requirements, lookout, handover procedures",
    ],
    studyTopicId: "navigation",
  },
  {
    id: "colregs",
    number: 2,
    title: "Collision Regulations",
    summary: "COLREGs Rules 1–38, Annexes, lights, shapes, sound signals and restricted visibility",
    accentColor: "#f472b6",
    accentBg: "rgba(244,114,182,0.1)",
    topics: [
      "Part A — General (Rules 1–3): application, definitions",
      "Part B — Steering and Sailing (Rules 4–19): look-out, safe speed, risk, action",
      "Part C — Lights and Shapes (Rules 20–31): power, sailing, NUC, restricted, anchored",
      "Part D — Sound and Light Signals (Rules 32–37)",
      "Part E — Exemptions (Rule 38)",
      "Annexes — light positions, sound appliances, distress signals",
      "Restricted visibility — Rule 19 procedures",
      "Responsibilities between vessel types",
    ],
    studyTopicId: "colregs",
  },
  {
    id: "stability",
    number: 3,
    title: "Stability",
    summary: "Principles of ship stability, calculations, free surfaces, loading and damage control",
    accentColor: "#34d399",
    accentBg: "rgba(52,211,153,0.1)",
    topics: [
      "Basic principles — buoyancy, centre of gravity, centre of buoyancy",
      "Metacentric height (GM) — positive, negative and neutral stability",
      "GZ curves — righting levers, range of stability, area under curve",
      "Free surface effect — impact on effective GM",
      "Loading and trimming — effect on stability",
      "Freeboard and reserve buoyancy",
      "Damage stability — flooding, watertight integrity",
      "Stability information — stability booklet, loading conditions",
    ],
    studyTopicId: "stability",
  },
  {
    id: "firefighting",
    number: 4,
    title: "Firefighting and Fire Prevention",
    summary: "Fire triangle, classification, detection, SOLAS systems and crew duties",
    accentColor: "#fb923c",
    accentBg: "rgba(251,146,60,0.1)",
    topics: [
      "Fire triangle and classes of fire (A, B, C, D, F)",
      "Fire prevention — sources of ignition, fuel management",
      "Fixed firefighting systems — CO₂, FM200, sprinkler, foam",
      "Portable extinguishers — types, use and limitations",
      "Fire detection and alarm systems — smoke, heat, flame detectors",
      "SOLAS requirements for fire safety",
      "Fire dampers, fire doors and fire-resistant divisions",
      "Crew roles and duties in a fire emergency",
      "Muster and fire drill requirements",
    ],
    studyTopicId: "fire-safety",
  },
  {
    id: "safety",
    number: 5,
    title: "Safety and Survival",
    summary: "LSA Code, survival craft, EPIRBs, SARTs, MOB and GMDSS distress communications",
    accentColor: "#fbbf24",
    accentBg: "rgba(251,191,36,0.1)",
    topics: [
      "Life-saving appliances — LSA Code requirements for yachts",
      "Liferaft operation — launching, boarding, survival actions",
      "Lifeboat types and operation (where fitted)",
      "Personal survival equipment — lifejackets, immersion suits, EPEs",
      "EPIRBs — activation, registration, COSPAS-SARSAT system",
      "SARTs — radar transponders, use and limitations",
      "Pyrotechnics — parachute flares, hand flares, smoke signals",
      "Man overboard — immediate actions, recovery methods",
      "Muster, emergency drills and STCW requirements",
      "GMDSS overview — distress communications, DSC, channels",
    ],
    studyTopicId: "safety",
  },
  {
    id: "emergencies",
    number: 6,
    title: "Emergency Procedures",
    summary: "Flooding, grounding, collision, towing operations, helicopter evolutions and SAR",
    accentColor: "#f87171",
    accentBg: "rgba(248,113,113,0.1)",
    topics: [
      "Flooding — damage assessment, temporary repairs, pumping",
      "Grounding — immediate actions, kedging off, refloating",
      "Collision — immediate actions, damage assessment, distress",
      "Towing — taking and giving a tow, towline management",
      "Helicopter operations — deck preparation, winching procedures, signals",
      "SAR — IAMSAR, co-ordinator duties, search patterns",
      "Abandoning ship — sequence of actions, survival in water",
      "Distress, urgency and safety messages",
    ],
  },
  {
    id: "cargo",
    number: 7,
    title: "Cargo Handling and Stowage",
    summary: "Anchoring, mooring, berthing, deck work and tender operations",
    accentColor: "#a78bfa",
    accentBg: "rgba(167,139,250,0.1)",
    topics: [
      "Anchoring — types of anchor, scope, dragging, weighing",
      "Mooring — alongside, Med-moor, buoy, stern-to",
      "Berthing — approach, use of lines, springs",
      "Ropework and rigging — blocks, purchases, securing",
      "Deck equipment — windlass, capstan, winches, cleats",
      "Tender operations — seamanship, safety, davit operation",
      "Safe handling and stowage of equipment and stores",
      "Passage in heavy weather — preparation and precautions",
    ],
    studyTopicId: "seamanship",
  },
  {
    id: "medical",
    number: 8,
    title: "Medical Care",
    summary: "First aid responsibilities, Medical Guide for Ships and patient evacuation",
    accentColor: "#6ee7b7",
    accentBg: "rgba(110,231,183,0.1)",
    topics: [
      "First aid — duty of care, primary survey, DRSABC",
      "Resuscitation — CPR, AED use",
      "Treatment of injuries — cuts, burns, fractures, hypothermia",
      "Medical Guide for Ships — structure and use",
      "Radio medical advice — MRCC, telemedicine",
      "Medication carriage — STCW requirements for medical stores",
      "Medical reporting and patient documentation",
      "Medical evacuation — helicopter, diversion to port",
    ],
  },
  {
    id: "operations",
    number: 9,
    title: "Ship Operations and Watchkeeping",
    summary: "STCW watchkeeping, record keeping, MARPOL, port state control and official log books",
    accentColor: "#93c5fd",
    accentBg: "rgba(147,197,253,0.1)",
    topics: [
      "STCW watchkeeping — minimum requirements, rest hours",
      "Bridge procedures — standing orders, night orders, handover",
      "Engine room familiarisation — relevant systems for deck watchkeepers",
      "MARPOL — oil record book, garbage management plan, sewage",
      "Port state control — inspection process, deficiency categories",
      "Flag state requirements — certificates, surveys, documentation",
      "Official log books — entries, corrections, legal status",
      "SOLAS — certificate requirements for Small Commercial Vessels",
      "MCA Codes — MCA / HM Coastguard guidance for yachts",
    ],
  },
];

const TOPIC_KEY_POINTS: Record<string, string[]> = {
  "navigation:0": ["Admiralty chart symbols (1011A)", "Mercator vs gnomonic projection", "NP100 catalogue & BA publications"],
  "navigation:1": ["Variation = geographic difference", "Deviation = compass-specific error", "True → Magnetic → Compass (add East)"],
  "navigation:2": ["Four stages: Appraisal, Planning, Execution, Monitoring", "No-go zones, abort positions", "Weather routing & ETA planning"],
  "navigation:3": ["Rule of Twelfths for stream", "Secondary port time & height corrections", "Tidal diamonds vs atlases (NP337)"],
  "navigation:4": ["Running fix using transferred position line", "Cross-bearings ≥ 3 objects", "GPS accuracy & HDOP limitations"],
  "navigation:5": ["ECDIS type approval vs ENC licensing", "AIS Class A (mandatory) vs Class B", "GNSS integrity & RAIM"],
  "navigation:6": ["Radar equation & range calculation", "ARPA acquisition targets & TCPA/CPA", "Parallel indexing technique"],
  "navigation:7": ["Buys Ballot's Law (NH: low to left)", "Warm/cold/occluded front identification", "TRS 1-2-3 rule avoidance"],
  "navigation:8": ["10 hrs rest per 24h, 77 hrs per 7 days (STCW)", "Proper lookout by all available means (Rule 5)", "Watch handover: course, speed, traffic, weather"],

  "colregs:0": ["Rule 1: application on all waters", "Rule 3: definitions (NUC, RAM, CBD, restricted)", "Inland Rules apply on some US waterways"],
  "colregs:1": ["Rule 5: lookout by sight, hearing & radar", "Rule 8: positive early action", "Rule 17: stand-on may act when collision inevitable"],
  "colregs:2": ["Rule 22: visibility distances by vessel length", "Rule 25: sailing vessel lights (stern white)", "Rule 30: anchored vessel ball by day"],
  "colregs:3": ["Rule 34: short/long blasts meanings", "Rule 35: fog signals every 2 minutes", "Rule 37: distress signals cross-reference Annex IV"],
  "colregs:4": ["Rule 38: only for vessels under construction", "Limited exemptions from certain rules", "Flag state must verify exemption eligibility"],
  "colregs:5": ["Annex I: exact light positions & arcs", "Annex II: fishing vessels additional signals", "Annex IV: full distress signal list (21 types)"],
  "colregs:6": ["No special privileges for any vessel in fog", "Must proceed at safe speed (Rule 19b)", "Sound signals every 2 minutes at anchor"],
  "colregs:7": ["Pecking order: NUC > RAM > CBD > Fishing > Sailing > Power", "Overtaking vessel always gives way", "Head-on = both alter to starboard"],

  "stability:0": ["Centre of buoyancy (B) at centroid of underwater volume", "G remains fixed unless mass moved", "Upthrust equals weight of displaced water"],
  "stability:1": ["KM = KB + BM", "GM = KM − KG (positive = stable)", "Small GM = tender, large GM = stiff"],
  "stability:2": ["GZ = righting lever at angle of heel", "Vanishing angle = end of positive stability", "Area under GZ curve = dynamic stability (Joules)"],
  "stability:3": ["Free surface moment = volume × ρ × i", "Effective GM = GM − FS correction", "Divide tanks to minimise free surface"],
  "stability:4": ["Loading raises or lowers G depending on position vs G", "Low stow = stiffen, high stow = tender", "Use loading computer for accurate KG"],
  "stability:5": ["Load line zones (tropical, summer, winter)", "Reserve buoyancy = volume above waterline", "Freeboard marks on midship frame"],
  "stability:6": ["Upflooding of watertight compartments", "Lost buoyancy vs added weight method", "Emergency bilge sounding routine"],
  "stability:7": ["Stability booklet MCA approved", "Maximum KG vs draught curves", "Departure & arrival conditions always calculated"],

  "firefighting:0": ["Triangle: Oxygen + Fuel + Heat", "Class F = cooking oil fires (wet chemical)", "Extinguishing: remove one side of triangle"],
  "firefighting:1": ["Hot work permits & fire watch", "No smoking policies", "Keep flammables away from ignition sources"],
  "firefighting:2": ["CO₂ smothers but leaves no residue (clean up)", "FM200 = halon replacement, safe in occupied spaces", "Deluge system for engine rooms"],
  "firefighting:3": ["Water = Class A only, NEVER Class B/electrical", "CO₂ = Class B, C, electrical", "Foam = Class B (flammable liquid)"],
  "firefighting:4": ["Ionisation: fast for flaming fires", "Optical (photoelectric): better for slow smouldering", "Linear heat detection in machinery spaces"],
  "firefighting:5": ["Fire control plan posted & available to fire brigade", "International shore connection (ISC) dimensions", "SOLAS Ch II-2 applies to all vessels"],
  "firefighting:6": ["A-class divisions: steel frame, 60-min fire resistance", "B-class: 30-min, non-combustible materials", "Fire dampers auto-close on smoke detection"],
  "firefighting:7": ["Chief Officer = fire commander", "Chief Engineer = machinery space", "Roles on muster list, posted on board"],
  "firefighting:8": ["Monthly boat drill + monthly fire drill (SOLAS)", "Logged in official log book", "Fire pump & emergency generator tested weekly"],

  "safety:0": ["LSA Code Reg 4: liferaft capacity 6–25 persons", "Immersion suit donning < 2 minutes", "Lifejacket ≥ 150N for ocean voyages"],
  "safety:1": ["Painter line activates CO₂ inflation", "SOLAS Pack A: offshore, Pack B: inshore", "Huddle / HELP position to reduce heat loss"],
  "safety:2": ["Totally enclosed motor propelled (TEMPSC)", "Free-fall lifeboat release mechanism", "Weekly engine test & monthly full lowering"],
  "safety:3": ["PLB = personal, EPIRB = vessel-mounted", "Immersion suit SOLAS test 0°C for 6 hours", "Retro-reflective tape on all LSA"],
  "safety:4": ["406 MHz via COSPAS-SARSAT satellite", "Float-free bracket releases at 1–4 metres depth", "Registration with MCA/MMSI essential"],
  "safety:5": ["9 GHz radar transponder, visible 8+ NM", "12 battery sweeps minimum", "Mount as high as possible for range"],
  "safety:6": ["Parachute flare: burns > 40 sec at 300m altitude", "Hand flare: effective < 3 NM", "Orange smoke: daytime only"],
  "safety:7": ["Immediately: throw lifebuoy + light, MAYDAY, helm hard over", "Williamson Turn: 60° starboard, then 240° port back", "Scramble net + boarding ladder for recovery"],
  "safety:8": ["Monthly abandon ship & fire drill", "Certificate of proficiency (STCW VI/1)", "Muster list displayed in crew quarters"],
  "safety:9": ["DSC Channel 70 (VHF) for distress", "MAYDAY: 16 → DSC Ch70 → MAYDAY voice", "GMDSS sea areas A1–A4"],

  "emergencies:0": ["Sound all bilges immediately", "Cement box, collision mat, soft wood plugs", "Portable salvage pump capacity"],
  "emergencies:1": ["Do not immediately refloat if holed", "Kedge anchor to kedge off under power", "Assess tide state & structural damage first"],
  "emergencies:2": ["Close all watertight doors", "MAYDAY if sinking or serious injury", "Exchange: vessel names, IMO, position, damage"],
  "emergencies:3": ["Towline catenary reduces shock loading", "Bridle gives directional stability for tow", "Speed: max 3–4 knots to protect gear"],
  "emergencies:4": ["Clear & secure deck (no loose gear)", "Mark landing area with tape / helipad marking", "Static discharge wire touches deck first"],
  "emergencies:5": ["IAMSAR Manual Vol III on every SOLAS vessel", "OSC coordinates surface search", "Expanding square, sector, parallel track patterns"],
  "emergencies:6": ["Last resort when vessel is beyond saving", "Don lifejackets & immersion suits first", "HELP position reduces heat loss by 50%"],
  "emergencies:7": ["MAYDAY = grave & imminent danger (life)", "PAN PAN = urgency (person/vessel)", "SÉCURITÉ = safety message (nav hazard)"],

  "cargo:0": ["Scope = depth × 5–7 in good holding", "Dragging: check bearings every 15 mins", "Weighing: heave short before breaking out"],
  "cargo:1": ["Med-moor = stern-to + kedge anchor + 2 stern lines", "SWL vs MBL: SWL ≈ 20–25% of MBL", "Never use stoppers rated less than line"],
  "cargo:2": ["Port side alongside: port bow approach in no wind", "Springlines prevent surge", "Fenders deployed before arrival"],
  "cargo:3": ["Block & tackle: mechanical advantage = number of falls", "Snatch block to redirect pull", "NEVER exceed SWL stamped on blocks"],
  "cargo:4": ["Windlass: wildcat + warp drum", "Devil's claw for securing chain at anchor", "Capstan: rotating drum for warping"],
  "cargo:5": ["Speed limit inside marina typically 5 knots", "Drain plug always fitted before launch", "Weight limits posted on davit placard"],
  "cargo:6": ["COSHH assessment before using chemicals", "Assess load path before lifting", "Secure stores against heavy weather rolling"],
  "cargo:7": ["Jackstay rigged before departure into heavy weather", "Double lashings on all deck equipment", "One hand for ship — clip on in 30+ knots"],

  "medical:0": ["DRSABC: Danger, Response, Shout, Airway, Breathing, Circulation", "Primary survey before treatment", "Duty of care to all on board"],
  "medical:1": ["30 compressions : 2 breaths ratio", "Compression rate 100–120 per minute", "AED as soon as available — every 2 mins"],
  "medical:2": ["Burns: cool with running water 20 mins", "Fractures: immobilise joint above & below", "Hypothermia: horizontal, dry, warm slowly"],
  "medical:3": ["Ship Captain's Medical Guide (SCMG) on board", "Use index for symptom → chapter", "Drug tables & dosage in appendix"],
  "medical:4": ["UK: call MRCC on Ch16 for radio medical advice", "CIRM (Italy) for international waters", "24/7 telemedicine service"],
  "medical:5": ["STCW Reg VI/4 — medical first aid training", "Controlled drugs: double-locked, logged", "MCA medical stores list (MGN 401)"],
  "medical:6": ["Record all treatment in official log book", "Notify MCA of serious injury or death at sea", "P&I club to be notified for liability"],
  "medical:7": ["MRCC coordinates helicopter evacuation", "Stretcher: horizontal lowering for spinal", "Vessel may need to divert to nearest port"],

  "operations:0": ["Minimum 10 hours rest in any 24-hour period", "Minimum 77 hours rest in any 7-day period", "Rest hours recorded, signed, and kept 1 year"],
  "operations:1": ["Master's night orders: specific to conditions each night", "Handover includes: course, traffic, weather, alarms", "Standing orders: permanent bridge procedures"],
  "operations:2": ["Bilge alarm = inspect machinery space immediately", "Generator changeover: parallel before disconnecting", "Report fuel and bilge levels each watch"],
  "operations:3": ["Oil record book: every transfer logged", "Garbage management plan posted on board", "Sewage discharge: 12 NM offshore, or treatment plant"],
  "operations:4": ["Paris MOU covers European waters", "Detention if > 2 deficiencies or critical deficiency", "Know your flag state certificates"],
  "operations:5": ["Flag state certificates: Safe Manning, SOLAS, Load Line", "Interim certificates valid 5 months only", "Full survey required for renewal"],
  "operations:6": ["Official log = legal document, admissible in court", "Corrections: single line through error, initials", "All significant events within 24 hours"],
  "operations:7": ["SOLAS Ch III (LSA), Ch V (navigation safety)", "Small Commercial Vessel Code (SCV)", "Certificate of Compliance issued by flag state"],
  "operations:8": ["Large Commercial Yacht Code (LY3)", "Applies to vessels > 24m LH & commercially operated", "MCA surveyor for yacht inspection"],
};

const SECTION_COLOR_PAIRS = [
  { num: "#3b82f6", badge: "rgba(59,130,246,0.18)" },
  { num: "#f472b6", badge: "rgba(244,114,182,0.18)" },
  { num: "#34d399", badge: "rgba(52,211,153,0.18)" },
  { num: "#fb923c", badge: "rgba(251,146,60,0.18)" },
  { num: "#fbbf24", badge: "rgba(251,191,36,0.18)" },
  { num: "#f87171", badge: "rgba(248,113,113,0.18)" },
  { num: "#a78bfa", badge: "rgba(167,139,250,0.18)" },
  { num: "#6ee7b7", badge: "rgba(110,231,183,0.18)" },
  { num: "#93c5fd", badge: "rgba(147,197,253,0.18)" },
];

function SyllabusSection({
  item,
  onStudyClick,
  completedMap,
  onToggleObjective,
}: {
  item: SyllabusItem;
  onStudyClick?: (topicId: string) => void;
  completedMap: Record<string, boolean>;
  onToggleObjective: (key: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [expandedBullet, setExpandedBullet] = useState<number | null>(null);
  const colorPair = SECTION_COLOR_PAIRS[(item.number - 1) % SECTION_COLOR_PAIRS.length];
  const completedCount = item.topics.filter((_, i) => completedMap[`${item.id}:${i}`]).length;
  const totalCount = item.topics.length;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: (item.number - 1) * 0.04 }}
      style={{
        borderRadius: 16,
        border: `1px solid ${item.accentColor}22`,
        background: "rgba(255,255,255,0.025)",
        overflow: "hidden",
      }}
    >
      {/* Section header row */}
      <button
        className="w-full flex items-center gap-3 p-4 text-left"
        onClick={() => setExpanded((e) => !e)}
      >
        {/* Number badge */}
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: colorPair.badge,
            border: `1px solid ${item.accentColor}33`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 900, color: colorPair.num }}>
            {item.number}
          </span>
        </div>

        {/* Title + summary */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 14, fontWeight: 800, color: "#ffffff", lineHeight: 1.2 }}>
            {item.title}
          </p>
          <p style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginTop: 2, lineHeight: 1.4 }}>
            {item.summary}
          </p>
          {/* Section progress bar — always visible */}
          <div style={{ marginTop: 5, display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ flex: 1, height: 3, borderRadius: 2, background: "rgba(255,255,255,0.07)", overflow: "hidden" }}>
              <div style={{
                height: "100%", borderRadius: 2, transition: "width 0.4s ease",
                width: `${pct}%`,
                background: completedCount === totalCount && totalCount > 0
                  ? "linear-gradient(90deg, #4ade80, #22d3ee)"
                  : `linear-gradient(90deg, ${item.accentColor}cc, ${item.accentColor})`,
              }} />
            </div>
            <span style={{
              fontSize: 9, fontWeight: 800,
              color: completedCount === totalCount && totalCount > 0 ? "#4ade80" : item.accentColor,
            }}>
              {pct}%
            </span>
          </div>
        </div>

        {/* Right badges + chevron */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <span style={{
            fontSize: 10, fontWeight: 700,
            color: completedCount === totalCount && totalCount > 0 ? "#4ade80" : completedCount > 0 ? item.accentColor : "rgba(255,255,255,0.25)",
            padding: "2px 7px", borderRadius: 10,
            background: completedCount === totalCount && totalCount > 0 ? "rgba(74,222,128,0.12)" : completedCount > 0 ? item.accentBg : "rgba(255,255,255,0.04)",
            border: `1px solid ${completedCount === totalCount && totalCount > 0 ? "rgba(74,222,128,0.3)" : completedCount > 0 ? item.accentColor + "33" : "rgba(255,255,255,0.08)"}`,
          }}>
            {completedCount}/{totalCount}
          </span>
          {item.studyTopicId && (
            <span
              onClick={(e) => { e.stopPropagation(); onStudyClick?.(item.studyTopicId!); }}
              style={{
                fontSize: 10, fontWeight: 700, color: item.accentColor,
                padding: "2px 8px", borderRadius: 10, background: item.accentBg,
                border: `1px solid ${item.accentColor}33`,
                display: "flex", alignItems: "center", gap: 3, cursor: "pointer",
              }}
            >
              Study <ExternalLink style={{ width: 9, height: 9 }} />
            </span>
          )}
          <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown style={{ width: 16, height: 16, color: "rgba(255,255,255,0.25)" }} />
          </motion.div>
        </div>
      </button>

      {/* Expanded topic list */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ overflow: "hidden" }}
          >
            <div style={{ padding: "0 16px 14px 16px" }}>
              <div style={{ height: 1, background: `${item.accentColor}18`, marginBottom: 12 }} />
              <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
                {item.topics.map((topic, i) => {
                  const objKey = `${item.id}:${i}`;
                  const done = !!completedMap[objKey];
                  const isBulletExpanded = expandedBullet === i;
                  const keyPoints = TOPIC_KEY_POINTS[objKey];

                  return (
                    <div key={i}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 10,
                          padding: "8px 0",
                          borderBottom: (!isBulletExpanded && i < item.topics.length - 1)
                            ? "1px solid rgba(255,255,255,0.04)" : "none",
                        }}
                      >
                        {/* Checkbox — tap to toggle completion */}
                        <button
                          onClick={() => onToggleObjective(objKey)}
                          style={{ background: "none", border: "none", cursor: "pointer", padding: 0, flexShrink: 0, marginTop: 1 }}
                          aria-label={done ? "Mark incomplete" : "Mark complete"}
                        >
                          {done ? (
                            <CheckCircle2 style={{ width: 15, height: 15, color: "#4ade80" }} />
                          ) : (
                            <Circle style={{ width: 15, height: 15, color: "rgba(255,255,255,0.2)" }} />
                          )}
                        </button>

                        {/* Topic text — tap to expand key concepts */}
                        <button
                          onClick={() => setExpandedBullet(isBulletExpanded ? null : i)}
                          style={{ background: "none", border: "none", cursor: "pointer", padding: 0, flex: 1, textAlign: "left" }}
                        >
                          <p style={{
                            fontSize: 12,
                            color: done ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.75)",
                            lineHeight: 1.5, margin: 0,
                            textDecoration: done ? "line-through" : "none",
                            transition: "color 0.2s",
                          }}>
                            {topic}
                          </p>
                        </button>

                        {/* Expand toggle icon */}
                        {keyPoints && (
                          <button
                            onClick={() => setExpandedBullet(isBulletExpanded ? null : i)}
                            style={{ background: "none", border: "none", cursor: "pointer", padding: 0, flexShrink: 0, marginTop: 2 }}
                            aria-label="Show key concepts"
                          >
                            <motion.div animate={{ rotate: isBulletExpanded ? 90 : 0 }} transition={{ duration: 0.15 }}>
                              <ChevronRight style={{ width: 12, height: 12, color: isBulletExpanded ? item.accentColor : "rgba(255,255,255,0.2)" }} />
                            </motion.div>
                          </button>
                        )}
                      </div>

                      {/* Inline key concepts expansion */}
                      <AnimatePresence>
                        {isBulletExpanded && keyPoints && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.18 }}
                            style={{ overflow: "hidden" }}
                          >
                            <div style={{
                              margin: "0 0 8px 25px",
                              padding: "10px 12px",
                              borderRadius: 10,
                              background: `${item.accentColor}09`,
                              border: `1px solid ${item.accentColor}20`,
                            }}>
                              <p style={{ fontSize: 9, fontWeight: 800, color: item.accentColor, margin: "0 0 6px", textTransform: "uppercase", letterSpacing: "0.12em" }}>
                                Key Concepts
                              </p>
                              {keyPoints.map((kp, ki) => (
                                <div key={ki} style={{ display: "flex", gap: 6, marginBottom: ki < keyPoints.length - 1 ? 4 : 0 }}>
                                  <span style={{ fontSize: 10, color: item.accentColor, flexShrink: 0, marginTop: 1 }}>·</span>
                                  <p style={{ fontSize: 11, color: "rgba(255,255,255,0.6)", margin: 0, lineHeight: 1.45 }}>{kp}</p>
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function SyllabusMapPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const qc = useQueryClient();

  // Server-backed completions (authenticated users)
  const { data: serverCompletions, isLoading: serverLoading } = useQuery<string[]>({
    queryKey: ["/api/syllabus/completions"],
    queryFn: async () => {
      const res = await fetch("/api/syllabus/completions");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!user,
    staleTime: 30_000,
  });

  // Build completedMap: server data if authenticated (avoid local fallback during load to prevent flicker)
  const [localMap, setLocalMap] = useState<Record<string, boolean>>(() => loadLocalCompletions());
  const completedMap: Record<string, boolean> = user
    ? serverCompletions
      ? Object.fromEntries(serverCompletions.map((id) => [id, true]))
      : {}
    : localMap;

  // Toggle mutation: accepts { key, isCurrentlyComplete } derived from rendered completedMap
  const toggleMutation = useMutation({
    mutationFn: async ({ key, isCurrentlyComplete }: { key: string; isCurrentlyComplete: boolean }) => {
      const method = isCurrentlyComplete ? "DELETE" : "POST";
      const res = await fetch(`/api/syllabus/completions/${encodeURIComponent(key)}`, { method });
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<{ completed: boolean }>;
    },
    onMutate: async ({ key, isCurrentlyComplete }) => {
      await qc.cancelQueries({ queryKey: ["/api/syllabus/completions"] });
      const prev = qc.getQueryData<string[]>(["/api/syllabus/completions"]) ?? [];
      const next = isCurrentlyComplete ? prev.filter((k) => k !== key) : [...prev, key];
      qc.setQueryData(["/api/syllabus/completions"], next);
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      qc.setQueryData(["/api/syllabus/completions"], ctx?.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["/api/syllabus/completions"] });
    },
  });

  const handleToggleObjective = (key: string) => {
    if (user) {
      const isCurrentlyComplete = completedMap[key] ?? false;
      toggleMutation.mutate({ key, isCurrentlyComplete });
    } else {
      // localStorage fallback for unauthenticated users
      setLocalMap((prev) => {
        const next = { ...prev, [key]: !prev[key] };
        saveLocalCompletions(next);
        return next;
      });
    }
  };

  const totalObjectives = MCA_SYLLABUS.reduce((acc, item) => acc + item.topics.length, 0);
  const completedObjectives = Object.values(completedMap).filter(Boolean).length;
  const overallPct = totalObjectives > 0 ? Math.round((completedObjectives / totalObjectives) * 100) : 0;

  return (
    <div style={{ minHeight: "100dvh", background: "#020a18" }}>
      <div style={{ padding: "16px 16px 112px", display: "flex", flexDirection: "column", gap: 16 }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, paddingTop: 4 }}>
          <Link
            href="/study"
            style={{
              width: 32, height: 32, borderRadius: "50%",
              display: "flex", alignItems: "center", justifyContent: "center",
              background: "rgba(255,255,255,0.07)",
              color: "rgba(255,255,255,0.6)",
              textDecoration: "none",
              flexShrink: 0,
            }}
          >
            <ArrowLeft style={{ width: 16, height: 16 }} />
          </Link>
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 900, color: "#ffffff", margin: 0, lineHeight: 1.2 }}>
              Full Syllabus Map
            </h1>
            <p style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", margin: 0, marginTop: 2 }}>
              MCA OOW Yachts &lt;3000 GT — MSN 1858 oral examination syllabus
            </p>
          </div>
        </div>

        {/* Intro banner */}
        <div
          style={{
            borderRadius: 16,
            padding: "14px 16px",
            background: "linear-gradient(135deg, rgba(59,130,246,0.1), rgba(6,182,212,0.05))",
            border: "1px solid rgba(59,130,246,0.18)",
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
          }}
        >
          <BookOpen style={{ width: 18, height: 18, color: "#60a5fa", flexShrink: 0, marginTop: 1 }} />
          <div>
            <p style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.85)", margin: 0, lineHeight: 1.4 }}>
              Official MCA oral examination syllabus
            </p>
            <p style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", margin: 0, marginTop: 3, lineHeight: 1.5 }}>
              Tap a topic to see key concepts. Tick the circle to mark it studied. Progress is saved to your account.
            </p>
          </div>
        </div>

        {/* Overall progress */}
        <div style={{ borderRadius: 12, padding: "12px 14px", background: "rgba(74,222,128,0.06)", border: "1px solid rgba(74,222,128,0.15)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.6)" }}>Learning Objectives</span>
            <span style={{ fontSize: 11, fontWeight: 800, color: completedObjectives === totalObjectives && completedObjectives > 0 ? "#4ade80" : "rgba(255,255,255,0.6)" }}>
              {completedObjectives} / {totalObjectives} · {overallPct}%
            </span>
          </div>
          <div style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
            <div style={{ height: "100%", borderRadius: 2, background: "linear-gradient(90deg, #22d3ee, #4ade80)", width: `${overallPct}%`, transition: "width 0.4s ease" }} />
          </div>
        </div>

        {/* Syllabus sections */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {MCA_SYLLABUS.map((item) => (
            <SyllabusSection
              key={item.id}
              item={item}
              onStudyClick={(topicId) => navigate(`/study/topic/${topicId}`)}
              completedMap={completedMap}
              onToggleObjective={handleToggleObjective}
            />
          ))}
        </div>

        {/* Footer note */}
        <div
          style={{
            borderRadius: 12,
            padding: "12px 14px",
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          <p style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", margin: 0, lineHeight: 1.5, textAlign: "center" }}>
            Based on MCA MSN 1858(M) — OOW Yachts &lt;3000 GT<br />
            Always verify current requirements with the MCA
          </p>
        </div>
      </div>
    </div>
  );
}
