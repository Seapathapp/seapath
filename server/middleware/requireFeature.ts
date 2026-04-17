import type { Request, Response, NextFunction } from "express";
import { isActivePro, normaliseTier, FEATURE_DISPLAY, type FeatureKey } from "@shared/subscriptions";

export function requireFeature(feature: FeatureKey) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required." });
    }

    const user = req.user;

    // Grant access when the user has a verifiably active Pro subscription.
    // isActivePro enforces subscriptionStatus="active" for Stripe users,
    // and provider="apple" + status="active" for Apple IAP users.
    // Legacy Pro users (status null, pre-Stripe migration) are also allowed
    // when their tier normalises to Pro but no provider/status is set yet.
    const activePro =
      isActivePro({
        subscriptionTier: user?.subscriptionTier,
        subscriptionStatus: user?.subscriptionStatus,
        subscriptionProvider: user?.subscriptionProvider,
      }) ||
      // Backwards-compat: Pro tier with no subscription management record yet
      (normaliseTier(user?.subscriptionTier) === "Pro" && !user?.subscriptionStatus);

    if (!activePro) {
      const display = FEATURE_DISPLAY[feature];
      return res.status(403).json({
        upgradeRequired: true,
        feature,
        requiredTier: display.tier,
        message: `${display.label} requires a ${display.tier} subscription.`,
      });
    }

    next();
  };
}
