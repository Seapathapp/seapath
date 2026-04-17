import { motion } from "framer-motion";
import { Bookmark, BookmarkCheck, ArrowRight, Repeat } from "lucide-react";

interface ReviewActionBarProps {
  isSavedForReview: boolean;
  isLastQuestion: boolean;
  onToggleSaveForReview: () => void;
  onPracticeSimilar?: () => void;
  onContinue: () => void;
}

export function ReviewActionBar({
  isSavedForReview,
  isLastQuestion,
  onToggleSaveForReview,
  onPracticeSimilar,
  onContinue,
}: ReviewActionBarProps) {
  return (
    <div className="flex items-center gap-2">
      {/* Save for Review chip */}
      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={onToggleSaveForReview}
        className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition-all shrink-0"
        style={isSavedForReview ? {
          background: "rgba(59,130,246,0.2)",
          border: "1px solid rgba(59,130,246,0.4)",
          color: "#93c5fd",
        } : {
          background: "rgba(255,255,255,0.06)",
          border: "1px solid rgba(255,255,255,0.1)",
          color: "rgba(255,255,255,0.5)",
        }}
      >
        {isSavedForReview
          ? <BookmarkCheck className="w-4 h-4" />
          : <Bookmark className="w-4 h-4" />
        }
        <span>{isSavedForReview ? "Saved" : "Review"}</span>
      </motion.button>

      {/* Practice Similar chip */}
      {onPracticeSimilar && (
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={onPracticeSimilar}
          className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition-all shrink-0"
          style={{
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.1)",
            color: "rgba(255,255,255,0.5)",
          }}
        >
          <Repeat className="w-4 h-4" />
          <span>Similar</span>
        </motion.button>
      )}

      {/* Continue / Finish CTA */}
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={onContinue}
        className="flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-black text-white ml-auto"
        style={{
          background: "linear-gradient(135deg, #1d4ed8, #0891b2)",
          boxShadow: "0 4px 16px rgba(29,78,216,0.35), 0 0 0 1px rgba(6,182,212,0.3)",
          border: "none",
        }}
      >
        <span>{isLastQuestion ? "Finish" : "Continue"}</span>
        <ArrowRight className="w-4 h-4" />
      </motion.button>
    </div>
  );
}
