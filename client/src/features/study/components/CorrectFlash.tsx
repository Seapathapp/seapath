import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, Zap, Flame } from "lucide-react";
import { AvatarPreview } from "./AvatarPreview";
import type { AvatarConfig } from "../types/study";

interface CorrectFlashProps {
  visible: boolean;
  isCorrect: boolean;
  onDismiss: () => void;
  xpEarned?: number | null;
  combo?: number;
  avatar?: AvatarConfig | null;
}

const LABELS_CORRECT = ["CORRECT!", "NAILED IT!", "PERFECT!", "ON FIRE!"];
const LABELS_INCORRECT = ["WRONG ANSWER", "NOT QUITE", "KEEP GOING"];

function pickRandom(arr: string[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function CorrectFlash({ visible, isCorrect, onDismiss, xpEarned, combo, avatar }: CorrectFlashProps) {
  const [label, setLabel] = useState("");

  useEffect(() => {
    if (!visible) return;
    setLabel(isCorrect ? pickRandom(LABELS_CORRECT) : pickRandom(LABELS_INCORRECT));
    const timer = setTimeout(onDismiss, 1300);
    return () => clearTimeout(timer);
  }, [visible]);

  const greenBorder = "rgba(74,222,128,0.6)";
  const redBorder = "rgba(248,113,113,0.6)";
  const greenGlow = "rgba(74,222,128,0.22)";
  const redGlow = "rgba(248,113,113,0.22)";
  const greenColor = "#4ade80";
  const redColor = "#f87171";

  const borderColor = isCorrect ? greenBorder : redBorder;
  const glowColor = isCorrect ? greenGlow : redGlow;
  const textColor = isCorrect ? greenColor : redColor;

  return (
    <AnimatePresence>
      {visible && (
        <>
          {/* Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50"
            style={{ background: "rgba(0,0,0,0.72)" }}
            onClick={onDismiss}
          />

          {/* Bottom panel */}
          <motion.div
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            exit={{ y: "110%" }}
            transition={{ type: "spring", stiffness: 460, damping: 38 }}
            className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl"
            style={{
              background: "linear-gradient(180deg, #0b1425 0%, #060d1a 100%)",
              borderTop: `2px solid ${borderColor}`,
              boxShadow: `0 -12px 60px ${glowColor}, inset 0 0 100px ${glowColor}`,
            }}
          >
            <div className="flex items-end gap-4 px-5 pt-6 pb-10" style={{ paddingBottom: "max(2.5rem, env(safe-area-inset-bottom, 2.5rem))" }}>

              {/* Avatar — left side, raw frameless chibi, entrance + reactive animation */}
              {avatar && (
                <motion.div
                  className="shrink-0"
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    y: isCorrect ? [0, -24, 4, -12, 0] : [0, 0, 0, 0, 0],
                    x: isCorrect ? [0, 0, 0, 0, 0] : [0, -13, 13, -9, 7, -4, 0],
                  }}
                  transition={{
                    opacity: { duration: 0.22, delay: 0.1 },
                    scale: { type: "spring", stiffness: 380, damping: 20, delay: 0.1 },
                    y: isCorrect
                      ? { duration: 0.62, delay: 0.32, ease: "easeOut", times: [0, 0.3, 0.55, 0.75, 1] }
                      : { duration: 0 },
                    x: isCorrect
                      ? { duration: 0 }
                      : { duration: 0.52, delay: 0.32, ease: "easeOut", times: [0, 0.18, 0.36, 0.54, 0.72, 0.86, 1] },
                  }}
                >
                  <AvatarPreview config={avatar} size={88} />
                </motion.div>
              )}

              {/* Glowing icon circle */}
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 520, damping: 22, delay: 0.08 }}
                className="w-[68px] h-[68px] shrink-0 rounded-full flex items-center justify-center"
                style={{
                  background: isCorrect
                    ? "radial-gradient(circle at 40% 40%, rgba(74,222,128,0.28) 0%, rgba(74,222,128,0.06) 100%)"
                    : "radial-gradient(circle at 40% 40%, rgba(248,113,113,0.28) 0%, rgba(248,113,113,0.06) 100%)",
                  border: `2px solid ${borderColor}`,
                  boxShadow: `0 0 28px ${glowColor}, inset 0 0 16px ${glowColor}`,
                }}
              >
                {isCorrect
                  ? <Check className="w-9 h-9" style={{ color: greenColor }} strokeWidth={3} />
                  : <X className="w-9 h-9" style={{ color: redColor }} strokeWidth={3} />
                }
              </motion.div>

              {/* Text + chips */}
              <div className="flex-1 min-w-0 pb-1">
                <motion.p
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1, duration: 0.22 }}
                  className="text-2xl font-black tracking-wide leading-tight"
                  style={{ color: textColor }}
                >
                  {label}
                </motion.p>

                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.2, duration: 0.22 }}
                  className="text-sm mt-0.5"
                  style={{ color: "rgba(255,255,255,0.38)" }}
                >
                  {isCorrect ? "Keep the streak alive" : "Review the answer below"}
                </motion.p>

                {/* XP + combo chips */}
                {isCorrect && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.22, duration: 0.22 }}
                    className="flex items-center gap-2 mt-2.5"
                  >
                    {xpEarned != null && xpEarned > 0 && (
                      <motion.div
                        initial={{ scale: 0.5 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 500, damping: 16, delay: 0.28 }}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1"
                        style={{
                          background: "linear-gradient(135deg, rgba(245,158,11,0.22) 0%, rgba(249,115,22,0.22) 100%)",
                          border: "1px solid rgba(245,158,11,0.45)",
                        }}
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        <span className="text-xs font-black text-amber-300 tabular-nums">+{xpEarned} XP</span>
                      </motion.div>
                    )}
                    {combo != null && combo >= 2 && (
                      <motion.div
                        initial={{ scale: 0.5 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 500, damping: 16, delay: 0.35 }}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1"
                        style={{
                          background: "linear-gradient(135deg, rgba(249,115,22,0.22) 0%, rgba(239,68,68,0.22) 100%)",
                          border: "1px solid rgba(249,115,22,0.45)",
                        }}
                      >
                        <Flame className="w-3.5 h-3.5 text-orange-400" />
                        <span className="text-xs font-black text-orange-300 tabular-nums">{combo}× combo</span>
                      </motion.div>
                    )}
                  </motion.div>
                )}
              </div>

            </div>

            {/* Thin progress bar that drains over 1.3s */}
            <motion.div
              className="absolute bottom-0 left-0 h-[3px]"
              initial={{ width: "100%" }}
              animate={{ width: "0%" }}
              transition={{ duration: 1.3, ease: "linear" }}
              style={{ background: `linear-gradient(90deg, ${textColor}, transparent)`, opacity: 0.5 }}
            />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
