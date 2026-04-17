/**
 * Stripe service
 *
 * Required environment variables (set as secrets in Replit):
 *   STRIPE_SECRET_KEY              – Stripe secret API key (sk_live_... or sk_test_...)
 *   STRIPE_WEBHOOK_SECRET          – Stripe webhook signing secret (whsec_...)
 *   STRIPE_PRO_PRICE_ID_MONTHLY    – Stripe Price ID for the monthly Pro plan
 *   STRIPE_PRO_PRICE_ID_ANNUAL     – Stripe Price ID for the annual Pro plan
 */

import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn("[Stripe] STRIPE_SECRET_KEY is not set. Stripe features will be unavailable.");
} else if (!process.env.STRIPE_WEBHOOK_SECRET) {
  console.warn("[Stripe] STRIPE_WEBHOOK_SECRET is not set. Webhooks will be rejected — subscription activation will not work.");
}

export const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: "2025-02-24.acacia" })
  : null;

export function getStripe(): Stripe {
  if (!stripe) {
    throw new Error("Stripe is not configured. Please set STRIPE_SECRET_KEY.");
  }
  return stripe;
}

export function getPriceId(interval: "monthly" | "annual"): string {
  const key = interval === "annual"
    ? process.env.STRIPE_PRO_PRICE_ID_ANNUAL
    : process.env.STRIPE_PRO_PRICE_ID_MONTHLY;
  if (!key) {
    throw new Error(`Stripe price ID for interval "${interval}" is not configured.`);
  }
  return key;
}

/**
 * Create a Stripe Checkout Session for a Pro subscription.
 */
export async function createCheckoutSession(params: {
  userId: number;
  userEmail: string;
  stripeCustomerId: string | null | undefined;
  billingInterval: "monthly" | "annual";
  successUrl: string;
  cancelUrl: string;
}): Promise<Stripe.Checkout.Session> {
  const s = getStripe();
  const priceId = getPriceId(params.billingInterval);

  const successWithSession = `${params.successUrl}${params.successUrl.includes("?") ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`;

  const sessionParams: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    payment_method_types: ["card"],
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: successWithSession,
    cancel_url: params.cancelUrl,
    metadata: {
      userId: String(params.userId),
      billingInterval: params.billingInterval,
    },
    subscription_data: {
      metadata: {
        userId: String(params.userId),
        billingInterval: params.billingInterval,
      },
    },
  };

  if (params.stripeCustomerId) {
    sessionParams.customer = params.stripeCustomerId;
  } else {
    sessionParams.customer_email = params.userEmail;
  }

  return s.checkout.sessions.create(sessionParams);
}

/**
 * Create a Stripe Billing Portal Session for subscription management.
 */
export async function createBillingPortalSession(params: {
  stripeCustomerId: string;
  returnUrl: string;
}): Promise<Stripe.BillingPortal.Session> {
  const s = getStripe();
  return s.billingPortal.sessions.create({
    customer: params.stripeCustomerId,
    return_url: params.returnUrl,
  });
}
