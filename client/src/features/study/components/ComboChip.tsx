import { motion, AnimatePresence } from "framer-motion";
import { Flame } from "lucide-react";

interface ComboChipProps {
  combo: number;
}

export function ComboChip({ combo }: ComboChipProps) {
  return (
    <AnimatePresence mode="wait">
      {combo >= 2 && (
        <motion.div
          key={combo}
          initial={{ scale: 0.5, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.5, opacity: 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 15 }}
          className="inline-flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-red-500 text-white px-3 py-1.5 rounded-full shadow-lg shadow-orange-500/30"
        >
          <Flame className="w-4 h-4" />
          <span className="text-sm font-bold tabular-nums">{combo} in a row</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
