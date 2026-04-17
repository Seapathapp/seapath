export const MCA_OOW_CONSTANTS = {
  TOTAL_YACHT_SERVICE_MONTHS: 36,
  TOTAL_SEA_SERVICE_REQUIRED: 365,
  ACTUAL_SEA_SERVICE_REQUIRED: 250,
  MAX_YARD_DAYS_ALLOWED: 90,
  MAX_STANDBY_BLOCK: 14,
  EDH_ONBOARD_SERVICE_TARGET: 548,
  YACHT_RATING_ONBOARD_DAYS: 60,
};

export const MCA_ENGINEERING_CONSTANTS = {
  MAX_YARD_DAYS_REGISTRATION: 90,
};

export const TARGET_POSITIONS = [
  "Navigational Watch Rating",
  "Yacht Rating",
  "OOW Yacht <3000GT",
  "Chief Mate <3000GT",
  "Master <500GT",
  "Master <3000GT",
  "MEOL",
  "SV EOOW",
  "SV Chief Engineer <500GT",
  "SV Chief Engineer <3000GT",
] as const;

export type TargetPosition = (typeof TARGET_POSITIONS)[number];

export interface McaCertificationRule {
  certification: string;
  displayName: string;
  department: "deck" | "engineering";
  requiredSeaDays: number;
  requiredActualSeaDays: number;
  requiredYachtServiceMonths: number;
  requiredOnboardServiceDays: number;
  allowedVesselTypes: string[];
  minGT: number | null;
  maxGT: number | null;
  roleRequirements: string[];
  variesByPathway: boolean;
  requiredBridgeWatchDays?: number;
  requiredEngineeringSeaDays?: number;
  requiredEngineeringWatchkeepingDays?: number;
  requiredCertificates: string[];
  additionalCourses: {
    name: string;
    required: boolean;
    description: string;
  }[];
}

export const mcaCertificationRules: McaCertificationRule[] = [
  {
    certification: "NWR",
    displayName: "Navigational Watch Rating",
    department: "deck",
    requiredSeaDays: 0,
    requiredActualSeaDays: 0,
    requiredYachtServiceMonths: 0,
    requiredOnboardServiceDays: 60,
    allowedVesselTypes: ["yacht", "motor_yacht", "sailing_yacht"],
    minGT: null,
    maxGT: null,
    roleRequirements: ["Deckhand"],
    variesByPathway: false,
    requiredCertificates: ["stcw", "eng1", "nwr"],
    additionalCourses: [
      { name: "STCW Basic Safety Training", required: true, description: "Standards of Training, Certification and Watchkeeping" },
      { name: "ENG1 Medical Certificate", required: true, description: "Seafarer medical fitness certificate" },
      { name: "Navigational Watch Rating Certificate", required: true, description: "MCA Navigational Watch Rating Certificate" },
    ],
  },
  {
    certification: "Yacht_Rating",
    displayName: "Yacht Rating",
    department: "deck",
    requiredSeaDays: 0,
    requiredActualSeaDays: 0,
    requiredYachtServiceMonths: 0,
    requiredOnboardServiceDays: 60,
    allowedVesselTypes: ["yacht", "motor_yacht", "sailing_yacht"],
    minGT: null,
    maxGT: null,
    roleRequirements: ["Deckhand"],
    variesByPathway: false,
    requiredCertificates: ["stcw", "eng1", "yacht_rating"],
    additionalCourses: [
      { name: "STCW Basic Safety Training", required: true, description: "Standards of Training, Certification and Watchkeeping" },
      { name: "ENG1 Medical Certificate", required: true, description: "Seafarer medical fitness certificate" },
      { name: "Yacht Rating Certificate", required: true, description: "MCA Yacht Rating Certificate" },
    ],
  },
  {
    certification: "OOW_Yacht_3000",
    displayName: "OOW Yacht (<3000 GT)",
    department: "deck",
    requiredSeaDays: 365,
    requiredActualSeaDays: 250,
    requiredYachtServiceMonths: 36,
    requiredOnboardServiceDays: 548,
    allowedVesselTypes: ["yacht", "motor_yacht", "sailing_yacht"],
    minGT: null,
    maxGT: 3000,
    roleRequirements: ["Deckhand", "Yacht Rating", "Officer of the Watch"],
    variesByPathway: false,
    requiredCertificates: ["stcw", "eng1", "edh", "trb", "general_ships_knowledge", "oow_nav_radar", "pscrb", "gmdss_goc", "ecdis", "helm_operational"],
    additionalCourses: [
      { name: "Experienced Deckhand (EDH)", required: true, description: "MCA Experienced Deckhand — requires 18 months time held" },
      { name: "TRB", required: true, description: "Training Record Book — mandatory for OOW eligibility" },
      { name: "General Ships Knowledge", required: true, description: "MCA General Ships Knowledge module" },
      { name: "OOW Navigation & Radar", required: true, description: "MCA OOW Navigation and Radar module" },
      { name: "Proficiency in Survival Craft and Rescue", required: true, description: "STCW Proficiency in Survival Craft and Rescue Boats (PSCRB)" },
      { name: "GMDSS GOC Radio", required: true, description: "Global Maritime Distress and Safety System General Operator Certificate" },
      { name: "ECDIS", required: true, description: "Electronic Chart Display and Information System type-specific training" },
      { name: "Human Element, Leadership and Management (Operational Level)", required: true, description: "HELM (O) — Operational level leadership and management" },
    ],
  },
  {
    certification: "Chief_Mate_3000",
    displayName: "Chief Mate (<3000 GT)",
    department: "deck",
    requiredSeaDays: 0,
    requiredActualSeaDays: 0,
    requiredYachtServiceMonths: 12,
    requiredOnboardServiceDays: 0,
    allowedVesselTypes: ["yacht", "motor_yacht", "sailing_yacht"],
    minGT: null,
    maxGT: 3000,
    roleRequirements: ["Officer of the Watch", "Chief Mate"],
    variesByPathway: false,
    requiredCertificates: ["yachtmaster_ocean", "medical_first_aid", "helm_management", "advanced_fire_fighting"],
    additionalCourses: [
      { name: "Yachtmaster Ocean", required: true, description: "RYA/MCA Yachtmaster Ocean certificate (if not already held)" },
      { name: "Proficiency in Medical First Aid", required: true, description: "STCW medical first aid proficiency certificate" },
      { name: "Human Element, Leadership and Management (Management Level)", required: true, description: "HELM (M) — Management level leadership and management" },
      { name: "Advanced Fire Fighting", required: true, description: "STCW Advanced Fire Fighting certificate" },
    ],
  },
  {
    certification: "Master_Yacht_500",
    displayName: "Master (<500 GT)",
    department: "deck",
    requiredSeaDays: 0,
    requiredActualSeaDays: 0,
    requiredYachtServiceMonths: 12,
    requiredOnboardServiceDays: 0,
    allowedVesselTypes: ["yacht", "motor_yacht", "sailing_yacht"],
    minGT: null,
    maxGT: 500,
    roleRequirements: ["Officer of the Watch", "Master"],
    variesByPathway: false,
    requiredBridgeWatchDays: 120,
    requiredCertificates: ["yachtmaster_ocean", "medical_first_aid", "helm_management", "advanced_fire_fighting"],
    additionalCourses: [
      { name: "Yachtmaster Ocean", required: true, description: "RYA/MCA Yachtmaster Ocean certificate" },
      { name: "Proficiency in Medical First Aid", required: true, description: "STCW medical first aid proficiency certificate" },
      { name: "Human Element, Leadership and Management (Management Level)", required: true, description: "HELM (M) — Management level leadership and management" },
      { name: "Advanced Fire Fighting", required: true, description: "STCW Advanced Fire Fighting certificate" },
    ],
  },
  {
    certification: "Master_Yacht_3000",
    displayName: "Master (<3000 GT)",
    department: "deck",
    requiredSeaDays: 0,
    requiredActualSeaDays: 0,
    requiredYachtServiceMonths: 12,
    requiredOnboardServiceDays: 0,
    allowedVesselTypes: ["yacht", "motor_yacht", "sailing_yacht"],
    minGT: null,
    maxGT: 3000,
    roleRequirements: ["Officer of the Watch", "Chief Mate", "Master"],
    variesByPathway: false,
    requiredBridgeWatchDays: 240,
    requiredCertificates: ["stability_master", "business_law_master", "nav_radar_arpa_management", "seamanship_met_master", "medical_care", "helm_management", "celestial_nav_exam"],
    additionalCourses: [
      { name: "Stability for Master Yachts", required: true, description: "MCA Stability module for Master Yacht certification" },
      { name: "Business and Law for Master Yachts", required: true, description: "MCA Business and Law module for Master Yacht certification" },
      { name: "Navigation, Radar and ARPA Simulator (Management Level)", required: true, description: "Management level navigation, radar and ARPA simulator course" },
      { name: "Seamanship and Meteorology for Master Yachts", required: true, description: "MCA Seamanship and Meteorology module" },
      { name: "Proficiency in Medical Care", required: true, description: "STCW Proficiency in Medical Care certificate" },
      { name: "Human Element, Leadership and Management (Management Level)", required: true, description: "HELM (M) — Management level leadership and management" },
      { name: "MCA Celestial Navigation and Written Examination", required: true, description: "MCA Celestial Navigation and Written Examination" },
    ],
  },
  {
    certification: "MEOL",
    displayName: "MEOL (Marine Engine Operator Licence)",
    department: "engineering",
    requiredSeaDays: 0,
    requiredActualSeaDays: 0,
    requiredYachtServiceMonths: 0,
    requiredOnboardServiceDays: 0,
    allowedVesselTypes: ["yacht", "motor_yacht", "sailing_yacht"],
    minGT: null,
    maxGT: null,
    roleRequirements: ["Engineer"],
    variesByPathway: false,
    requiredCertificates: ["stcw", "eng1", "meol"],
    additionalCourses: [
      { name: "STCW Basic Safety Training", required: true, description: "Standards of Training, Certification and Watchkeeping" },
      { name: "ENG1 Medical Certificate", required: true, description: "Seafarer medical fitness certificate" },
      { name: "MEOL Certificate", required: true, description: "Marine Engine Operator Licence" },
    ],
  },
  {
    certification: "SV_EOOW",
    displayName: "SV EOOW (Small Vessel Engineer OOW)",
    department: "engineering",
    requiredSeaDays: 0,
    requiredActualSeaDays: 0,
    requiredYachtServiceMonths: 0,
    requiredOnboardServiceDays: 0,
    requiredEngineeringSeaDays: 365,
    requiredEngineeringWatchkeepingDays: 0,
    allowedVesselTypes: ["yacht", "motor_yacht", "sailing_yacht"],
    minGT: null,
    maxGT: null,
    roleRequirements: ["Engineer"],
    variesByPathway: false,
    requiredCertificates: ["stcw", "eng1", "sv_eoow"],
    additionalCourses: [
      { name: "STCW Basic Safety Training", required: true, description: "Standards of Training, Certification and Watchkeeping" },
      { name: "ENG1 Medical Certificate", required: true, description: "Seafarer medical fitness certificate" },
      { name: "SV EOOW Certificate", required: true, description: "Small Vessel Engineer Officer of the Watch certificate" },
    ],
  },
  {
    certification: "SV_Chief_Engineer_500",
    displayName: "SV Chief Engineer (<500 GT)",
    department: "engineering",
    requiredSeaDays: 0,
    requiredActualSeaDays: 0,
    requiredYachtServiceMonths: 0,
    requiredOnboardServiceDays: 0,
    requiredEngineeringSeaDays: 365,
    requiredEngineeringWatchkeepingDays: 180,
    allowedVesselTypes: ["yacht", "motor_yacht", "sailing_yacht"],
    minGT: null,
    maxGT: 500,
    roleRequirements: ["Engineer", "Chief Engineer"],
    variesByPathway: false,
    requiredCertificates: ["stcw", "eng1", "sv_chief_eng_500"],
    additionalCourses: [
      { name: "STCW Basic Safety Training", required: true, description: "Standards of Training, Certification and Watchkeeping" },
      { name: "ENG1 Medical Certificate", required: true, description: "Seafarer medical fitness certificate" },
      { name: "SV Chief Engineer <500GT Certificate", required: true, description: "Small Vessel Chief Engineer under 500GT certificate" },
    ],
  },
  {
    certification: "SV_Chief_Engineer_3000",
    displayName: "SV Chief Engineer (<3000 GT)",
    department: "engineering",
    requiredSeaDays: 0,
    requiredActualSeaDays: 0,
    requiredYachtServiceMonths: 0,
    requiredOnboardServiceDays: 0,
    requiredEngineeringSeaDays: 548,
    requiredEngineeringWatchkeepingDays: 365,
    allowedVesselTypes: ["yacht", "motor_yacht", "sailing_yacht"],
    minGT: null,
    maxGT: 3000,
    roleRequirements: ["Engineer", "Chief Engineer"],
    variesByPathway: false,
    requiredCertificates: ["stcw", "eng1", "sv_chief_eng_3000"],
    additionalCourses: [
      { name: "STCW Basic Safety Training", required: true, description: "Standards of Training, Certification and Watchkeeping" },
      { name: "ENG1 Medical Certificate", required: true, description: "Seafarer medical fitness certificate" },
      { name: "SV Chief Engineer <3000GT Certificate", required: true, description: "Small Vessel Chief Engineer under 3000GT certificate" },
    ],
  },
];

export const MCA_RANKS = [
  "Deckhand",
  "Navigational Watch Rating",
  "Yacht Rating",
  "Officer of the Watch",
  "Chief Mate",
  "Master",
  "Engineer",
  "EOOW",
  "Chief Engineer",
] as const;

export type McaRank = (typeof MCA_RANKS)[number];

export function getRuleByType(certificationType: string): McaCertificationRule | undefined {
  return mcaCertificationRules.find((r) => r.certification === certificationType);
}

export const SEA_DAY_TYPE_FLAGS: Record<string, {
  countsOnboardService: boolean;
  countsActualSea: boolean;
  countsQualifyingSea: boolean;
  excludedFromOow: boolean;
  isYardPeriod: boolean;
  isStandby: boolean;
  isBridgeWatch: boolean;
  consecutiveLimit?: number;
  capTotal?: number;
}> = {
  // MCA SV2: general onboard time, not underway — counts toward onboard service only
  onboard_service_day: { countsOnboardService: true, countsActualSea: false, countsQualifyingSea: false, excludedFromOow: false, isYardPeriod: false, isStandby: false, isBridgeWatch: false },
  // MCA SV2: vessel underway ≥4hrs movement — counts as actual sea + qualifying sea service
  actual_sea_day: { countsOnboardService: true, countsActualSea: true, countsQualifyingSea: true, excludedFromOow: false, isYardPeriod: false, isStandby: false, isBridgeWatch: false },
  // MCA SV2: yard/refit period while vessel operational — qualifying sea capped at 90 days total
  yard_day: { countsOnboardService: true, countsActualSea: false, countsQualifyingSea: true, excludedFromOow: false, isYardPeriod: true, isStandby: false, isBridgeWatch: false, capTotal: 90 },
  // MCA SV2: standby duty onboard — qualifying sea with 14-day consecutive limit
  standby_day: { countsOnboardService: true, countsActualSea: false, countsQualifyingSea: true, excludedFromOow: false, isYardPeriod: false, isStandby: true, isBridgeWatch: false, consecutiveLimit: 14 },
  // MCA: non-qualifying time — excluded from all sea service totals and OOW
  non_qualifying_day: { countsOnboardService: false, countsActualSea: false, countsQualifyingSea: false, excludedFromOow: true, isYardPeriod: false, isStandby: false, isBridgeWatch: false },
  // MCA SV2: vessel underway — counts as actual sea + qualifying sea service
  underway_sea_day: { countsOnboardService: true, countsActualSea: true, countsQualifyingSea: true, excludedFromOow: false, isYardPeriod: false, isStandby: false, isBridgeWatch: false },
  // MCA SV2: bridge watchkeeping while underway — actual sea + qualifying, tracked for Master cert
  bridge_watch_day: { countsOnboardService: true, countsActualSea: true, countsQualifyingSea: true, excludedFromOow: false, isYardPeriod: false, isStandby: false, isBridgeWatch: true },
  // MCA: general yacht service time — onboard service only, not qualifying sea
  yacht_service_day: { countsOnboardService: true, countsActualSea: false, countsQualifyingSea: false, excludedFromOow: false, isYardPeriod: false, isStandby: false, isBridgeWatch: false },
  // MCA SV2: operational standby — qualifying sea with 14-day consecutive limit
  standby_operational_day: { countsOnboardService: true, countsActualSea: false, countsQualifyingSea: true, excludedFromOow: false, isYardPeriod: false, isStandby: true, isBridgeWatch: false, consecutiveLimit: 14 },
  // MCA SV2: extended yard period — qualifying sea capped at 90 days total
  yard_period_day: { countsOnboardService: true, countsActualSea: false, countsQualifyingSea: true, excludedFromOow: false, isYardPeriod: true, isStandby: false, isBridgeWatch: false, capTotal: 90 },
  // MCA: dry dock with vessel non-operational — excluded from all counts
  dry_dock_day: { countsOnboardService: false, countsActualSea: false, countsQualifyingSea: false, excludedFromOow: true, isYardPeriod: false, isStandby: false, isBridgeWatch: false },
  // MCA: refit period, vessel non-operational — excluded from all counts
  refit_non_operational: { countsOnboardService: false, countsActualSea: false, countsQualifyingSea: false, excludedFromOow: true, isYardPeriod: false, isStandby: false, isBridgeWatch: false },
  // MCA SV2: bridge watchkeeping duty — actual sea + qualifying, tracked for Master cert requirement
  bridge_watchkeeping_day: { countsOnboardService: true, countsActualSea: true, countsQualifyingSea: true, excludedFromOow: false, isYardPeriod: false, isStandby: false, isBridgeWatch: true },
  // MCA SV2: at anchor — onboard service + qualifying sea, not actual sea (vessel not underway)
  anchor_day: { countsOnboardService: true, countsActualSea: false, countsQualifyingSea: true, excludedFromOow: false, isYardPeriod: false, isStandby: false, isBridgeWatch: false },
  // MCA: leave period — excluded from all qualifying counts
  on_leave: { countsOnboardService: false, countsActualSea: false, countsQualifyingSea: false, excludedFromOow: true, isYardPeriod: false, isStandby: false, isBridgeWatch: false },
};

export const CERTIFICATE_TYPE_TO_COURSE: Record<string, string> = {
  stcw: "STCW Basic Safety Training",
  eng1: "ENG1 Medical Certificate",
  nwr: "Navigational Watch Rating Certificate",
  yacht_rating: "Yacht Rating Certificate",
  edh: "Experienced Deckhand (EDH)",
  trb: "TRB",
  general_ships_knowledge: "General Ships Knowledge",
  oow_nav_radar: "OOW Navigation & Radar",
  pscrb: "Proficiency in Survival Craft and Rescue",
  gmdss_goc: "GMDSS GOC Radio",
  ecdis: "ECDIS",
  helm_operational: "Human Element, Leadership and Management (Operational Level)",
  yachtmaster_ocean: "Yachtmaster Ocean",
  medical_first_aid: "Proficiency in Medical First Aid",
  helm_management: "Human Element, Leadership and Management (Management Level)",
  advanced_fire_fighting: "Advanced Fire Fighting",
  stability_master: "Stability for Master Yachts",
  business_law_master: "Business and Law for Master Yachts",
  nav_radar_arpa_management: "Navigation, Radar and ARPA Simulator (Management Level)",
  seamanship_met_master: "Seamanship and Meteorology for Master Yachts",
  medical_care: "Proficiency in Medical Care",
  celestial_nav_exam: "MCA Celestial Navigation and Written Examination",
  meol: "MEOL Certificate",
  sv_eoow: "SV EOOW Certificate",
  sv_chief_eng_500: "SV Chief Engineer <500GT Certificate",
  sv_chief_eng_3000: "SV Chief Engineer <3000GT Certificate",
};

export const MCA_DISCLAIMER = "This application provides indicative guidance based on MCA deck yacht publications. Final acceptance of sea service is determined by the Maritime & Coastguard Agency.";
