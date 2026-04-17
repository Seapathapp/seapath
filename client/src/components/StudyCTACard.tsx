import { useQuery } from "@tanstack/react-query";
import { useStudyGamification } from "@/features/study/hooks/useStudyGamification";
import { Link } from "wouter";
import { Gamepad2, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";

interface StudyProgress {
  totalXP: number;
  currentStreak: number;
  currentLevel: number;
  levelTitle: string;
  xpInLevel: number;
  xpNeeded: number | null;
}

export function StudyCTACard() {
  const { data: progress, isLoading: serverLoading } = useQuery<StudyProgress>({
    queryKey: ["/api/study/progress"],
    queryFn: async () => {
      const res = await fetch("/api/study/progress");
      if (!res.ok) throw new Error("Failed to load study progress");
      return res.json();
    },
    staleTime: 60_000,
  });

  const { dailyMission, isLoading: missionLoading } = useStudyGamification();
  const isLoading = serverLoading || missionLoading;
  const incompleteMission = dailyMission && !dailyMission.completed ? dailyMission : null;

  const hasStarted = (progress?.totalXP ?? 0) > 0;
  const ctaLabel = hasStarted ? "Continue" : "Start prep";

  const subText = isLoading
    ? "Loading…"
    : incompleteMission
    ? incompleteMission.title
    : hasStarted
    ? `Lv ${progress!.currentLevel} · ${progress!.levelTitle || "Cadet"}`
    : "Prepare for your MCA oral exam";

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
      <Link href="/study">
        <div
          className="w-full h-10 text-left rounded-xl overflow-hidden cursor-pointer hover:brightness-110 transition-[filter] focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2"
          style={{ background: "linear-gradient(135deg, #0c1b3a 0%, #132756 50%, #1a3370 100%)" }}
        >
          <div className="relative h-full px-3">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_50%,rgba(56,132,255,0.18)_0%,transparent_70%)]" />
            <div className="relative flex items-center gap-3 h-full">
              <div className="flex items-center justify-center h-7 w-7 shrink-0 rounded-lg bg-white/10 ring-1 ring-white/20">
                <Gamepad2 className="h-4 w-4 text-blue-300" />
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-white leading-none">OOW Study Centre</p>
                <p className="text-[10px] text-white/50 mt-0.5 truncate leading-none">{subText}</p>
              </div>

              <span
                className="shrink-0 text-[11px] font-bold px-3 py-1 rounded-full whitespace-nowrap"
                style={{
                  background: "linear-gradient(135deg, #1a7fe3 0%, #06b6d4 100%)",
                  color: "#fff",
                  boxShadow: "0 2px 8px rgba(26,127,227,0.35)",
                }}
              >
                {ctaLabel}
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-white/30 shrink-0" />
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
