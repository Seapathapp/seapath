import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Palette, Sparkles, Shirt, Eye, Star, Anchor, Shield, Compass } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AvatarConfig } from "../types/study";

// --- Data & Types ---

type SkinToneData = { id: string; color: string; label: string };
type HairStyleData = { id: string; label: string; render: (color: string) => React.ReactNode };
type HairColorData = { id: string; color: string; label: string };
type OutfitStyleData = { id: string; label: string; icon: React.ReactNode; primary: string; secondary: string; render: () => React.ReactNode };
type EyeStyleData = { id: string; label: string; render: () => React.ReactNode };
type AccessoryData = { id: string; label: string; icon: React.ReactNode; renderHead: () => React.ReactNode | null };

export const SKIN_TONES: SkinToneData[] = [
  { id: "porcelain", color: "#FEECE2", label: "Porcelain" },
  { id: "peach",     color: "#FAD6A5", label: "Peach" },
  { id: "olive",     color: "#D4A373", label: "Olive" },
  { id: "tan",       color: "#A67B5B", label: "Tan" },
  { id: "mocha",     color: "#6F4E37", label: "Mocha" },
];

export const HAIR_COLORS: HairColorData[] = [
  { id: "coral",     color: "#FF7F6B", label: "Coral" },
  { id: "ocean",     color: "#4A90D9", label: "Ocean" },
  { id: "sandy",     color: "#E8D5A3", label: "Sandy" },
  { id: "driftwood", color: "#6B4226", label: "Driftwood" },
  { id: "deep_sea",  color: "#1B2A3B", label: "Deep Sea" },
];

export const HAIR_STYLES: HairStyleData[] = [
  {
    id: "short_cut",
    label: "Short Cut",
    render: (color) => (
      <>
        {/* Short flat top */}
        <div className="absolute -top-2 -left-1 w-[148px] h-7 rounded-t-2xl" style={{ backgroundColor: color }} />
        {/* Close sides */}
        <div className="absolute top-3 -left-3 w-5 h-[60px] rounded-l-sm" style={{ backgroundColor: color, opacity: 0.85 }} />
        <div className="absolute top-3 -right-3 w-5 h-[60px] rounded-r-sm" style={{ backgroundColor: color, opacity: 0.85 }} />
      </>
    ),
  },
  {
    id: "rough_waves",
    label: "Rough Waves",
    render: (color) => (
      <>
        <div className="absolute -top-10 left-1 w-32 h-20 rounded-full" style={{ backgroundColor: color }} />
        <div className="absolute -top-6 -left-8 w-24 h-24 rounded-full" style={{ backgroundColor: color }} />
        <div className="absolute -top-6 -right-8 w-24 h-24 rounded-full" style={{ backgroundColor: color }} />
        <div className="absolute top-4 -left-10 w-20 h-20 rounded-full" style={{ backgroundColor: color }} />
        <div className="absolute top-4 -right-10 w-20 h-20 rounded-full" style={{ backgroundColor: color }} />
      </>
    ),
  },
  {
    id: "wind_swept",
    label: "Wind-Swept",
    render: (color) => (
      <>
        <div className="absolute -top-8 left-4 w-12 h-24 rounded-full rotate-[-30deg]" style={{ backgroundColor: color }} />
        <div className="absolute -top-10 left-12 w-12 h-24 rounded-full" style={{ backgroundColor: color }} />
        <div className="absolute -top-8 right-4 w-12 h-24 rounded-full rotate-[30deg]" style={{ backgroundColor: color }} />
        <div className="absolute -top-2 -left-6 w-16 h-16 rounded-full rotate-[-60deg]" style={{ backgroundColor: color }} />
        <div className="absolute -top-2 -right-6 w-16 h-16 rounded-full rotate-[60deg]" style={{ backgroundColor: color }} />
      </>
    ),
  },
  {
    id: "executive",
    label: "Executive",
    render: (color) => (
      <>
        {/* Tight back-and-sides — very close crop */}
        <div className="absolute -top-2 -left-1 w-[148px] h-5 rounded-t-md" style={{ backgroundColor: color }} />
        <div className="absolute top-2 -left-2 w-3 h-[52px] rounded-l-sm" style={{ backgroundColor: color, opacity: 0.75 }} />
        <div className="absolute top-2 -right-2 w-3 h-[52px] rounded-r-sm" style={{ backgroundColor: color, opacity: 0.75 }} />
        {/* Left side slicked firmly across — flat layers */}
        <div className="absolute w-[130px] h-8 rounded-md" style={{ backgroundColor: color, top: "-22px", left: "4px", transform: "rotate(-4deg)" }} />
        <div className="absolute w-[110px] h-6 rounded-md" style={{ backgroundColor: color, top: "-30px", left: "8px", transform: "rotate(-6deg)" }} />
        <div className="absolute w-[88px] h-5 rounded-sm" style={{ backgroundColor: color, top: "-36px", left: "12px", transform: "rotate(-8deg)" }} />
        {/* Subtle gel-shine highlight */}
        <div className="absolute w-20 h-3 rounded-sm" style={{ backgroundColor: "rgba(255,255,255,0.13)", top: "-18px", left: "28px", transform: "rotate(-5deg)" }} />
      </>
    ),
  },
];

export const EYE_STYLES: EyeStyleData[] = [
  {
    id: "sharp",
    label: "Sharp",
    render: () => (
      <>
        <div className="w-11 h-10 bg-gray-900 rounded-sm relative overflow-hidden flex flex-col justify-end items-center pb-1">
          <div className="w-3 h-3 bg-white rounded-full absolute top-1 right-1 opacity-80" />
          <div className="w-8 h-3 bg-slate-600 rounded-b-sm opacity-50 mix-blend-screen" />
        </div>
      </>
    ),
  },
  {
    id: "classic_round",
    label: "Classic Round",
    render: () => (
      <>
        <div className="w-9 h-9 bg-gray-900 rounded-full relative">
          <div className="w-3 h-3 bg-white rounded-full absolute top-1.5 right-1.5" />
        </div>
      </>
    ),
  },
  {
    id: "sleepy",
    label: "Sleepy",
    render: () => (
      <>
        <div className="w-10 h-6 border-b-4 border-gray-900 rounded-b-full relative top-4">
          <div className="absolute -bottom-2 right-2 w-2 h-2 border-b-2 border-r-2 border-gray-900 rotate-45" />
          <div className="absolute -bottom-2 left-2 w-2 h-2 border-b-2 border-l-2 border-gray-900 -rotate-45" />
        </div>
      </>
    ),
  },
  {
    id: "starry",
    label: "Starry",
    render: () => (
      <>
        <div className="w-10 h-10 bg-gray-900 rounded-full relative flex items-center justify-center">
          <Star className="w-5 h-5 text-yellow-300 fill-yellow-300" />
        </div>
      </>
    ),
  },
];

export const OUTFIT_STYLES: OutfitStyleData[] = [
  {
    id: "sailor",
    label: "Sailor",
    icon: <Anchor className="w-4 h-4" />,
    primary: "#1B3A6B",
    secondary: "#FFFFFF",
    render: () => (
      <div className="relative w-full h-full flex justify-center">
        {/* White shirt with navy stripes */}
        <div className="w-28 h-20 bg-white rounded-t-2xl border-2 border-[#1B3A6B]/20 overflow-hidden flex flex-col justify-around px-0">
          <div className="w-full h-1.5 bg-[#1B3A6B]" />
          <div className="w-full h-1.5 bg-[#1B3A6B]" />
          <div className="w-full h-1.5 bg-[#1B3A6B]" />
        </div>
        {/* Sailor collar (navy triangle on back) */}
        <div className="absolute -top-1 w-32 h-10 bg-[#1B3A6B] rounded-t-2xl -z-10" />
        {/* Red neckerchief knot */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 w-5 h-5 bg-red-500 rounded-full z-10 border-2 border-red-700" />
      </div>
    ),
  },
  {
    id: "captain",
    label: "Captain",
    icon: <Compass className="w-4 h-4" />,
    primary: "#0D2137",
    secondary: "#C9A84C",
    render: () => (
      <div className="relative w-full h-full flex justify-center">
        {/* Navy double-breasted coat */}
        <div className="w-28 h-20 bg-[#0D2137] rounded-t-2xl relative overflow-hidden">
          <div className="absolute left-4 top-2 flex flex-col gap-2">
            <div className="w-2.5 h-2.5 bg-[#C9A84C] rounded-full border border-[#a07a2a]" />
            <div className="w-2.5 h-2.5 bg-[#C9A84C] rounded-full border border-[#a07a2a]" />
            <div className="w-2.5 h-2.5 bg-[#C9A84C] rounded-full border border-[#a07a2a]" />
          </div>
          <div className="absolute right-4 top-2 flex flex-col gap-2">
            <div className="w-2.5 h-2.5 bg-[#C9A84C] rounded-full border border-[#a07a2a]" />
            <div className="w-2.5 h-2.5 bg-[#C9A84C] rounded-full border border-[#a07a2a]" />
            <div className="w-2.5 h-2.5 bg-[#C9A84C] rounded-full border border-[#a07a2a]" />
          </div>
        </div>
        {/* Gold epaulettes */}
        <div className="absolute top-0 -left-3 w-6 h-5 bg-[#C9A84C] rounded-tl-full rounded-br-full border border-[#a07a2a]" />
        <div className="absolute top-0 -right-3 w-6 h-5 bg-[#C9A84C] rounded-tr-full rounded-bl-full border border-[#a07a2a]" />
        {/* White collar */}
        <div className="absolute -top-2 w-20 h-7 bg-white rounded-full border border-[#0D2137]/20" />
      </div>
    ),
  },
  {
    id: "pirate",
    label: "Pirate",
    icon: <Shield className="w-4 h-4" />,
    primary: "#5C2E00",
    secondary: "#F5E6C8",
    render: () => (
      <div className="relative w-full h-full flex justify-center">
        {/* Maroon coat */}
        <div className="w-28 h-20 bg-[#5C2E00] rounded-t-2xl relative" />
        {/* White ruffled shirt peek */}
        <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-12 h-6 bg-[#F5E6C8] rounded-t-xl" />
        {/* Brown leather belt */}
        <div className="absolute top-12 w-28 h-3 bg-[#3B1E00] z-10 border-t border-[#8B5A2B]" />
        <div className="absolute top-11 left-1/2 -translate-x-1/2 w-6 h-5 bg-[#8B5A2B] rounded-sm z-10 border-2 border-[#C9A84C]" />
      </div>
    ),
  },
  {
    id: "diver",
    label: "Diver",
    icon: <Sparkles className="w-4 h-4" />,
    primary: "#111827",
    secondary: "#F97316",
    render: () => (
      <div className="relative w-full h-full flex justify-center">
        {/* Black wetsuit with orange stripe */}
        <div className="w-28 h-20 bg-[#111827] rounded-t-2xl relative overflow-hidden">
          <div className="absolute left-1/2 -translate-x-1/2 top-0 w-5 h-full bg-[#F97316] opacity-90" />
          <div className="absolute top-3 left-1 w-5 h-0.5 bg-white/10" />
          <div className="absolute top-6 left-1 w-5 h-0.5 bg-white/10" />
          <div className="absolute top-3 right-1 w-5 h-0.5 bg-white/10" />
          <div className="absolute top-6 right-1 w-5 h-0.5 bg-white/10" />
        </div>
        {/* Tank neckline */}
        <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-14 h-5 bg-[#1d2d44] rounded-full" />
      </div>
    ),
  },
];

export const ACCESSORIES: AccessoryData[] = [
  {
    id: "none",
    label: "None",
    icon: <span className="text-base">✗</span>,
    renderHead: () => null,
  },
  {
    id: "cap",
    label: "Cap",
    icon: <span className="text-base">🧢</span>,
    renderHead: () => (
      <div className="absolute -top-10 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center">
        {/* Hat crown */}
        <div className="w-20 h-8 bg-[#0D2137] rounded-t-xl border-2 border-[#C9A84C]" />
        {/* Hat brim */}
        <div className="w-28 h-3 bg-[#0D2137] rounded-full border-b-2 border-[#C9A84C]" />
        {/* Gold band */}
        <div className="absolute top-[22px] left-1/2 -translate-x-1/2 w-20 h-2 bg-[#C9A84C]" />
        {/* Anchor badge */}
        <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[10px] text-[#C9A84C] font-bold">⚓</div>
      </div>
    ),
  },
  {
    id: "goggles",
    label: "Goggles",
    icon: <span className="text-base">🥽</span>,
    renderHead: () => (
      <div className="absolute bottom-[22px] left-1/2 -translate-x-1/2 z-40 flex items-center">
        {/* Left strap */}
        <div className="w-4 h-[3px] bg-[#1B3A6B] rounded-l-full" />
        {/* Left lens */}
        <div className="w-9 h-7 border-4 border-[#1B3A6B] rounded-full bg-cyan-200/60 flex items-center justify-center">
          <div className="w-2 h-2 bg-white/40 rounded-full -translate-x-1 -translate-y-1" />
        </div>
        {/* Bridge */}
        <div className="w-2 h-[3px] bg-[#1B3A6B]" />
        {/* Right lens */}
        <div className="w-9 h-7 border-4 border-[#1B3A6B] rounded-full bg-cyan-200/60 flex items-center justify-center">
          <div className="w-2 h-2 bg-white/40 rounded-full -translate-x-1 -translate-y-1" />
        </div>
        {/* Right strap */}
        <div className="w-4 h-[3px] bg-[#1B3A6B] rounded-r-full" />
      </div>
    ),
  },
  {
    id: "eyepatch",
    label: "Eyepatch",
    icon: <span className="text-base">🏴‍☠️</span>,
    renderHead: () => (
      <div className="absolute bottom-[22px] left-[18px] z-40">
        {/* Lens */}
        <div className="w-10 h-8 bg-[#111] rounded-lg border-2 border-[#3a3a3a] flex items-center justify-center">
          <div className="w-2 h-2 bg-[#333] rounded-full" />
        </div>
        {/* Strap going right across the face */}
        <div className="absolute top-1/2 -translate-y-1/2 left-full w-16 h-[3px] bg-[#111]" />
        {/* Strap going up */}
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-[3px] h-4 bg-[#111]" />
      </div>
    ),
  },
];

// --- Mapping helpers: AvatarConfig → local data objects ---

function skinToneFromConfig(id: string): SkinToneData {
  return SKIN_TONES.find((s) => s.id === id) ?? SKIN_TONES[1];
}
function hairStyleFromConfig(id: string): HairStyleData {
  return HAIR_STYLES.find((s) => s.id === id) ?? HAIR_STYLES[1];
}
function hairColorFromConfig(id: string): HairColorData {
  return HAIR_COLORS.find((c) => c.id === id) ?? HAIR_COLORS[3];
}
function eyeStyleFromConfig(id: string): EyeStyleData {
  return EYE_STYLES.find((e) => e.id === id) ?? EYE_STYLES[0];
}
function outfitFromConfig(id: string): OutfitStyleData {
  return OUTFIT_STYLES.find((o) => o.id === id) ?? OUTFIT_STYLES[0];
}
function accessoryFromConfig(id: string): AccessoryData {
  return ACCESSORIES.find((a) => a.id === id) ?? ACCESSORIES[0];
}

// --- CartoonChibiBody: just the avatar figure, usable standalone ---

interface ChibiBodyProps {
  skinTone: SkinToneData;
  hairStyle: HairStyleData;
  hairColor: HairColorData;
  eyeStyle: EyeStyleData;
  outfit: OutfitStyleData;
  accessory: AccessoryData;
}

export function CartoonChibiBody({ skinTone, hairStyle, hairColor, eyeStyle, outfit, accessory }: ChibiBodyProps) {
  return (
    <div className="relative w-64 h-80 flex flex-col items-center justify-start pt-10">
      {/* Head */}
      <motion.div
        className="relative w-40 h-36 rounded-[3rem] shadow-sm z-20 flex flex-col items-center"
        style={{ backgroundColor: skinTone.color }}
        animate={{ backgroundColor: skinTone.color }}
        transition={{ duration: 0.3 }}
      >
        {/* Accessory */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`accessory-${accessory.id}`}
            initial={{ opacity: 0, scale: 0.7, y: -5 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.7, y: -5 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 pointer-events-none"
          >
            {accessory.renderHead()}
          </motion.div>
        </AnimatePresence>

        {/* Hair */}
        <div className="absolute inset-0 z-30 pointer-events-none">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${hairStyle.id}-${hairColor.id}`}
              initial={{ opacity: 0, scale: 0.9, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {hairStyle.render(hairColor.color)}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Face */}
        <div className="absolute bottom-6 w-full px-6 flex justify-between items-end z-20">
          {/* Left Eye */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`eye-l-${eyeStyle.id}`}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.2 }}
            >
              {eyeStyle.render()}
            </motion.div>
          </AnimatePresence>

          {/* Right Eye */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`eye-r-${eyeStyle.id}`}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.2 }}
            >
              {eyeStyle.render()}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Brows */}
        <div className="absolute bottom-[72px] w-full px-4 flex justify-between z-20 pointer-events-none">
          <div className="w-9 h-[5px] bg-gray-800/60 rounded-full rotate-[-8deg] origin-right" />
          <div className="w-9 h-[5px] bg-gray-800/60 rounded-full rotate-[8deg] origin-left" />
        </div>

        {/* Mouth */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20">
          <div className="w-4 h-3 border-b-2 border-amber-900/40 rounded-b-full" />
        </div>
      </motion.div>

      {/* Neck */}
      <div
        className="w-6 h-4 -mt-2 z-10 brightness-90"
        style={{ backgroundColor: skinTone.color }}
      />

      {/* Body / Outfit */}
      <div className="relative w-32 h-24 -mt-1 z-20 flex justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={`outfit-${outfit.id}`}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0"
          >
            {outfit.render()}
          </motion.div>
        </AnimatePresence>

        {/* Arms */}
        <div
          className="absolute top-2 -left-4 w-6 h-14 rounded-full origin-top rotate-[20deg] z-30 brightness-95 border-2 border-black/5"
          style={{ backgroundColor: skinTone.color }}
        />
        <div
          className="absolute top-2 -right-4 w-6 h-14 rounded-full origin-top -rotate-[20deg] z-30 brightness-95 border-2 border-black/5"
          style={{ backgroundColor: skinTone.color }}
        />
      </div>
    </div>
  );
}

// --- Full CartoonChibi component (avatar display + customisation panel) ---

interface CartoonChibiProps {
  initialConfig?: AvatarConfig;
  onSave: (config: AvatarConfig) => void;
  onDismiss: () => void;
  compact?: boolean;
}

export function CartoonChibi({ initialConfig, onSave, onDismiss, compact = false }: CartoonChibiProps) {
  const [skinTone, setSkinTone] = useState<SkinToneData>(
    skinToneFromConfig(initialConfig?.skinTone ?? "peach")
  );
  const [hairStyle, setHairStyle] = useState<HairStyleData>(
    hairStyleFromConfig(initialConfig?.hairStyle ?? "bowl_cut")
  );
  const [hairColor, setHairColor] = useState<HairColorData>(
    hairColorFromConfig(initialConfig?.hairColor ?? "driftwood")
  );
  const [eyeStyle, setEyeStyle] = useState<EyeStyleData>(
    eyeStyleFromConfig(initialConfig?.eyeStyle ?? "sharp")
  );
  const [outfit, setOutfit] = useState<OutfitStyleData>(
    outfitFromConfig(initialConfig?.outfitStyle ?? "sailor")
  );
  const [accessory, setAccessory] = useState<AccessoryData>(
    accessoryFromConfig(initialConfig?.accessory ?? "none")
  );

  function handleSave() {
    const config: AvatarConfig = {
      skinTone: skinTone.id as AvatarConfig["skinTone"],
      hairStyle: hairStyle.id as AvatarConfig["hairStyle"],
      hairColor: hairColor.id as AvatarConfig["hairColor"],
      eyeStyle: eyeStyle.id as AvatarConfig["eyeStyle"],
      outfitStyle: outfit.id as AvatarConfig["outfitStyle"],
      frameStyle: initialConfig?.frameStyle ?? "default",
      accessory: accessory.id as AvatarConfig["accessory"],
    };
    onSave(config);
  }

  if (compact) {
    return (
      <div className="flex flex-col font-sans pb-6">
        {/* Sticky avatar preview */}
        <div
          className="sticky top-0 z-20"
          style={{ background: "linear-gradient(180deg, #081530 0%, #060f24 100%)" }}
        >
          <div className="relative flex flex-col items-center justify-center py-4 overflow-hidden">
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute top-0 left-1/3 w-32 h-32 rounded-full blur-3xl" style={{ background: "rgba(59,130,246,0.12)" }} />
              <div className="absolute bottom-0 right-1/3 w-32 h-32 rounded-full blur-3xl" style={{ background: "rgba(6,182,212,0.08)" }} />
            </div>
            <motion.div
              className="relative z-10"
              initial={{ scale: 0.85, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ type: "spring", bounce: 0.45, duration: 0.6 }}
            >
              <CartoonChibiBody
                skinTone={skinTone}
                hairStyle={hairStyle}
                hairColor={hairColor}
                eyeStyle={eyeStyle}
                outfit={outfit}
                accessory={accessory}
              />
            </motion.div>
          </div>
          <div style={{ height: "1px", background: "rgba(59,130,246,0.15)" }} />
        </div>

        {/* Customization Controls */}
        <div className="px-4 flex flex-col">
          <div className="mb-4 text-center pt-4">
            <h2 className="text-xl font-bold text-white">Build Your Crew</h2>
            <p className="text-white/40 text-sm mt-0.5">Chart your course, captain</p>
          </div>

          <Tabs defaultValue="looks" className="flex flex-col">
            <TabsList
              className="grid w-full grid-cols-3 mb-4 p-1 rounded-2xl"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              <TabsTrigger
                value="looks"
                className="rounded-xl text-white/50 data-[state=active]:text-white data-[state=active]:shadow-sm"
                style={{ ["--tw-shadow" as string]: "none" }}
              >
                <Palette className="w-4 h-4 mr-1.5" /> Looks
              </TabsTrigger>
              <TabsTrigger
                value="hair"
                className="rounded-xl text-white/50 data-[state=active]:text-white data-[state=active]:shadow-sm"
              >
                <Sparkles className="w-4 h-4 mr-1.5" /> Hair
              </TabsTrigger>
              <TabsTrigger
                value="style"
                className="rounded-xl text-white/50 data-[state=active]:text-white data-[state=active]:shadow-sm"
              >
                <Shirt className="w-4 h-4 mr-1.5" /> Style
              </TabsTrigger>
            </TabsList>

            <TabsContent value="looks" className="space-y-6 mt-0 border-none">
              <div className="space-y-3">
                <label className="text-sm font-semibold text-white/60">Skin Tone</label>
                <div className="flex flex-wrap gap-3">
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      onClick={() => setSkinTone(tone)}
                      className={cn(
                        "w-12 h-12 rounded-full border-4 transition-all duration-200 hover:scale-110 active:scale-95",
                        skinTone.id === tone.id ? "border-blue-400 scale-110 shadow-md" : "border-white/10"
                      )}
                      style={{ backgroundColor: tone.color }}
                      title={tone.label}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-sm font-semibold text-white/60 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-blue-400" /> Eye Shape
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {EYE_STYLES.map((eye) => (
                    <button
                      key={eye.id}
                      onClick={() => setEyeStyle(eye)}
                      className={cn(
                        "py-3 px-4 rounded-2xl border transition-all text-sm font-medium flex items-center justify-center gap-2",
                        eyeStyle.id === eye.id
                          ? "border-blue-500/60 text-blue-300"
                          : "border-white/10 text-white/50 hover:border-white/20 hover:text-white/70"
                      )}
                      style={eyeStyle.id === eye.id ? { background: "rgba(59,130,246,0.15)" } : { background: "rgba(255,255,255,0.04)" }}
                    >
                      {eye.label}
                    </button>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="hair" className="space-y-6 mt-0 border-none">
              <div className="space-y-3">
                <label className="text-sm font-semibold text-white/60">Hair Color</label>
                <div className="flex flex-wrap gap-3">
                  {HAIR_COLORS.map((color) => (
                    <button
                      key={color.id}
                      onClick={() => setHairColor(color)}
                      className={cn(
                        "w-10 h-10 rounded-full border-4 transition-all duration-200 hover:scale-110 active:scale-95",
                        hairColor.id === color.id ? "border-blue-400 scale-110 shadow-md" : "border-white/10"
                      )}
                      style={{ backgroundColor: color.color }}
                      title={color.label}
                    />
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-sm font-semibold text-white/60">Hair Style</label>
                <div className="grid grid-cols-2 gap-3">
                  {HAIR_STYLES.map((style) => (
                    <button
                      key={style.id}
                      onClick={() => setHairStyle(style)}
                      className={cn(
                        "py-3 px-4 rounded-2xl border transition-all text-sm font-medium flex items-center justify-center gap-2",
                        hairStyle.id === style.id
                          ? "border-blue-500/60 text-blue-300"
                          : "border-white/10 text-white/50 hover:border-white/20 hover:text-white/70"
                      )}
                      style={hairStyle.id === style.id ? { background: "rgba(59,130,246,0.15)" } : { background: "rgba(255,255,255,0.04)" }}
                    >
                      {style.label}
                    </button>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="style" className="space-y-6 mt-0 border-none">
              <div className="space-y-3">
                <label className="text-sm font-semibold text-white/60">Role / Outfit</label>
                <div className="grid grid-cols-2 gap-3">
                  {OUTFIT_STYLES.map((style) => (
                    <button
                      key={style.id}
                      onClick={() => setOutfit(style)}
                      className={cn(
                        "py-4 px-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 hover:scale-105",
                        outfit.id === style.id
                          ? "border-blue-500/60 text-blue-300"
                          : "border-white/10 text-white/50 hover:border-white/20"
                      )}
                      style={outfit.id === style.id ? { background: "rgba(59,130,246,0.15)" } : { background: "rgba(255,255,255,0.04)" }}
                    >
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-white mb-1 shadow-sm"
                        style={{ background: `linear-gradient(135deg, ${style.primary}, ${style.secondary})` }}
                      >
                        {style.icon}
                      </div>
                      <span className="font-medium text-sm">{style.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-sm font-semibold text-white/60 flex items-center gap-2">
                  <Anchor className="w-4 h-4 text-blue-400" /> Accessory
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {ACCESSORIES.map((acc) => (
                    <button
                      key={acc.id}
                      onClick={() => setAccessory(acc)}
                      className={cn(
                        "py-3 px-2 rounded-2xl border transition-all flex flex-col items-center justify-center gap-1 text-xs font-medium hover:scale-105",
                        accessory.id === acc.id
                          ? "border-blue-500/60 text-blue-300"
                          : "border-white/10 text-white/50 hover:border-white/20"
                      )}
                      style={accessory.id === acc.id ? { background: "rgba(59,130,246,0.15)" } : { background: "rgba(255,255,255,0.04)" }}
                    >
                      <span className="text-lg leading-none">{acc.icon}</span>
                      <span>{acc.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </TabsContent>

            <div className="pt-5 mt-2" style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
              <Button
                onClick={handleSave}
                className="w-full rounded-2xl h-12 text-white font-bold transition-all hover:scale-[1.02] active:scale-95 border-0"
                style={{
                  background: "linear-gradient(135deg, #1a48d0, #0781a8)",
                  boxShadow: "0 6px 28px rgba(26,72,208,0.45), inset 0 1px 0 rgba(255,255,255,0.12)",
                }}
              >
                ⚓ Set Sail!
              </Button>
            </div>
          </Tabs>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sky-100 via-blue-100 to-teal-100 p-4 font-sans selection:bg-blue-200">
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-8 items-start">

        {/* Avatar Display Area */}
        <div className="relative flex flex-col items-center justify-center p-8 bg-white/60 backdrop-blur-xl rounded-[3rem] shadow-[0_20px_60px_-15px_rgba(45,212,191,0.15)] border border-white/80 overflow-hidden h-[500px]">
          {/* Background decoration */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-10 left-10 w-32 h-32 bg-sky-200/30 rounded-full blur-3xl mix-blend-multiply" />
            <div className="absolute bottom-10 right-10 w-40 h-40 bg-teal-200/30 rounded-full blur-3xl mix-blend-multiply" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-indigo-200/20 rounded-full blur-3xl mix-blend-multiply" />
          </div>

          <motion.div
            className="relative z-10 flex flex-col items-center"
            initial={{ scale: 0.8, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ type: "spring", bounce: 0.5, duration: 0.8 }}
          >
            <CartoonChibiBody
              skinTone={skinTone}
              hairStyle={hairStyle}
              hairColor={hairColor}
              eyeStyle={eyeStyle}
              outfit={outfit}
              accessory={accessory}
            />
          </motion.div>

          {/* Floor shadow */}
          <div className="absolute bottom-16 w-48 h-6 bg-black/10 rounded-full blur-md" />

          {/* Skip button */}
          <button
            onClick={onDismiss}
            className="absolute top-4 right-5 text-xs text-slate-400 hover:text-slate-600 transition-colors"
          >
            Skip
          </button>
        </div>

        {/* Customization Controls */}
        <Card className="p-6 bg-white/80 backdrop-blur-xl border-white/60 shadow-xl rounded-[2rem] h-[500px] flex flex-col">
          <div className="mb-6 text-center">
            <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-700 to-teal-500 bg-clip-text text-transparent">
              Build Your Crew!
            </h2>
            <p className="text-muted-foreground text-sm mt-1">
              Chart your course, captain
            </p>
          </div>

          <Tabs defaultValue="looks" className="flex-1 flex flex-col">
            <TabsList className="grid w-full grid-cols-3 mb-6 bg-slate-100/70 p-1 rounded-2xl">
              <TabsTrigger value="looks" className="rounded-xl data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-teal-600">
                <Palette className="w-4 h-4 mr-2" /> Looks
              </TabsTrigger>
              <TabsTrigger value="hair" className="rounded-xl data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-teal-600">
                <Sparkles className="w-4 h-4 mr-2" /> Hair
              </TabsTrigger>
              <TabsTrigger value="style" className="rounded-xl data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-teal-600">
                <Shirt className="w-4 h-4 mr-2" /> Style
              </TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-y-auto pr-2">
              <TabsContent value="looks" className="space-y-8 mt-0 border-none">
                {/* Skin Tone */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    Skin Tone
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {SKIN_TONES.map((tone) => (
                      <button
                        key={tone.id}
                        onClick={() => setSkinTone(tone)}
                        className={cn(
                          "w-12 h-12 rounded-full border-4 transition-all duration-200 hover:scale-110 active:scale-95",
                          skinTone.id === tone.id ? "border-teal-400 scale-110 shadow-md" : "border-transparent shadow-sm"
                        )}
                        style={{ backgroundColor: tone.color }}
                        title={tone.label}
                      />
                    ))}
                  </div>
                </div>

                {/* Eye Style */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-teal-500" /> Eye Shape
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {EYE_STYLES.map((eye) => (
                      <button
                        key={eye.id}
                        onClick={() => setEyeStyle(eye)}
                        className={cn(
                          "py-3 px-4 rounded-2xl border-2 transition-all text-sm font-medium flex items-center justify-center gap-2 hover:bg-teal-50",
                          eyeStyle.id === eye.id
                            ? "border-teal-400 bg-teal-50 text-teal-700 shadow-sm"
                            : "border-slate-100 bg-white text-slate-600"
                        )}
                      >
                        {eye.label}
                      </button>
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="hair" className="space-y-8 mt-0 border-none">
                {/* Hair Color */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    Hair Color
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {HAIR_COLORS.map((color) => (
                      <button
                        key={color.id}
                        onClick={() => setHairColor(color)}
                        className={cn(
                          "w-10 h-10 rounded-full border-4 transition-all duration-200 hover:scale-110 active:scale-95",
                          hairColor.id === color.id ? "border-slate-800 scale-110 shadow-md" : "border-transparent shadow-sm"
                        )}
                        style={{ backgroundColor: color.color }}
                        title={color.label}
                      />
                    ))}
                  </div>
                </div>

                {/* Hair Style */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    Hair Style
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {HAIR_STYLES.map((style) => (
                      <button
                        key={style.id}
                        onClick={() => setHairStyle(style)}
                        className={cn(
                          "py-3 px-4 rounded-2xl border-2 transition-all text-sm font-medium flex items-center justify-center gap-2 hover:bg-teal-50",
                          hairStyle.id === style.id
                            ? "border-teal-400 bg-teal-50 text-teal-700 shadow-sm"
                            : "border-slate-100 bg-white text-slate-600"
                        )}
                      >
                        {style.label}
                      </button>
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="style" className="space-y-8 mt-0 border-none">
                {/* Outfit */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    Role / Outfit
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {OUTFIT_STYLES.map((style) => (
                      <button
                        key={style.id}
                        onClick={() => setOutfit(style)}
                        className={cn(
                          "py-4 px-4 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-2 hover:scale-105",
                          outfit.id === style.id
                            ? "border-teal-400 bg-teal-50 text-teal-700 shadow-md"
                            : "border-slate-100 bg-white text-slate-600 shadow-sm"
                        )}
                      >
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center text-white mb-1 shadow-sm"
                          style={{ background: `linear-gradient(135deg, ${style.primary}, ${style.secondary})` }}
                        >
                          {style.icon}
                        </div>
                        <span className="font-medium text-sm">{style.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Accessories */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Anchor className="w-4 h-4 text-blue-700" /> Accessory
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {ACCESSORIES.map((acc) => (
                      <button
                        key={acc.id}
                        onClick={() => setAccessory(acc)}
                        className={cn(
                          "py-3 px-2 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-1 text-xs font-medium hover:scale-105",
                          accessory.id === acc.id
                            ? "border-teal-400 bg-teal-50 text-teal-700 shadow-md"
                            : "border-slate-100 bg-white text-slate-600 shadow-sm"
                        )}
                      >
                        <span className="text-lg leading-none">{acc.icon}</span>
                        <span>{acc.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </TabsContent>
            </div>

            <div className="pt-6 mt-auto border-t border-slate-100">
              <Button
                onClick={handleSave}
                className="w-full rounded-2xl h-12 bg-gradient-to-r from-blue-700 to-teal-500 hover:from-blue-800 hover:to-teal-600 text-white font-bold shadow-lg shadow-blue-700/30 transition-all hover:scale-[1.02] active:scale-95"
              >
                ⚓ Set Sail!
              </Button>
            </div>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
