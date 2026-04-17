import type { AISProvider, AISTrackPoint, AISPosition, AISVesselDetails } from "./AISProvider";

const NAVAPI_API_KEY = process.env.NAVAPI_API_KEY;
const NAVAPI_BASE = "https://v1.navapi.pro";
const MAX_CHUNK_DAYS = 30;

function authHeaders(): Record<string, string> {
  return {
    "Authorization": `Bearer ${NAVAPI_API_KEY}`,
    "Content-Type": "application/json",
  };
}

function logNavAPICall(identifier: string, endpoint: string, dateRange?: { from: string; to: string }) {
  const now = new Date().toISOString();
  const range = dateRange ? `${dateRange.from} → ${dateRange.to}` : "live";
  const dayCount = dateRange
    ? Math.ceil((new Date(dateRange.to).getTime() - new Date(dateRange.from).getTime()) / 86400000)
    : 0;
  const creditsEstimate = dayCount > 0 ? `~${dayCount} credit(s)` : "1 credit";
  console.log(
    `[NavAPI] CALL | ${identifier} | Endpoint: ${endpoint} | Range: ${range} | ${creditsEstimate} | ${now}`
  );
}

function buildChunks(startDate: string, endDate: string): Array<{ from: string; to: string }> {
  const chunks: Array<{ from: string; to: string }> = [];
  let cursor = new Date(startDate + "T00:00:00Z");
  const end = new Date(endDate + "T23:59:59Z");

  while (cursor <= end) {
    const chunkEnd = new Date(cursor);
    chunkEnd.setUTCDate(chunkEnd.getUTCDate() + MAX_CHUNK_DAYS - 1);
    const actualEnd = chunkEnd > end ? end : chunkEnd;

    const toDate = new Date(Date.UTC(
      actualEnd.getUTCFullYear(),
      actualEnd.getUTCMonth(),
      actualEnd.getUTCDate(),
      23, 59, 0
    ));

    chunks.push({
      from: cursor.toISOString(),
      to: toDate.toISOString(),
    });

    cursor = new Date(actualEnd);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    cursor.setUTCHours(0, 0, 0, 0);
  }

  return chunks;
}

function resolveTimestamp(p: any): string | null {
  const raw =
    p.TimeStampUtc ?? p.TimestampUtc ?? p.Timestamp ?? p.timestamp ??
    p.TimeStamp ?? p.time_utc ?? p.lastPositionUtc ?? p.LastPositionUtc;
  if (raw == null) return null;
  if (typeof raw === "number") {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  const d = new Date(String(raw));
  return isNaN(d.getTime()) ? null : d.toISOString();
}

function normalizeTrackPoint(p: any): AISTrackPoint | null {
  const timestamp = resolveTimestamp(p);
  if (!timestamp) return null;
  return {
    latitude: p.Lat ?? p.lat ?? p.Latitude ?? p.latitude ?? 0,
    longitude: p.Lon ?? p.lon ?? p.Longitude ?? p.longitude ?? p.Lng ?? 0,
    speed: p.Sog ?? p.sog ?? p.Speed ?? p.speed ?? 0,
    course: p.Cog ?? p.cog ?? p.Course ?? p.course ?? 0,
    heading: p.Heading ?? p.heading ?? p.Hdg ?? undefined,
    timestamp,
    navStatus: p.NavStatus ?? p.NavigationalStatus ?? p.navStatus ?? p.nav_status ?? undefined,
  };
}

function normalizeVesselFromSearch(d: any): AISVesselDetails {
  return {
    imo: d.Imo ? String(d.Imo) : (d.imo ? String(d.imo) : ""),
    mmsi: d.Mmsi ? String(d.Mmsi) : (d.mmsi ? String(d.mmsi) : undefined),
    name: d.Name ?? d.name ?? d.ShipName ?? d.VesselName ?? "",
    flag: d.Flag ?? d.flag ?? d.CountryName ?? undefined,
    type: d.ShipType ?? d.Type ?? d.type ?? d.VesselType ?? undefined,
    grossTonnage: d.Gt ?? d.GrossTonnage ?? d.gt ?? d.gross_tonnage ?? undefined,
    length: d.Length ?? d.length ?? d.Loa ?? undefined,
    imageUrl: d.ImageUrl ?? d.Photo ?? d.image ?? undefined,
  };
}

function normalizeVesselFromPosition(d: any): AISVesselDetails {
  return {
    imo: d.Imo ? String(d.Imo) : (d.imo ? String(d.imo) : ""),
    mmsi: d.Mmsi ? String(d.Mmsi) : (d.mmsi ? String(d.mmsi) : undefined),
    name: d.Name ?? d.name ?? d.ShipName ?? "",
    flag: d.Flag ?? d.flag ?? d.CountryName ?? undefined,
    type: d.ShipType ?? d.Type ?? d.type ?? undefined,
    grossTonnage: d.Gt ?? d.GrossTonnage ?? d.gt ?? undefined,
    length: d.Length ?? d.length ?? d.Loa ?? undefined,
    imageUrl: d.ImageUrl ?? d.Photo ?? undefined,
  };
}

export class NavAPIAdapter implements AISProvider {
  async getVesselHistory(imo: string, startDate: string, endDate: string): Promise<AISTrackPoint[]> {
    if (!NAVAPI_API_KEY) {
      throw new Error("NAVAPI_API_KEY not configured");
    }

    const chunks = buildChunks(startDate, endDate);
    console.log(`[NavAPI][HISTORY] ${chunks.length} chunk(s) for IMO ${imo} (${startDate} → ${endDate})`);

    const allPoints: AISTrackPoint[] = [];

    for (const chunk of chunks) {
      logNavAPICall(`IMO: ${imo}`, "HistoricalTracks", chunk);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);

      try {
        const res = await fetch(`${NAVAPI_BASE}/aisp/svsl/HistoricalTracks`, {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            ImoNumber: imo,
            HistoryFrom: chunk.from,
            HistoryUntil: chunk.to,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          console.error(`[NavAPI][HISTORY] chunk ${chunk.from}→${chunk.to} failed HTTP ${res.status}: ${res.statusText}`);
          continue;
        }

        const json = await res.json() as any;
        const raw = Array.isArray(json) ? json
          : Array.isArray(json?.data) ? json.data
          : Array.isArray(json?.Data) ? json.Data
          : Array.isArray(json?.positions) ? json.positions
          : Array.isArray(json?.Positions) ? json.Positions
          : null;

        if (!raw) {
          console.warn(`[NavAPI][HISTORY] chunk ${chunk.from}→${chunk.to} unexpected shape:`, JSON.stringify(json).slice(0, 300));
          continue;
        }

        const rawPoints = raw.map(normalizeTrackPoint);
        const points = rawPoints.filter((p): p is AISTrackPoint => p !== null);
        const dropped = rawPoints.length - points.length;
        if (dropped > 0) {
          console.warn(`[NavAPI][HISTORY] chunk ${chunk.from}→${chunk.to} dropped ${dropped} point(s) with no valid timestamp`);
        }
        console.log(`[NavAPI][HISTORY] chunk ${chunk.from}→${chunk.to} returned ${points.length} rows`);
        allPoints.push(...points);
      } catch (e: any) {
        if (e.name === "AbortError") {
          console.error(`[NavAPI][HISTORY] chunk ${chunk.from}→${chunk.to} timed out`);
        } else {
          console.error(`[NavAPI][HISTORY] chunk ${chunk.from}→${chunk.to} error: ${e.message}`);
        }
      } finally {
        clearTimeout(timeout);
      }
    }

    allPoints.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    console.log(`[NavAPI][HISTORY] merged total ${allPoints.length} rows for IMO ${imo}`);

    return allPoints;
  }

  async getVesselPosition(imo: string): Promise<AISPosition | null> {
    if (!NAVAPI_API_KEY) return null;

    logNavAPICall(`IMO: ${imo}`, "LastPosition");

    const url = `${NAVAPI_BASE}/aisp/svsl/LastPosition?IMO=${encodeURIComponent(imo)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(url, {
        headers: authHeaders(),
        signal: controller.signal,
      });
      if (!res.ok) return null;

      const json = await res.json() as any;
      const d = json?.data ?? json?.Data ?? json;
      if (!d) return null;

      const ts = resolveTimestamp(d);
      if (!ts) return null;

      return {
        latitude: d.Lat ?? d.lat ?? d.Latitude ?? 0,
        longitude: d.Lon ?? d.lon ?? d.Longitude ?? 0,
        speed: d.Sog ?? d.sog ?? d.Speed ?? 0,
        course: d.Cog ?? d.cog ?? d.Course ?? 0,
        heading: d.Heading ?? d.heading ?? undefined,
        timestamp: ts,
        destination: d.Destination ?? d.destination ?? undefined,
        navStatus: d.NavStatus ?? d.NavigationalStatus ?? d.navStatus ?? undefined,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async getVesselDetails(imo: string): Promise<AISVesselDetails | null> {
    if (!NAVAPI_API_KEY) return null;

    logNavAPICall(`IMO: ${imo}`, "LastPosition(details)");

    const url = `${NAVAPI_BASE}/aisp/svsl/LastPosition?IMO=${encodeURIComponent(imo)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(url, {
        headers: authHeaders(),
        signal: controller.signal,
      });
      if (!res.ok) return null;

      const json = await res.json() as any;
      const d = json?.data ?? json?.Data ?? json;
      if (!d) return null;

      return normalizeVesselFromPosition(d);
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async searchVesselsByName(name: string): Promise<AISVesselDetails[]> {
    if (!NAVAPI_API_KEY) return [];

    console.log(`[NavAPI][SEARCH] query="${name}"`);
    logNavAPICall(`query: ${name}`, "ShipSearch");

    const url = `${NAVAPI_BASE}/aisp/autc/ShipSearch?Q=${encodeURIComponent(name)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const res = await fetch(url, {
        headers: authHeaders(),
        signal: controller.signal,
      });

      if (!res.ok) {
        console.warn(`[NavAPI][SEARCH] ShipSearch for "${name}" returned HTTP ${res.status}`);
        return [];
      }

      const json = await res.json() as any;
      const raw = Array.isArray(json) ? json
        : Array.isArray(json?.data) ? json.data
        : Array.isArray(json?.Data) ? json.Data
        : null;

      if (raw) {
        const results = raw
          .filter((d: any) => d.Name || d.name || d.ShipName)
          .slice(0, 20)
          .map((d: any) => normalizeVesselFromSearch(d));

        console.log(`[NavAPI][SEARCH] matches=${results.length} for "${name}"`);
        return results;
      }

      if (json && typeof json === "object" && !Array.isArray(json) && (json.Name || json.name)) {
        const result = normalizeVesselFromSearch(json);
        console.log(`[NavAPI][SEARCH] matches=1 for "${name}"`);
        return [result];
      }

      console.log(`[NavAPI][SEARCH] matches=0 for "${name}"`);
      return [];
    } catch (e: any) {
      if (e.name === "AbortError") {
        console.error(`[NavAPI][SEARCH] timeout for "${name}"`);
      } else {
        console.error(`[NavAPI][SEARCH] error for "${name}": ${e.message}`);
      }
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async findVesselByName(name: string): Promise<AISVesselDetails | null> {
    const results = await this.searchVesselsByName(name);
    if (results.length === 0) return null;
    console.log(`[NavAPI] findVesselByName matched "${name}" → IMO ${results[0].imo || "unknown"} (${results[0].name})`);
    return results[0];
  }

  async findVesselByMMSI(mmsi: string): Promise<AISVesselDetails | null> {
    if (!NAVAPI_API_KEY) return null;

    logNavAPICall(`MMSI: ${mmsi}`, "ShipSearch");

    const url = `${NAVAPI_BASE}/aisp/autc/ShipSearch?Q=${encodeURIComponent(mmsi)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(url, {
        headers: authHeaders(),
        signal: controller.signal,
      });
      if (!res.ok) {
        console.warn(`[NavAPI] ShipSearch by MMSI "${mmsi}" returned HTTP ${res.status}`);
        return null;
      }

      const json = await res.json() as any;
      const raw = Array.isArray(json) ? json
        : Array.isArray(json?.data) ? json.data
        : Array.isArray(json?.Data) ? json.Data
        : null;

      const d = raw ? raw[0] : (json && typeof json === "object" && !Array.isArray(json) ? json : null);
      if (!d) {
        console.log(`[NavAPI] No vessel match for MMSI "${mmsi}"`);
        return null;
      }

      const result = normalizeVesselFromSearch(d);
      console.log(`[NavAPI] ShipSearch matched MMSI "${mmsi}" → IMO ${result.imo || "unknown"} (${result.name})`);
      return result;
    } catch (e: any) {
      if (e.name === "AbortError") {
        console.error(`[NavAPI] Timeout on ShipSearch by MMSI "${mmsi}"`);
      } else {
        console.error(`[NavAPI] findVesselByMMSI error for "${mmsi}": ${e.message}`);
      }
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }
}
