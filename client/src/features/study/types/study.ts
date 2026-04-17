export type StudyQuestionType =
  | "single_choice"
  | "multiple_select"
  | "match_pairs"
  | "categorize"
  | "oral_prompt"
  | "nav_lights_recognition"
  | "nav_lights_arc"
  | "buoyage_recognition"
  | "radar_scenario";

export type BuoyageRegion = "iala_a" | "iala_b" | "unknown";
export type BuoyageType =
  | "port_lateral" | "starboard_lateral"
  | "preferred_channel_to_starboard" | "preferred_channel_to_port"
  | "north_cardinal" | "east_cardinal" | "south_cardinal" | "west_cardinal"
  | "isolated_danger" | "safe_water" | "special_mark"
  | "emergency_wreck" | "unknown";
export type BuoyageMeaning =
  | "port_side_of_channel" | "starboard_side_of_channel"
  | "safe_water_all_around" | "danger_with_safe_water_around"
  | "special_area" | "safe_water_north" | "safe_water_east"
  | "safe_water_south" | "safe_water_west"
  | "preferred_channel_indicated" | "unknown";
export type BuoyageSideToPass =
  | "keep_to_port" | "keep_to_starboard"
  | "pass_north" | "pass_east" | "pass_south" | "pass_west"
  | "safe_all_around" | "not_applicable" | "unknown";
export type BuoyageTopmark =
  | "single_can" | "single_cone_up" | "two_cones_up" | "two_cones_down"
  | "two_cones_base_to_base" | "two_cones_point_to_point"
  | "two_black_spheres" | "red_sphere" | "x_shape" | "none_unknown";
export type BuoyageLightChar =
  | "fl2" | "q" | "vq" | "lfl" | "iso" | "occ" | "mo_a" | "none_unknown";

export interface BuoyageClassification {
  region: BuoyageRegion;
  buoyType: BuoyageType;
  meaning: BuoyageMeaning;
  sideToPass: BuoyageSideToPass;
  topmark: BuoyageTopmark;
  lightCharacteristic: BuoyageLightChar;
}

export interface BuoyageDiagramConfig {
  buoyKey: string;
  label?: string;
}

export interface BuoyageData {
  diagramConfig: BuoyageDiagramConfig;
  correctClassification: BuoyageClassification;
}

export type NavLightsVesselType = "power_driven" | "sailing" | "any";

export type NavLightsLength = "over_50m" | "under_50m" | "over_20m" | "unknown";
export type NavLightsAspect = "head_on" | "port" | "starboard" | "stern" | "any";
export type NavLightsSpecial =
  | "none" | "aground" | "towing" | "ram" | "anchor" | "fishing" | "nuc" | "unknown";
export type NavLightsUnderway = "yes" | "no" | "unknown";
export type NavLightsMakingWay =
  | "making_way" | "probably_making_way" | "not_making_way" | "unknown";
export type NavLightsOther = "none" | "at_anchor" | "nuc_from_astern" | "unknown";

export interface NavLightsClassification {
  vesselType: NavLightsVesselType;
  length: NavLightsLength;
  aspect: NavLightsAspect;
  special: NavLightsSpecial;
  underway: NavLightsUnderway;
  makingWay: NavLightsMakingWay;
  other: NavLightsOther;
}

export interface NavLightPoint {
  x: number;
  y: number;
  color: string;
  size: number;
  label?: string;
  arc?: number;
  arcStart?: number;
}

export interface NavLightsDiagramConfig {
  lights: NavLightPoint[];
  width?: number;
  height?: number;
  label?: string;
}

export interface NavLightsData {
  diagramConfig: NavLightsDiagramConfig;
  correctClassification: NavLightsClassification;
}

export interface NavLightsArcConfig {
  startAngle: number;
  sweep: number;
  color: string;
  highlighted?: boolean;
}

export interface NavLightsArcData {
  arcs: NavLightsArcConfig[];
  correctAnswer: string;
  options: { id: string; label: string; value: string }[];
}

export type RadarEncounterType =
  | "head_on"
  | "crossing_give_way"
  | "crossing_stand_on"
  | "overtaking"
  | "no_risk";

export type RadarAction =
  | "alter_course_starboard"
  | "alter_course_port"
  | "reduce_speed"
  | "stop_engines"
  | "maintain_course_and_speed"
  | "sound_signal";

export type RadarContactPosition =
  | "forward_of_beam"
  | "abeam"
  | "abaft_beam";

export type R19SoundSignal =
  | "one_prolonged"
  | "two_prolonged"
  | "one_prolonged_two_short";

export interface RadarContact {
  bearingT0: number;
  rangeT0: number;
  bearingT6: number;
  rangeT6: number;
  trueCourse: number;
  trueSpeed: number;
  cpaNm?: number;
  tcpaMin?: number;
}

export type RadarStabilisationMode = "sea" | "ground";

export interface RadarScenarioData {
  ownShipCourse: number;
  ownShipSpeed: number;
  scaleNm: number;
  contacts: RadarContact[];
  cpaNm: number;
  tcpaMin: number;
  /** Standard COLREGs (clear visibility) classification */
  correctEncounterType?: RadarEncounterType;
  correctAction?: RadarAction;
  /** Rule 19 (restricted visibility) — replaces encounter/action stages */
  correctContactPosition?: RadarContactPosition;
  correctActions?: RadarAction[];
  correctSoundSignal?: R19SoundSignal;
  /** Stabilisation mode badge shown on the radar scope */
  stabilisationMode?: RadarStabilisationMode;
  /** Stabilisation classification question — user must identify which mode is displayed */
  correctStabilisationMode?: RadarStabilisationMode;
  colregsRule: string;
  explanation: string;
}

export type StudySessionMode =
  | "continue"
  | "topic"
  | "quick_drill"
  | "mistakes"
  | "mock_exam"
  | "review"
  | "oral"
  | "boss_challenge"
  | "radar_plot";

export type QuestionDifficulty = "easy" | "medium" | "hard";

export type QuestionStateStatus = "new" | "learning" | "review" | "mastered";

export type SyllabusWorldId = "navigation" | "emergencies" | "ship_operations";

export interface SyllabusWorld {
  id: SyllabusWorldId;
  title: string;
  subtitle: string;
  emblem: string;
  gradient: string;
  accentColor: string;
  description: string;
  topicIds: string[];
}

export interface StudyTopic {
  id: string;
  slug: string;
  title: string;
  description?: string;
  pathway?: string;
  order?: number;
  imageUrl?: string;
  isPublished: boolean;
  worldName?: string;
  emblem?: string;
  world?: SyllabusWorldId;
}

export interface StudySubtopic {
  id: string;
  topicId: string;
  slug: string;
  title: string;
  order?: number;
  isPublished: boolean;
}

export interface StudyQuestionOption {
  id: string;
  label: string;
  value: string;
  mediaUrl?: string;
}

export interface MatchPairItem {
  id: string;
  left: string;
  right: string;
}

export interface CategorizeItem {
  id: string;
  label: string;
  correctCategoryId: string;
}

export interface OralPromptPayload {
  promptText: string;
  modelAnswer: string;
  keyPoints?: string[];
}

export interface StudyQuestion {
  id: string;
  slug: string;
  topicId: string;
  subtopicId?: string;
  pathway?: string;
  questionType: StudyQuestionType;
  difficulty: QuestionDifficulty;
  stem: string;
  prompt?: string;
  mediaUrl?: string;
  options?: StudyQuestionOption[];
  correctAnswer?: string | string[];
  matchPairs?: MatchPairItem[];
  categorizeItems?: CategorizeItem[];
  categories?: { id: string; label: string }[];
  oralPrompt?: OralPromptPayload;
  navLightsData?: NavLightsData;
  navLightsArcData?: NavLightsArcData;
  buoyageData?: BuoyageData;
  radarScenarioData?: RadarScenarioData;
  explanation?: string;
  sourceReference?: string;
  tags?: string[];
  relatedQuestionIds?: string[];
  area?: string;
  isPublished: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserTopicProgress {
  topicId: string;
  masteryScore: number;
  accuracy: number;
  attemptedCount: number;
  correctCount: number;
  weaknessScore: number;
  lastStudiedAt?: string;
  dueReviewCount: number;
}

export interface UserQuestionState {
  questionId: string;
  status: QuestionStateStatus;
  attempts: number;
  correctAttempts: number;
  lastSeenAt?: string;
  lastAnsweredAt?: string;
  lastResult?: "correct" | "incorrect";
  confidenceRating?: 1 | 2 | 3 | 4;
  savedForReview: boolean;
  mistakeCount: number;
  nextReviewAt?: string;
  easeFactor: number;
  intervalDays: number;
}

export interface StudySessionSettings {
  timed?: boolean;
  revealExplanationImmediately?: boolean;
  topicIds?: string[];
  areaIds?: string[];
  questionCount?: number;
  oralOnly?: boolean;
  radarOnly?: boolean;
  worldId?: SyllabusWorldId;
}

export interface StudySession {
  id: string;
  mode: StudySessionMode;
  topicIds: string[];
  questionIds: string[];
  currentIndex: number;
  startedAt: string;
  completedAt?: string;
  isFinished: boolean;
  score: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  sessionSettings: StudySessionSettings;
}

export interface StudySessionAnswer {
  sessionId: string;
  questionId: string;
  submittedAt: string;
  answer: unknown;
  isCorrect: boolean;
  confidenceRating?: 1 | 2 | 3 | 4;
  timeSpentMs?: number;
}

export interface StudyOverview {
  totalAttempted: number;
  totalCorrect: number;
  accuracy: number;
  masteredCount: number;
  dueReviewCount: number;
  weakTopicCount: number;
  topicCount: number;
  recentSessions: StudySession[];
}

export interface GamificationProfile {
  totalXP: number;
  currentLevel: number;
  currentStreak: number;
  bestStreak: number;
  lastStudyDate: string | null;
  dailyGoalCompleted: boolean;
  dailyGoalDate: string | null;
  dailyQuestionsAnswered: number;
  dailyMissionsCompleted: number;
  totalSessionsCompleted: number;
  totalCorrectAnswers: number;
}

export interface DailyMission {
  id: string;
  title: string;
  target: number;
  current: number;
  xpReward: number;
  completed: boolean;
}

export interface LevelThreshold {
  level: number;
  xpRequired: number;
  title: string;
}

export const LEVEL_THRESHOLDS: LevelThreshold[] = [
  { level: 1, xpRequired: 0,    title: "Cadet" },
  { level: 2, xpRequired: 150,  title: "Watchkeeper" },
  { level: 3, xpRequired: 350,  title: "Able Seaman" },
  { level: 4, xpRequired: 600,  title: "OOW Trainee" },
  { level: 5, xpRequired: 900,  title: "Officer of the Watch" },
  { level: 6, xpRequired: 1300, title: "Senior OOW" },
  { level: 7, xpRequired: 1800, title: "Chief Officer" },
  { level: 8, xpRequired: 2500, title: "Master" },
  { level: 9, xpRequired: 3500, title: "Commodore" },
];

export type ColregsRulePart = "A" | "B" | "C" | "D" | "E" | "Annex";

export interface ColregsRule {
  id: string;
  ruleNumber: string;
  numericOrder: number;
  title: string;
  part: ColregsRulePart;
  section?: string;
  shortSummary: string;
  keyPoints: string[];
  examNotes: string[];
  commonMistakes: string[];
  tags: string[];
  relatedQuestionTags?: string[];
}

// ── REAL ORAL MOCK ──────────────────────────────────────────────────────────

export type OralMockPressure = "standard" | "examiner_pressure" | "rapid_fire";
export type OralMockWorldFilter = "mixed" | "navigation" | "emergencies" | "ship_operations";
export type OralMockRating = "again" | "hard" | "good" | "easy";

export type OralChainDifficulty = "standard" | "advanced";

export interface OralChainStep {
  id: string;
  promptText: string;
  modelAnswer: string;
  keyPoints: string[];
  markingHints?: string;
  examinerNote?: string;
  isOptional?: boolean;
  syllabusTag?: string;
  difficulty?: OralChainDifficulty;
}

export interface OralChain {
  id: string;
  title: string;
  scenario: string;
  world: OralMockWorldFilter;
  syllabusTag: string;
  suitableFor: OralMockPressure[];
  steps: OralChainStep[];
  estimatedMinutes: number;
  tags: string[];
  relatedTopicIds?: string[];
  examinerTransition?: string;
  sortOrder?: number;
}

export type OralKeyPointMark = "nailed" | "partly" | "missed";
export type OralOverallFeel = "confident" | "shaky" | "missed_structure";

export interface OralMockStepResult {
  chainId: string;
  stepId: string;
  rating: OralMockRating;
  keyPointMarks?: OralKeyPointMark[];
  overallFeel?: OralOverallFeel;
  coveragePct?: number;
}

export interface OralMockSession {
  id: string;
  startedAt: string;
  completedAt?: string;
  pressureLevel: OralMockPressure;
  worldFilter: OralMockWorldFilter;
  chainIds: string[];
  results: OralMockStepResult[];
  totalElapsedSeconds?: number;
  examinerPressureOn?: boolean;
}

// ── AVATAR ──────────────────────────────────────────────────────────────────

export type SkinTone = "porcelain" | "peach" | "olive" | "tan" | "mocha";
export type HairColor = "coral" | "ocean" | "sandy" | "driftwood" | "deep_sea";
export type HairStyle = "short_cut" | "bowl_cut" | "rough_waves" | "wind_swept";
export type EyeStyle = "sharp" | "classic_round" | "sleepy" | "starry";
export type OutfitStyle = "sailor" | "captain" | "pirate" | "diver";
export type AccessoryStyle = "none" | "cap" | "goggles" | "eyepatch";
export type FrameStyle = "default" | "gold" | "fire" | "ocean" | "anchor";

export interface AvatarConfig {
  portraitId?: string;
  skinTone: SkinTone;
  hairStyle: HairStyle;
  hairColor: HairColor;
  eyeStyle: EyeStyle;
  outfitStyle: OutfitStyle;
  frameStyle: FrameStyle;
  accessory: AccessoryStyle;
}
