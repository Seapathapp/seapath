import { motion } from "framer-motion";
import { X } from "lucide-react";
import { CartoonChibi } from "./CartoonChibi";
import type { AvatarConfig } from "../types/study";

interface AvatarCreatorProps {
  initialConfig?: AvatarConfig;
  onSave: (config: AvatarConfig) => void;
  onDismiss: () => void;
}

export function AvatarCreator({ initialConfig, onSave, onDismiss }: AvatarCreatorProps) {
  return (
    <>
      {/* Dim backdrop */}
      <motion.div
        className="fixed inset-0 z-50 bg-black/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        onClick={onDismiss}
      />

      {/* Bottom sheet */}
      <motion.div
        className="fixed bottom-0 left-0 right-0 z-50 flex flex-col rounded-t-3xl overflow-hidden"
        style={{
          maxHeight: "92dvh",
          background: "linear-gradient(180deg, #081530 0%, #060f24 100%)",
          boxShadow: "0 -8px 48px rgba(0,0,0,0.7), 0 -1px 0 rgba(59,130,246,0.15)",
        }}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 32, stiffness: 320 }}
      >
        {/* Sheet header: drag handle + close button */}
        <div className="flex-shrink-0 flex items-center justify-between px-4 pt-3 pb-1">
          <div className="w-8" />
          <div className="w-10 h-1 rounded-full bg-white/20" />
          <button
            onClick={onDismiss}
            className="w-8 h-8 flex items-center justify-center rounded-full text-white/40 hover:text-white/70 hover:bg-white/10 transition-colors"
            aria-label="Close editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable CartoonChibi editor */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <CartoonChibi
            initialConfig={initialConfig}
            onSave={onSave}
            onDismiss={onDismiss}
            compact
          />
        </div>
      </motion.div>
    </>
  );
}
