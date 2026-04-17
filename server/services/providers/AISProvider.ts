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

export interface AISProvider {
  getVesselHistory(imo: string, startDate: string, endDate: string): Promise<AISTrackPoint[]>;
  getVesselPosition(imo: string): Promise<AISPosition | null>;
  getVesselDetails(imo: string): Promise<AISVesselDetails | null>;
  findVesselByName(name: string): Promise<AISVesselDetails | null>;
  searchVesselsByName(name: string): Promise<AISVesselDetails[]>;
  findVesselByMMSI(mmsi: string): Promise<AISVesselDetails | null>;
}
