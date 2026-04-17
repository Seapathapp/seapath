import { db } from "../db";
import { aisTracks } from "@shared/schema";
import { eq, and, gte, lte, desc, count } from "drizzle-orm";
import { getCached, setCached, TTL } from "../cache/trackCache";
import type { AISTrackPoint } from "./aisIntelligence";
import { haversineNM } from "../utils/geo";

const COMPRESSION_INTERVAL_MS = 10 * 60 * 1000;
const MAX_SPEED_KNOTS = 40;

export async function getStoredTracks(
  imo: string,
  startDate: string,
  endDate: string
): Promise<AISTrackPoint[]> {
  const cacheKey = `stored_tracks_${imo}_${startDate}_${endDate}`;
  const cached = getCached<AISTrackPoint[]>(cacheKey);
  if (cached) return cached;

  const start = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T23:59:59Z");

  const rows = await db
    .select()
    .from(aisTracks)
    .where(
      and(
        eq(aisTracks.vesselImo, imo),
        gte(aisTracks.timestamp, start),
        lte(aisTracks.timestamp, end)
      )
    )
    .orderBy(aisTracks.timestamp);

  const points: AISTrackPoint[] = rows.map((r) => ({
    latitude: r.latitude,
    longitude: r.longitude,
    speed: r.speed ?? 0,
    course: r.course ?? 0,
    heading: r.heading ?? undefined,
    timestamp: r.timestamp.toISOString(),
    navStatus: r.navStatus ?? undefined,
  }));

  if (points.length > 0) {
    setCached(cacheKey, points, TTL.DAILY_TRACK_QUERIES);
  }

  return points;
}

export async function hasStoredTracks(
  imo: string,
  startDate: string,
  endDate: string
): Promise<boolean> {
  const start = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T23:59:59Z");

  const result = await db
    .select({ total: count() })
    .from(aisTracks)
    .where(
      and(
        eq(aisTracks.vesselImo, imo),
        gte(aisTracks.timestamp, start),
        lte(aisTracks.timestamp, end)
      )
    );

  return (result[0]?.total ?? 0) > 0;
}

function compressTrackPoints(points: AISTrackPoint[]): AISTrackPoint[] {
  if (points.length <= 1) return points;

  const sorted = [...points].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const compressed: AISTrackPoint[] = [sorted[0]];
  let lastTs = new Date(sorted[0].timestamp).getTime();

  for (let i = 1; i < sorted.length; i++) {
    const ts = new Date(sorted[i].timestamp).getTime();
    if (ts - lastTs >= COMPRESSION_INTERVAL_MS) {
      compressed.push(sorted[i]);
      lastTs = ts;
    }
  }

  return compressed;
}

function filterSpikes(points: AISTrackPoint[]): AISTrackPoint[] {
  return points.filter((p) => p.speed <= MAX_SPEED_KNOTS);
}

export async function ingestTracks(
  imo: string,
  tracks: AISTrackPoint[],
  source: string = "datalastic"
): Promise<number> {
  if (tracks.length === 0) return 0;

  const validTimestamp = tracks.filter((p) => {
    const d = new Date(p.timestamp);
    if (isNaN(d.getTime())) {
      console.warn(`[AIS Ingestion] dropped point with invalid timestamp: ${p.timestamp}`);
      return false;
    }
    return true;
  });

  const filtered = filterSpikes(validTimestamp);
  const compressed = compressTrackPoints(filtered);

  if (compressed.length === 0) return 0;

  const batchSize = 500;
  let inserted = 0;

  for (let i = 0; i < compressed.length; i += batchSize) {
    const batch = compressed.slice(i, i + batchSize);
    const values = batch.map((p) => ({
      vesselImo: imo,
      timestamp: new Date(p.timestamp),
      latitude: p.latitude,
      longitude: p.longitude,
      speed: p.speed,
      course: p.course,
      heading: p.heading ?? null,
      navStatus: null as string | null,
      source,
    }));

    await db.insert(aisTracks).values(values).onConflictDoNothing();
    inserted += batch.length;
  }

  console.log(
    `[AIS Ingestion] Stored ${inserted} track points for IMO ${imo} (source: ${source}, raw: ${tracks.length}, compressed: ${compressed.length})`
  );

  return inserted;
}

export async function fetchAndIngest(
  imo: string,
  startDate: string,
  endDate: string,
  provider: { getVesselHistory: (imo: string, start: string, end: string) => Promise<AISTrackPoint[]> },
  force: boolean = false
): Promise<number> {
  if (!force) {
    const alreadyHas = await hasStoredTracks(imo, startDate, endDate);
    if (alreadyHas) {
      console.log(`[AIS Ingestion] Tracks already exist for IMO ${imo} (${startDate} to ${endDate}), skipping`);
      return 0;
    }
  }

  try {
    const tracks = await provider.getVesselHistory(imo, startDate, endDate);
    if (tracks.length === 0) {
      console.log(`[AIS Ingestion] No tracks returned for IMO ${imo} (${startDate} to ${endDate})`);
      return 0;
    }
    return await ingestTracks(imo, tracks, "datalastic");
  } catch (e) {
    console.error(`[AIS Ingestion] Failed to fetch tracks for IMO ${imo}:`, (e as Error).message);
    return 0;
  }
}

export async function ingestVesselHistory(
  imo: string,
  provider: { getVesselHistory: (imo: string, start: string, end: string) => Promise<AISTrackPoint[]> },
  yearsBack: number = 5
): Promise<number> {
  const now = new Date();
  let totalIngested = 0;

  for (let y = 0; y < yearsBack; y++) {
    for (let m = 0; m < 12; m++) {
      const monthStart = new Date(Date.UTC(now.getFullYear() - y, now.getMonth() - m, 1));
      const monthEnd = new Date(Date.UTC(monthStart.getFullYear(), monthStart.getMonth() + 1, 0));

      if (monthEnd > now) continue;

      const startStr = monthStart.toISOString().split("T")[0];
      const endStr = monthEnd.toISOString().split("T")[0];

      const count = await fetchAndIngest(imo, startStr, endStr, provider);
      totalIngested += count;
    }
  }

  console.log(`[AIS Ingestion] Total ingested for IMO ${imo}: ${totalIngested} points over ${yearsBack} years`);
  return totalIngested;
}

export async function updateRecentTracks(
  imo: string,
  provider: { getVesselHistory: (imo: string, start: string, end: string) => Promise<AISTrackPoint[]> },
  daysBack: number = 7,
  force: boolean = false
): Promise<number> {
  const now = new Date();
  const start = new Date(now.getTime() - daysBack * 86400000);
  const startStr = start.toISOString().split("T")[0];
  const endStr = now.toISOString().split("T")[0];

  return fetchAndIngest(imo, startStr, endStr, provider, force);
}

export async function getTrackCount(imo: string): Promise<number> {
  const result = await db
    .select({ total: count() })
    .from(aisTracks)
    .where(eq(aisTracks.vesselImo, imo));
  return result[0]?.total ?? 0;
}

export async function getTrackDateRange(
  imo: string
): Promise<{ earliest: Date | null; latest: Date | null }> {
  const earliest = await db
    .select({ ts: aisTracks.timestamp })
    .from(aisTracks)
    .where(eq(aisTracks.vesselImo, imo))
    .orderBy(aisTracks.timestamp)
    .limit(1);

  const latest = await db
    .select({ ts: aisTracks.timestamp })
    .from(aisTracks)
    .where(eq(aisTracks.vesselImo, imo))
    .orderBy(desc(aisTracks.timestamp))
    .limit(1);

  return {
    earliest: earliest[0]?.ts ?? null,
    latest: latest[0]?.ts ?? null,
  };
}
