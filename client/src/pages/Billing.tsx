import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation, useSearch } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Check, Shield, Zap, ExternalLink, Download, AlertCircle, CheckCircle2, ToggleLeft, ToggleRight, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useIsMobileContext } from "@/hooks/use-mobile-context";

const VESSEL_BLUE = "linear-gradient(135deg, #1a7fe3 0%, #06b6d4 100%)";
const BOOST_AMBER = "linear-gradient(135deg, #f59e0b 0%, #f97316 100%)";

const MONTHLY_PRICE = "€7.99/mo";
const ANNUAL_PRICE = "€71.76/yr";

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
  }).format(amount / 100);
}

function formatDate(ts: number) {
  return new Date(ts * 1000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export default function Billing() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const search = useSearch();
  const queryClient = useQueryClient();
  const isMobile = useIsMobileContext();
  const [billingInterval, setBillingInterval] = useState<"monthly" | "annual">("monthly");

  const params = new URLSearchParams(search);
  const isSuccess = params.get("success") === "true";
  const sessionId = params.get("session_id");
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const verifyCalledRef = useRef(false);

  useEffect(() => {
    if (!sessionId || verifyCalledRef.current) return;
    verifyCalledRef.current = true;
    setVerifying(true);
    setVerifyError(null);

    fetch("/api/billing/verify-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.message || "Verification failed");
        }
        return res.json();
      })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["/api/billing/subscription"] });
        queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
        queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      })
      .catch((err) => {
        setVerifyError(err.message ?? "Could not verify payment");
      })
      .finally(() => setVerifying(false));
  }, [sessionId, queryClient]);

  const { data: subscription, isLoading: subLoading } = useQuery({
    queryKey: ["/api/billing/subscription"],
    queryFn: async () => {
      const res = await fetch("/api/billing/subscription");
      if (!res.ok) throw new Error("Failed to fetch subscription");
      return res.json() as Promise<{
        tier: string;
        status: string;
        provider: string | null;
        interval: string | null;
        expiresAt: string | null;
        hasCustomerId: boolean;
        isActivePro: boolean;
      }>;
    },
    enabled: !!user,
  });

  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["/api/billing/invoices"],
    queryFn: async () => {
      const res = await fetch("/api/billing/invoices");
      if (!res.ok) return [];
      return res.json() as Promise<Array<{
        id: string;
        date: number;
        amountPaid: number;
        currency: string;
        status: string;
        number: string | null;
        hostedInvoiceUrl: string | null;
      }>>;
    },
    enabled: !!user && subscription?.tier === "Pro",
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
        throw new Error(err.message || "Failed to start checkout");
      }
      return res.json() as Promise<{ url: string }>;
    },
    onSuccess: (data) => {
      if (data.url) window.location.href = data.url;
    },
  });

  const portalMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/billing/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Failed to open portal");
      }
      return res.json() as Promise<{ url: string }>;
    },
    onSuccess: (data) => {
      if (data.url) window.location.href = data.url;
    },
  });

  const testUpgradeMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/billing/test-upgrade", { method: "POST" });
      if (!res.ok) throw new Error("Test upgrade failed");
      return res.json();
    },
    onSuccess: () => {
      window.location.reload();
    },
  });

  const testDowngradeMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/billing/test-downgrade", { method: "POST" });
      if (!res.ok) throw new Error("Test downgrade failed");
      return res.json();
    },
    onSuccess: () => {
      window.location.reload();
    },
  });

  const isPro = subscription?.isActivePro ?? false;

  if (isMobile) {
    return (
      <div className="space-y-8 py-8 max-w-xl mx-auto px-4 text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: "rgba(26,127,227,0.10)" }}>
            <Zap className="h-8 w-8" style={{ color: "#1a7fe3" }} />
          </div>
          <h1 className="text-2xl font-display font-bold">Upgrade to Pro</h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            To upgrade to Pro, please visit our website on a desktop browser. Subscriptions are managed through our website only.
          </p>
          <p className="text-muted-foreground text-sm">
            <span className="font-semibold">Already a Pro member?</span> Your subscription is active across all devices.
          </p>
        </div>
      </div>
    );
  }

  const plans = [
    {
      name: "Starter" as const,
      price: "Free",
      description: "Essential logging for new deckhands.",
      features: [
        "Manual sea time entry",
        "Certificate tracking",
        "Public profile",
        "COLREGs & syllabus study preview",
      ],
      icon: Shield,
      featured: false,
    },
    {
      name: "Pro" as const,
      price: billingInterval === "monthly" ? MONTHLY_PRICE : ANNUAL_PRICE,
      description: "Everything you need for MCA certification and career management.",
      features: [
        "Everything in Starter",
        "AIS vessel search & auto-import",
        "MCA compliance tracking",
        "Full OOW study module",
        "Oral Mock exam",
        "Sea Service Testimonial form",
        "Crew network & social feed",
      ],
      icon: Zap,
      featured: true,
    },
  ];

  return (
    <div className="space-y-12 py-8">
      {isSuccess && (
        <div className="max-w-2xl mx-auto px-4">
          {verifying ? (
            <div className="flex items-center gap-3 p-4 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/30">
              <Loader2 className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 animate-spin" />
              <div>
                <p className="font-semibold text-blue-800 dark:text-blue-300">Activating your Pro subscription…</p>
                <p className="text-sm text-blue-700 dark:text-blue-400">Confirming your payment with Stripe, please wait.</p>
              </div>
            </div>
          ) : verifyError ? (
            <div className="flex items-center gap-3 p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30">
              <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0" />
              <div>
                <p className="font-semibold text-red-800 dark:text-red-300">Could not verify payment</p>
                <p className="text-sm text-red-700 dark:text-red-400">{verifyError} — please contact support if the issue persists.</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 p-4 rounded-xl border border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/30">
              <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400 shrink-0" />
              <div>
                <p className="font-semibold text-green-800 dark:text-green-300">Payment successful — welcome to Pro!</p>
                <p className="text-sm text-green-700 dark:text-green-400">All Pro features are now unlocked across your account.</p>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="text-center max-w-2xl mx-auto space-y-4">
        <h1 className="text-4xl font-display font-bold text-foreground">Choose Your Plan</h1>
        <p className="text-lg text-muted-foreground">
          Upgrade your career with tools built for professional mariners. Cancel anytime.
        </p>

        {/* Billing interval toggle */}
        <div className="flex items-center justify-center gap-3 pt-2">
          <span className={`text-sm font-medium ${billingInterval === "monthly" ? "text-foreground" : "text-muted-foreground"}`}>
            Monthly
          </span>
          <button
            onClick={() => setBillingInterval(billingInterval === "monthly" ? "annual" : "monthly")}
            className="relative"
            aria-label="Toggle billing interval"
          >
            {billingInterval === "annual"
              ? <ToggleRight className="h-8 w-8" style={{ color: "#1a7fe3" }} />
              : <ToggleLeft className="h-8 w-8 text-muted-foreground" />
            }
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

      <div className="grid md:grid-cols-2 gap-8 max-w-3xl mx-auto px-4">
        {plans.map((plan) => {
          const isCurrent = isPro ? plan.name === "Pro" : plan.name === "Starter";
          const Icon = plan.icon;
          const isPaid = plan.price !== "Free";

          return (
            <Card
              key={plan.name}
              className={`relative flex flex-col transition-all duration-300 hover:shadow-xl ${
                plan.featured ? "border-2 shadow-lg" : "border-border"
              }`}
              style={plan.featured ? { borderColor: "#1a7fe3" } : {}}
            >
              {plan.featured && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                  <Badge
                    className="px-4 py-1 text-white border-0"
                    style={{ background: VESSEL_BLUE }}
                  >
                    Recommended
                  </Badge>
                </div>
              )}

              <CardHeader>
                <div
                  className="h-12 w-12 rounded-xl flex items-center justify-center mb-4"
                  style={isPaid
                    ? { background: "rgba(26,127,227,0.10)", boxShadow: "0 0 0 1px rgba(26,127,227,0.20)" }
                    : { background: "hsl(var(--muted))" }
                  }
                >
                  <Icon
                    className="h-6 w-6"
                    style={isPaid ? { color: "#1a7fe3" } : { color: "hsl(var(--muted-foreground))" }}
                  />
                </div>
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>

              <CardContent className="flex-1">
                <div className="mb-6">
                  <span className="text-4xl font-bold">{plan.price}</span>
                  {plan.name === "Pro" && billingInterval === "annual" && (
                    <span className="ml-2 text-sm text-muted-foreground line-through">{MONTHLY_PRICE} × 12</span>
                  )}
                </div>
                <ul className="space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center text-sm">
                      <Check
                        className="h-4 w-4 mr-2 shrink-0"
                        style={{ color: isPaid ? "#1a7fe3" : "#22c55e" }}
                      />
                      {feature}
                    </li>
                  ))}
                </ul>
              </CardContent>

              <CardFooter>
                {isCurrent && plan.name === "Pro" && subscription?.hasCustomerId ? (
                  <button
                    className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:shadow-lg hover:opacity-90 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                    style={{ background: VESSEL_BLUE }}
                    disabled={portalMutation.isPending}
                    onClick={() => portalMutation.mutate()}
                  >
                    <ExternalLink className="h-4 w-4" />
                    {portalMutation.isPending ? "Opening..." : "Manage Subscription"}
                  </button>
                ) : isCurrent ? (
                  <button
                    className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold border border-border text-muted-foreground cursor-default"
                    disabled
                  >
                    Current Plan
                  </button>
                ) : plan.name === "Pro" ? (
                  <button
                    className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white transition-all duration-150 shadow-md hover:shadow-lg hover:opacity-90 active:scale-95 disabled:opacity-50"
                    style={{ background: VESSEL_BLUE }}
                    disabled={checkoutMutation.isPending}
                    onClick={() => checkoutMutation.mutate(billingInterval)}
                  >
                    {checkoutMutation.isPending ? "Processing..." : `Upgrade to Pro — ${billingInterval === "annual" ? ANNUAL_PRICE : MONTHLY_PRICE}`}
                  </button>
                ) : (
                  <button
                    className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold border border-border text-muted-foreground hover:bg-muted/50 transition-colors"
                    onClick={() => {
                      if (subscription?.hasCustomerId) {
                        portalMutation.mutate();
                      }
                    }}
                    disabled={!subscription?.hasCustomerId || portalMutation.isPending}
                  >
                    Downgrade to Starter
                  </button>
                )}
              </CardFooter>
            </Card>
          );
        })}
      </div>

      {(checkoutMutation.isError || portalMutation.isError) && (
        <div className="max-w-3xl mx-auto px-4">
          <div className="flex items-center gap-2 p-3 rounded-lg border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {(checkoutMutation.error as Error)?.message || (portalMutation.error as Error)?.message}
          </div>
        </div>
      )}

      {import.meta.env.DEV && user && (
        <div className="max-w-3xl mx-auto px-4">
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

      {/* Invoice history (Pro users only) */}
      {isPro && (
        <div className="max-w-3xl mx-auto px-4 space-y-4">
          <h2 className="text-xl font-semibold">Invoice History</h2>
          {invoicesLoading ? (
            <p className="text-sm text-muted-foreground">Loading invoices…</p>
          ) : !invoices || invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">No invoices found.</p>
          ) : (
            <div className="rounded-xl border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left p-3 font-semibold">Date</th>
                    <th className="text-left p-3 font-semibold">Invoice #</th>
                    <th className="text-left p-3 font-semibold">Amount</th>
                    <th className="text-left p-3 font-semibold">Status</th>
                    <th className="text-right p-3 font-semibold">PDF</th>
                  </tr>
                </thead>
                <tbody className="bg-card">
                  {invoices.map((inv, idx) => (
                    <tr key={inv.id} className={idx < invoices.length - 1 ? "border-b" : ""}>
                      <td className="p-3">{formatDate(inv.date)}</td>
                      <td className="p-3 text-muted-foreground">{inv.number || inv.id.slice(-8)}</td>
                      <td className="p-3 font-medium">{formatCurrency(inv.amountPaid, inv.currency)}</td>
                      <td className="p-3">
                        <Badge
                          variant="outline"
                          className={inv.status === "paid" ? "border-green-300 text-green-700 dark:border-green-700 dark:text-green-400" : ""}
                        >
                          {inv.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <a
                          href={`/api/billing/invoices/${inv.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                          style={{ color: "#1a7fe3" }}
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
