import { Lock } from "lucide-react";
import type { ReactNode } from "react";

interface GameModeCardProps {
  title: string;
  subtitle: string;
  icon: ReactNode;
  count?: number;
  gradient: string;
  ctaLabel?: string;
  onClick: () => void;
  disabled?: boolean;
}

export function GameModeCard({
  title,
  subtitle,
  icon,
  count,
  gradient,
  ctaLabel = "Play",
  onClick,
  disabled,
}: GameModeCardProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full text-left group relative overflow-hidden"
      style={{
        borderRadius: 16,
        background: gradient,
        boxShadow: disabled
          ? "0 2px 12px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.08)"
          : "0 4px 20px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.15)",
        transition: "all 0.2s ease",
      }}
      onMouseEnter={(e) => {
        if (!disabled) {
          (e.currentTarget as HTMLButtonElement).style.transform = "translateY(-2px)";
          (e.currentTarget as HTMLButtonElement).style.boxShadow =
            "0 8px 30px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.2)";
        } else {
          (e.currentTarget as HTMLButtonElement).style.boxShadow =
            "0 4px 18px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.10)";
        }
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.transform = "translateY(0)";
        (e.currentTarget as HTMLButtonElement).style.boxShadow = disabled
          ? "0 2px 12px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.08)"
          : "0 4px 20px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.15)";
      }}
    >
      {/* Frosted overlay for locked state */}
      {disabled && (
        <div
          className="absolute inset-0 pointer-events-none transition-all duration-200 group-hover:opacity-80"
          style={{
            background: "rgba(4, 10, 24, 0.62)",
            backdropFilter: "blur(1.5px)",
            borderRadius: 16,
          }}
        />
      )}

      {/* Shine overlay for unlocked hover */}
      {!disabled && (
        <div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
          style={{
            background: "linear-gradient(105deg, rgba(255,255,255,0.12) 0%, transparent 60%)",
          }}
        />
      )}

      <div className="relative flex items-center gap-4 px-4 py-3.5">
        {/* Icon box */}
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 relative"
          style={{
            background: "rgba(0,0,0,0.25)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1)",
          }}
        >
          {icon}
          {disabled && (
            <div
              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center"
              style={{
                background: "rgba(255,255,255,0.15)",
                boxShadow: "0 0 0 1px rgba(255,255,255,0.25)",
                backdropFilter: "blur(4px)",
              }}
            >
              <Lock className="w-2.5 h-2.5 text-white/90" />
            </div>
          )}
        </div>

        {/* Text */}
        <div className="flex-1 min-w-0">
          <p className="font-bold text-base text-white leading-tight">{title}</p>
          <p className="text-xs text-white/65 mt-0.5">{subtitle}</p>
        </div>

        {/* Count badge (unlocked only) */}
        {!disabled && count !== undefined && count > 0 && (
          <div
            className="shrink-0 min-w-[28px] h-6 rounded-full flex items-center justify-center px-2"
            style={{ background: "rgba(0,0,0,0.3)" }}
          >
            <span className="text-[10px] font-bold text-white/80 tabular-nums">{count}</span>
          </div>
        )}

        {/* CTA: Play (unlocked) or PRO badge (locked) */}
        {!disabled ? (
          <div
            className="shrink-0 flex items-center gap-1 rounded-full px-3 py-1.5"
            style={{ background: "rgba(255,255,255,0.18)" }}
          >
            <span className="text-xs font-black text-white tracking-wide">{ctaLabel}</span>
            <svg width="10" height="10" viewBox="0 0 10 10">
              <path d="M3 1.5L7 5L3 8.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </svg>
          </div>
        ) : (
          <div
            className="shrink-0 flex items-center gap-1 rounded-full px-2.5 py-1"
            style={{
              background: "rgba(255,255,255,0.13)",
              boxShadow: "0 0 0 1px rgba(255,255,255,0.20)",
            }}
          >
            <Lock className="w-2.5 h-2.5 text-white/80" />
            <span className="text-[10px] font-black text-white/90 tracking-widest uppercase">Pro</span>
          </div>
        )}
      </div>
    </button>
  );
}
