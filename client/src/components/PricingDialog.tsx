import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Check, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import { FEATURE_DISPLAY, BASE_FEATURES, hasFeatureAccess } from "@shared/subscriptions";
import { Badge } from "@/components/ui/badge";
import { useIsMobileContext } from "@/hooks/use-mobile-context";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";

const VESSEL_BLUE = "linear-gradient(135deg, #1a7fe3 0%, #06b6d4 100%)";

const MONTHLY_PRICE = "$19.99/mo";
const ANNUAL_PRICE = "$179.99/yr";

interface PricingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const gatedFeatureKeys = Object.keys(FEATURE_DISPLAY) as (keyof typeof FEATURE_DISPLAY)[];

export function PricingDialog({ open, onOpenChange }: PricingDialogProps) {
  const [billingInterval, setBillingInterval] = useState<"monthly" | "annual">("monthly");
  const isMobile = useIsMobileContext();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const testUpgradeMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/billing/test-upgrade", { method: "POST" });
      if (!res.ok) throw new Error("Test upgrade failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      onOpenChange(false);
    },
  });

  const testDowngradeMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/billing/test-downgrade", { method: "POST" });
      if (!res.ok) throw new Error("Test downgrade failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      onOpenChange(false);
    },
  });

  const checkoutMutation = useMutation({
    mutationFn: async (interval: "monthly" | "annual") => {
      const res = await fetch("/api/billing/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billingInterval: interval }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { message?: string }).message || "Failed to start checkout");
      }
      return res.json() as Promise<{ url: string }>;
    },
    onSuccess: (data) => {
      onOpenChange(false);
      if (data.url) window.location.href = data.url;
    },
  });

  function handleProCta() {
    if (isMobile) return;
    if (user) {
      checkoutMutation.mutate(billingInterval);
    } else {
      onOpenChange(false);
      navigate(`/auth?plan=pro&interval=${billingInterval}`);
    }
  }

  const plans = [
    {
      name: "Starter",
      price: "Free",
      description: "Get started with basic tracking",
      tier: "Starter" as const,
    },
    {
      name: "Pro",
      price: billingInterval === "monthly" ? MONTHLY_PRICE : ANNUAL_PRICE,
      description: "Everything for MCA & career management",
      popular: true,
      tier: "Pro" as const,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-center gap-2 mb-1">
            <DialogTitle className="text-2xl text-center">Choose Your Plan</DialogTitle>
          </div>
          <DialogDescription className="text-center">
            Sign up to start tracking your sea time and advancing your maritime career.
          </DialogDescription>
        </DialogHeader>

        {isMobile ? (
          <div className="mt-4 text-center space-y-4">
            <p className="text-muted-foreground leading-relaxed">
              To upgrade to Pro, please visit our website on a desktop browser.
              Your subscription will be active across all devices once purchased.
            </p>
            <Link href="/auth">
              <button
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:opacity-90"
                style={{ background: VESSEL_BLUE }}
                onClick={() => onOpenChange(false)}
              >
                Sign in or Create Account
              </button>
            </Link>
          </div>
        ) : (
          <>
            {/* Billing interval toggle */}
            <div className="flex items-center justify-center gap-3 mt-2">
              <span className={`text-sm font-medium ${billingInterval === "monthly" ? "text-foreground" : "text-muted-foreground"}`}>
                Monthly
              </span>
              <button
                onClick={() => setBillingInterval(billingInterval === "monthly" ? "annual" : "monthly")}
                className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none"
                style={{ background: billingInterval === "annual" ? "#1a7fe3" : "hsl(var(--muted))" }}
                aria-label="Toggle billing interval"
              >
                <span
                  className="inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform"
                  style={{ transform: billingInterval === "annual" ? "translateX(22px)" : "translateX(4px)" }}
                />
              </button>
              <span className={`text-sm font-medium ${billingInterval === "annual" ? "text-foreground" : "text-muted-foreground"}`}>
                Annual
              </span>
              {billingInterval === "annual" && (
                <Badge className="text-white border-0 text-xs" style={{ background: VESSEL_BLUE }}>
                  Save 25%
                </Badge>
              )}
            </div>

            <div className="mt-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className="text-left p-3 bg-muted/50 rounded-tl-lg">Features</th>
                      {plans.map((plan, index) => (
                        <th
                          key={plan.name}
                          className={`p-3 text-center ${index === plans.length - 1 ? "rounded-tr-lg" : ""}`}
                          style={plan.popular
                            ? { background: "rgba(26,127,227,0.07)" }
                            : { background: "hsl(var(--muted) / 0.5)" }
                          }
                        >
                          <div className="space-y-1">
                            {plan.popular && (
                              <span
                                className="text-xs font-semibold px-2 py-0.5 rounded-full text-white"
                                style={{ background: VESSEL_BLUE }}
                              >
                                Recommended
                              </span>
                            )}
                            <div className="font-bold text-lg">{plan.name}</div>
                            <div className="text-xl font-bold" style={{ color: "#1a7fe3" }}>{plan.price}</div>
                            <div className="text-xs text-muted-foreground">{plan.description}</div>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {BASE_FEATURES.map((feature) => (
                      <tr key={feature.label} className="border-t">
                        <td className="p-3 font-medium">{feature.label}</td>
                        {plans.map((plan, pi) => (
                          <td
                            key={plan.name}
                            className="p-3 text-center"
                            style={pi === 1 ? { background: "rgba(26,127,227,0.04)" } : {}}
                          >
                            <Check className="h-5 w-5 mx-auto" style={{ color: "#1a7fe3" }} />
                          </td>
                        ))}
                      </tr>
                    ))}
                    {gatedFeatureKeys.map((key, i) => {
                      const entry = FEATURE_DISPLAY[key];
                      if (!entry) return null;
                      const isLast = i === gatedFeatureKeys.length - 1;
                      return (
                        <tr key={key} className="border-t">
                          <td className={`p-3 font-medium ${isLast ? "rounded-bl-lg" : ""}`}>{entry.label}</td>
                          {plans.map((plan, pi) => {
                            const hasAccess = hasFeatureAccess(plan.tier, key);
                            return (
                              <td
                                key={plan.name}
                                className={`p-3 text-center ${pi === plans.length - 1 && isLast ? "rounded-br-lg" : ""}`}
                                style={pi === 1 ? { background: "rgba(26,127,227,0.04)" } : {}}
                              >
                                {hasAccess
                                  ? <Check className="h-5 w-5 mx-auto" style={{ color: "#1a7fe3" }} />
                                  : <X className="h-5 w-5 text-muted-foreground/40 mx-auto" />
                                }
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-4 mt-6">
                {user ? (
                  <button
                    className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:shadow-lg hover:opacity-90 active:scale-95"
                    style={{ background: VESSEL_BLUE }}
                    data-testid="button-select-starter"
                    onClick={() => onOpenChange(false)}
                  >
                    Stay on Starter
                  </button>
                ) : (
                  <Link href="/auth?plan=starter">
                    <button
                      className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:shadow-lg hover:opacity-90 active:scale-95"
                      style={{ background: VESSEL_BLUE }}
                      data-testid="button-select-starter"
                      onClick={() => onOpenChange(false)}
                    >
                      Get Started Free
                    </button>
                  </Link>
                )}
                <button
                  className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:shadow-lg hover:opacity-90 active:scale-95 disabled:opacity-50"
                  style={{ background: VESSEL_BLUE }}
                  data-testid="button-select-pro"
                  disabled={checkoutMutation.isPending}
                  onClick={handleProCta}
                >
                  {checkoutMutation.isPending ? "Processing…" : "Get Pro"}
                </button>
              </div>

              {checkoutMutation.isError && (
                <p className="mt-3 text-xs text-center text-red-600">
                  {(checkoutMutation.error as Error)?.message}
                </p>
              )}

              {import.meta.env.DEV && user && (
                <div className="mt-4 p-3 rounded-xl border border-dashed border-yellow-400/60 bg-yellow-50/50 dark:bg-yellow-900/10 space-y-2">
                  <p className="text-xs font-semibold text-yellow-700 dark:text-yellow-400 text-center uppercase tracking-wide">
                    Dev Tools — not shown in production
                  </p>
                  <div className="flex gap-2">
                    <button
                      className="flex-1 py-2 rounded-lg text-xs font-semibold text-white transition-all duration-150 hover:opacity-90 active:scale-95 disabled:opacity-50"
                      style={{ background: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)" }}
                      disabled={testUpgradeMutation.isPending}
                      onClick={() => testUpgradeMutation.mutate()}
                    >
                      {testUpgradeMutation.isPending ? "Upgrading…" : "⚡ Test Upgrade to Pro"}
                    </button>
                    <button
                      className="flex-1 py-2 rounded-lg text-xs font-semibold text-yellow-800 dark:text-yellow-300 border border-yellow-400/60 bg-yellow-100/60 dark:bg-yellow-900/20 transition-all duration-150 hover:opacity-80 active:scale-95 disabled:opacity-50"
                      disabled={testDowngradeMutation.isPending}
                      onClick={() => testDowngradeMutation.mutate()}
                    >
                      {testDowngradeMutation.isPending ? "Resetting…" : "↩ Reset to Starter"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
