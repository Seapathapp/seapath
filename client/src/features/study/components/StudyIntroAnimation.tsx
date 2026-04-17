import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

function WaterSurface() {
  return (
    <div className="absolute inset-x-0 bottom-0 pointer-events-none" style={{ height: "40%" }}>
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1440 400"
        preserveAspectRatio="none"
        style={{ opacity: 0.12 }}
      >
        <defs>
          <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(59,130,246,0)" />
            <stop offset="50%" stopColor="rgba(59,130,246,0.15)" />
            <stop offset="100%" stopColor="rgba(6,182,212,0.25)" />
          </linearGradient>
        </defs>
        <motion.path
          d="M0,180 C240,140 480,200 720,170 C960,140 1200,190 1440,160 L1440,400 L0,400 Z"
          fill="url(#waterGrad)"
          animate={{
            d: [
              "M0,180 C240,140 480,200 720,170 C960,140 1200,190 1440,160 L1440,400 L0,400 Z",
              "M0,170 C240,200 480,150 720,185 C960,160 1200,140 1440,175 L1440,400 L0,400 Z",
              "M0,180 C240,140 480,200 720,170 C960,140 1200,190 1440,160 L1440,400 L0,400 Z",
            ],
          }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.path
          d="M0,220 C360,190 720,240 1080,210 C1260,195 1360,225 1440,210 L1440,400 L0,400 Z"
          fill="rgba(6,182,212,0.08)"
          animate={{
            d: [
              "M0,220 C360,190 720,240 1080,210 C1260,195 1360,225 1440,210 L1440,400 L0,400 Z",
              "M0,230 C360,250 720,200 1080,230 C1260,215 1360,200 1440,220 L1440,400 L0,400 Z",
              "M0,220 C360,190 720,240 1080,210 C1260,195 1360,225 1440,210 L1440,400 L0,400 Z",
            ],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        />
      </svg>

      <motion.div
        className="absolute inset-x-0 bottom-0"
        style={{
          height: "100%",
          background: "linear-gradient(180deg, transparent 0%, rgba(6,23,53,0.6) 60%, rgba(3,15,40,0.9) 100%)",
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: 1.5 }}
      />

      <motion.div
        className="absolute bottom-0 left-0 right-0 h-px"
        style={{ background: "linear-gradient(90deg, transparent 10%, rgba(59,130,246,0.3) 30%, rgba(6,182,212,0.4) 50%, rgba(59,130,246,0.3) 70%, transparent 90%)" }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1.4, delay: 0.5 }}
      />
    </div>
  );
}

function CompassElement() {
  return (
    <motion.div
      className="absolute pointer-events-none"
      style={{ top: "50%", left: "50%", transform: "translate(-50%, -50%)" }}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.2, duration: 1, ease: "easeOut" }}
    >
      <svg width="420" height="420" viewBox="0 0 420 420" fill="none" style={{ opacity: 0.06 }}>
        <circle cx="210" cy="210" r="200" stroke="rgba(255,255,255,0.5)" strokeWidth="0.5" />
        <circle cx="210" cy="210" r="160" stroke="rgba(255,255,255,0.3)" strokeWidth="0.5" />
        <circle cx="210" cy="210" r="120" stroke="rgba(255,255,255,0.2)" strokeWidth="0.5" />

        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((angle) => {
          const rad = (angle * Math.PI) / 180;
          const major = angle % 90 === 0;
          const inner = major ? 155 : 175;
          const outer = 200;
          return (
            <line
              key={angle}
              x1={210 + inner * Math.cos(rad)}
              y1={210 + inner * Math.sin(rad)}
              x2={210 + outer * Math.cos(rad)}
              y2={210 + outer * Math.sin(rad)}
              stroke={`rgba(255,255,255,${major ? 0.6 : 0.3})`}
              strokeWidth={major ? 1 : 0.5}
            />
          );
        })}

        {[
          { l: "N", a: -90 }, { l: "E", a: 0 }, { l: "S", a: 90 }, { l: "W", a: 180 },
        ].map(({ l, a }) => {
          const rad = (a * Math.PI) / 180;
          const r = 140;
          return (
            <text
              key={l}
              x={210 + r * Math.cos(rad)}
              y={210 + r * Math.sin(rad) + 3}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="10"
              fontWeight="700"
              fill={l === "N" ? "rgba(245,158,11,0.8)" : "rgba(255,255,255,0.4)"}
              letterSpacing="0.1em"
            >
              {l}
            </text>
          );
        })}
      </svg>

      <motion.div
        className="absolute"
        style={{
          top: "50%",
          left: "50%",
          width: 420,
          height: 420,
          marginLeft: -210,
          marginTop: -210,
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
      >
        <svg width="420" height="420" viewBox="0 0 420 420" style={{ opacity: 0.04 }}>
          <line x1="210" y1="210" x2="210" y2="15" stroke="rgba(245,158,11,1)" strokeWidth="1" />
        </svg>
      </motion.div>
    </motion.div>
  );
}

function AmbientGlow() {
  return (
    <>
      <motion.div
        className="absolute pointer-events-none"
        style={{
          top: "42%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: 700,
          height: 700,
          background: "radial-gradient(ellipse, rgba(59,130,246,0.06) 0%, rgba(6,182,212,0.03) 30%, transparent 65%)",
          borderRadius: "50%",
        }}
        animate={{ opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />
      <div
        className="absolute pointer-events-none"
        style={{
          top: "38%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: 350,
          height: 350,
          background: "radial-gradient(circle, rgba(245,158,11,0.05) 0%, transparent 60%)",
          borderRadius: "50%",
        }}
      />
    </>
  );
}

const NAV_MARKS = [
  { x: 8, y: 18 }, { x: 92, y: 12 }, { x: 5, y: 55 },
  { x: 95, y: 48 }, { x: 15, y: 80 }, { x: 85, y: 78 },
  { x: 38, y: 8 }, { x: 62, y: 6 }, { x: 22, y: 38 },
  { x: 78, y: 35 },
];

function NavMarks() {
  return (
    <div className="absolute inset-0 pointer-events-none">
      {NAV_MARKS.map((m, i) => (
        <motion.div
          key={i}
          className="absolute"
          style={{ left: `${m.x}%`, top: `${m.y}%` }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 + i * 0.1, duration: 0.6 }}
        >
          <motion.div
            className="rounded-full"
            style={{
              width: 4,
              height: 4,
              background: "rgba(245,158,11,0.7)",
              boxShadow: "0 0 8px rgba(245,158,11,0.5)",
            }}
            animate={{
              opacity: [0.4, 0.9, 0.4],
              scale: [1, 1.3, 1],
            }}
            transition={{
              duration: 3 + i * 0.4,
              delay: i * 0.6,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        </motion.div>
      ))}
    </div>
  );
}

const STARS = Array.from({ length: 35 }, (_, i) => ({
  id: i,
  size: (((i * 7 + 3) % 15) / 10) + 0.4,
  left: ((i * 41 + 13) % 100),
  top: ((i * 59 + 7) % 55),
  opacity: ((i * 13 + 3) % 30) / 100 + 0.08,
}));

function DepthLines() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {[0.18, 0.32, 0.46, 0.6, 0.74].map((pos, i) => (
        <motion.div
          key={i}
          className="absolute left-0 right-0 h-px"
          style={{
            top: `${pos * 100}%`,
            background: `linear-gradient(90deg, transparent 5%, rgba(255,255,255,${0.02 + i * 0.003}) 25%, rgba(255,255,255,${0.03 + i * 0.004}) 50%, rgba(255,255,255,${0.02 + i * 0.003}) 75%, transparent 95%)`,
          }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.2 + i * 0.08, duration: 1.6, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

function YachtSilhouette() {
  return (
    <motion.svg
      className="absolute pointer-events-none"
      style={{ bottom: "26%", right: "12%", width: "clamp(80px, 12vw, 140px)" }}
      viewBox="0 0 140 100"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 0.045, x: 0 }}
      transition={{ delay: 1.5, duration: 2, ease: "easeOut" }}
    >
      <path
        d="M20,85 L35,85 L40,70 L55,30 L58,25 L60,28 L62,70 L70,85 L75,85 L75,75 L80,45 L83,18 L85,12 L87,18 L90,45 L95,75 L95,85 L115,85 Q120,85 120,90 L15,90 Q15,85 20,85 Z"
        fill="rgba(255,255,255,0.8)"
      />
      <line x1="83" y1="12" x2="83" y2="90" stroke="rgba(255,255,255,0.6)" strokeWidth="0.8" />
      <line x1="57" y1="25" x2="57" y2="70" stroke="rgba(255,255,255,0.5)" strokeWidth="0.6" />
    </motion.svg>
  );
}

// Module-level flag: survives React re-mounts within the same page load (session),
// but resets when the user refreshes or logs in fresh.
let _introShownThisSession = false;

export function StudyIntroAnimation() {
  const alreadySeen = _introShownThisSession;
  const [visible, setVisible] = useState(!alreadySeen);
  const [phase, setPhase] = useState<"slam" | "build" | "ready">("slam");
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (alreadySeen) return;
    const t1 = setTimeout(() => setPhase("build"), 600);
    const t2 = setTimeout(() => setPhase("ready"), 1500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [alreadySeen]);

  const handleEnter = () => {
    _introShownThisSession = true;
    setExiting(true);
    setTimeout(() => setVisible(false), 700);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="intro"
          initial={{ opacity: 1 }}
          animate={{ opacity: exiting ? 0 : 1 }}
          transition={{ duration: exiting ? 0.5 : 0 }}
          className="fixed inset-0 z-[999] flex flex-col items-center justify-center select-none overflow-hidden"
          style={{ background: "linear-gradient(175deg, #020a18 0%, #071428 35%, #0a1a35 55%, #060e20 100%)" }}
        >
          <AmbientGlow />
          <DepthLines />
          <CompassElement />
          <NavMarks />
          <YachtSilhouette />
          <WaterSurface />

          {STARS.map((s) => (
            <div
              key={s.id}
              className="absolute rounded-full bg-white"
              style={{
                width: s.size,
                height: s.size,
                left: `${s.left}%`,
                top: `${s.top}%`,
                opacity: s.opacity,
              }}
            />
          ))}

          <div className="relative z-10 flex flex-col items-center text-center px-6">
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: phase !== "slam" ? 1 : 0, y: phase !== "slam" ? 0 : -12 }}
              transition={{ duration: 0.4 }}
              className="flex items-center gap-2.5 px-4 py-1.5 rounded-full mb-6"
              style={{
                border: "1px solid rgba(245,158,11,0.3)",
                background: "rgba(245,158,11,0.08)",
                backdropFilter: "blur(8px)",
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{ background: "#f59e0b", boxShadow: "0 0 6px rgba(245,158,11,0.9)" }}
              />
              <span
                className="text-[10px] font-semibold uppercase tracking-[0.22em]"
                style={{ color: "rgba(245,158,11,0.85)" }}
              >
                MCA Oral Prep — Mission Ready
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 30, filter: "blur(8px)" }}
              animate={{
                opacity: phase !== "slam" ? 1 : 0,
                y: phase !== "slam" ? 0 : 30,
                filter: phase !== "slam" ? "blur(0px)" : "blur(8px)",
              }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="font-black leading-[0.9] text-white"
              style={{
                fontSize: "clamp(2.6rem, 13vw, 5.5rem)",
                letterSpacing: "-0.04em",
                textShadow: "0 2px 40px rgba(59,130,246,0.2), 0 0 80px rgba(6,182,212,0.1)",
              }}
            >
              OFFICER OF
              <br />
              THE WATCH
            </motion.h1>

            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: phase !== "slam" ? 1 : 0 }}
              transition={{ duration: 0.8, delay: 0.15, ease: "easeOut" }}
              className="h-px mx-auto mt-6 mb-5"
              style={{
                width: 240,
                background: "linear-gradient(90deg, transparent, rgba(59,130,246,0.4), rgba(6,182,212,0.5), rgba(59,130,246,0.4), transparent)",
              }}
            />

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: phase === "ready" ? 1 : 0, y: phase === "ready" ? 0 : 8 }}
              transition={{ duration: 0.5 }}
              className="font-semibold uppercase tracking-[0.28em]"
              style={{
                fontSize: "clamp(0.7rem, 2.8vw, 0.85rem)",
                color: "rgba(255,255,255,0.5)",
              }}
            >
              Train for Command. Master the Oral.
            </motion.p>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: phase === "ready" ? 1 : 0 }}
              transition={{ duration: 0.4, delay: 0.15 }}
              className="font-normal tracking-[0.15em] mt-2"
              style={{
                fontSize: "clamp(0.6rem, 2vw, 0.72rem)",
                color: "rgba(255,255,255,0.25)",
              }}
            >
              Navigation · Emergencies · Onboard Operations
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: phase === "ready" ? 1 : 0, y: phase === "ready" ? 0 : 24 }}
            transition={{ duration: 0.55, delay: 0.2, ease: [0.34, 1.3, 0.64, 1] }}
            className="relative z-10 mt-10"
          >
            <motion.button
              onClick={handleEnter}
              whileTap={{ scale: 0.96 }}
              whileHover={{ scale: 1.02 }}
              animate={{
                boxShadow: [
                  "0 4px 20px rgba(59,130,246,0.25), 0 0 0px rgba(6,182,212,0.1)",
                  "0 4px 40px rgba(59,130,246,0.45), 0 0 60px rgba(6,182,212,0.15)",
                  "0 4px 20px rgba(59,130,246,0.25), 0 0 0px rgba(6,182,212,0.1)",
                ],
              }}
              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
              className="flex items-center gap-3 rounded-full font-bold uppercase"
              style={{
                padding: "16px 48px",
                background: "linear-gradient(135deg, #3b82f6 0%, #06b6d4 100%)",
                color: "white",
                border: "1px solid rgba(255,255,255,0.15)",
                fontSize: "clamp(0.8rem, 3vw, 0.95rem)",
                letterSpacing: "0.22em",
              }}
            >
              <span style={{ fontSize: 20 }}>⚓</span>
              ENTER ARENA
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
