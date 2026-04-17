export type NodeStatus = "complete" | "in-progress" | "next" | "locked";
export type Pathway = "deck" | "engineering";

export type ComplianceKey =
  | "qualifyingSeaDays"
  | "actualSeaDays"
  | "bridgeWatchDays"
  | "yachtServiceMonths"
  | "onboardServiceDays"
  | "engineeringSeaDays"
  | "engineeringWatchkeepingDays";

export interface RequirementDef {
  label: string;
  key: ComplianceKey;
  required: number;
  unit: string;
}

export interface CareerNode {
  id: string;
  title: string;
  pathway: Pathway;
  certType: string | null;
  beginnerDescription: string;
  requirements: RequirementDef[];
  aliases: string[];
  order: number;
  isParallel?: boolean;
  parallelGroup?: string;
  prerequisites: string[];
}

export const DECK_NODES: CareerNode[] = [
  {
    id: "deckhand",
    title: "Deckhand",
    pathway: "deck",
    certType: null,
    beginnerDescription:
      "The starting point for any yacht crew member. No formal certificates are needed — this is where you learn the ropes aboard a yacht, build sea experience, and find your feet. Most deckhands work on vessels under 500GT.",
    requirements: [],
    aliases: ["deckhand"],
    order: 0,
    prerequisites: [],
  },
  {
    id: "nwr",
    title: "Navigational Watch Rating",
    pathway: "deck",
    certType: "NWR",
    beginnerDescription:
      "The NWR is your first formal MCA certificate. It proves you can safely keep a navigational watch onboard a commercial vessel. You'll need to pass an MCA-approved course and meet basic sea service requirements. This is a parallel option alongside Yacht Rating.",
    requirements: [],
    aliases: ["nwr", "navigational watch rating"],
    order: 1,
    isParallel: true,
    parallelGroup: "entry",
    prerequisites: ["deckhand"],
  },
  {
    id: "yacht-rating",
    title: "Yacht Rating",
    pathway: "deck",
    certType: "Yacht_Rating",
    beginnerDescription:
      "The Yacht Rating certificate is an alternative first step that focuses on practical skills specific to the yacht industry. It's well-suited to crew who build experience on yachts before moving into the officer pathway. Parallel option alongside NWR.",
    requirements: [],
    aliases: ["yacht rating", "experienced crew"],
    order: 1,
    isParallel: true,
    parallelGroup: "entry",
    prerequisites: ["deckhand"],
  },
  {
    id: "oow",
    title: "Officer of the Watch",
    pathway: "deck",
    certType: "OOW_Yacht_3000",
    beginnerDescription:
      "The OOW certificate (Yacht <3000GT) is the big leap from crew to officer. You'll take charge of a navigational watch, make important safety decisions, and report to the Master. Achieving this opens the route to Chief Mate and eventually Master.",
    requirements: [
      { label: "Qualifying Sea Days", key: "qualifyingSeaDays", required: 365, unit: "days" },
      { label: "Actual Sea Days", key: "actualSeaDays", required: 250, unit: "days" },
      { label: "Yacht Service", key: "yachtServiceMonths", required: 36, unit: "months" },
    ],
    aliases: ["oow", "oow yacht", "officer of the watch"],
    order: 2,
    prerequisites: ["nwr", "yacht-rating"],
  },
  {
    id: "chief-mate",
    title: "Chief Mate",
    pathway: "deck",
    certType: "Chief_Mate_3000",
    beginnerDescription:
      "As Chief Mate (<3000GT) you are second-in-command of the vessel. You'll oversee deck crew, manage cargo and stability, and stand in for the Master when needed. This cert requires proven experience as an OOW and additional sea time.",
    requirements: [],
    aliases: ["chief mate"],
    order: 3,
    prerequisites: ["oow"],
  },
  {
    id: "master-500",
    title: "Master (<500GT)",
    pathway: "deck",
    certType: "Master_Yacht_500",
    beginnerDescription:
      "The Master Yacht <500GT lets you command vessels up to 500 gross tonnes in unlimited waters. The route from OOW requires at least 12 months of OOW service plus 120 bridge watchkeeping days. A great target for crew on smaller superyachts.",
    requirements: [
      { label: "Bridge Watchkeeping", key: "bridgeWatchDays", required: 120, unit: "days" },
    ],
    aliases: ["master 500", "master (<500gt)", "master yacht 500"],
    order: 4,
    isParallel: true,
    parallelGroup: "master",
    prerequisites: ["oow"],
  },
  {
    id: "master-3000",
    title: "Master (<3000GT)",
    pathway: "deck",
    certType: "Master_Yacht_3000",
    beginnerDescription:
      "The top deck certification for the superyacht industry — Master Yacht <3000GT. Commands vessels up to 3000 gross tonnes in unlimited waters. Requires the Chief Mate certificate, 12 months Chief Mate service, and 240 bridge watchkeeping days.",
    requirements: [
      { label: "Bridge Watchkeeping", key: "bridgeWatchDays", required: 240, unit: "days" },
    ],
    aliases: ["master 3000", "master (<3000gt)", "master yacht 3000"],
    order: 4,
    isParallel: true,
    parallelGroup: "master",
    prerequisites: ["chief-mate"],
  },
];

export const ENGINEERING_NODES: CareerNode[] = [
  {
    id: "meol",
    title: "MEOL",
    pathway: "engineering",
    certType: "MEOL",
    beginnerDescription:
      "The Marine Engine Operator Licence is the entry point for engineers on smaller vessels. It covers the basics of marine engineering watchkeeping and engine room safety. No sea days are required to sit the course, making it accessible for new starters.",
    requirements: [],
    aliases: ["meol", "marine engine operator"],
    order: 0,
    prerequisites: [],
  },
  {
    id: "sv-eoow",
    title: "SV EOOW",
    pathway: "engineering",
    certType: "SV_EOOW",
    beginnerDescription:
      "The Small Vessel Engineer Officer of the Watch certificate qualifies you to keep an unsupervised engineering watch. You need 365 engineering sea days before applying. This cert is the stepping stone to Chief Engineer roles.",
    requirements: [
      { label: "Engineering Sea Days", key: "engineeringSeaDays", required: 365, unit: "days" },
    ],
    aliases: ["sv eoow", "eoow", "engineer officer of the watch"],
    order: 1,
    prerequisites: ["meol"],
  },
  {
    id: "sv-chief-500",
    title: "SV Chief Engineer (<500GT)",
    pathway: "engineering",
    certType: "SV_Chief_Engineer_500",
    beginnerDescription:
      "As Small Vessel Chief Engineer <500GT you take full responsibility for the engine department on vessels up to 500GT. You need 365 engineering sea days and 180 engineering watchkeeping days. This is the first Chief Engineer certificate you can achieve.",
    requirements: [
      { label: "Engineering Sea Days", key: "engineeringSeaDays", required: 365, unit: "days" },
      { label: "Engineering Watchkeeping", key: "engineeringWatchkeepingDays", required: 180, unit: "days" },
    ],
    aliases: ["sv chief engineer (<500gt)", "chief engineer 500"],
    order: 2,
    prerequisites: ["sv-eoow"],
  },
  {
    id: "sv-chief-3000",
    title: "SV Chief Engineer (<3000GT)",
    pathway: "engineering",
    certType: "SV_Chief_Engineer_3000",
    beginnerDescription:
      "The highest engineering certificate for the superyacht industry — SV Chief Engineer <3000GT. You take charge of all engineering systems on vessels up to 3000GT. Requires 548 engineering sea days and 365 engineering watchkeeping days.",
    requirements: [
      { label: "Engineering Sea Days", key: "engineeringSeaDays", required: 548, unit: "days" },
      { label: "Engineering Watchkeeping", key: "engineeringWatchkeepingDays", required: 365, unit: "days" },
    ],
    aliases: ["sv chief engineer (<3000gt)", "chief engineer 3000"],
    order: 3,
    prerequisites: ["sv-chief-500"],
  },
];

export const DECK_ORDER = ["deckhand", "nwr", "yacht-rating", "oow", "chief-mate", "master-500", "master-3000"];
export const ENG_ORDER = ["meol", "sv-eoow", "sv-chief-500", "sv-chief-3000"];
