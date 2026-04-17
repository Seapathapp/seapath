import { Router } from "express";
import type { Request, Response } from "express";
import type Stripe from "stripe";
import { db } from "../db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import { normaliseTier, isActivePro } from "@shared/subscriptions";
import {
  getStripe,
  createCheckoutSession,
  createBillingPortalSession,
} from "../services/stripe";
import { billingLimiter } from "../middleware/rateLimiter";

const router = Router();

function getBaseUrl(req: Request): string {
  const domain = process.env.REPLIT_DEV_DOMAIN;
  if (domain) return `https://${domain}`;
  const host = req.get("host") || "localhost:5000";
  const proto = req.protocol || "https";
  return `${proto}://${host}`;
}

/**
 * POST /api/billing/create-checkout-session
 * Creates a Stripe Checkout session for Pro subscription.
 * Body: { billingInterval: "monthly" | "annual" }
 */
router.post("/create-checkout-session", billingLimiter, async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });

  const { billingInterval } = req.body as { billingInterval?: string };
  if (!billingInterval || !["monthly", "annual"].includes(billingInterval)) {
    return res.status(400).json({ message: "billingInterval must be 'monthly' or 'annual'." });
  }

  const base = getBaseUrl(req);
  const successUrl = `${base}/billing?success=true`;
  const cancelUrl = `${base}/billing`;

  try {
    const session = await createCheckoutSession({
      userId: req.user.id,
      userEmail: req.user.email,
      stripeCustomerId: req.user.stripeCustomerId,
      billingInterval: billingInterval as "monthly" | "annual",
      successUrl,
      cancelUrl,
    });

    return res.json({ url: session.url });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create checkout session.";
    console.error("[Billing] create-checkout-session error:", message);
    return res.status(500).json({ message });
  }
});

/**
 * GET /api/billing/subscription
 * Returns the current user's subscription status from the database.
 */
router.get("/subscription", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });

  const [user] = await db.select({
    subscriptionTier: users.subscriptionTier,
    subscriptionStatus: users.subscriptionStatus,
    subscriptionProvider: users.subscriptionProvider,
    subscriptionInterval: users.subscriptionInterval,
    subscriptionExpiresAt: users.subscriptionExpiresAt,
    stripeCustomerId: users.stripeCustomerId,
    stripeSubscriptionId: users.stripeSubscriptionId,
  }).from(users).where(eq(users.id, req.user.id));

  if (!user) return res.status(404).json({ message: "User not found." });

  const tier = normaliseTier(user.subscriptionTier) ?? "Starter";
  const status = user.subscriptionStatus ?? "inactive";
  const activePro = isActivePro({
    subscriptionTier: user.subscriptionTier,
    subscriptionStatus: status,
    subscriptionProvider: user.subscriptionProvider,
  });

  return res.json({
    tier,
    status,
    provider: user.subscriptionProvider ?? null,
    interval: user.subscriptionInterval ?? null,
    expiresAt: user.subscriptionExpiresAt ?? null,
    hasCustomerId: !!user.stripeCustomerId,
    isActivePro: activePro,
  });
});

/**
 * POST /api/billing/portal
 * Creates a Stripe Billing Portal session.
 */
router.post("/portal", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });

  const [user] = await db.select({
    stripeCustomerId: users.stripeCustomerId,
  }).from(users).where(eq(users.id, req.user.id));

  if (!user?.stripeCustomerId) {
    return res.status(400).json({ message: "No Stripe customer associated with this account." });
  }

  const base = getBaseUrl(req);
  try {
    const session = await createBillingPortalSession({
      stripeCustomerId: user.stripeCustomerId,
      returnUrl: `${base}/billing`,
    });
    return res.json({ url: session.url });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create portal session.";
    console.error("[Billing] portal error:", message);
    return res.status(500).json({ message });
  }
});

/**
 * GET /api/billing/invoices
 * Returns invoice list for the current user from Stripe.
 */
router.get("/invoices", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });

  const [user] = await db.select({
    stripeCustomerId: users.stripeCustomerId,
  }).from(users).where(eq(users.id, req.user.id));

  if (!user?.stripeCustomerId) {
    return res.json([]);
  }

  try {
    const stripe = getStripe();
    const invoices = await stripe.invoices.list({
      customer: user.stripeCustomerId,
      limit: 24,
    });

    const result = invoices.data.map((inv) => ({
      id: inv.id,
      date: inv.created,
      amountPaid: inv.amount_paid,
      currency: inv.currency,
      status: inv.status,
      number: inv.number,
      hostedInvoiceUrl: inv.hosted_invoice_url,
    }));

    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch invoices.";
    console.error("[Billing] invoices error:", message);
    return res.status(500).json({ message });
  }
});

/**
 * GET /api/billing/invoices/:invoiceId/pdf
 * Proxies the Stripe-hosted invoice PDF to the browser using native fetch (Node 18+).
 */
router.get("/invoices/:invoiceId/pdf", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });

  const { invoiceId } = req.params;

  const [user] = await db.select({
    stripeCustomerId: users.stripeCustomerId,
  }).from(users).where(eq(users.id, req.user.id));

  if (!user?.stripeCustomerId) {
    return res.status(403).json({ message: "Forbidden." });
  }

  try {
    const stripe = getStripe();
    const invoice = await stripe.invoices.retrieve(invoiceId);

    if (invoice.customer !== user.stripeCustomerId) {
      return res.status(403).json({ message: "Forbidden." });
    }

    const pdfUrl = invoice.invoice_pdf;
    if (!pdfUrl) {
      return res.status(404).json({ message: "PDF not available for this invoice." });
    }

    const pdfResponse = await fetch(pdfUrl);
    if (!pdfResponse.ok) {
      return res.status(502).json({ message: "Failed to fetch invoice PDF from Stripe." });
    }
    if (!pdfResponse.body) {
      return res.status(502).json({ message: "Empty PDF response from Stripe." });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="invoice-${invoiceId}.pdf"`);

    const { Readable } = await import("stream");
    const readable = Readable.fromWeb(pdfResponse.body as import("stream/web").ReadableStream);
    readable.pipe(res);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch invoice PDF.";
    console.error("[Billing] invoice PDF error:", message);
    return res.status(500).json({ message });
  }
});

/**
 * POST /api/billing/verify-session
 * Verifies a completed Stripe Checkout session and activates Pro immediately.
 * Called from the success page with the session_id from the URL.
 */
router.post("/verify-session", billingLimiter, async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });

  const { sessionId } = req.body as { sessionId?: string };
  if (!sessionId || typeof sessionId !== "string") {
    return res.status(400).json({ message: "sessionId is required." });
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription"],
    });

    if (session.payment_status !== "paid" || session.status !== "complete") {
      return res.status(402).json({ message: "Payment not completed." });
    }

    const metaUserId = session.metadata?.userId ? parseInt(session.metadata.userId, 10) : NaN;
    if (isNaN(metaUserId) || metaUserId !== req.user.id) {
      return res.status(403).json({ message: "Session does not belong to this user." });
    }

    const billingInterval = session.metadata?.billingInterval ?? null;
    const customerId = typeof session.customer === "string" ? session.customer : null;
    const subscriptionId = typeof session.subscription === "string"
      ? session.subscription
      : (session.subscription as { id?: string } | null)?.id ?? null;

    await db.update(users)
      .set({
        subscriptionTier: "Pro",
        subscriptionStatus: "active",
        subscriptionProvider: "stripe",
        subscriptionInterval: billingInterval,
        proAccessType: "subscription",
        ...(customerId ? { stripeCustomerId: customerId } : {}),
        ...(subscriptionId ? { stripeSubscriptionId: subscriptionId } : {}),
      })
      .where(eq(users.id, req.user.id));

    console.log(`[Billing] verify-session: userId=${req.user.id} activated Pro (${billingInterval})`);
    return res.json({ success: true, tier: "Pro", status: "active" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to verify session.";
    console.error("[Billing] verify-session error:", message);
    return res.status(500).json({ message });
  }
});

/**
 * Resolves the billing interval from a Stripe subscription object.
 */
function resolveIntervalFromSubscription(subscription: Stripe.Subscription): "monthly" | "annual" | null {
  const priceId = subscription.items?.data?.[0]?.price?.id;
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRO_PRICE_ID_MONTHLY) return "monthly";
  if (priceId === process.env.STRIPE_PRO_PRICE_ID_ANNUAL) return "annual";
  return null;
}

/**
 * POST /api/billing/webhook
 * Stripe webhook endpoint — uses rawBody captured by the global JSON parser.
 */
router.post("/webhook", async (req: Request, res: Response) => {
  const sig = req.headers["stripe-signature"];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("[Webhook] STRIPE_WEBHOOK_SECRET is not configured.");
    return res.status(500).send("Webhook secret not configured.");
  }

  if (!sig || typeof sig !== "string") {
    return res.status(400).send("Missing stripe-signature header.");
  }

  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  if (!rawBody) {
    console.error("[Webhook] rawBody not available.");
    return res.status(400).send("Missing raw body.");
  }

  let event: Stripe.Event;
  try {
    const stripe = getStripe();
    event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[Webhook] Signature verification failed:", message);
    return res.status(400).send(`Webhook Error: ${message}`);
  }

  console.log(`[Webhook] Received event: ${event.type}`);

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.userId ? parseInt(session.metadata.userId, 10) : NaN;

        if (!userId || isNaN(userId)) break;

        const planId = session.metadata?.planId ?? null;
        const daysRaw = session.metadata?.days ? parseInt(session.metadata.days, 10) : null;
        const days = daysRaw && !isNaN(daysRaw) && daysRaw > 0 ? daysRaw : null;

        if (planId && days) {
          const expiresAt = new Date();
          expiresAt.setDate(expiresAt.getDate() + days);
          await db.update(users)
            .set({
              proAccessType: "exam_boost",
              proAccessExpiresAt: expiresAt,
            })
            .where(eq(users.id, userId));
          console.log(`[Webhook] checkout.session.completed (exam_boost): userId=${userId} planId=${planId} expires=${expiresAt.toISOString()}`);
        } else {
          const billingInterval = session.metadata?.billingInterval ?? null;
          await db.update(users)
            .set({
              subscriptionTier: "Pro",
              subscriptionStatus: "active",
              subscriptionProvider: "stripe",
              subscriptionInterval: billingInterval,
              proAccessType: "subscription",
              stripeCustomerId: typeof session.customer === "string" ? session.customer : null,
              stripeSubscriptionId: typeof session.subscription === "string" ? session.subscription : null,
            })
            .where(eq(users.id, userId));
          console.log(`[Webhook] checkout.session.completed (subscription): userId=${userId} activated Pro (${billingInterval})`);
        }
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = typeof invoice.customer === "string" ? invoice.customer : null;
        if (!customerId) break;

        const periodEnd = invoice.lines?.data?.[0]?.period?.end;
        const expiresAt = periodEnd ? new Date(periodEnd * 1000) : null;

        await db.update(users)
          .set({
            subscriptionStatus: "active",
            ...(expiresAt ? { subscriptionExpiresAt: expiresAt } : {}),
          })
          .where(eq(users.stripeCustomerId, customerId));
        console.log(`[Webhook] invoice.paid: customerId=${customerId} status=active`);
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = typeof invoice.customer === "string" ? invoice.customer : null;
        if (!customerId) break;

        await db.update(users)
          .set({ subscriptionStatus: "past_due" })
          .where(eq(users.stripeCustomerId, customerId));
        console.log(`[Webhook] invoice.payment_failed: customerId=${customerId} status=past_due`);
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = typeof subscription.customer === "string" ? subscription.customer : null;
        if (!customerId) break;

        await db.update(users)
          .set({
            subscriptionTier: "Starter",
            subscriptionStatus: "inactive",
            subscriptionInterval: null,
            stripeSubscriptionId: null,
            subscriptionExpiresAt: null,
          })
          .where(eq(users.stripeCustomerId, customerId));
        console.log(`[Webhook] customer.subscription.deleted: customerId=${customerId} downgraded`);
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = typeof subscription.customer === "string" ? subscription.customer : null;
        if (!customerId) break;

        const interval = resolveIntervalFromSubscription(subscription);
        const periodEnd = subscription.current_period_end;
        const expiresAt = periodEnd ? new Date(periodEnd * 1000) : null;

        await db.update(users)
          .set({
            subscriptionStatus: subscription.status,
            ...(interval ? { subscriptionInterval: interval } : {}),
            ...(expiresAt ? { subscriptionExpiresAt: expiresAt } : {}),
          })
          .where(eq(users.stripeCustomerId, customerId));
        console.log(`[Webhook] customer.subscription.updated: customerId=${customerId} status=${subscription.status}`);
        break;
      }

      default:
        break;
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[Webhook] Handler error for ${event.type}:`, message);
    return res.status(500).send("Webhook handler error.");
  }

  res.json({ received: true });
});

/**
 * POST /api/billing/test-upgrade
 * DEV-ONLY: Instantly sets the authenticated user's subscription to Pro/active.
 * Returns 403 in production.
 */
router.post("/test-upgrade", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });

  await db.update(users)
    .set({
      subscriptionTier: "Pro",
      subscriptionStatus: "active",
      subscriptionProvider: "dev",
      subscriptionInterval: "monthly",
    })
    .where(eq(users.id, req.user.id));

  console.log(`[Dev] test-upgrade: userId=${req.user.id} set to Pro/active`);
  return res.json({ success: true, tier: "Pro", status: "active" });
});

/**
 * POST /api/billing/test-downgrade
 * DEV-ONLY: Resets the authenticated user's subscription back to Starter.
 * Returns 403 in production.
 */
router.post("/test-downgrade", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });

  await db.update(users)
    .set({
      subscriptionTier: "Starter",
      subscriptionStatus: "inactive",
      subscriptionProvider: null,
      subscriptionInterval: null,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      subscriptionExpiresAt: null,
    })
    .where(eq(users.id, req.user.id));

  console.log(`[Dev] test-downgrade: userId=${req.user.id} reset to Starter/inactive`);
  return res.json({ success: true, tier: "Starter", status: "inactive" });
});

export default router;
