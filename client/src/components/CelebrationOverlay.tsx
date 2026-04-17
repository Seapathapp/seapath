import { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy } from "lucide-react";

interface CelebrationOverlayProps {
  positionName: string;
  onClose: () => void;
}

interface Particle {
  id: number;
  x: number;
  y: number;
  size: number;
  color: string;
  rotation: number;
  delay: number;
  duration: number;
  shape: "circle" | "rect" | "star";
}

const COLORS = [
  "#FFD700", "#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4",
  "#FFEAA7", "#DDA0DD", "#98D8C8", "#F7DC6F", "#BB8FCE",
  "#85C1E9", "#F8C471", "#82E0AA", "#F1948A", "#AED6F1",
];

function generateParticles(count: number): Particle[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: -10 - Math.random() * 20,
    size: 6 + Math.random() * 10,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    rotation: Math.random() * 360,
    delay: Math.random() * 0.8,
    duration: 2 + Math.random() * 2,
    shape: (["circle", "rect", "star"] as const)[Math.floor(Math.random() * 3)],
  }));
}

export function CelebrationOverlay({ positionName, onClose }: CelebrationOverlayProps) {
  const [visible, setVisible] = useState(true);
  const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
  const particles = useMemo(() => generateParticles(isMobile ? 35 : 60), []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 500);
    }, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center cursor-pointer"
          onClick={() => {
            setVisible(false);
            setTimeout(onClose, 400);
          }}
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {particles.map((p) => (
              <motion.div
                key={p.id}
                initial={{
                  x: `${50}vw`,
                  y: `${50}vh`,
                  scale: 0,
                  rotate: 0,
                  opacity: 1,
                }}
                animate={{
                  x: `${p.x}vw`,
                  y: `${80 + Math.random() * 30}vh`,
                  scale: [0, 1.5, 1],
                  rotate: p.rotation + 360 * (Math.random() > 0.5 ? 1 : -1),
                  opacity: [1, 1, 0],
                }}
                transition={{
                  duration: p.duration,
                  delay: p.delay,
                  ease: "easeOut",
                }}
                className="absolute"
                style={{ width: isMobile ? p.size * 0.8 : p.size, height: isMobile ? p.size * 0.8 : p.size }}
              >
                {p.shape === "circle" && (
                  <div
                    className="w-full h-full rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                )}
                {p.shape === "rect" && (
                  <div
                    className="w-full h-full rounded-sm"
                    style={{ backgroundColor: p.color, height: (isMobile ? p.size * 0.8 : p.size) * 0.4 }}
                  />
                )}
                {p.shape === "star" && (
                  <svg viewBox="0 0 24 24" className="w-full h-full" fill={p.color}>
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                  </svg>
                )}
              </motion.div>
            ))}
          </div>

          <motion.div
            initial={{ scale: 0, y: 40 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.2 }}
            className="relative z-10 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-6 sm:p-8 max-w-[calc(100vw-2rem)] sm:max-w-sm mx-4 text-center border-2 border-yellow-400"
          >
            <motion.div
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 12, delay: 0.4 }}
              className="mx-auto w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-yellow-300 to-amber-500 flex items-center justify-center mb-3 sm:mb-4 shadow-lg"
            >
              <Trophy className="h-6 w-6 sm:h-8 sm:w-8 text-white" />
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-yellow-600 via-amber-500 to-yellow-600 bg-clip-text text-transparent mb-2"
            >
              Congratulations!
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="text-muted-foreground text-xs sm:text-sm mb-1"
            >
              You have completed
            </motion.p>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="text-base sm:text-lg font-semibold text-foreground"
            >
              {positionName}
            </motion.p>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.2 }}
              className="text-[10px] sm:text-xs text-muted-foreground mt-3 sm:mt-4"
            >
              Tap anywhere to dismiss
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
