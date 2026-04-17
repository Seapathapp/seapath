import { useState } from "react";
import { Check, X, Rocket } from "lucide-react";
import { Link, useLocation } from "wouter";
import { FEATURE_DISPLAY, BASE_FEATURES, hasFeatureAccess, EXAM_BOOST_PLANS } from "@shared/subscriptions";
import { Badge } from "@/components/ui/badge";
import { useIsMobileContext } from "@/hooks/use-mobile-context";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";

const VESSEL_BLUE = "linear-gradient(135deg, #1a7fe3 0%, #06b6d4 100%)";
const BOOST_AMBER = "linear-gradient(135deg, #f59e0b 0%, #f97316 100%)";

const MONTHLY_PRICE = "€7.99";
const ANNUAL_PRICE = "€71.76";

const gatedFeatureKeys = Object.keys(FEATURE_DISPLAY) as (keyof typeof FEATURE_DISPLAY)[];

function useStartCheckout() {
  return useMutation({
    mutationFn: async (billingInterval: "monthly" | "annual") => {
      const res = await fetch("/api/billing/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billingInterval }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { message?: string }).message || "Failed to start checkout");
      }
      return res.json() as Promise<{ url: string }>;
    },
    onSuccess: (data) => {
      if (data.url) window.location.href = data.url;
    },
  });
}

export default function Pricing() {
  const [billingInterval, setBillingInterval] = useState<"monthly" | "annual">("monthly");
  const [, navigate] = useLocation();
  const isMobile = useIsMobileContext();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const checkoutMutation = useStartCheckout();

  const testUpgradeMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/billing/test-upgrade", { method: "POST" });
      if (!res.ok) throw new Error("Test upgrade failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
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
    },
  });

  const plans = [
    {
      name: "Starter",
      price: "Free",
      period: undefined as string | undefined,
      description: "Get started with basic tracking",
      popular: false,
      tier: "Starter" as const,
    },
    {
      name: "Pro",
      price: billingInterval === "monthly" ? MONTHLY_PRICE : ANNUAL_PRICE,
      period: billingInterval === "monthly" ? "/mo" : "/yr",
      description: "Everything for MCA & career management",
      popular: true,
      tier: "Pro" as const,
    },
  ];

  function handleProCta() {
    if (isMobile) return;
    if (user) {
      checkoutMutation.mutate(billingInterval);
    } else {
      navigate(`/auth?plan=pro&interval=${billingInterval}`);
    }
  }

  if (isMobile) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
        <div className="container mx-auto px-4 py-12 text-center max-w-lg">
          <h1 className="text-3xl font-display font-bold mb-4">Upgrade to Pro</h1>
          <p className="text-muted-foreground mb-6 leading-relaxed">
            To upgrade to Pro, please visit our website on a desktop browser.
            Your subscription will be active across all devices once purchased.
          </p>
          <div className="rounded-2xl border bg-card p-6">
            <p className="font-semibold text-lg mb-2">Already have an account?</p>
            <Link href="/auth">
              <button
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:opacity-90"
                style={{ background: VESSEL_BLUE }}
              >
                Sign in
              </button>
            </Link>
          </div>
          <div className="mt-6 text-sm text-muted-foreground">
            <p>New here?{" "}
              <Link href="/auth" className="font-semibold hover:underline" style={{ color: "#1a7fe3" }}>
                Create a free account
              </Link>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto text-center space-y-4 mb-8">
          <h1 className="text-3xl md:text-4xl font-display font-bold">Choose Your Plan</h1>
          <p className="text-base md:text-lg text-muted-foreground">
            Start tracking your sea time and advancing your maritime career today.
          </p>

          {/* Billing interval toggle */}
          <div className="flex items-center justify-center gap-3 pt-2">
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
        </div>

        {/* Mobile-sized screens: card layout */}
        <div className="md:hidden space-y-6 mb-8">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className="relative rounded-2xl border bg-card p-5"
              style={plan.popular ? { borderWidth: 2, borderColor: "#1a7fe3" } : {}}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="text-xs font-semibold px-3 py-1 rounded-full text-white" style={{ background: VESSEL_BLUE }}>
                    Recommended
                  </span>
                </div>
              )}
              <div className="text-center pt-2">
                <p className="font-bold text-xl">{plan.name}</p>
                <div className="text-3xl font-bold mt-2" style={{ color: plan.popular ? "#1a7fe3" : undefined }}>
                  {plan.price}
                  {plan.period && <span className="text-sm font-normal text-muted-foreground">{plan.period}</span>}
                </div>
                <p className="text-sm text-muted-foreground mt-1">{plan.description}</p>
              </div>
              <div className="mt-4 space-y-2.5">
                {BASE_FEATURES.map(({ label }) => (
                  <div key={label} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{label}</span>
                    <Check className="h-4 w-4" style={{ color: "#1a7fe3" }} />
                  </div>
                ))}
                {gatedFeatureKeys.map((key) => {
                  const entry = FEATURE_DISPLAY[key];
                  if (!entry) return null;
                  const hasAccess = hasFeatureAccess(plan.tier, key);
                  return (
                    <div key={key} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{entry.label}</span>
                      {hasAccess
                        ? <Check className="h-4 w-4" style={{ color: "#1a7fe3" }} />
                        : <X className="h-4 w-4 text-muted-foreground/40" />
                      }
                    </div>
                  );
                })}
              </div>
              {plan.popular ? (
                <button
                  className="w-full mt-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50"
                  style={{ background: VESSEL_BLUE }}
                  disabled={checkoutMutation.isPending}
                  onClick={handleProCta}
                  data-testid="button-select-pro-mobile"
                >
                  {checkoutMutation.isPending ? "Processing…" : "Get Pro"}
                </button>
              ) : (
                <Link href="/auth?plan=starter">
                  <button
                    className="w-full mt-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:opacity-90 active:scale-95"
                    style={{ background: VESSEL_BLUE }}
                    data-testid="button-select-starter-mobile"
                  >
                    Get Started Free
                  </button>
                </Link>
              )}
            </div>
          ))}
        </div>

        {/* Desktop: table layout */}
        <div className="hidden md:block max-w-3xl mx-auto mb-6">
          <table className="w-full text-sm border rounded-xl overflow-hidden">
            <thead>
              <tr className="bg-muted">
                <th className="text-left p-4 font-semibold">Features</th>
                {plans.map((plan) => (
                  <th
                    key={plan.name}
                    className="p-4 text-center"
                    style={plan.popular ? { background: "rgba(26,127,227,0.07)" } : {}}
                  >
                    <div className="space-y-2">
                      {plan.popular && (
                        <span
                          className="text-xs font-semibold px-2 py-1 rounded-full text-white"
                          style={{ background: VESSEL_BLUE }}
                        >
                          Recommended
                        </span>
                      )}
                      <div className="font-bold text-lg">{plan.name}</div>
                      <div className="text-2xl font-bold" style={{ color: plan.popular ? "#1a7fe3" : undefined }}>
                        {plan.price}
                        {plan.period && <span className="text-sm font-normal text-muted-foreground">{plan.period}</span>}
                      </div>
                      <div className="text-xs text-muted-foreground">{plan.description}</div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-card">
              {BASE_FEATURES.map(({ label }) => (
                <tr key={label} className="border-b">
                  <td className="p-4 font-medium">{label}</td>
                  {plans.map((plan, pi) => (
                    <td key={plan.name} className="p-4 text-center" style={pi === 1 ? { background: "rgba(26,127,227,0.04)" } : {}}>
                      <Check className="h-5 w-5 mx-auto" style={{ color: "#1a7fe3" }} />
                    </td>
                  ))}
                </tr>
              ))}
              {gatedFeatureKeys.map((key, idx) => {
                const entry = FEATURE_DISPLAY[key];
                if (!entry) return null;
                const isLast = idx === gatedFeatureKeys.length - 1;
                return (
                  <tr key={key} className={isLast ? "" : "border-b"}>
                    <td className="p-4 font-medium">{entry.label}</td>
                    {plans.map((plan, pi) => {
                      const hasAccess = hasFeatureAccess(plan.tier, key);
                      return (
                        <td key={plan.name} className="p-4 text-center" style={pi === 1 ? { background: "rgba(26,127,227,0.04)" } : {}}>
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

        <div className="hidden md:grid max-w-3xl mx-auto grid-cols-2 gap-4 mb-8">
          {user ? (
            <button
              className="w-full h-12 text-base rounded-xl font-semibold text-white transition-all duration-150 shadow-md hover:shadow-lg hover:opacity-90 active:scale-95"
              style={{ background: VESSEL_BLUE }}
              onClick={() => navigate("/billing")}
              data-testid="button-select-starter"
            >
              View Billing
            </button>
          ) : (
            <Link href="/auth?plan=starter">
              <button
                className="w-full h-12 text-base rounded-xl font-semibold text-white transition-all duration-150 shadow-md hover:shadow-lg hover:opacity-90 active:scale-95"
                style={{ background: VESSEL_BLUE }}
                data-testid="button-select-starter"
              >
                Get Started Free
              </button>
            </Link>
          )}
          <button
            className="w-full h-12 text-base rounded-xl font-semibold text-white transition-all duration-150 shadow-md hover:shadow-lg hover:opacity-90 active:scale-95 disabled:opacity-50"
            style={{ background: VESSEL_BLUE }}
            disabled={checkoutMutation.isPending}
            onClick={handleProCta}
            data-testid="button-select-pro"
          >
            {checkoutMutation.isPending ? "Processing…" : "Get Pro"}
          </button>
        </div>

        {import.meta.env.DEV && user && (
          <div className="hidden md:block max-w-3xl mx-auto mb-8 px-0">
            <div className="p-3 rounded-xl border border-dashed border-yellow-400/60 bg-yellow-50/50 dark:bg-yellow-900/10 space-y-2">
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
          </div>
        )}

        {/* Exam Boost Section */}
        <div className="max-w-3xl mx-auto mt-12 space-y-6">
          <div className="text-center space-y-2">
            <div className="flex items-center justify-center gap-2">
              <Rocket className="h-5 w-5" style={{ color: "#f59e0b" }} />
              <h2 className="text-2xl font-display font-bold">Exam Boost</h2>
            </div>
            <p className="text-muted-foreground">
              Sitting an exam soon? Get all Pro features for a fixed period — no subscription needed.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {EXAM_BOOST_PLANS.map((boost) => (
              <div
                key={boost.id}
                className="relative rounded-2xl border-2 bg-card p-5"
                style={{ borderColor: "#f59e0b" }}
              >
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="text-xs font-semibold px-3 py-1 rounded-full text-white" style={{ background: BOOST_AMBER }}>
                    One-time purchase
                  </span>
                </div>
                <div className="text-center pt-2">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Rocket className="h-4 w-4" style={{ color: "#f59e0b" }} />
                    <p className="font-bold text-lg">{boost.label}</p>
                  </div>
                  <div className="text-3xl font-bold mt-1" style={{ color: "#f59e0b" }}>
                    {boost.price}
                    <span className="text-sm font-normal text-muted-foreground ml-1">one-time</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{boost.description}</p>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="h-4 w-4 shrink-0" style={{ color: "#f59e0b" }} />
                    <span>Full Pro feature access</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="h-4 w-4 shrink-0" style={{ color: "#f59e0b" }} />
                    <span>{boost.days} days from purchase</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="h-4 w-4 shrink-0" style={{ color: "#f59e0b" }} />
                    <span>No subscription commitment</span>
                  </div>
                </div>
                <Link href="/auth">
                  <button
                    className="w-full mt-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:opacity-90 active:scale-95"
                    style={{ background: BOOST_AMBER }}
                  >
                    Sign in to purchase
                  </button>
                </Link>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center mt-8">
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/auth" className="font-semibold hover:underline" style={{ color: "#1a7fe3" }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
