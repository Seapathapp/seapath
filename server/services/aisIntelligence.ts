import { getStoredTracks, ingestTracks } from "./aisIngestion";
import { getActiveProvider } from "./providers/providerFactory";
import { isAISConfigured } from "./providers/providerFactory";

export { isAISConfigured };

export interface AISTrackPoint {
  latitude: number;
  longitude: number;
  speed: number;
  course: number;
  heading?: number;
  timestamp: string;
  navStatus?: string;
}

export interface AISPosition {
  latitude: number;
  longitude: number;
  speed: number;
  course: number;
  heading?: number;
  timestamp: string;
  destination?: string;
  navStatus?: string;
}

export interface AISVesselDetails {
  imo: string;
  mmsi?: string;
  name: string;
  flag?: string;
  type?: string;
  grossTonnage?: number;
  length?: number;
  imageUrl?: string;
}

export interface AISAnalysisResult {
  distanceNM: number;
  serviceType: string;
  confidence: number;
  yard: string | null;
  movementHours: number;
  avgSOG: number;
  trackPointCount: number;
}

export interface YardLocation {
  name: string;
  lat: number;
  lon: number;
  radiusNM: number;
}

const YARD_LOCATIONS: YardLocation[] = [
  { name: "Palma STP", lat: 39.558, lon: 2.622, radiusNM: 0.5 },
  { name: "La Ciotat Shipyard", lat: 43.173, lon: 5.608, radiusNM: 0.5 },
  { name: "Barcelona MB92", lat: 41.344, lon: 2.168, radiusNM: 0.5 },
  { name: "Genoa Amico & Co", lat: 44.404, lon: 8.926, radiusNM: 0.5 },
  { name: "Tuzla Shipyard Istanbul", lat: 40.825, lon: 29.295, radiusNM: 0.5 },
  { name: "Monaco Port Hercules", lat: 43.735, lon: 7.420, radiusNM: 0.3 },
  { name: "Antibes Port Vauban", lat: 43.581, lon: 7.128, radiusNM: 0.3 },
  { name: "Damen Vlissingen", lat: 51.443, lon: 3.571, radiusNM: 0.5 },
  { name: "Lurssen Bremen", lat: 53.099, lon: 8.785, radiusNM: 0.5 },
  { name: "Pendennis Falmouth", lat: 50.152, lon: -5.057, radiusNM: 0.4 },
];

export async function getVesselDetails(imo: string): Promise<AISVesselDetails | null> {
  try {
    const provider = getActiveProvider();
    const result = await provider.getVesselDetails(imo);
    if (!result) return null;
    return {
      imo: result.imo ? String(result.imo) : imo,
      mmsi: result.mmsi ? String(result.mmsi) : undefined,
      name: result.name || "",
      flag: result.flag || undefined,
      type: result.type || undefined,
      grossTonnage: result.grossTonnage || undefined,
      length: result.length || undefined,
      imageUrl: result.imageUrl || undefined,
    };
  } catch (e) {
    console.error("[AIS] getVesselDetails error:", (e as Error).message);
    return null;
  }
}

export async function getLivePosition(imo: string): Promise<AISPosition | null> {
  try {
    const provider = getActiveProvider();
    const result = await provider.getVesselPosition(imo);
    if (!result) return null;
    return {
      latitude: result.latitude || 0,
      longitude: result.longitude || 0,
      speed: result.speed || 0,
      course: result.course || 0,
      heading: result.heading || undefined,
      timestamp: result.timestamp || new Date().toISOString(),
      destination: result.destination || undefined,
      navStatus: result.navStatus || undefined,
    };
  } catch (e) {
    console.error("[AIS] getLivePosition error:", (e as Error).message);
    return null;
  }
}

export async function getHistory(imo: string, from: string, to: string): Promise<AISTrackPoint[]> {
  try {
    const stored = await getStoredTracks(imo, from, to);
    if (stored.length > 0) {
      console.log(`[AIS] Using ${stored.length} stored track points for IMO ${imo} (${from} to ${to})`);
      return stored;
    }
  } catch (e) {
    console.error("[AIS] DB track lookup failed, falling back to API:", (e as Error).message);
  }

  try {
    const provider = getActiveProvider();
    const apiTracks = await provider.getVesselHistory(imo, from, to);

    if (apiTracks.length > 0) {
      try {
        await ingestTracks(imo, apiTracks, "datalastic");
      } catch (e) {
        console.error("[AIS] Failed to store tracks after fetch:", (e as Error).message);
      }
    }

    return apiTracks;
  } catch (e) {
    console.error("[AIS] Provider history fetch failed:", (e as Error).message);
    return [];
  }
}

export { haversineNM } from "../utils/geo";
import { haversineNM } from "../utils/geo";

export function calculateTrackDistance(track: AISTrackPoint[]): number {
  let total = 0;
  for (let i = 1; i < track.length; i++) {
    total += haversineNM(
      track[i - 1].latitude,
      track[i - 1].longitude,
      track[i].latitude,
      track[i].longitude
    );
  }
  return parseFloat(total.toFixed(2));
}

export function classifyTrack(track: AISTrackPoint[]): { type: string; confidence: number } {
  if (track.length === 0) return { type: "onboard_service_day", confidence: 40 };

  let cruising = 0;
  let anchor = 0;
  let port = 0;

  for (const p of track) {
    if (p.speed > 5) cruising++;
    else if (p.speed < 0.5) anchor++;
    else port++;
  }

  if (cruising > anchor && cruising > port)
    return { type: "actual_sea_day", confidence: 95 };

  if (anchor > cruising && anchor > port)
    return { type: "anchor_day", confidence: 85 };

  if (port > cruising && port > anchor)
    return { type: "onboard_service_day", confidence: 75 };

  return { type: "standby_day", confidence: 70 };
}

export function detectYard(track: AISTrackPoint[]): { yard: string | null; isYard: boolean } {
  for (const point of track) {
    for (const yard of YARD_LOCATIONS) {
      const distance = haversineNM(
        point.latitude,
        point.longitude,
        yard.lat,
        yard.lon
      );
      if (distance <= yard.radiusNM) {
        return { yard: yard.name, isYard: true };
      }
    }
  }
  return { yard: null, isYard: false };
}

export function computeRawMovementMs(track: AISTrackPoint[]): number {
  if (track.length < 2) return 0;
  let movingMs = 0;
  for (let i = 1; i < track.length; i++) {
    const prev = track[i - 1];
    const curr = track[i];
    const avgSpeed = (prev.speed + curr.speed) / 2;
    if (avgSpeed > 3) {
      const t1 = new Date(prev.timestamp).getTime();
      const t2 = new Date(curr.timestamp).getTime();
      if (!isNaN(t1) && !isNaN(t2) && t2 > t1) {
        movingMs += t2 - t1;
      }
    }
  }
  return movingMs;
}

export function computeMovementHours(track: AISTrackPoint[]): number {
  return parseFloat((computeRawMovementMs(track) / (1000 * 60 * 60)).toFixed(1));
}

const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;

export function applyFourHourPromotion(
  serviceType: string,
  track: AISTrackPoint[],
  isYard: boolean,
  logLabel: string
): { serviceType: string; promoted: boolean } {
  if (isYard) return { serviceType, promoted: false };
  if (serviceType !== "anchor_day" && serviceType !== "onboard_service_day") {
    return { serviceType, promoted: false };
  }
  const rawMs = computeRawMovementMs(track);
  if (rawMs >= FOUR_HOURS_MS) {
    console.log(
      `[AIS][CLASSIFY] ${logLabel}: promoted to actual_sea_day via 4hr rule (movementHours=${(rawMs / 3600000).toFixed(2)})`
    );
    return { serviceType: "actual_sea_day", promoted: true };
  }
  return { serviceType, promoted: false };
}

export function computeAverageSOG(track: AISTrackPoint[]): number {
  if (track.length === 0) return 0;
  const sum = track.reduce((acc, p) => acc + p.speed, 0);
  return parseFloat((sum / track.length).toFixed(1));
}

export async function analyzeSeaPeriod(imo: string, from: string, to: string): Promise<AISAnalysisResult | null> {
  try {
    const track = await getHistory(imo, from, to);

    if (!track || track.length === 0) {
      return null;
    }

    const distanceNM = calculateTrackDistance(track);
    const service = classifyTrack(track);
    const yardCheck = detectYard(track);
    const movementHours = computeMovementHours(track);
    const avgSOG = computeAverageSOG(track);

    if (yardCheck.isYard) {
      service.type = "yard_day";
      service.confidence = 98;
    }

    return {
      distanceNM,
      serviceType: service.type,
      confidence: service.confidence,
      yard: yardCheck.yard,
      movementHours,
      avgSOG,
      trackPointCount: track.length,
    };
  } catch (e) {
    console.error("[AIS] analyzeSeaPeriod error:", (e as Error).message);
    return null;
  }
}

export function classifyFromNavStatus(navStatus: string | undefined, speed: number): { type: string; confidence: number } {
  if (speed > 5) {
    return { type: "actual_sea_day", confidence: 85 };
  }

  const status = (navStatus || "").toLowerCase().trim();

  if (status.includes("under way") || status.includes("underway")) {
    return speed > 3
      ? { type: "actual_sea_day", confidence: 80 }
      : { type: "onboard_service_day", confidence: 70 };
  }

  if (status.includes("moored")) {
    return { type: "onboard_service_day", confidence: 80 };
  }

  if (status.includes("anchor")) {
    return { type: "anchor_day", confidence: 80 };
  }

  if (status.includes("not under command") || status.includes("restricted")) {
    return { type: "standby_day", confidence: 70 };
  }

  if (status.includes("fishing")) {
    return { type: "actual_sea_day", confidence: 75 };
  }

  return { type: "onboard_service_day", confidence: 60 };
}

export function checkStandbyCap(entries: Array<{ serviceType: string; flagged?: boolean }>): typeof entries {
  let consecutive = 0;

  for (let i = 0; i < entries.length; i++) {
    if (entries[i].serviceType === "standby_day") {
      consecutive++;
      if (consecutive > 14) {
        entries[i].flagged = true;
      }
    } else {
      consecutive = 0;
    }
  }

  return entries;
}
