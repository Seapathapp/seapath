import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface ScoreResultAnimationProps {
  scorePercent: number;
  hasAvatar: boolean;
}

const SCREEN_W = typeof window !== "undefined" ? window.innerWidth : 400;
const SCREEN_H = typeof window !== "undefined" ? window.innerHeight : 800;

function EpicPerfectVortex() {
  const RAYS = Array.from({ length: 24 }, (_, i) => i);
  const SPARKS = Array.from({ length: 60 }, (_, i) => i);
  const RINGS = [380, 280, 200, 130, 80];

  return (
    <motion.div
      className="fixed inset-0 pointer-events-none overflow-hidden"
      style={{ zIndex: 45 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.6 } }}
      transition={{ duration: 0.05 }}
    >
      {/* MASSIVE initial white flash */}
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0.9 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
        style={{ background: "radial-gradient(ellipse at 50% 38%, #fff 0%, rgba(134,239,172,0.9) 20%, rgba(74,222,128,0.5) 45%, transparent 70%)" }}
      />

      {/* Full-screen sustained green atmosphere */}
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 0.85, 0.7] }}
        transition={{ duration: 2.5, times: [0, 0.15, 0.5, 1] }}
        style={{ background: "radial-gradient(ellipse at 50% 38%, rgba(74,222,128,0.55) 0%, rgba(34,197,94,0.28) 35%, rgba(16,185,129,0.12) 60%, transparent 80%)" }}
      />

      {/* Secondary pulse atmosphere */}
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0, 0.6, 0.4, 0.6, 0.3] }}
        transition={{ duration: 3.5, times: [0, 0.3, 0.45, 0.6, 0.75, 1] }}
        style={{ background: "radial-gradient(ellipse at 50% 38%, rgba(134,239,172,0.4) 0%, rgba(74,222,128,0.15) 50%, transparent 75%)" }}
      />

      {/* 24 revolving energy beams converging inward */}
      {RAYS.map((i) => {
        const angle = (i / RAYS.length) * 360;
        const width = i % 3 === 0 ? "62%" : i % 3 === 1 ? "52%" : "45%";
        const thickness = i % 4 === 0 ? 4 : i % 4 === 1 ? 2.5 : i % 4 === 2 ? 1.5 : 3;
        const delay = i * 0.018;
        return (
          <motion.div
            key={i}
            className="absolute"
            style={{
              top: "38%",
              left: "50%",
              width,
              height: thickness,
              transformOrigin: "0% 50%",
              rotate: angle,
              marginTop: -thickness / 2,
            }}
            initial={{ scaleX: 1, opacity: 0 }}
            animate={{
              scaleX: [1, 0.7, 0.3, 0.05, 0],
              opacity: [0, 1, 0.85, 0.5, 0],
              rotate: [angle, angle + 240],
            }}
            transition={{ duration: 1.6, delay, ease: "easeIn" }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                background: i % 2 === 0
                  ? "linear-gradient(90deg, rgba(74,222,128,1), rgba(134,239,172,0.6), transparent)"
                  : "linear-gradient(90deg, rgba(255,255,255,0.9), rgba(74,222,128,0.7), transparent)",
                filter: `blur(${thickness > 2 ? 1.5 : 0.5}px)`,
              }}
            />
          </motion.div>
        );
      })}

      {/* Collapsing vortex rings */}
      {RINGS.map((size, i) => (
        <motion.div
          key={i}
          className="absolute pointer-events-none"
          style={{
            top: "38%",
            left: "50%",
            width: size,
            height: size,
            marginLeft: -size / 2,
            marginTop: -size / 2,
            borderRadius: "50%",
            border: `${i % 2 === 0 ? 3 : 1.5}px solid rgba(74,222,128,${0.9 - i * 0.1})`,
            boxShadow: `0 0 ${20 + i * 8}px rgba(74,222,128,${0.6 - i * 0.08}), inset 0 0 ${10 + i * 5}px rgba(74,222,128,${0.3 - i * 0.04})`,
          }}
          initial={{ opacity: 0, scale: 2.2 + i * 0.3, rotate: i % 2 === 0 ? 0 : 180 }}
          animate={{ opacity: [0, 1, 0.8, 0], scale: [2.2 + i * 0.3, 1, 0.4, 0.05], rotate: i % 2 === 0 ? 720 : -540 }}
          transition={{ duration: 1.8, delay: i * 0.07, ease: "easeIn" }}
        />
      ))}

      {/* 60 sparks flying inward from all directions */}
      {SPARKS.map((i) => {
        const angle = (i / SPARKS.length) * 360;
        const dist = 120 + (i % 8) * 28;
        const rad = (angle * Math.PI) / 180;
        const sx = Math.cos(rad) * dist;
        const sy = Math.sin(rad) * dist;
        const size = 2 + (i % 4);
        const colors = ["#86efac", "#4ade80", "#bbf7d0", "#ffffff", "#d1fae5"];
        return (
          <motion.div
            key={i}
            className="absolute rounded-full"
            style={{
              top: "38%",
              left: "50%",
              width: size,
              height: size,
              background: colors[i % colors.length],
              boxShadow: `0 0 ${size * 3}px ${colors[i % colors.length]}`,
            }}
            initial={{ x: sx, y: sy, opacity: 0, scale: 1.5 }}
            animate={{ x: 0, y: 0, opacity: [0, 1, 1, 0], scale: [1.5, 1, 0.3, 0] }}
            transition={{
              duration: 0.8 + (i % 5) * 0.18,
              delay: 0.05 + (i % 7) * 0.04,
              ease: [0.2, 0.8, 0.6, 1],
            }}
          />
        );
      })}

      {/* Explosion burst — outward shockwave rings */}
      {[1, 1.8, 2.6].map((delay, i) => (
        <motion.div
          key={`shock-${i}`}
          className="absolute pointer-events-none"
          style={{
            top: "38%",
            left: "50%",
            width: 60,
            height: 60,
            marginLeft: -30,
            marginTop: -30,
            borderRadius: "50%",
            border: "2px solid rgba(74,222,128,0.8)",
          }}
          initial={{ opacity: 0.9, scale: 1 }}
          animate={{ opacity: 0, scale: 12 + i * 4 }}
          transition={{ duration: 1.2, delay, ease: "easeOut" }}
        />
      ))}

      {/* Confetti particles raining down */}
      {Array.from({ length: 40 }, (_, i) => {
        const startX = (i / 40) * SCREEN_W - SCREEN_W / 2;
        const startY = -80 - (i % 5) * 40;
        const endY = SCREEN_H * 0.8;
        const colors2 = ["#4ade80", "#86efac", "#22c55e", "#bbf7d0", "#ffffff", "#a7f3d0"];
        return (
          <motion.div
            key={`conf-${i}`}
            className="absolute rounded-sm"
            style={{
              top: "20%",
              left: "50%",
              width: 6 + (i % 4) * 2,
              height: 6 + (i % 3) * 3,
              background: colors2[i % colors2.length],
              opacity: 0,
            }}
            animate={{
              x: [startX, startX + (i % 2 === 0 ? 60 : -60), startX + (i % 2 === 0 ? -30 : 40)],
              y: [startY, startY + endY * 0.5, endY],
              rotate: [0, 180 + i * 15, 360 + i * 30],
              opacity: [0, 0.95, 0.7, 0],
            }}
            transition={{
              duration: 2.0 + (i % 5) * 0.3,
              delay: 0.4 + (i % 8) * 0.12,
              ease: "easeIn",
            }}
          />
        );
      })}

      {/* Avatar mega glow — sustained pulse */}
      <motion.div
        className="absolute pointer-events-none"
        style={{
          top: "38%",
          left: "50%",
          width: 360,
          height: 360,
          transform: "translate(-50%, -50%)",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(74,222,128,0.7) 0%, rgba(74,222,128,0.3) 30%, rgba(34,197,94,0.1) 60%, transparent 80%)",
          filter: "blur(8px)",
        }}
        initial={{ opacity: 0, scale: 0.3 }}
        animate={{ opacity: [0, 0, 1, 0.8, 1, 0.7, 0.9, 0.6], scale: [0.3, 0.3, 1.2, 1, 1.15, 0.95, 1.05, 1] }}
        transition={{ duration: 3.5, delay: 1.3, times: [0, 0.2, 0.35, 0.48, 0.6, 0.72, 0.86, 1] }}
      />

      {/* Inner tight glow */}
      <motion.div
        className="absolute pointer-events-none"
        style={{
          top: "38%",
          left: "50%",
          width: 180,
          height: 180,
          transform: "translate(-50%, -50%)",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(255,255,255,0.6) 0%, rgba(134,239,172,0.5) 30%, transparent 70%)",
          filter: "blur(4px)",
        }}
        initial={{ opacity: 0, scale: 0.2 }}
        animate={{ opacity: [0, 0, 0.9, 0.6, 0.8, 0.4], scale: [0.2, 0.2, 1.4, 1, 1.2, 0.9] }}
        transition={{ duration: 2.5, delay: 1.3, times: [0, 0.25, 0.4, 0.55, 0.75, 1] }}
      />
    </motion.div>
  );
}

function GreenGlowPulse({ hasAvatar }: { hasAvatar: boolean }) {
  const focusTop = hasAvatar ? "38%" : "35%";
  const PARTICLES = Array.from({ length: 28 }, (_, i) => i);

  return (
    <motion.div
      className="fixed inset-0 pointer-events-none overflow-hidden"
      style={{ zIndex: 45 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.8 } }}
      transition={{ duration: 0.3 }}
    >
      {/* Bright flash on entry */}
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0.5 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        style={{ background: `radial-gradient(ellipse at 50% ${focusTop}, rgba(134,239,172,0.6) 0%, rgba(74,222,128,0.25) 35%, transparent 65%)` }}
      />

      {/* Strong sustained glow */}
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.85, 0.65, 0.75, 0.5] }}
        transition={{ duration: 2.5, times: [0, 0.2, 0.5, 0.75, 1] }}
        style={{ background: `radial-gradient(ellipse at 50% ${focusTop}, rgba(74,222,128,0.45) 0%, rgba(34,197,94,0.2) 35%, rgba(16,185,129,0.08) 60%, transparent 80%)` }}
      />

      {/* Three shockwave ring pulses */}
      {[0.1, 0.55, 1.0].map((delay, i) => (
        <motion.div
          key={i}
          className="absolute pointer-events-none"
          style={{
            top: focusTop,
            left: "50%",
            width: 100,
            height: 100,
            marginLeft: -50,
            marginTop: -50,
            borderRadius: "50%",
            border: `${2 - i * 0.5}px solid rgba(74,222,128,${0.9 - i * 0.2})`,
            boxShadow: `0 0 20px rgba(74,222,128,0.5)`,
          }}
          initial={{ opacity: 0.9, scale: 1 }}
          animate={{ opacity: 0, scale: 5 + i * 2 }}
          transition={{ duration: 1.5, delay, ease: "easeOut" }}
        />
      ))}

      {/* Rising sparkle particles */}
      {PARTICLES.map((i) => {
        const angle = (i / PARTICLES.length) * 360;
        const rad = (angle * Math.PI) / 180;
        const dist = 60 + (i % 5) * 25;
        const sx = Math.cos(rad) * dist;
        const sy = Math.sin(rad) * dist;
        return (
          <motion.div
            key={i}
            className="absolute rounded-full"
            style={{
              top: focusTop,
              left: "50%",
              width: 3 + (i % 3),
              height: 3 + (i % 3),
              background: i % 2 === 0 ? "#4ade80" : "#86efac",
              boxShadow: `0 0 8px rgba(74,222,128,0.9)`,
            }}
            initial={{ x: 0, y: 0, opacity: 0 }}
            animate={{ x: sx * 1.8, y: sy * 1.8 - 40, opacity: [0, 1, 0.7, 0] }}
            transition={{
              duration: 1.2 + (i % 4) * 0.2,
              delay: 0.15 + (i % 6) * 0.07,
              ease: "easeOut",
            }}
          />
        );
      })}

      {/* Persistent avatar halo */}
      <motion.div
        className="absolute pointer-events-none"
        style={{
          top: focusTop,
          left: "50%",
          width: 280,
          height: 280,
          transform: "translate(-50%, -50%)",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(74,222,128,0.5) 0%, rgba(74,222,128,0.2) 40%, transparent 70%)",
          filter: "blur(6px)",
        }}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: [0, 0.9, 0.7, 0.8, 0.6], scale: [0.5, 1.1, 1, 1.05, 0.98] }}
        transition={{ duration: 2.5, times: [0, 0.2, 0.45, 0.7, 1] }}
      />
    </motion.div>
  );
}

function FailDimOverlay() {
  const DRIPS = Array.from({ length: 18 }, (_, i) => i);

  return (
    <motion.div
      className="fixed inset-0 pointer-events-none overflow-hidden"
      style={{ zIndex: 45 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.8 } }}
      transition={{ duration: 0.6 }}
    >
      {/* Heavy red vignette */}
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.85, 0.7] }}
        transition={{ duration: 1.5, times: [0, 0.4, 1] }}
        style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 20%, rgba(180,0,0,0.18) 55%, rgba(100,0,0,0.32) 80%, rgba(60,0,0,0.45) 100%)" }}
      />

      {/* Red atmospheric bleed from edges */}
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.6, 0.45] }}
        transition={{ duration: 2.0, times: [0, 0.5, 1] }}
        style={{ background: "linear-gradient(180deg, rgba(120,0,0,0.25) 0%, transparent 30%, transparent 70%, rgba(80,0,0,0.3) 100%)" }}
      />

      {/* Slow drip particles falling from top */}
      {DRIPS.map((i) => {
        const x = ((i / DRIPS.length) * 100).toFixed(1) + "%";
        const delay = 0.3 + (i % 6) * 0.25;
        const dur = 2.5 + (i % 4) * 0.5;
        return (
          <motion.div
            key={i}
            className="absolute rounded-full"
            style={{
              top: 0,
              left: x,
              width: 2 + (i % 3),
              height: 8 + (i % 5) * 4,
              background: `rgba(239,68,68,${0.3 + (i % 3) * 0.1})`,
              filter: "blur(1px)",
            }}
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: [-20, SCREEN_H * 0.6], opacity: [0, 0.7, 0.5, 0] }}
            transition={{ duration: dur, delay, ease: "easeIn" }}
          />
        );
      })}

      {/* Heartbeat red pulse on avatar area */}
      {[0.8, 1.8, 2.8].map((delay, i) => (
        <motion.div
          key={i}
          className="absolute pointer-events-none"
          style={{
            top: "38%",
            left: "50%",
            width: 120,
            height: 120,
            marginLeft: -60,
            marginTop: -60,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(239,68,68,0.25) 0%, transparent 70%)",
            filter: "blur(4px)",
          }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: [0, 0.8, 0], scale: [0.8, 1.5, 2] }}
          transition={{ duration: 0.7, delay, ease: "easeOut" }}
        />
      ))}
    </motion.div>
  );
}

export function ScoreResultAnimation({ scorePercent, hasAvatar }: ScoreResultAnimationProps) {
  const [show, setShow] = useState(true);

  useEffect(() => {
    if (scorePercent === 100) {
      const t = setTimeout(() => setShow(false), 4000);
      return () => clearTimeout(t);
    }
    if (scorePercent >= 80) {
      const t = setTimeout(() => setShow(false), 3000);
      return () => clearTimeout(t);
    }
  }, [scorePercent]);

  const tier = scorePercent === 100 ? "epic" : scorePercent >= 80 ? "pass" : scorePercent < 60 ? "fail" : "mid";

  if (tier === "mid") return null;

  return (
    <AnimatePresence>
      {show && (
        <>
          {tier === "epic" && <EpicPerfectVortex />}
          {tier === "pass" && <GreenGlowPulse hasAvatar={hasAvatar} />}
          {tier === "fail" && <FailDimOverlay />}
        </>
      )}
    </AnimatePresence>
  );
}
