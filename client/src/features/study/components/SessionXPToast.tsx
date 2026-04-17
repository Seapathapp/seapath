import { motion, AnimatePresence } from "framer-motion";
import { Zap } from "lucide-react";

interface SessionXPToastProps {
  xp: number | null;
  triggerId: number;
}

export function SessionXPToast({ xp, triggerId }: SessionXPToastProps) {
  return (
    <AnimatePresence mode="wait">
      {xp !== null && xp > 0 && (
        <motion.div
          key={triggerId}
          initial={{ opacity: 0, y: 20, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.8 }}
          transition={{ duration: 0.3 }}
          className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white px-4 py-2 rounded-full shadow-lg shadow-amber-500/30 font-bold"
        >
          <Zap className="w-4 h-4" />
          +{xp} XP
        </motion.div>
      )}
    </AnimatePresence>
  );
}
