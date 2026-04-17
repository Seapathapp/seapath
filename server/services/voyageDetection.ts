import { db } from "../db";
import { voyages } from "@shared/schema";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { haversineNM } from "../utils/geo";
import { findNearestPort } from "../data/ports";
import { getStoredTracks } from "./aisIngestion";
import type { AISTrackPoint } from "./aisIntelligence";

const UNDERWAY_SPEED_KTS = 4;
const STOPPED_SPEED_KTS = 1;
const UNDERWAY_MIN_DURATION_MS = 15 * 60 * 1000;
const STOPPED_MIN_DURATION_MS = 60 * 60 * 1000;

export interface DetectedVoyage {
  vesselImo: string;
  departureTime: Date;
  arrivalTime: Date;
  departurePort: string | null;
  arrivalPort: string | null;
  distanceNm: number;
  avgSpeed: number;
  durationHours: number;
  departureLat: number;
  departureLon: number;
  arrivalLat: number;
  arrivalLon: number;
}

type VesselState = "stopped" | "underway" | "unknown";

interface StateSegment {
  state: VesselState;
  startTime: Date;
  endTime: Date;
  startIdx: number;
  endIdx: number;
  startLat: number;
  startLon: number;
  endLat: number;
  endLon: number;
}

function classifyPointState(speed: number | null): VesselState {
  if (speed === null || speed === undefined) return "unknown";
  if (speed > UNDERWAY_SPEED_KTS) return "underway";
  if (speed < STOPPED_SPEED_KTS) return "stopped";
  return "unknown";
}

function buildStateSegments(tracks: AISTrackPoint[]): StateSegment[] {
  if (tracks.length === 0) return [];

  const segments: StateSegment[] = [];
  let currentState = classifyPointState(tracks[0].speed);
  let segStart = 0;

  for (let i = 1; i < tracks.length; i++) {
    const pointState = classifyPointState(tracks[i].speed);

    if (pointState !== "unknown" && pointState !== currentState) {
      const startTime = new Date(tracks[segStart].timestamp);
      const endTime = new Date(tracks[i - 1].timestamp);

      segments.push({
        state: currentState,
        startTime,
        endTime,
        startIdx: segStart,
        endIdx: i - 1,
        startLat: tracks[segStart].latitude,
        startLon: tracks[segStart].longitude,
        endLat: tracks[i - 1].latitude,
        endLon: tracks[i - 1].longitude,
      });

      currentState = pointState;
      segStart = i;
    }
  }

  const last = tracks.length - 1;
  segments.push({
    state: currentState,
    startTime: new Date(tracks[segStart].timestamp),
    endTime: new Date(tracks[last].timestamp),
    startIdx: segStart,
    endIdx: last,
    startLat: tracks[segStart].latitude,
    startLon: tracks[segStart].longitude,
    endLat: tracks[last].latitude,
    endLon: tracks[last].longitude,
  });

  return segments;
}

function calculateSegmentDistance(tracks: AISTrackPoint[], startIdx: number, endIdx: number): number {
  let total = 0;
  for (let i = startIdx + 1; i <= endIdx; i++) {
    total += haversineNM(
      tracks[i - 1].latitude,
      tracks[i - 1].longitude,
      tracks[i].latitude,
      tracks[i].longitude
    );
  }
  return Math.round(total * 100) / 100;
}

export function detectVoyages(imo: string, tracks: AISTrackPoint[]): DetectedVoyage[] {
  if (tracks.length < 2) return [];

  const sorted = [...tracks].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const segments = buildStateSegments(sorted);
  const detected: DetectedVoyage[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];

    if (seg.state !== "underway") continue;

    const underwayDuration = seg.endTime.getTime() - seg.startTime.getTime();
    if (underwayDuration < UNDERWAY_MIN_DURATION_MS) continue;

    let prevStopped: StateSegment | null = null;
    for (let j = i - 1; j >= 0; j--) {
      if (segments[j].state === "stopped") {
        const stoppedDuration = segments[j].endTime.getTime() - segments[j].startTime.getTime();
        if (stoppedDuration >= STOPPED_MIN_DURATION_MS) {
          prevStopped = segments[j];
          break;
        }
      }
    }

    let nextStopped: StateSegment | null = null;
    for (let j = i + 1; j < segments.length; j++) {
      if (segments[j].state === "stopped") {
        const stoppedDuration = segments[j].endTime.getTime() - segments[j].startTime.getTime();
        if (stoppedDuration >= STOPPED_MIN_DURATION_MS) {
          nextStopped = segments[j];
          break;
        }
      }
    }

    if (!nextStopped) continue;

    const depLat = prevStopped ? prevStopped.endLat : seg.startLat;
    const depLon = prevStopped ? prevStopped.endLon : seg.startLon;
    const arrLat = nextStopped.startLat;
    const arrLon = nextStopped.startLon;

    const departureTime = seg.startTime;
    const arrivalTime = nextStopped.startTime;
    const durationMs = arrivalTime.getTime() - departureTime.getTime();
    const durationHours = Math.round((durationMs / (1000 * 60 * 60)) * 100) / 100;

    if (durationHours < 0.25) continue;

    const distanceNm = calculateSegmentDistance(sorted, seg.startIdx, seg.endIdx);

    if (distanceNm < 1) continue;

    const avgSpeed = durationHours > 0 ? Math.round((distanceNm / durationHours) * 100) / 100 : 0;

    const depPort = findNearestPort(depLat, depLon);
    const arrPort = findNearestPort(arrLat, arrLon);

    detected.push({
      vesselImo: imo,
      departureTime,
      arrivalTime,
      departurePort: depPort ? `${depPort.name}, ${depPort.country}` : null,
      arrivalPort: arrPort ? `${arrPort.name}, ${arrPort.country}` : null,
      distanceNm,
      avgSpeed,
      durationHours,
      departureLat: depLat,
      departureLon: depLon,
      arrivalLat: arrLat,
      arrivalLon: arrLon,
    });
  }

  return mergeConsecutiveVoyages(detected);
}

function mergeConsecutiveVoyages(voyageList: DetectedVoyage[]): DetectedVoyage[] {
  if (voyageList.length <= 1) return voyageList;

  const merged: DetectedVoyage[] = [voyageList[0]];

  for (let i = 1; i < voyageList.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = voyageList[i];

    const gapMs = curr.departureTime.getTime() - prev.arrivalTime.getTime();
    const gapHours = gapMs / (1000 * 60 * 60);

    const sameLocation = haversineNM(
      prev.arrivalLat, prev.arrivalLon,
      curr.departureLat, curr.departureLon
    ) < 0.5;

    if (sameLocation && gapHours < 2) {
      prev.arrivalTime = curr.arrivalTime;
      prev.arrivalPort = curr.arrivalPort;
      prev.arrivalLat = curr.arrivalLat;
      prev.arrivalLon = curr.arrivalLon;
      prev.distanceNm = Math.round((prev.distanceNm + curr.distanceNm) * 100) / 100;
      const totalHours = (prev.arrivalTime.getTime() - prev.departureTime.getTime()) / (1000 * 60 * 60);
      prev.durationHours = Math.round(totalHours * 100) / 100;
      prev.avgSpeed = totalHours > 0 ? Math.round((prev.distanceNm / totalHours) * 100) / 100 : 0;
    } else {
      merged.push(curr);
    }
  }

  return merged;
}

export async function runVoyageDetection(
  imo: string,
  startDate: Date,
  endDate: Date
): Promise<DetectedVoyage[]> {
  const startStr = startDate instanceof Date ? startDate.toISOString().split("T")[0] : String(startDate);
  const endStr = endDate instanceof Date ? endDate.toISOString().split("T")[0] : String(endDate);
  const tracks = await getStoredTracks(imo, startStr, endStr);
  if (!tracks || tracks.length === 0) {
    console.log(`[Voyage Detection] No tracks for IMO ${imo} in range`);
    return [];
  }

  const trackPoints: AISTrackPoint[] = tracks.map((t) => ({
    timestamp: t.timestamp,
    latitude: t.latitude,
    longitude: t.longitude,
    speed: t.speed ?? 0,
    course: t.course ?? 0,
    heading: t.heading ?? undefined,
    navStatus: t.navStatus ?? undefined,
  }));

  const detected = detectVoyages(imo, trackPoints);

  if (detected.length > 0) {
    await saveVoyages(detected);
    console.log(`[Voyage Detection] Detected and saved ${detected.length} voyages for IMO ${imo}`);
  }

  return detected;
}

async function saveVoyages(detectedVoyages: DetectedVoyage[]): Promise<number> {
  let saved = 0;

  for (const v of detectedVoyages) {
    const existing = await db
      .select({ id: voyages.id })
      .from(voyages)
      .where(
        and(
          eq(voyages.vesselImo, v.vesselImo),
          eq(voyages.departureTime, v.departureTime),
          eq(voyages.arrivalTime, v.arrivalTime)
        )
      )
      .limit(1);

    if (existing.length > 0) continue;

    await db.insert(voyages).values({
      vesselImo: v.vesselImo,
      departureTime: v.departureTime,
      arrivalTime: v.arrivalTime,
      departurePort: v.departurePort,
      arrivalPort: v.arrivalPort,
      distanceNm: v.distanceNm,
      avgSpeed: v.avgSpeed,
      durationHours: v.durationHours,
    });
    saved++;
  }

  return saved;
}

export async function getVoyages(
  imo: string,
  startDate?: Date,
  endDate?: Date
): Promise<typeof voyages.$inferSelect[]> {
  const conditions = [eq(voyages.vesselImo, imo)];

  if (startDate) {
    conditions.push(gte(voyages.departureTime, startDate));
  }
  if (endDate) {
    conditions.push(lte(voyages.arrivalTime, endDate));
  }

  return db
    .select()
    .from(voyages)
    .where(and(...conditions))
    .orderBy(desc(voyages.departureTime));
}
