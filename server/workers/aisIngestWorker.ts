import { db } from "../db";
import { vessels, seaTimeEntries, aisTracks } from "@shared/schema";
import { isNotNull, eq, and, count, desc, lte, gte } from "drizzle-orm";
import { getHistoryProvider } from "../services/providers/providerFactory";
import { ingestVesselHistory, updateRecentTracks, getTrackCount, getTrackDateRange } from "../services/aisIngestion";
import { runVoyageDetection } from "../services/voyageDetection";

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const STALE_THRESHOLD_MS = 23 * 60 * 60 * 1000;
const INTER_VESSEL_DELAY_MS = 1500;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getTrackedVesselsWithIMO() {
  const result = await db
    .select({ id: vessels.id, imo: vessels.imo, name: vessels.name, aisIngestionStatus: vessels.aisIngestionStatus, lastAisUpdate: vessels.lastAisUpdate })
    .from(vessels)
    .where(isNotNull(vessels.imo));
  return result.filter((v) => v.imo && v.imo.length >= 7);
}

async function updateIngestionStatus(imo: string, status: string) {
  try {
    await db.update(vessels).set({ aisIngestionStatus: status }).where(eq(vessels.imo, imo));
  } catch (err) {
    console.error(`[AIS Worker] Failed to update ingestion status for IMO ${imo}:`, (err as Error).message);
  }
}

async function getStoredTrackCount(imo: string): Promise<number> {
  const result = await db.select({ total: count() }).from(aisTracks).where(eq(aisTracks.vesselImo, imo));
  return result[0]?.total ?? 0;
}

export async function hasBeenIngested(imo: string): Promise<boolean> {
  const result = await db
    .select({ aisIngestionStatus: vessels.aisIngestionStatus })
    .from(vessels)
    .where(eq(vessels.imo, imo))
    .limit(1);
  const status = result[0]?.aisIngestionStatus;
  return status === "complete" || status === "ingesting";
}

export async function triggerVesselIngestion(imo: string, force: boolean = false): Promise<{ skipped: boolean; reason?: string }> {
  if (!force) {
    const alreadyDone = await hasBeenIngested(imo);
    if (alreadyDone) {
      console.log(`[AIS Worker] Skipping ingestion for IMO ${imo} — already ingested (use force=true to override)`);
      return { skipped: true, reason: "already_ingested" };
    }
  }

  const provider = getHistoryProvider();

  try {
    await updateIngestionStatus(imo, "ingesting");
    console.log(`[AIS Worker] Starting history ingestion for IMO ${imo}${force ? " (forced)" : ""}`);

    await ingestVesselHistory(imo, provider);

    const trackCount = await getTrackCount(imo);
    const dateRange = await getTrackDateRange(imo);
    console.log(
      `[AIS Worker] Ingestion complete for IMO ${imo}: ${trackCount} tracks stored` +
      (dateRange.earliest ? ` | ${dateRange.earliest.toISOString().split("T")[0]} → ${dateRange.latest?.toISOString().split("T")[0]}` : "")
    );

    await updateIngestionStatus(imo, "complete");
    await db.update(vessels).set({ lastAisUpdate: new Date() }).where(eq(vessels.imo, imo));

    if (trackCount === 0) {
      const [vessel] = await db.select({ id: vessels.id }).from(vessels).where(eq(vessels.imo, imo));
      if (vessel) {
        await db
          .update(seaTimeEntries)
          .set({ validationStatus: "no_ais_data" })
          .where(
            and(
              eq(seaTimeEntries.vesselId, vessel.id),
              eq(seaTimeEntries.validationStatus, "pending")
            )
          );
        console.log(`[AIS Worker] No AIS data for IMO ${imo} — marked pending entries as no_ais_data`);
      }
    }

    const fiveYearsAgo = new Date();
    fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5);
    await runVoyageDetection(imo, fiveYearsAgo, new Date()).catch((err) =>
      console.error(`[AIS Worker] Voyage detection failed for IMO ${imo}:`, (err as Error).message)
    );

    return { skipped: false };
  } catch (err) {
    await updateIngestionStatus(imo, "failed");
    console.error(`[AIS Worker] History ingestion failed for IMO ${imo}:`, (err as Error).message);
    throw err;
  }
}

export async function triggerRecentRefresh(vesselId: number, userId?: number): Promise<{
  success: boolean;
  message: string;
  newTracksAdded?: number;
  lastAisUpdate?: string;
}> {
  const [vessel] = await db
    .select({ id: vessels.id, imo: vessels.imo, name: vessels.name, aisIngestionStatus: vessels.aisIngestionStatus, lastAisUpdate: vessels.lastAisUpdate })
    .from(vessels)
    .where(eq(vessels.id, vesselId));

  if (!vessel) return { success: false, message: "Vessel not found" };
  if (!vessel.imo) return { success: false, message: "Vessel has no IMO number" };
  if (vessel.aisIngestionStatus !== "complete") {
    return { success: false, message: "AIS history not yet ingested for this vessel — run full ingest first" };
  }

  // Calculate how far back to fetch — from the last sync date to today.
  // Adds a 1-day overlap buffer to avoid gaps. Minimum 2 days, maximum 60 days.
  const MIN_DAYS = 2;
  const MAX_DAYS = 60;
  let daysBack = MIN_DAYS;
  if (vessel.lastAisUpdate) {
    const msSinceSync = Date.now() - new Date(vessel.lastAisUpdate).getTime();
    const daysSinceSync = Math.ceil(msSinceSync / 86400000) + 1; // +1 day overlap
    daysBack = Math.min(MAX_DAYS, Math.max(MIN_DAYS, daysSinceSync));
  }

  const provider = getHistoryProvider();

  try {
    const countBefore = await getStoredTrackCount(vessel.imo);
    await updateRecentTracks(vessel.imo, provider, daysBack, true);
    const countAfter = await getStoredTrackCount(vessel.imo);
    const newTracksAdded = Math.max(0, countAfter - countBefore);

    const now = new Date();
    await db.update(vessels).set({ lastAisUpdate: now }).where(eq(vessels.id, vesselId));

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    await runVoyageDetection(vessel.imo, sevenDaysAgo, new Date()).catch((err) =>
      console.error(`[AIS Worker] Voyage detection failed for ${vessel.name}:`, (err as Error).message)
    );

    // Extend the most recent AIS-sourced entry for this vessel to today if
    // its endDate is within the last 14 days (i.e. the vessel is still active).
    const todayStr = now.toISOString().split("T")[0];
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 86400000);
    const fourteenDaysAgoStr = fourteenDaysAgo.toISOString().split("T")[0];

    const entryFilters = [
      eq(seaTimeEntries.vesselId, vesselId),
      eq(seaTimeEntries.entrySource, "ais_live"),
      gte(seaTimeEntries.endDate, fourteenDaysAgoStr),
      lte(seaTimeEntries.endDate, todayStr),
      ...(userId ? [eq(seaTimeEntries.userId, userId)] : []),
    ];

    const [latestEntry] = await db
      .select()
      .from(seaTimeEntries)
      .where(and(...entryFilters))
      .orderBy(desc(seaTimeEntries.endDate), desc(seaTimeEntries.id))
      .limit(1);

    if (latestEntry && latestEntry.endDate < todayStr) {
      const startMs = new Date(latestEntry.startDate).getTime();
      const endMs = new Date(todayStr).getTime();
      const newDays = Math.round((endMs - startMs) / 86400000) + 1;
      await db
        .update(seaTimeEntries)
        .set({ endDate: todayStr, days: newDays })
        .where(eq(seaTimeEntries.id, latestEntry.id));
      console.log(`[AIS Worker] Extended entry ${latestEntry.id} for ${vessel.name} from ${latestEntry.endDate} to ${todayStr} (${newDays} days)`);
    }

    const lastAisUpdate = now.toISOString();
    console.log(`[AIS Worker] Manual refresh complete for ${vessel.name} (IMO ${vessel.imo}): ${newTracksAdded} new points`);
    return { success: true, message: `Synced ${newTracksAdded} new track points for ${vessel.name}`, newTracksAdded, lastAisUpdate };
  } catch (err) {
    console.error(`[AIS Worker] Refresh failed for ${vessel.name}:`, (err as Error).message);
    return { success: false, message: (err as Error).message };
  }
}

async function periodicVoyageDetection(): Promise<void> {
  try {
    const trackedVessels = await getTrackedVesselsWithIMO();
    const ingested = trackedVessels.filter((v) => v.aisIngestionStatus === "complete");

    if (ingested.length === 0) return;

    console.log(`[AIS Worker] Running voyage detection for ${ingested.length} vessels with stored tracks`);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    for (const vessel of ingested) {
      try {
        await runVoyageDetection(vessel.imo!, sevenDaysAgo, new Date());
      } catch (err) {
        console.error(`[AIS Worker] Voyage detection failed for ${vessel.name}:`, (err as Error).message);
      }
    }

    console.log(`[AIS Worker] Periodic voyage detection complete`);
  } catch (err) {
    console.error("[AIS Worker] Periodic voyage detection error:", err);
  }
}

async function periodicRecentTrackUpdate(): Promise<void> {
  try {
    const trackedVessels = await getTrackedVesselsWithIMO();
    const complete = trackedVessels.filter((v) => v.aisIngestionStatus === "complete");

    if (complete.length === 0) return;

    const now = Date.now();
    const stale = complete.filter((v) => {
      if (!v.lastAisUpdate) return true;
      return now - new Date(v.lastAisUpdate).getTime() > STALE_THRESHOLD_MS;
    });

    if (stale.length === 0) {
      console.log("[AIS Worker] All vessels have recent AIS data — no refresh needed");
      return;
    }

    console.log(`[AIS Worker] Refreshing AIS tracks for ${stale.length} stale vessel(s) (threshold: 23h)`);
    const provider = getHistoryProvider();

    for (let i = 0; i < stale.length; i++) {
      const vessel = stale[i];
      try {
        const countBefore = await getStoredTrackCount(vessel.imo!);
        await updateRecentTracks(vessel.imo!, provider, 2, true);
        const countAfter = await getStoredTrackCount(vessel.imo!);
        const newTracks = Math.max(0, countAfter - countBefore);

        await db.update(vessels).set({ lastAisUpdate: new Date() }).where(eq(vessels.imo, vessel.imo!));

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        await runVoyageDetection(vessel.imo!, sevenDaysAgo, new Date()).catch((err) =>
          console.error(`[AIS Worker] Voyage detection failed for ${vessel.name}:`, (err as Error).message)
        );

        console.log(`[AIS Worker] Refreshed ${vessel.name} (IMO ${vessel.imo}): ${newTracks} new points`);
      } catch (err) {
        console.error(`[AIS Worker] Refresh failed for ${vessel.name}:`, (err as Error).message);
      }

      if (i < stale.length - 1) {
        await sleep(INTER_VESSEL_DELAY_MS);
      }
    }

    console.log("[AIS Worker] Periodic recent track update complete");
  } catch (err) {
    console.error("[AIS Worker] Periodic recent track update error:", err);
  }
}

let voyageIntervalHandle: ReturnType<typeof setInterval> | null = null;
let refreshIntervalHandle: ReturnType<typeof setInterval> | null = null;

export function startAISIngestWorker(): void {
  console.log("[AIS Worker] Starting background worker (voyage detection every 6h + AIS refresh every 24h, stale threshold 23h)");

  voyageIntervalHandle = setInterval(() => {
    periodicVoyageDetection().catch((err) =>
      console.error("[AIS Worker] Periodic voyage detection error:", err)
    );
  }, SIX_HOURS_MS);

  refreshIntervalHandle = setInterval(() => {
    periodicRecentTrackUpdate().catch((err) =>
      console.error("[AIS Worker] Periodic recent track update error:", err)
    );
  }, TWENTY_FOUR_HOURS_MS);

  setTimeout(() => {
    periodicRecentTrackUpdate().catch((err) =>
      console.error("[AIS Worker] Startup recent track update error:", err)
    );
  }, 30_000);
}

export function stopAISIngestWorker(): void {
  if (voyageIntervalHandle) {
    clearInterval(voyageIntervalHandle);
    voyageIntervalHandle = null;
  }
  if (refreshIntervalHandle) {
    clearInterval(refreshIntervalHandle);
    refreshIntervalHandle = null;
  }
  console.log("[AIS Worker] Stopped background worker");
}
