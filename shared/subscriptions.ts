export const SUBSCRIPTION_TIERS = ["Starter", "Pro"] as const;
export type SubscriptionTier = typeof SUBSCRIPTION_TIERS[number];

export const FEATURE_KEYS = [
  "ais_search",
  "ais_import",
  "mca_compliance",
  "excel_import",
  "full_study",
  "oral_mock",
  "sea_service_docs",
  "social",
  "voyage_map",
] as const;
export type FeatureKey = typeof FEATURE_KEYS[number];

const TIER_FEATURES: Record<SubscriptionTier, Set<FeatureKey>> = {
  Starter: new Set([]),
  Pro: new Set([
    "ais_search",
    "ais_import",
    "mca_compliance",
    "excel_import",
    "full_study",
    "oral_mock",
    "sea_service_docs",
    "social",
    "voyage_map",
  ]),
};

export interface ProAccessUser {
  subscriptionTier?: string | null;
  proAccessType?: string | null;
  proAccessExpiresAt?: Date | string | null;
}

export function hasProAccess(user: ProAccessUser | null | undefined): boolean {
  if (!user) return false;
  const tier = normaliseTier(user.subscriptionTier);
  if (tier === "Pro") return true;
  if (user.proAccessType === "exam_boost" && user.proAccessExpiresAt) {
    const expires = new Date(user.proAccessExpiresAt);
    return expires > new Date();
  }
  return false;
}

export function hasFeatureAccess(tier: string | null | undefined, feature: FeatureKey): boolean {
  if (!tier) return false;
  const normalised = normaliseTier(tier);
  if (!normalised) return false;
  return TIER_FEATURES[normalised].has(feature);
}

export function hasFeatureAccessForUser(user: ProAccessUser | null | undefined, feature: FeatureKey): boolean {
  if (!user) return false;
  if (hasProAccess(user)) return TIER_FEATURES["Pro"].has(feature);
  return hasFeatureAccess(user.subscriptionTier, feature);
}

export function normaliseTier(tier: string | null | undefined): SubscriptionTier | null {
  if (!tier) return null;
  if (tier === "Starter") return "Starter";
  if (tier === "Pro") return "Pro";
  const lower = tier.toLowerCase().replace(/[^a-z]/g, "");
  if (lower === "starter") return "Starter";
  if (lower === "pro" || lower === "professional" || lower === "careerpro" || lower === "career") return "Pro";
  return null;
}

/**
 * Normalise a raw tier string to a valid SubscriptionTier, falling back to "Starter".
 * Legacy values "Professional" and "Career Pro" are mapped to "Pro".
 */
export function normalizeSubscriptionTier(tier: string | null | undefined): SubscriptionTier {
  return normaliseTier(tier) ?? "Starter";
}

/**
 * Return true if the user has an active Pro subscription through any provider.
 * Apple IAP users are treated as Pro when subscriptionProvider === "apple" and
 * subscriptionStatus === "active", regardless of how subscriptionTier was stored.
 */
export function isActivePro(params: {
  subscriptionTier?: string | null;
  subscriptionStatus?: string | null;
  subscriptionProvider?: string | null;
}): boolean {
  const { subscriptionTier, subscriptionStatus, subscriptionProvider } = params;
  if (subscriptionProvider === "apple" && subscriptionStatus === "active") return true;
  if (subscriptionStatus === "active" && normaliseTier(subscriptionTier) === "Pro") return true;
  return false;
}

export const FEATURE_DISPLAY: Partial<Record<FeatureKey, { label: string; tier: SubscriptionTier }>> = {
  ais_search:       { label: "AIS vessel search",              tier: "Pro" },
  ais_import:       { label: "AIS auto-import",                tier: "Pro" },
  mca_compliance:   { label: "MCA compliance tracking",        tier: "Pro" },
  full_study:       { label: "Full OOW study module",          tier: "Pro" },
  oral_mock:        { label: "Oral Mock exam",                  tier: "Pro" },
  sea_service_docs: { label: "Sea Service Testimonial form",   tier: "Pro" },
  social:           { label: "Crew network & social feed",     tier: "Pro" },
};

export const BASE_FEATURES: { label: string }[] = [
  { label: "Manual sea time entry" },
  { label: "Certificate tracking" },
  { label: "COLREGs & syllabus study preview" },
];

export const EXAM_BOOST_PLANS = [
  {
    id: "exam_boost_14" as const,
    label: "14-Day Exam Boost",
    days: 14,
    price: "€9.99",
    priceEur: 999,
    description: "Full Pro access for 14 days — perfect for final exam prep.",
  },
  {
    id: "exam_boost_30" as const,
    label: "30-Day Exam Boost",
    days: 30,
    price: "€17.99",
    priceEur: 1799,
    description: "Full Pro access for 30 days — ideal for extended study periods.",
  },
] as const;

export type ExamBoostPlanId = typeof EXAM_BOOST_PLANS[number]["id"];
