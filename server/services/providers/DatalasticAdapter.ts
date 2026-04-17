import type { AISProvider, AISTrackPoint, AISPosition, AISVesselDetails } from "./AISProvider";

function getApiKey(): string | undefined {
  return process.env.DATALASTIC_API_KEY;
}
const DATALASTIC_BASE = "https://api.datalastic.com/api/v0";
const MAX_CHUNK_DAYS = 30;

function normalizeTimestamp(value: any): string {
  if (!value) return new Date().toISOString();
  if (typeof value === "number") {
    const ms = value < 1e12 ? value * 1000 : value;
    return new Date(ms).toISOString();
  }
  return String(value);
}

function resolveHistoryTimestamp(p: any): string | null {
  const raw =
    p.last_position_UTC ?? p.last_position_epoch ??
    p.dt_position_utc ?? p.timestamp_utc ??
    p.timestamp ?? p.time_utc ?? p.epoch;
  if (raw == null) return null;
  if (typeof raw === "number") {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  const d = new Date(String(raw));
  return isNaN(d.getTime()) ? null : d.toISOString();
}

function logDatalasticCall(imo: string, endpoint: string, dateRange?: { from: string; to: string }) {
  const now = new Date().toISOString();
  const range = dateRange ? `${dateRange.from} → ${dateRange.to}` : "live";
  const dayCount = dateRange
    ? Math.ceil((new Date(dateRange.to).getTime() - new Date(dateRange.from).getTime()) / 86400000)
    : 0;
  const creditsEstimate = dayCount > 0 ? `~${dayCount} credit(s)` : "1 credit";
  console.log(
    `[Datalastic] CALL | IMO: ${imo} | Endpoint: ${endpoint} | Range: ${range} | ${creditsEstimate} | ${now}`
  );
}

function buildChunks(startDate: string, endDate: string): Array<{ from: string; to: string }> {
  const chunks: Array<{ from: string; to: string }> = [];
  let cursor = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T00:00:00Z");

  while (cursor <= end) {
    const chunkEnd = new Date(cursor);
    chunkEnd.setUTCDate(chunkEnd.getUTCDate() + MAX_CHUNK_DAYS - 1);
    const actualEnd = chunkEnd > end ? end : chunkEnd;

    chunks.push({
      from: cursor.toISOString().slice(0, 10),
      to: actualEnd.toISOString().slice(0, 10),
    });

    cursor = new Date(actualEnd);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return chunks;
}

function normalizeTrackPoint(p: any): AISTrackPoint | null {
  const timestamp = resolveHistoryTimestamp(p);
  if (!timestamp) return null;
  return {
    latitude: p.lat ?? p.latitude ?? 0,
    longitude: p.lon ?? p.longitude ?? p.lng ?? 0,
    speed: p.speed ?? p.sog ?? 0,
    course: p.course ?? p.cog ?? 0,
    heading: p.heading ?? undefined,
    timestamp,
    navStatus: p.navigational_status ?? p.nav_status ?? p.status ?? undefined,
  };
}

function normalizeVesselDetails(d: any, fallbackName?: string): AISVesselDetails {
  return {
    imo: d.imo ? String(d.imo) : "",
    mmsi: d.mmsi ? String(d.mmsi) : undefined,
    name: d.name ?? d.vessel_name ?? fallbackName ?? "",
    flag: d.flag ?? d.country_iso ?? undefined,
    type: d.type ?? d.vessel_type ?? undefined,
    grossTonnage: d.gross_tonnage ?? d.gt ?? undefined,
    length: d.length ?? d.length_overall ?? undefined,
    imageUrl: d.image ?? d.photo ?? d.image_url ?? undefined,
  };
}

export class DatalasticAdapter implements AISProvider {
  async getVesselHistory(imo: string, startDate: string, endDate: string): Promise<AISTrackPoint[]> {
    if (!getApiKey()) {
      throw new Error("DATALASTIC_API_KEY not configured");
    }

    const chunks = buildChunks(startDate, endDate);
    console.log(`[DATALASTIC][HISTORY] ${chunks.length} chunk(s) for IMO ${imo} (${startDate} → ${endDate})`);

    const allPoints: AISTrackPoint[] = [];

    for (const chunk of chunks) {
      console.log(`[DATALASTIC][HISTORY] requesting chunk ${chunk.from} → ${chunk.to}`);
      logDatalasticCall(imo, "vessel_history", chunk);

      const url = `${DATALASTIC_BASE}/vessel_history?api-key=${encodeURIComponent(getApiKey()!)}&imo=${encodeURIComponent(imo)}&from=${chunk.from}&to=${chunk.to}`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);

      try {
        const res = await fetch(url, { signal: controller.signal });

        if (!res.ok) {
          console.error(`[DATALASTIC][HISTORY] chunk ${chunk.from}→${chunk.to} failed HTTP ${res.status}: ${res.statusText}`);
          continue;
        }

        const json = await res.json() as any;
        const raw = json?.data ?? json;
        const pointsArr = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.positions)
          ? raw.positions
          : null;

        if (!pointsArr) {
          console.warn(`[DATALASTIC][HISTORY] chunk ${chunk.from}→${chunk.to} unexpected shape:`, JSON.stringify(json).slice(0, 200));
          continue;
        }

        const rawPoints = pointsArr.map(normalizeTrackPoint);
        const points = rawPoints.filter((p): p is AISTrackPoint => p !== null);
        const dropped = rawPoints.length - points.length;
        if (dropped > 0) {
          console.warn(`[DATALASTIC][HISTORY] chunk ${chunk.from}→${chunk.to} dropped ${dropped} point(s) with no valid timestamp`);
        }
        console.log(`[DATALASTIC][HISTORY] chunk ${chunk.from}→${chunk.to} returned ${points.length} rows`);
        allPoints.push(...points);
      } catch (e: any) {
        if (e.name === "AbortError") {
          console.error(`[DATALASTIC][HISTORY] chunk ${chunk.from}→${chunk.to} timed out`);
        } else {
          console.error(`[DATALASTIC][HISTORY] chunk ${chunk.from}→${chunk.to} error: ${e.message}`);
        }
      } finally {
        clearTimeout(timeout);
      }
    }

    allPoints.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    console.log(`[DATALASTIC][HISTORY] merged total ${allPoints.length} rows for IMO ${imo}`);

    return allPoints;
  }

  async getVesselPosition(imo: string): Promise<AISPosition | null> {
    if (!getApiKey()) return null;

    logDatalasticCall(imo, "vessel");

    const url = `${DATALASTIC_BASE}/vessel?api-key=${encodeURIComponent(getApiKey()!)}&imo=${encodeURIComponent(imo)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;

      const json = await res.json() as any;
      const d = json?.data ?? json;
      if (!d) return null;

      return {
        latitude: d.lat ?? d.latitude ?? 0,
        longitude: d.lon ?? d.longitude ?? 0,
        speed: d.speed ?? d.sog ?? 0,
        course: d.course ?? d.cog ?? 0,
        heading: d.heading ?? undefined,
        timestamp: normalizeTimestamp(d.timestamp ?? d.last_position_epoch),
        destination: d.destination ?? undefined,
        navStatus: d.navigational_status ?? d.nav_status ?? undefined,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async getVesselDetails(imo: string): Promise<AISVesselDetails | null> {
    if (!getApiKey()) return null;

    logDatalasticCall(imo, "vessel_find");

    const url = `${DATALASTIC_BASE}/vessel_find?api-key=${encodeURIComponent(getApiKey()!)}&imo=${encodeURIComponent(imo)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;

      const json = await res.json() as any;
      const d = json?.data ?? json;
      if (!d) return null;

      return {
        imo: d.imo ? String(d.imo) : imo,
        mmsi: d.mmsi ? String(d.mmsi) : undefined,
        name: d.name ?? d.vessel_name ?? "",
        flag: d.flag ?? d.country_iso ?? undefined,
        type: d.type ?? d.vessel_type ?? undefined,
        grossTonnage: d.gross_tonnage ?? d.gt ?? undefined,
        length: d.length ?? d.length_overall ?? undefined,
        imageUrl: d.image ?? d.photo ?? d.image_url ?? undefined,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async searchVesselsByName(name: string): Promise<AISVesselDetails[]> {
    if (!getApiKey()) return [];

    console.log(`[DATALASTIC][SEARCH] query="${name}"`);
    logDatalasticCall(`name:${name}`, "vessel_find(fuzzy)");

    const url = `${DATALASTIC_BASE}/vessel_find?api-key=${encodeURIComponent(getApiKey()!)}&name=${encodeURIComponent(name)}&fuzzy=1`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        console.warn(`[DATALASTIC][SEARCH] vessel_find(fuzzy) for "${name}" returned HTTP ${res.status}`);
        return [];
      }

      const json = await res.json() as any;
      const raw = json?.data ?? json;

      if (Array.isArray(raw)) {
        const results = raw
          .filter((d: any) => d.name || d.vessel_name)
          .slice(0, 20)
          .map((d: any) => normalizeVesselDetails(d, name));

        console.log(`[DATALASTIC][SEARCH] matches=${results.length} for "${name}"`);
        return results;
      }

      if (raw && typeof raw === "object" && (raw.name || raw.vessel_name)) {
        const result = normalizeVesselDetails(raw, name);
        console.log(`[DATALASTIC][SEARCH] matches=1 for "${name}"`);
        return [result];
      }

      console.log(`[DATALASTIC][SEARCH] matches=0 for "${name}"`);
      return [];
    } catch (e: any) {
      if (e.name === "AbortError") {
        console.error(`[DATALASTIC][SEARCH] timeout for "${name}"`);
      } else {
        console.error(`[DATALASTIC][SEARCH] error for "${name}": ${e.message}`);
      }
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async findVesselByName(name: string): Promise<AISVesselDetails | null> {
    if (!getApiKey()) return null;

    logDatalasticCall(`name:${name}`, "vessel_find");

    const url = `${DATALASTIC_BASE}/vessel_find?api-key=${encodeURIComponent(getApiKey()!)}&name=${encodeURIComponent(name)}&fuzzy=1`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        console.warn(`[Datalastic] vessel_find by name "${name}" returned HTTP ${res.status}`);
        return null;
      }

      const json = await res.json() as any;
      const raw = json?.data ?? json;
      const d = Array.isArray(raw) ? raw[0] : raw;
      if (!d) {
        console.log(`[Datalastic] No vessel match for name "${name}"`);
        return null;
      }

      const imo = d.imo ? String(d.imo) : "";
      if (!imo) {
        console.warn(`[Datalastic] vessel_find matched "${name}" but response had no IMO`);
      }

      console.log(`[Datalastic] vessel_find matched "${name}" → IMO ${imo || "unknown"} (${d.name ?? d.vessel_name ?? "unknown"})`);

      return normalizeVesselDetails(d, name);
    } catch (e: any) {
      if (e.name === "AbortError") {
        console.error(`[Datalastic] Timeout on vessel_find by name "${name}"`);
      } else {
        console.error(`[Datalastic] findVesselByName error for "${name}":`, e.message);
      }
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async findVesselByMMSI(mmsi: string): Promise<AISVesselDetails | null> {
    if (!getApiKey()) return null;

    logDatalasticCall(`mmsi:${mmsi}`, "vessel_find");

    const url = `${DATALASTIC_BASE}/vessel_find?api-key=${encodeURIComponent(getApiKey()!)}&mmsi=${encodeURIComponent(mmsi)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        console.warn(`[Datalastic] vessel_find by MMSI "${mmsi}" returned HTTP ${res.status}`);
        return null;
      }

      const json = await res.json() as any;
      const d = json?.data ?? json;
      if (!d) return null;

      const imo = d.imo ? String(d.imo) : undefined;
      if (!imo) {
        console.warn(`[Datalastic] vessel_find matched MMSI "${mmsi}" but response had no IMO`);
      }

      console.log(`[Datalastic] vessel_find matched MMSI "${mmsi}" → IMO ${imo ?? "unknown"} (${d.name ?? d.vessel_name ?? "unknown"})`);

      return {
        imo: imo ?? "",
        mmsi,
        name: d.name ?? d.vessel_name ?? "",
        flag: d.flag ?? d.country_iso ?? undefined,
        type: d.type ?? d.vessel_type ?? undefined,
        grossTonnage: d.gross_tonnage ?? d.gt ?? undefined,
        length: d.length ?? d.length_overall ?? undefined,
        imageUrl: d.image ?? d.photo ?? d.image_url ?? undefined,
      };
    } catch (e: any) {
      if (e.name === "AbortError") {
        console.error(`[Datalastic] Timeout on vessel_find by MMSI "${mmsi}"`);
      } else {
        console.error(`[Datalastic] findVesselByMMSI error for "${mmsi}":`, e.message);
      }
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }
}
