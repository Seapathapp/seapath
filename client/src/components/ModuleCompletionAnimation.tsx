import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2 } from "lucide-react";

interface Spark {
  id: number;
  angle: number;
  distance: number;
  size: number;
  color: string;
  delay: number;
}

const SPARK_COLORS = ["#22c55e", "#4ade80", "#86efac", "#fbbf24", "#a3e635"];

function generateSparks(count: number): Spark[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    angle: (360 / count) * i + (Math.random() * 20 - 10),
    distance: 14 + Math.random() * 10,
    size: 2 + Math.random() * 2.5,
    color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
    delay: Math.random() * 0.15,
  }));
}

interface ModuleCompletionAnimationProps {
  isCompleted: boolean;
  justCompleted: boolean;
  size?: "sm" | "md";
}

export function ModuleCompletionAnimation({ isCompleted, justCompleted, size = "sm" }: ModuleCompletionAnimationProps) {
  const [showSparks, setShowSparks] = useState(justCompleted);
  const sparks = useMemo(() => generateSparks(8), []);
  const iconSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  useEffect(() => {
    if (justCompleted) {
      setShowSparks(true);
      const timer = setTimeout(() => setShowSparks(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [justCompleted]);

  if (!isCompleted) {
    return <div className={`${iconSize} rounded-full border-2 border-muted-foreground/30 mt-0.5 shrink-0`} />;
  }

  return (
    <div className="relative shrink-0 mt-0.5" style={{ width: size === "sm" ? 16 : 20, height: size === "sm" ? 16 : 20 }}>
      <AnimatePresence>
        {showSparks && (
          <>
            {sparks.map((spark) => {
              const rad = (spark.angle * Math.PI) / 180;
              const x = Math.cos(rad) * spark.distance;
              const y = Math.sin(rad) * spark.distance;
              return (
                <motion.div
                  key={spark.id}
                  initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                  animate={{ opacity: 0, scale: 0.3, x, y }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, delay: spark.delay, ease: "easeOut" }}
                  className="absolute rounded-full"
                  style={{
                    width: spark.size,
                    height: spark.size,
                    backgroundColor: spark.color,
                    top: "50%",
                    left: "50%",
                    marginTop: -spark.size / 2,
                    marginLeft: -spark.size / 2,
                  }}
                />
              );
            })}
            <motion.div
              initial={{ scale: 1.8, opacity: 0.4 }}
              animate={{ scale: 2.5, opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="absolute inset-0 rounded-full bg-green-400/30"
              style={{ top: "50%", left: "50%", transform: "translate(-50%, -50%)" }}
            />
          </>
        )}
      </AnimatePresence>

      <motion.div
        initial={justCompleted ? { scale: 0, rotate: -90 } : { scale: 1, rotate: 0 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={justCompleted ? { type: "spring", stiffness: 400, damping: 12, delay: 0.1 } : { duration: 0 }}
      >
        <CheckCircle2 className={`${iconSize} text-green-600`} />
      </motion.div>
    </div>
  );
}

interface StudyModuleCompletionOverlayProps {
  show: boolean;
  topicTitle?: string;
  onDismissed?: () => void;
}

const OVERLAY_SPARKS_LARGE = 16;

function generateLargeSparks(): Spark[] {
  return Array.from({ length: OVERLAY_SPARKS_LARGE }, (_, i) => ({
    id: i,
    angle: (360 / OVERLAY_SPARKS_LARGE) * i + (Math.random() * 15 - 7.5),
    distance: 60 + Math.random() * 40,
    size: 5 + Math.random() * 6,
    color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
    delay: Math.random() * 0.2,
  }));
}

export function StudyModuleCompletionOverlay({ show, topicTitle, onDismissed }: StudyModuleCompletionOverlayProps) {
  const [visible, setVisible] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const sparks = useMemo(() => generateLargeSparks(), []);

  useEffect(() => {
    if (show) {
      window.scrollTo({ top: 0, behavior: "instant" });
      setVisible(true);
      setFadingOut(false);

      const dismissTimer = setTimeout(() => {
        setFadingOut(true);
      }, 1500);

      const hideTimer = setTimeout(() => {
        setVisible(false);
        setFadingOut(false);
        onDismissed?.();
      }, 2000);

      return () => {
        clearTimeout(dismissTimer);
        clearTimeout(hideTimer);
      };
    }
  }, [show]);

  return createPortal(
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: fadingOut ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: fadingOut ? 0.5 : 0.2 }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(2, 10, 24, 0.82)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
          }}
        >
          <div className="relative flex items-center justify-center" style={{ width: 120, height: 120 }}>
            {sparks.map((spark) => {
              const rad = (spark.angle * Math.PI) / 180;
              const x = Math.cos(rad) * spark.distance;
              const y = Math.sin(rad) * spark.distance;
              return (
                <motion.div
                  key={spark.id}
                  initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                  animate={{ opacity: 0, scale: 0.2, x, y }}
                  transition={{ duration: 0.8, delay: spark.delay, ease: "easeOut" }}
                  className="absolute rounded-full"
                  style={{
                    width: spark.size,
                    height: spark.size,
                    backgroundColor: spark.color,
                    top: "50%",
                    left: "50%",
                    marginTop: -spark.size / 2,
                    marginLeft: -spark.size / 2,
                  }}
                />
              );
            })}

            <motion.div
              initial={{ scale: 0, opacity: 0.6 }}
              animate={{ scale: 3, opacity: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="absolute rounded-full bg-green-400/20"
              style={{ width: 80, height: 80, top: "50%", left: "50%", marginTop: -40, marginLeft: -40 }}
            />
            <motion.div
              initial={{ scale: 0, opacity: 0.5 }}
              animate={{ scale: 2, opacity: 0 }}
              transition={{ duration: 0.5, delay: 0.15, ease: "easeOut" }}
              className="absolute rounded-full bg-green-300/25"
              style={{ width: 80, height: 80, top: "50%", left: "50%", marginTop: -40, marginLeft: -40 }}
            />

            <motion.div
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 350, damping: 14, delay: 0.1 }}
            >
              <CheckCircle2 className="text-green-400" style={{ width: 72, height: 72 }} />
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.4 }}
            className="mt-6 text-center px-8"
          >
            <p
              className="text-2xl font-black text-white"
              style={{ textShadow: "0 0 24px rgba(74,222,128,0.5)" }}
            >
              Module Complete!
            </p>
            {topicTitle && (
              <p className="mt-1.5 text-sm font-semibold" style={{ color: "rgba(255,255,255,0.55)" }}>
                {topicTitle}
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
