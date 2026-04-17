import { haversineNM } from "../utils/geo";

interface Port {
  name: string;
  country: string;
  lat: number;
  lon: number;
}

const PORTS: Port[] = [
  { name: "Monaco", country: "MC", lat: 43.7384, lon: 7.4246 },
  { name: "Antibes", country: "FR", lat: 43.5804, lon: 7.1254 },
  { name: "Cannes", country: "FR", lat: 43.5513, lon: 7.0128 },
  { name: "Nice", country: "FR", lat: 43.6953, lon: 7.2856 },
  { name: "Saint-Tropez", country: "FR", lat: 43.2727, lon: 6.6366 },
  { name: "Marseille", country: "FR", lat: 43.2965, lon: 5.3698 },
  { name: "Toulon", country: "FR", lat: 43.1242, lon: 5.9280 },
  { name: "Palma de Mallorca", country: "ES", lat: 39.5596, lon: 2.6302 },
  { name: "Ibiza", country: "ES", lat: 38.9067, lon: 1.4358 },
  { name: "Barcelona", country: "ES", lat: 41.3748, lon: 2.1783 },
  { name: "Valencia", country: "ES", lat: 39.4530, lon: -0.3246 },
  { name: "Malaga", country: "ES", lat: 36.7123, lon: -4.4234 },
  { name: "Marbella", country: "ES", lat: 36.5075, lon: -4.8862 },
  { name: "Gibraltar", country: "GI", lat: 36.1408, lon: -5.3536 },
  { name: "Genoa", country: "IT", lat: 44.4056, lon: 8.9463 },
  { name: "La Spezia", country: "IT", lat: 44.1024, lon: 9.8240 },
  { name: "Livorno", country: "IT", lat: 43.5485, lon: 10.3106 },
  { name: "Civitavecchia", country: "IT", lat: 42.0930, lon: 11.7868 },
  { name: "Naples", country: "IT", lat: 40.8359, lon: 14.2681 },
  { name: "Capri", country: "IT", lat: 40.5531, lon: 14.2224 },
  { name: "Amalfi", country: "IT", lat: 40.6340, lon: 14.6027 },
  { name: "Palermo", country: "IT", lat: 38.1200, lon: 13.3615 },
  { name: "Catania", country: "IT", lat: 37.5024, lon: 15.0899 },
  { name: "Cagliari", country: "IT", lat: 39.2140, lon: 9.1105 },
  { name: "Olbia", country: "IT", lat: 40.9222, lon: 9.5111 },
  { name: "Porto Cervo", country: "IT", lat: 41.1327, lon: 9.5321 },
  { name: "Venice", country: "IT", lat: 45.4408, lon: 12.3155 },
  { name: "Trieste", country: "IT", lat: 45.6495, lon: 13.7768 },
  { name: "Ravenna", country: "IT", lat: 44.4940, lon: 12.2789 },
  { name: "Dubrovnik", country: "HR", lat: 42.6507, lon: 18.0944 },
  { name: "Split", country: "HR", lat: 43.5081, lon: 16.4402 },
  { name: "Zadar", country: "HR", lat: 44.1194, lon: 15.2314 },
  { name: "Kotor", country: "ME", lat: 42.4247, lon: 18.7712 },
  { name: "Corfu", country: "GR", lat: 39.6243, lon: 19.9217 },
  { name: "Athens (Piraeus)", country: "GR", lat: 37.9475, lon: 23.6380 },
  { name: "Mykonos", country: "GR", lat: 37.4467, lon: 25.3289 },
  { name: "Santorini", country: "GR", lat: 36.3932, lon: 25.4615 },
  { name: "Rhodes", country: "GR", lat: 36.4510, lon: 28.2279 },
  { name: "Heraklion", country: "GR", lat: 35.3387, lon: 25.1442 },
  { name: "Istanbul", country: "TR", lat: 41.0082, lon: 28.9784 },
  { name: "Bodrum", country: "TR", lat: 37.0343, lon: 27.4305 },
  { name: "Marmaris", country: "TR", lat: 36.8510, lon: 28.2738 },
  { name: "Antalya", country: "TR", lat: 36.8484, lon: 30.6914 },
  { name: "Fethiye", country: "TR", lat: 36.6220, lon: 29.1134 },
  { name: "Valletta", country: "MT", lat: 35.8989, lon: 14.5146 },
  { name: "Tunis", country: "TN", lat: 36.8065, lon: 10.1815 },
  { name: "Tangier", country: "MA", lat: 35.7595, lon: -5.8340 },
  { name: "Lisbon", country: "PT", lat: 38.7223, lon: -9.1393 },
  { name: "Cascais", country: "PT", lat: 38.6979, lon: -9.4215 },
  { name: "Porto", country: "PT", lat: 41.1496, lon: -8.6110 },
  { name: "Vigo", country: "ES", lat: 42.2406, lon: -8.7207 },
  { name: "A Coruña", country: "ES", lat: 43.3623, lon: -8.4115 },
  { name: "Bilbao", country: "ES", lat: 43.3183, lon: -3.0171 },
  { name: "Southampton", country: "GB", lat: 50.8998, lon: -1.4044 },
  { name: "Portsmouth", country: "GB", lat: 50.7989, lon: -1.0872 },
  { name: "Plymouth", country: "GB", lat: 50.3755, lon: -4.1427 },
  { name: "Falmouth", country: "GB", lat: 50.1521, lon: -5.0710 },
  { name: "Cowes", country: "GB", lat: 50.7631, lon: -1.3005 },
  { name: "London", country: "GB", lat: 51.5074, lon: -0.0705 },
  { name: "Amsterdam", country: "NL", lat: 52.3793, lon: 4.8964 },
  { name: "Rotterdam", country: "NL", lat: 51.9036, lon: 4.4993 },
  { name: "Antwerp", country: "BE", lat: 51.2323, lon: 4.3900 },
  { name: "Hamburg", country: "DE", lat: 53.5459, lon: 9.9666 },
  { name: "Kiel", country: "DE", lat: 54.3233, lon: 10.1228 },
  { name: "Copenhagen", country: "DK", lat: 55.6761, lon: 12.5683 },
  { name: "Oslo", country: "NO", lat: 59.9064, lon: 10.7583 },
  { name: "Bergen", country: "NO", lat: 60.3913, lon: 5.3221 },
  { name: "Stockholm", country: "SE", lat: 59.3293, lon: 18.0686 },
  { name: "Helsinki", country: "FI", lat: 60.1699, lon: 24.9384 },
  { name: "Fort Lauderdale", country: "US", lat: 26.1003, lon: -80.1218 },
  { name: "Miami", country: "US", lat: 25.7617, lon: -80.1918 },
  { name: "Palm Beach", country: "US", lat: 26.7153, lon: -80.0534 },
  { name: "Nassau", country: "BS", lat: 25.0480, lon: -77.3554 },
  { name: "St. Thomas", country: "VI", lat: 18.3358, lon: -64.9307 },
  { name: "St. Maarten", country: "SX", lat: 18.0255, lon: -63.0472 },
  { name: "Antigua", country: "AG", lat: 17.1175, lon: -61.8456 },
  { name: "Barbados", country: "BB", lat: 13.0969, lon: -59.6145 },
  { name: "St. Barths", country: "BL", lat: 17.8963, lon: -62.8498 },
  { name: "Grand Cayman", country: "KY", lat: 19.2866, lon: -81.3812 },
  { name: "Cozumel", country: "MX", lat: 20.5058, lon: -86.9462 },
  { name: "Dubai", country: "AE", lat: 25.2697, lon: 55.2963 },
  { name: "Abu Dhabi", country: "AE", lat: 24.4539, lon: 54.6539 },
  { name: "Doha", country: "QA", lat: 25.2854, lon: 51.5310 },
  { name: "Muscat", country: "OM", lat: 23.6100, lon: 58.5400 },
  { name: "Jeddah", country: "SA", lat: 21.5169, lon: 39.2192 },
  { name: "Singapore", country: "SG", lat: 1.2655, lon: 103.8222 },
  { name: "Hong Kong", country: "HK", lat: 22.2783, lon: 114.1747 },
  { name: "Phuket", country: "TH", lat: 7.8804, lon: 98.3923 },
  { name: "Sydney", country: "AU", lat: -33.8568, lon: 151.2153 },
  { name: "Auckland", country: "NZ", lat: -36.8485, lon: 174.7633 },
  { name: "Cape Town", country: "ZA", lat: -33.9249, lon: 18.4241 },
  { name: "Suez Canal (Port Said)", country: "EG", lat: 31.2653, lon: 32.3019 },
  { name: "Alexandria", country: "EG", lat: 31.2001, lon: 29.9187 },
  { name: "Limassol", country: "CY", lat: 34.6747, lon: 33.0430 },
  { name: "Larnaca", country: "CY", lat: 34.9229, lon: 33.6233 },
  { name: "Haifa", country: "IL", lat: 32.8191, lon: 34.9983 },
  { name: "Beirut", country: "LB", lat: 33.9010, lon: 35.4729 },
  { name: "Montenegro (Tivat)", country: "ME", lat: 42.4354, lon: 18.6960 },
  { name: "Sardinia (Porto Rotondo)", country: "IT", lat: 41.0539, lon: 9.5525 },
];

export function findNearestPort(lat: number, lon: number, maxDistanceNm: number = 2): { name: string; country: string; distanceNm: number } | null {
  let nearest: { name: string; country: string; distanceNm: number } | null = null;

  for (const port of PORTS) {
    const dist = haversineNM(lat, lon, port.lat, port.lon);
    if (dist <= maxDistanceNm) {
      if (!nearest || dist < nearest.distanceNm) {
        nearest = { name: port.name, country: port.country, distanceNm: Math.round(dist * 100) / 100 };
      }
    }
  }

  return nearest;
}

export { PORTS };
export type { Port };
