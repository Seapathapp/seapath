import {
  CartoonChibiBody,
  SKIN_TONES,
  HAIR_STYLES,
  HAIR_COLORS,
  EYE_STYLES,
  OUTFIT_STYLES,
  ACCESSORIES,
} from "./CartoonChibi";
import type { AvatarConfig } from "../types/study";

interface Props { config: AvatarConfig; size?: number; }

// The reference CartoonChibiBody occupies a w-64 h-80 container (256×320px).
// We scale it down to whatever `size` is requested.
const CHIBI_W = 256;
const CHIBI_H = 320;

export function AvatarPreview({ config, size = 120 }: Props) {
  const scaleX = size / CHIBI_W;
  const scaleY = size / CHIBI_H;
  const scale = Math.min(scaleX, scaleY);

  const skinTone  = SKIN_TONES.find((s) => s.id === config.skinTone)     ?? SKIN_TONES[1];
  const hairStyle = HAIR_STYLES.find((s) => s.id === config.hairStyle)   ?? HAIR_STYLES[1];
  const hairColor = HAIR_COLORS.find((c) => c.id === config.hairColor)   ?? HAIR_COLORS[3];
  const eyeStyle  = EYE_STYLES.find((e)  => e.id === config.eyeStyle)    ?? EYE_STYLES[0];
  const outfit    = OUTFIT_STYLES.find((o) => o.id === config.outfitStyle) ?? OUTFIT_STYLES[0];
  const accessory = ACCESSORIES.find((a)  => a.id === config.accessory)  ?? ACCESSORIES[0];

  return (
    <div
      style={{
        width: size,
        height: size,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          width: CHIBI_W,
          height: CHIBI_H,
          transform: `scale(${scale})`,
          transformOrigin: "center center",
          flexShrink: 0,
        }}
      >
        <CartoonChibiBody
          skinTone={skinTone}
          hairStyle={hairStyle}
          hairColor={hairColor}
          eyeStyle={eyeStyle}
          outfit={outfit}
          accessory={accessory}
        />
      </div>
    </div>
  );
}
