import type { AISProvider, AISTrackPoint, AISPosition, AISVesselDetails } from "./AISProvider";

export class FallbackProvider implements AISProvider {
  constructor(
    private primary: AISProvider,
    private secondary: AISProvider,
    private primaryName: string = "Datalastic",
    private secondaryName: string = "NavAPI",
  ) {}

  async getVesselHistory(imo: string, startDate: string, endDate: string): Promise<AISTrackPoint[]> {
    let primaryResult: AISTrackPoint[] = [];
    let primaryFailed = false;

    try {
      primaryResult = await this.primary.getVesselHistory(imo, startDate, endDate);
    } catch (e: any) {
      primaryFailed = true;
      console.warn(`[${this.secondaryName}][FALLBACK] ${this.primaryName} getVesselHistory failed for IMO ${imo}: ${e.message}, trying ${this.secondaryName}...`);
    }

    if (!primaryFailed && primaryResult.length > 0) return primaryResult;

    if (!primaryFailed) {
      console.log(`[${this.secondaryName}][FALLBACK] ${this.primaryName} returned 0 track points for IMO ${imo}, trying ${this.secondaryName}...`);
    }

    try {
      const fallbackResult = await this.secondary.getVesselHistory(imo, startDate, endDate);
      if (fallbackResult.length > 0) {
        console.log(`[${this.secondaryName}][FALLBACK] ${this.secondaryName} returned ${fallbackResult.length} track points for IMO ${imo}`);
        return fallbackResult;
      }
    } catch (e: any) {
      console.warn(`[${this.secondaryName}][FALLBACK] ${this.secondaryName} getVesselHistory also failed for IMO ${imo}: ${e.message}`);
    }

    return primaryResult;
  }

  async getVesselPosition(imo: string): Promise<AISPosition | null> {
    try {
      const result = await this.primary.getVesselPosition(imo);
      if (result) return result;
      console.log(`[${this.secondaryName}][FALLBACK] ${this.primaryName} returned null position for IMO ${imo}, trying ${this.secondaryName}...`);
    } catch (e: any) {
      console.warn(`[${this.secondaryName}][FALLBACK] ${this.primaryName} getVesselPosition failed for IMO ${imo}: ${e.message}, trying ${this.secondaryName}...`);
    }

    try {
      const fallbackResult = await this.secondary.getVesselPosition(imo);
      if (fallbackResult) {
        console.log(`[${this.secondaryName}][FALLBACK] ${this.secondaryName} returned position for IMO ${imo}`);
      }
      return fallbackResult;
    } catch {
      return null;
    }
  }

  async getVesselDetails(imo: string): Promise<AISVesselDetails | null> {
    try {
      const result = await this.primary.getVesselDetails(imo);
      if (result) return result;
      console.log(`[${this.secondaryName}][FALLBACK] ${this.primaryName} returned null details for IMO ${imo}, trying ${this.secondaryName}...`);
    } catch (e: any) {
      console.warn(`[${this.secondaryName}][FALLBACK] ${this.primaryName} getVesselDetails failed for IMO ${imo}: ${e.message}, trying ${this.secondaryName}...`);
    }

    try {
      const fallbackResult = await this.secondary.getVesselDetails(imo);
      if (fallbackResult) {
        console.log(`[${this.secondaryName}][FALLBACK] ${this.secondaryName} returned details for IMO ${imo}`);
      }
      return fallbackResult;
    } catch {
      return null;
    }
  }

  async findVesselByName(name: string): Promise<AISVesselDetails | null> {
    try {
      const result = await this.primary.findVesselByName(name);
      if (result) return result;
      console.log(`[${this.secondaryName}][FALLBACK] ${this.primaryName} found no vessel for name "${name}", trying ${this.secondaryName}...`);
    } catch (e: any) {
      console.warn(`[${this.secondaryName}][FALLBACK] ${this.primaryName} findVesselByName failed for "${name}": ${e.message}, trying ${this.secondaryName}...`);
    }

    try {
      const fallbackResult = await this.secondary.findVesselByName(name);
      if (fallbackResult) {
        console.log(`[${this.secondaryName}][FALLBACK] ${this.secondaryName} found vessel for name "${name}": ${fallbackResult.name} (IMO ${fallbackResult.imo})`);
      }
      return fallbackResult;
    } catch {
      return null;
    }
  }

  async searchVesselsByName(name: string): Promise<AISVesselDetails[]> {
    let primaryResults: AISVesselDetails[] = [];
    try {
      primaryResults = await this.primary.searchVesselsByName(name);
    } catch (e: any) {
      console.warn(`[${this.secondaryName}][FALLBACK] ${this.primaryName} searchVesselsByName failed for "${name}": ${e.message}`);
    }

    if (primaryResults.length > 0) return primaryResults;

    console.log(`[${this.secondaryName}][FALLBACK] ${this.primaryName} returned 0 search results for "${name}", trying ${this.secondaryName}...`);

    try {
      const fallbackResults = await this.secondary.searchVesselsByName(name);
      if (fallbackResults.length > 0) {
        console.log(`[${this.secondaryName}][FALLBACK] ${this.secondaryName} returned ${fallbackResults.length} search result(s) for "${name}"`);
      }
      return fallbackResults;
    } catch (e: any) {
      console.warn(`[${this.secondaryName}][FALLBACK] ${this.secondaryName} searchVesselsByName also failed for "${name}": ${e.message}`);
      return [];
    }
  }

  async findVesselByMMSI(mmsi: string): Promise<AISVesselDetails | null> {
    try {
      const result = await this.primary.findVesselByMMSI(mmsi);
      if (result) return result;
      console.log(`[${this.secondaryName}][FALLBACK] ${this.primaryName} found no vessel for MMSI "${mmsi}", trying ${this.secondaryName}...`);
    } catch (e: any) {
      console.warn(`[${this.secondaryName}][FALLBACK] ${this.primaryName} findVesselByMMSI failed for "${mmsi}": ${e.message}, trying ${this.secondaryName}...`);
    }

    try {
      const fallbackResult = await this.secondary.findVesselByMMSI(mmsi);
      if (fallbackResult) {
        console.log(`[${this.secondaryName}][FALLBACK] ${this.secondaryName} found vessel for MMSI "${mmsi}": ${fallbackResult.name} (IMO ${fallbackResult.imo})`);
      }
      return fallbackResult;
    } catch {
      return null;
    }
  }
}
