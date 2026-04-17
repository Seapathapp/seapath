import type { SeaDayType } from "@shared/schema";
import { SEA_DAY_TYPE_FLAGS } from "../config/mcaRules";

export const SEA_DAY_CLASSIFICATION_CONFIG = {
  underwaySpeedThreshold: 3,
};

export interface ClassifiedSeaDay {
  seaDayType: SeaDayType;
  entrySource: string;
  verificationStatus: string;
  countsOnboardService: boolean;
  countsActualSea: boolean;
  countsQualifyingSea: boolean;
  excludedFromOow: boolean;
}

export function classifySeaTime(params: {
  speedKnots?: number | null;
  isStationary?: boolean;
  isYardPeriod?: boolean;
  isStandby?: boolean;
  isDryDock?: boolean;
  isRefit?: boolean;
  isOnboardOnly?: boolean;
  isAtAnchor?: boolean;
  source: string;
}): ClassifiedSeaDay {
  const isAisSource = params.source === 'ais_live' || params.source === 'ais_imported';
  const entrySource = isAisSource ? 'ais_live' : params.source === 'manual' ? 'manual' : 'historic_upload';
  const verificationStatus = isAisSource ? 'ais_validated' : 'manual_unverified';

  let seaDayType: SeaDayType;

  if (params.isDryDock || params.isRefit) {
    seaDayType = 'non_qualifying_day';
  } else if (params.isYardPeriod) {
    seaDayType = 'yard_day';
  } else if (params.isStandby) {
    seaDayType = 'standby_day';
  } else if (params.isAtAnchor) {
    seaDayType = 'anchor_day';
  } else if (params.isOnboardOnly) {
    seaDayType = 'onboard_service_day';
  } else if (params.speedKnots != null && params.speedKnots > SEA_DAY_CLASSIFICATION_CONFIG.underwaySpeedThreshold) {
    seaDayType = 'actual_sea_day';
  } else if (params.speedKnots != null && params.speedKnots < 1 && isAisSource) {
    seaDayType = 'anchor_day';
  } else if (params.isStationary || (params.speedKnots != null && params.speedKnots <= SEA_DAY_CLASSIFICATION_CONFIG.underwaySpeedThreshold)) {
    seaDayType = 'onboard_service_day';
  } else {
    seaDayType = 'non_qualifying_day';
  }

  const flags = SEA_DAY_TYPE_FLAGS[seaDayType] || { countsOnboardService: false, countsActualSea: false, countsQualifyingSea: false, excludedFromOow: true };

  return {
    seaDayType,
    entrySource,
    verificationStatus,
    countsOnboardService: flags.countsOnboardService,
    countsActualSea: flags.countsActualSea,
    countsQualifyingSea: flags.countsQualifyingSea,
    excludedFromOow: flags.excludedFromOow,
  };
}

export function classifyHistoricalEntry(entry: {
  seaDays?: number;
  yardDays?: number;
  standbyDays?: number;
  yachtServiceDays?: number;
}): ClassifiedSeaDay[] {
  const results: ClassifiedSeaDay[] = [];
  const entrySource = 'historic_upload';
  const verificationStatus = 'manual_unverified';

  const seaDays = entry.seaDays || 0;
  if (seaDays > 0) {
    for (let i = 0; i < seaDays; i++) {
      results.push({
        seaDayType: 'actual_sea_day',
        entrySource,
        verificationStatus,
        countsOnboardService: true,
        countsActualSea: true,
        countsQualifyingSea: true,
        excludedFromOow: false,
      });
    }
  }

  const yachtServiceDays = entry.yachtServiceDays || 0;
  for (let i = 0; i < yachtServiceDays; i++) {
    results.push({
      seaDayType: 'onboard_service_day',
      entrySource,
      verificationStatus,
      countsOnboardService: true,
      countsActualSea: false,
      countsQualifyingSea: false,
      excludedFromOow: false,
    });
  }

  const yardDays = entry.yardDays || 0;
  for (let i = 0; i < yardDays; i++) {
    results.push({
      seaDayType: 'yard_day',
      entrySource,
      verificationStatus,
      countsOnboardService: true,
      countsActualSea: false,
      countsQualifyingSea: true,
      excludedFromOow: false,
    });
  }

  const standbyDays = entry.standbyDays || 0;
  for (let i = 0; i < standbyDays; i++) {
    results.push({
      seaDayType: 'standby_day',
      entrySource,
      verificationStatus,
      countsOnboardService: true,
      countsActualSea: false,
      countsQualifyingSea: true,
      excludedFromOow: false,
    });
  }

  return results;
}
