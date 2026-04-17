import type { AISProvider, AISTrackPoint, AISPosition, AISVesselDetails } from "./AISProvider";

interface RouteWaypoint {
  lat: number;
  lon: number;
  name: string;
}

const MEDITERRANEAN_ROUTES: RouteWaypoint[][] = [
  [
    { lat: 36.140, lon: -5.353, name: "Gibraltar" },
    { lat: 36.720, lon: -4.420, name: "Malaga" },
    { lat: 37.800, lon: -0.800, name: "Cartagena" },
    { lat: 38.900, lon: 1.440, name: "Ibiza" },
    { lat: 39.570, lon: 2.650, name: "Palma de Mallorca" },
  ],
  [
    { lat: 43.580, lon: 7.128, name: "Antibes" },
    { lat: 43.735, lon: 7.420, name: "Monaco" },
    { lat: 43.880, lon: 7.770, name: "San Remo" },
    { lat: 44.310, lon: 8.480, name: "Savona" },
    { lat: 44.404, lon: 8.926, name: "Genoa" },
  ],
  [
    { lat: 43.695, lon: 7.265, name: "Nice" },
    { lat: 43.330, lon: 6.640, name: "Saint-Tropez" },
    { lat: 43.120, lon: 5.930, name: "Toulon" },
    { lat: 43.296, lon: 5.370, name: "Marseille" },
    { lat: 43.173, lon: 5.608, name: "La Ciotat" },
  ],
];

const NAV_STATUSES = [
  "Under way using engine",
  "At anchor",
  "Moored",
  "Under way using engine",
  "Under way sailing",
];

function interpolate(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function generateTrackBetweenWaypoints(
  wp1: RouteWaypoint,
  wp2: RouteWaypoint,
  startTime: number,
  intervalMs: number,
  avgSpeed: number
): AISTrackPoint[] {
  const dLat = wp2.lat - wp1.lat;
  const dLon = wp2.lon - wp1.lon;
  const distDeg = Math.sqrt(dLat * dLat + dLon * dLon);
  const distNM = distDeg * 60;
  const durationHours = distNM / avgSpeed;
  const durationMs = durationHours * 3600000;
  const numPoints = Math.max(1, Math.floor(durationMs / intervalMs));

  const points: AISTrackPoint[] = [];
  for (let i = 0; i <= numPoints; i++) {
    const t = i / numPoints;
    const lat = interpolate(wp1.lat, wp2.lat, t) + (Math.random() - 0.5) * 0.002;
    const lon = interpolate(wp1.lon, wp2.lon, t) + (Math.random() - 0.5) * 0.002;
    const speedVariation = avgSpeed + (Math.random() - 0.5) * 3;
    const speed = Math.max(0.5, speedVariation);
    const course = (Math.atan2(dLon, dLat) * 180 / Math.PI + 360) % 360;

    points.push({
      latitude: parseFloat(lat.toFixed(6)),
      longitude: parseFloat(lon.toFixed(6)),
      speed: parseFloat(speed.toFixed(1)),
      course: parseFloat((course + (Math.random() - 0.5) * 5).toFixed(1)),
      heading: parseFloat((course + (Math.random() - 0.5) * 3).toFixed(1)),
      timestamp: new Date(startTime + i * intervalMs).toISOString(),
      navStatus: "Under way using engine",
    });
  }
  return points;
}

function generateAnchorPoints(
  lat: number,
  lon: number,
  startTime: number,
  durationMs: number,
  intervalMs: number
): AISTrackPoint[] {
  const numPoints = Math.floor(durationMs / intervalMs);
  const points: AISTrackPoint[] = [];
  for (let i = 0; i < numPoints; i++) {
    points.push({
      latitude: parseFloat((lat + (Math.random() - 0.5) * 0.0005).toFixed(6)),
      longitude: parseFloat((lon + (Math.random() - 0.5) * 0.0005).toFixed(6)),
      speed: parseFloat((Math.random() * 0.3).toFixed(1)),
      course: parseFloat((Math.random() * 360).toFixed(1)),
      heading: parseFloat((Math.random() * 360).toFixed(1)),
      timestamp: new Date(startTime + i * intervalMs).toISOString(),
      navStatus: "At anchor",
    });
  }
  return points;
}

function generateMooredPoints(
  lat: number,
  lon: number,
  startTime: number,
  durationMs: number,
  intervalMs: number
): AISTrackPoint[] {
  const numPoints = Math.floor(durationMs / intervalMs);
  const points: AISTrackPoint[] = [];
  for (let i = 0; i < numPoints; i++) {
    points.push({
      latitude: parseFloat((lat + (Math.random() - 0.5) * 0.0001).toFixed(6)),
      longitude: parseFloat((lon + (Math.random() - 0.5) * 0.0001).toFixed(6)),
      speed: 0,
      course: 0,
      timestamp: new Date(startTime + i * intervalMs).toISOString(),
      navStatus: "Moored",
    });
  }
  return points;
}

export class MockAdapter implements AISProvider {
  async getVesselHistory(imo: string, startDate: string, endDate: string): Promise<AISTrackPoint[]> {
    const startMs = new Date(startDate + "T00:00:00Z").getTime();
    const endMs = new Date(endDate + "T23:59:59Z").getTime();
    const totalDays = Math.ceil((endMs - startMs) / 86400000);
    const intervalMs = 10 * 60 * 1000;

    const imoNum = parseInt(imo.replace(/\D/g, ""), 10) || 0;
    const routeIndex = imoNum % MEDITERRANEAN_ROUTES.length;
    const route = MEDITERRANEAN_ROUTES[routeIndex];

    const allPoints: AISTrackPoint[] = [];
    let currentTime = startMs;
    let waypointIndex = 0;

    while (currentTime < endMs) {
      const dayOfCycle = Math.floor((currentTime - startMs) / 86400000) % 7;

      if (dayOfCycle < 3) {
        const wp1 = route[waypointIndex % route.length];
        const wp2 = route[(waypointIndex + 1) % route.length];
        const segmentPoints = generateTrackBetweenWaypoints(
          wp1, wp2, currentTime, intervalMs, 10 + Math.random() * 4
        );
        allPoints.push(...segmentPoints);
        const segmentDuration = segmentPoints.length * intervalMs;
        currentTime += Math.max(segmentDuration, 8 * 3600000);
        waypointIndex++;
      } else if (dayOfCycle < 5) {
        const wp = route[waypointIndex % route.length];
        const anchorDuration = (12 + Math.random() * 12) * 3600000;
        const anchorPoints = generateAnchorPoints(
          wp.lat + 0.01, wp.lon + 0.01, currentTime, anchorDuration, intervalMs
        );
        allPoints.push(...anchorPoints);
        currentTime += anchorDuration;
      } else {
        const wp = route[waypointIndex % route.length];
        const mooredDuration = (18 + Math.random() * 6) * 3600000;
        const mooredPoints = generateMooredPoints(
          wp.lat, wp.lon, currentTime, mooredDuration, intervalMs
        );
        allPoints.push(...mooredPoints);
        currentTime += mooredDuration;
      }
    }

    const filtered = allPoints.filter(p => {
      const ts = new Date(p.timestamp).getTime();
      return ts >= startMs && ts <= endMs;
    });

    filtered.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    console.log(`[MockAdapter] Generated ${filtered.length} track points for IMO ${imo} (${totalDays} days)`);
    return filtered;
  }

  async getVesselPosition(imo: string): Promise<AISPosition | null> {
    const imoNum = parseInt(imo.replace(/\D/g, ""), 10) || 0;
    const routeIndex = imoNum % MEDITERRANEAN_ROUTES.length;
    const route = MEDITERRANEAN_ROUTES[routeIndex];
    const wp = route[0];

    return {
      latitude: wp.lat + (Math.random() - 0.5) * 0.1,
      longitude: wp.lon + (Math.random() - 0.5) * 0.1,
      speed: parseFloat((Math.random() * 12).toFixed(1)),
      course: parseFloat((Math.random() * 360).toFixed(1)),
      heading: parseFloat((Math.random() * 360).toFixed(1)),
      timestamp: new Date().toISOString(),
      destination: route[route.length - 1].name,
      navStatus: NAV_STATUSES[imoNum % NAV_STATUSES.length],
    };
  }

  async getVesselDetails(imo: string): Promise<AISVesselDetails | null> {
    const mockNames = ["M/Y Serenity", "M/Y Azure Dream", "M/Y Ocean Star", "M/Y Neptune", "M/Y Poseidon"];
    const mockFlags = ["Cayman Islands", "Marshall Islands", "Malta", "Gibraltar", "Bermuda"];
    const imoNum = parseInt(imo.replace(/\D/g, ""), 10) || 0;

    return {
      imo,
      mmsi: String(200000000 + imoNum),
      name: mockNames[imoNum % mockNames.length],
      flag: mockFlags[imoNum % mockFlags.length],
      type: "Yacht",
      grossTonnage: 500 + (imoNum % 50) * 100,
      length: 30 + (imoNum % 20) * 5,
    };
  }

  async findVesselByName(_name: string): Promise<AISVesselDetails | null> {
    return null;
  }

  async searchVesselsByName(name: string): Promise<AISVesselDetails[]> {
    const mockVessels: AISVesselDetails[] = [
      { imo: "1012345", name: "M/Y Test Vessel Alpha", flag: "Malta", type: "Yacht", length: 55 },
      { imo: "1012346", name: "M/Y Test Vessel Beta", flag: "Cayman Islands", type: "Yacht", length: 72 },
      { imo: "1012347", name: "M/Y Test Vessel Gamma", flag: "Marshall Islands", type: "Yacht", length: 48 },
    ];
    const q = name.toLowerCase();
    return mockVessels.filter(v => v.name.toLowerCase().includes(q));
  }

  async findVesselByMMSI(_mmsi: string): Promise<AISVesselDetails | null> {
    return null;
  }
}
