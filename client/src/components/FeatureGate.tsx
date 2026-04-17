import * as React from "react";
import { Lock } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { isActivePro, normaliseTier, FEATURE_DISPLAY, type FeatureKey } from "@shared/subscriptions";

interface FeatureGateProps {
  feature: FeatureKey;
  children?: React.ReactNode;
  lockedContent?: React.ReactNode;
  lockedTitle?: string;
  lockedDescription?: string;
}

function checkAccess(user: { subscriptionTier?: string | null; subscriptionStatus?: string | null; subscriptionProvider?: string | null } | null | undefined): boolean {
  if (!user) return false;
  if (isActivePro({
    subscriptionTier: user.subscriptionTier,
    subscriptionStatus: user.subscriptionStatus,
    subscriptionProvider: user.subscriptionProvider,
  })) {
    return true;
  }
  if (normaliseTier(user.subscriptionTier) === "Pro" && !user.subscriptionStatus) {
    return true;
  }
  return false;
}

export function FeatureGate({ feature, children, lockedContent, lockedTitle, lockedDescription }: FeatureGateProps) {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  if (checkAccess(user)) {
    return <>{children}</>;
  }

  const display = FEATURE_DISPLAY[feature];

  if (lockedContent) {
    return <>{lockedContent}</>;
  }

  return (
    <div className="flex flex-col items-center justify-center gap-5 py-16 px-6 text-center">
      <div className="relative flex items-center justify-center">
        <div className="w-16 h-16 rounded-full flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, rgba(26,127,227,0.15), rgba(6,182,212,0.10))", boxShadow: "0 0 0 1px rgba(26,127,227,0.22)" }}>
          <Lock className="w-7 h-7" style={{ color: "#1a7fe3" }} strokeWidth={1.5} />
        </div>
      </div>
      <div className="space-y-1.5">
        <h3 className="text-lg font-semibold">{lockedTitle ?? display?.label ?? feature}</h3>
        <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
          {lockedDescription ?? (
            <>
              Available on the{" "}
              <span className="font-semibold" style={{ color: "#1a7fe3" }}>{display?.tier ?? "Pro"}</span>{" "}
              plan and above.
            </>
          )}
        </p>
      </div>
      <button
        onClick={() => navigate("/billing")}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:shadow-lg hover:opacity-90 active:scale-95"
        style={{ background: "linear-gradient(135deg, #1a7fe3 0%, #06b6d4 100%)" }}
      >
        <Lock className="w-3.5 h-3.5" />
        Upgrade to {display?.tier ?? "Pro"}
      </button>
    </div>
  );
}

export function FeatureGateInline({
  feature,
  children,
}: {
  feature: FeatureKey;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  if (checkAccess(user)) {
    return <>{children}</>;
  }

  const display = FEATURE_DISPLAY[feature];

  return (
    <div
      className="relative rounded-2xl overflow-hidden cursor-pointer group"
      onClick={() => navigate("/billing")}
    >
      <div className="pointer-events-none select-none opacity-30 blur-[3px] saturate-50">{children}</div>

      <div
        className="absolute inset-0 flex flex-col items-center justify-center gap-3"
        style={{ background: "rgba(4, 10, 30, 0.72)", backdropFilter: "blur(4px)" }}
      >
        <div
          className="relative flex items-center justify-center"
          style={{ filter: "drop-shadow(0 0 12px rgba(26,127,227,0.5))" }}
        >
          <div
            className="w-11 h-11 rounded-full flex items-center justify-center"
            style={{
              background: "linear-gradient(135deg, rgba(26,127,227,0.25), rgba(6,182,212,0.18))",
              boxShadow: "0 0 0 1px rgba(26,127,227,0.35), inset 0 1px 0 rgba(255,255,255,0.10)",
            }}
          >
            <Lock className="w-5 h-5 text-white/90" strokeWidth={2} />
          </div>
        </div>

        <div className="text-center space-y-0.5">
          <p className="text-[11px] font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.45)" }}>
            {display?.tier ?? "Pro"} feature
          </p>
        </div>

        <div
          className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white transition-all duration-200 group-hover:scale-105"
          style={{
            background: "linear-gradient(135deg, #1a7fe3 0%, #06b6d4 100%)",
            boxShadow: "0 4px 16px rgba(26,127,227,0.45)",
          }}
        >
          <Lock className="w-3 h-3" />
          Unlock {display?.tier ?? "Pro"}
        </div>
      </div>
    </div>
  );
}
