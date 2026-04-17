import { Zap, ChevronRight } from "lucide-react";
import type { UserTopicProgress, StudyTopic } from "../types/study";
import { getTopicTier } from "../services/studyGamificationService";

interface TopicProgressCardProps {
  topic: StudyTopic;
  progress?: UserTopicProgress;
  weakSpotCount?: number;
  onNavigate?: () => void;
  onStartSession?: () => void;
  onQuickFire?: () => void;
}

const GRADIENT_PALETTES = [
  "linear-gradient(135deg, #1e3a8a, #1d4ed8)",
  "linear-gradient(135deg, #3b0764, #6d28d9)",
  "linear-gradient(135deg, #7c2d12, #b45309)",
  "linear-gradient(135deg, #052e16, #166534)",
  "linear-gradient(135deg, #4c0519, #be123c)",
  "linear-gradient(135deg, #0c4a6e, #0e7490)",
];

function topicGradient(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = (hash * 31 + title.charCodeAt(i)) & 0xffffffff;
  return GRADIENT_PALETTES[Math.abs(hash) % GRADIENT_PALETTES.length];
}

export function TopicProgressCard({ topic, progress, weakSpotCount = 0, onNavigate, onStartSession, onQuickFire }: TopicProgressCardProps) {
  const mastery = progress ? Math.round(progress.masteryScore * 100) : 0;
  const tier = getTopicTier(mastery);
  const gradient = topicGradient(topic.title);
  const dueCount = progress?.dueReviewCount ?? 0;
  const worldName = topic.worldName ?? topic.title;
  const emblem = topic.emblem ?? "📚";

  return (
    <div
      className="rounded-2xl overflow-hidden flex flex-col"
      style={{
        background: "rgba(255,255,255,0.05)",
        border: "1px solid rgba(255,255,255,0.08)",
        boxShadow: "0 2px 16px rgba(0,0,0,0.35)",
        transition: "transform 0.18s ease, box-shadow 0.18s ease",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(-2px)";
        (e.currentTarget as HTMLDivElement).style.boxShadow = "0 8px 28px rgba(0,0,0,0.45)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(0)";
        (e.currentTarget as HTMLDivElement).style.boxShadow = "0 2px 16px rgba(0,0,0,0.35)";
      }}
    >
      {/* Emblem header */}
      <div
        className="relative flex flex-col items-center justify-center pt-4 pb-3 gap-1 cursor-pointer"
        style={{ background: gradient, minHeight: 88 }}
        onClick={onNavigate}
      >
        <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.35) 100%)" }} />
        <span className="relative text-4xl leading-none select-none">{emblem}</span>
        <span className="relative text-[9px] font-black uppercase tracking-widest text-white/70 text-center px-2 leading-tight">{worldName}</span>
        {dueCount > 0 && (
          <div
            className="absolute top-2 left-2 text-[8px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded-full"
            style={{ background: "rgba(245,158,11,0.9)", color: "white" }}
          >
            {dueCount} due
          </div>
        )}
        {weakSpotCount > 0 && (
          <div
            className="absolute top-2 right-2 text-[8px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded-full"
            style={{ background: "rgba(239,68,68,0.85)", color: "white" }}
          >
            {weakSpotCount} weak
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="px-3 pt-2.5 pb-2 flex items-center gap-2 cursor-pointer" onClick={onNavigate}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1.5">
            {tier.label !== "Recruit" && (
              <span
                className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full"
                style={{ background: tier.bg, color: tier.color, border: `1px solid ${tier.border}` }}
              >
                {tier.emoji} {tier.label}
              </span>
            )}
            <span className="text-xs font-black text-white ml-auto tabular-nums">{mastery}%</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${mastery}%`,
                background: tier.label === "Mastered" || tier.label === "Gold"
                  ? "linear-gradient(90deg, #f59e0b, #fbbf24)"
                  : tier.label === "Silver"
                  ? "linear-gradient(90deg, #94a3b8, #cbd5e1)"
                  : tier.label === "Bronze"
                  ? "linear-gradient(90deg, #cd7f32, #d97706)"
                  : "linear-gradient(90deg, #3b82f6, #6366f1)",
              }}
            />
          </div>
          {tier.nextLabel && (
            <p className="text-[9px] text-white/30 mt-1">Next: {tier.nextLabel} at {tier.nextPercent}%</p>
          )}
        </div>
      </div>

      {/* Action row */}
      <div className="flex gap-1.5 px-3 pb-3">
        <button
          onClick={onStartSession}
          className="flex-1 flex items-center justify-center gap-1 h-8 rounded-lg text-[11px] font-bold text-white"
          style={{ background: "rgba(59,130,246,0.25)", border: "1px solid rgba(59,130,246,0.35)" }}
        >
          <ChevronRight className="w-3 h-3" />
          Continue Mission
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); onQuickFire?.(); }}
          className="flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-bold"
          style={{ background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.3)", color: "#fbbf24" }}
        >
          <Zap className="w-3 h-3" />
          Quick Fire
        </button>
      </div>
    </div>
  );
}
