import { studyDb } from "../storage/studyDb";
import type { AvatarConfig, SkinTone, HairStyle, HairColor, EyeStyle, OutfitStyle, AccessoryStyle, FrameStyle } from "../types/study";

const AVATAR_KEY = "avatar_config";

const VALID_SKIN_TONES: SkinTone[] = ["porcelain", "peach", "olive", "tan", "mocha"];
const VALID_HAIR_STYLES: HairStyle[] = ["short_cut", "bowl_cut", "rough_waves", "wind_swept"];
const VALID_HAIR_COLORS: HairColor[] = ["coral", "ocean", "sandy", "driftwood", "deep_sea"];
const VALID_EYE_STYLES: EyeStyle[] = ["sharp", "classic_round", "sleepy", "starry"];
const VALID_OUTFIT_STYLES: OutfitStyle[] = ["sailor", "captain", "pirate", "diver"];
const VALID_ACCESSORY_STYLES: AccessoryStyle[] = ["none", "cap", "goggles", "eyepatch"];
const VALID_FRAME_STYLES: FrameStyle[] = ["default", "gold", "fire", "ocean", "anchor"];

function isValid<T>(arr: T[], v: unknown): v is T {
  return arr.includes(v as T);
}

export function defaultAvatarConfig(): AvatarConfig {
  return {
    skinTone: "peach",
    hairStyle: "short_cut",
    hairColor: "driftwood",
    eyeStyle: "classic_round",
    outfitStyle: "sailor",
    frameStyle: "default",
    accessory: "none",
  };
}

export async function getAvatarConfig(): Promise<AvatarConfig | null> {
  const meta = await studyDb.contentMeta.get(AVATAR_KEY);
  if (!meta) return null;
  try {
    const raw = JSON.parse(meta.value) as Record<string, unknown>;
    return migrateAvatarConfig(raw);
  } catch {
    return null;
  }
}

export async function saveAvatarConfig(config: AvatarConfig): Promise<void> {
  await studyDb.contentMeta.put({
    key: AVATAR_KEY,
    value: JSON.stringify(config),
    updatedAt: new Date().toISOString(),
  });
}

const SKIN_TONE_MAP: Record<string, SkinTone> = {
  light:        "porcelain",
  medium_light: "peach",
  medium:       "olive",
  dark:         "mocha",
};

const HAIR_STYLE_MAP: Record<string, HairStyle> = {
  short:    "short_cut",
  buzz:     "short_cut",
  medium:   "bowl_cut",
  long:     "rough_waves",
  undercut: "wind_swept",
  bob:      "bowl_cut",
};

const HAIR_COLOR_MAP: Record<string, HairColor> = {
  black:       "deep_sea",
  brown:       "driftwood",
  blonde:      "sandy",
  red:         "coral",
  salt_pepper: "sandy",
};

const EYE_STYLE_MAP: Record<string, EyeStyle> = {
  round:   "classic_round",
  almond:  "classic_round",
  sharp:   "sharp",
  sparkle: "starry",
};

const OUTFIT_MAP: Record<string, OutfitStyle> = {
  casual:       "sailor",
  foul_weather: "diver",
  captain:      "captain",
  sailor:       "sailor",
  pirate:       "pirate",
  diver:        "diver",
};

const ACCESSORY_MAP: Record<string, AccessoryStyle> = {
  none:         "none",
  captains_hat: "cap",
  beanie:       "cap",
  cap:          "cap",
  goggles:      "goggles",
  eyepatch:     "eyepatch",
};

function resolveSkinTone(raw: unknown): SkinTone {
  const def = defaultAvatarConfig().skinTone;
  if (isValid(VALID_SKIN_TONES, raw)) return raw;
  if (typeof raw === "string" && SKIN_TONE_MAP[raw]) return SKIN_TONE_MAP[raw];
  return def;
}

function resolveHairStyle(raw: unknown): HairStyle {
  const def = defaultAvatarConfig().hairStyle;
  if (isValid(VALID_HAIR_STYLES, raw)) return raw;
  if (typeof raw === "string" && HAIR_STYLE_MAP[raw]) return HAIR_STYLE_MAP[raw];
  return def;
}

function resolveHairColor(raw: unknown): HairColor {
  const def = defaultAvatarConfig().hairColor;
  if (isValid(VALID_HAIR_COLORS, raw)) return raw;
  if (typeof raw === "string" && HAIR_COLOR_MAP[raw]) return HAIR_COLOR_MAP[raw];
  return def;
}

function resolveEyeStyle(raw: unknown): EyeStyle {
  const def = defaultAvatarConfig().eyeStyle;
  if (isValid(VALID_EYE_STYLES, raw)) return raw;
  if (typeof raw === "string" && EYE_STYLE_MAP[raw]) return EYE_STYLE_MAP[raw];
  return def;
}

function resolveOutfitStyle(raw: unknown): OutfitStyle {
  const def = defaultAvatarConfig().outfitStyle;
  if (isValid(VALID_OUTFIT_STYLES, raw)) return raw;
  if (typeof raw === "string" && OUTFIT_MAP[raw]) return OUTFIT_MAP[raw];
  return def;
}

function resolveAccessory(raw: unknown): AccessoryStyle {
  const def = defaultAvatarConfig().accessory;
  if (isValid(VALID_ACCESSORY_STYLES, raw)) return raw;
  if (typeof raw === "string" && ACCESSORY_MAP[raw]) return ACCESSORY_MAP[raw];
  return def;
}

function resolveFrameStyle(raw: unknown): FrameStyle {
  const def = defaultAvatarConfig().frameStyle;
  if (isValid(VALID_FRAME_STYLES, raw)) return raw;
  return def;
}

function migrateAvatarConfig(raw: Record<string, unknown>): AvatarConfig {
  return {
    skinTone:    resolveSkinTone(raw.skinTone),
    hairStyle:   resolveHairStyle(raw.hairStyle),
    hairColor:   resolveHairColor(raw.hairColor),
    eyeStyle:    resolveEyeStyle(raw.eyeStyle),
    outfitStyle: resolveOutfitStyle(raw.outfitStyle),
    frameStyle:  resolveFrameStyle(raw.frameStyle),
    accessory:   resolveAccessory(raw.accessory),
  };
}
