import webpush from "web-push";
import { db } from "../db";
import { pushSubscriptions, seaTimeEntries, users, certificates, certNotificationLog } from "@shared/schema";
import { eq, and, isNull, sql, lt } from "drizzle-orm";

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;

let pushEnabled = false;

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    "mailto:support@seaqualify.app",
    VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY
  );
  pushEnabled = true;
} else {
  console.warn("VAPID keys not set — push notifications disabled. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY env vars.");
}

export function getVapidPublicKey(): string | null {
  return VAPID_PUBLIC_KEY || null;
}

export function isPushEnabled(): boolean {
  return pushEnabled;
}

export async function saveSubscription(userId: number, subscription: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const existing = await db
    .select()
    .from(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, subscription.endpoint)));

  if (existing.length > 0) return existing[0];

  const [inserted] = await db
    .insert(pushSubscriptions)
    .values({
      userId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    })
    .returning();

  return inserted;
}

export async function removeSubscription(userId: number, endpoint: string) {
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)));
}

export async function sendPushNotification(userId: number, payload: { title: string; body: string; url?: string }) {
  const subs = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));

  const results = await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload)
        );
      } catch (error: any) {
        if (error.statusCode === 410 || error.statusCode === 404) {
          await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id));
        }
        throw error;
      }
    })
  );

  return results;
}

export async function checkUnverifiedEntries(userId: number): Promise<{ date: string; reason: string }[]> {
  const entries = await db
    .select()
    .from(seaTimeEntries)
    .where(eq(seaTimeEntries.userId, userId));

  const unverified: { date: string; reason: string }[] = [];
  const notifiedDates = new Set<string>();

  for (const entry of entries) {
    const dateKey = entry.startDate;
    if (notifiedDates.has(dateKey)) continue;

    const hasAisData = entry.aisAverageSog !== null || entry.distanceNm !== null;
    const isAisSource = entry.source === "ais_imported" || entry.source === "ais_live";

    if (isAisSource && !hasAisData) {
      unverified.push({ date: dateKey, reason: "AIS classification mismatch — no AIS data found for imported entry" });
      notifiedDates.add(dateKey);
    } else if (hasAisData && !entry.seaDayType) {
      unverified.push({ date: dateKey, reason: "Service type not confirmed" });
      notifiedDates.add(dateKey);
    }
  }

  return unverified;
}

export async function checkUnverifiedSeaDays(): Promise<number> {
  if (!pushEnabled) return 0;

  const today = new Date().toISOString().split("T")[0];

  const todayEntries = await db
    .select()
    .from(seaTimeEntries)
    .where(
      and(
        eq(seaTimeEntries.startDate, today),
        eq(seaTimeEntries.isVerified, false)
      )
    );

  const userIdSet = new Set(todayEntries.map((e) => e.userId));
  const userIds = Array.from(userIdSet);

  let notified = 0;
  for (const userId of userIds) {
    const subs = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId));

    if (subs.length === 0) continue;

    try {
      await sendPushNotification(userId, {
        title: "Verify today's service type",
        body: "You have unverified sea time entries for today. Tap to review and confirm your service type.",
        url: "/sea-time",
      });
      notified++;
    } catch (err) {
      console.error(`[Push] Failed to send verification prompt to user ${userId}:`, err);
    }
  }

  return notified;
}

async function checkExpiringCertificates(userId: number): Promise<void> {
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const ninetyDaysOut = new Date(todayMidnight.getTime() + 90 * 24 * 60 * 60 * 1000);

  const userCerts = await db
    .select()
    .from(certificates)
    .where(eq(certificates.userId, userId));

  const alertCerts: Array<{ id: number; name: string; daysLeft: number; expiryYearMonth: string }> = [];

  for (const cert of userCerts) {
    if (!cert.expiryDate) continue;
    const expiry = new Date(cert.expiryDate);
    if (expiry < todayMidnight || expiry > ninetyDaysOut) continue;

    const expiryYearMonth = `${expiry.getUTCFullYear()}-${String(expiry.getUTCMonth() + 1).padStart(2, "0")}`;

    const existingLog = await db
      .select({ id: certNotificationLog.id })
      .from(certNotificationLog)
      .where(
        and(
          eq(certNotificationLog.userId, userId),
          eq(certNotificationLog.certificateId, cert.id),
          eq(certNotificationLog.expiryYearMonth, expiryYearMonth)
        )
      )
      .limit(1);

    if (existingLog.length > 0) continue;

    const daysLeft = Math.floor((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    alertCerts.push({ id: cert.id, name: cert.name, daysLeft, expiryYearMonth });
  }

  if (alertCerts.length === 0) return;

  const title = `Certificate${alertCerts.length > 1 ? "s" : ""} expiring soon`;
  const body = alertCerts.map(c => `${c.name} in ${c.daysLeft}d`).join(", ");

  try {
    await sendPushNotification(userId, { title, body, url: "/certificates" });
    for (const cert of alertCerts) {
      await db.insert(certNotificationLog).values({
        userId,
        certificateId: cert.id,
        expiryYearMonth: cert.expiryYearMonth,
      });
    }
  } catch (err) {
    console.error(`[Push] Failed to send cert expiry notification to user ${userId}:`, err);
  }
}

async function runDailyNotificationCheck(): Promise<void> {
  if (!pushEnabled) return;

  try {
    const subscribedUsers = await db
      .select({ userId: pushSubscriptions.userId })
      .from(pushSubscriptions)
      .groupBy(pushSubscriptions.userId);

    if (subscribedUsers.length === 0) return;

    console.log(`[Push Daily] Checking ${subscribedUsers.length} users for unverified entries`);

    for (const { userId } of subscribedUsers) {
      try {
        const aisDiscrepancies = await db
          .select()
          .from(seaTimeEntries)
          .where(
            and(
              eq(seaTimeEntries.userId, userId),
              eq(seaTimeEntries.verificationStatus, "ais_auto_unverified"),
              lt(seaTimeEntries.aisValidationScore, 60)
            )
          );

        if (aisDiscrepancies.length > 0) {
          await sendPushNotification(userId, {
            title: "AIS data mismatch detected",
            body: "AIS data doesn't match your logged service type. Review your sea time.",
            url: "/sea-time",
          });
          continue;
        }

        const unverified = await checkUnverifiedEntries(userId);
        if (unverified.length > 0) {
          await sendPushNotification(userId, {
            title: "Unverified sea time entries",
            body: "You have unverified sea time entries. Tap to review.",
            url: "/sea-time",
          });
        }

        await checkExpiringCertificates(userId);
      } catch (err) {
        console.error(`[Push Daily] Failed for user ${userId}:`, (err as Error).message);
      }
    }

    console.log(`[Push Daily] Daily notification check complete`);
  } catch (err) {
    console.error("[Push Daily] Daily notification check error:", err);
  }
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const MIN_UPTIME_MS = 60 * 1000;
let dailyIntervalHandle: ReturnType<typeof setInterval> | null = null;
let dailyTimeoutHandle: ReturnType<typeof setTimeout> | null = null;
let schedulerStarted = false;

export function startDailyNotificationScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  if (!pushEnabled) {
    console.log("[Push Daily] Push notifications disabled — skipping daily scheduler");
    return;
  }

  const now = new Date();
  const target = new Date(now);
  target.setUTCHours(18, 0, 0, 0);
  if (target <= now) {
    target.setUTCDate(target.getUTCDate() + 1);
  }
  const delay = Math.max(target.getTime() - now.getTime(), MIN_UPTIME_MS);

  console.log(`[Push Daily] Scheduled first run at 18:00 UTC (in ${Math.round(delay / 60000)}min)`);

  dailyTimeoutHandle = setTimeout(() => {
    runDailyNotificationCheck().catch((err) =>
      console.error("[Push Daily] Check error:", err)
    );

    dailyIntervalHandle = setInterval(() => {
      runDailyNotificationCheck().catch((err) =>
        console.error("[Push Daily] Check error:", err)
      );
    }, TWENTY_FOUR_HOURS_MS);
  }, delay);
}

export function stopDailyNotificationScheduler(): void {
  if (dailyTimeoutHandle) {
    clearTimeout(dailyTimeoutHandle);
    dailyTimeoutHandle = null;
  }
  if (dailyIntervalHandle) {
    clearInterval(dailyIntervalHandle);
    dailyIntervalHandle = null;
  }
  schedulerStarted = false;
  console.log("[Push Daily] Stopped daily notification scheduler");
}
