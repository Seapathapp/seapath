import { db } from "../db";
import { seaTimeEntries, vessels } from "@shared/schema";
import { eq, and, ne, isNull, or } from "drizzle-orm";
import { isAISConfigured, getLivePosition, getVesselDetails, classifyFromNavStatus } from "./aisIntelligence";

export const AIS_VALIDATION_CONFIG = {
  MIN_UNDERWAY_SPEED_KTS: 3,
  MIN_UNDERWAY_DURATION_HOURS: 4,
  MIN_DISTANCE_NM: 20,
};

export interface AISValidationResult {
  aisValidated: boolean;
  aisAverageSog: number;
  aisDistanceNm: number;
  aisValidationScore: number;
  validationStatus: "validated" | "manual_unverified";
}

export function validateAISData(params: {
  averageSpeedKts: number;
  distanceNm: number;
  durationHours: number;
}): AISValidationResult {
  const { averageSpeedKts, distanceNm, durationHours } = params;

  const speedMet = averageSpeedKts >= AIS_VALIDATION_CONFIG.MIN_UNDERWAY_SPEED_KTS;
  const durationMet = durationHours >= AIS_VALIDATION_CONFIG.MIN_UNDERWAY_DURATION_HOURS;
  const distanceMet = distanceNm >= AIS_VALIDATION_CONFIG.MIN_DISTANCE_NM;

  const allMet = speedMet && durationMet && distanceMet;

  if (allMet) {
    return {
      aisValidated: true,
      aisAverageSog: averageSpeedKts,
      aisDistanceNm: distanceNm,
      aisValidationScore: 100,
      validationStatus: "validated",
    };
  }

  let score = 0;
  if (speedMet) score += 40;
  if (durationMet) score += 30;
  if (distanceMet) score += 30;

  return {
    aisValidated: false,
    aisAverageSog: averageSpeedKts,
    aisDistanceNm: distanceNm,
    aisValidationScore: score,
    validationStatus: "manual_unverified",
  };
}

export async function applyAISValidation(
  entryId: number,
  validationResult: AISValidationResult,
  extra?: { movementHours?: number; distanceNm?: number; seaDayType?: string }
): Promise<void> {
  const updateData: Record<string, any> = {
    aisValidated: validationResult.aisValidated,
    aisAverageSog: validationResult.aisAverageSog,
    aisDistanceNm: validationResult.aisDistanceNm,
    aisValidationScore: validationResult.aisValidationScore,
    validationStatus: validationResult.validationStatus,
  };
  if (extra?.movementHours != null) updateData.movementHours = extra.movementHours;
  if (extra?.distanceNm != null) updateData.distanceNm = extra.distanceNm;
  if (extra?.seaDayType) updateData.seaDayType = extra.seaDayType;

  await db
    .update(seaTimeEntries)
    .set(updateData)
    .where(eq(seaTimeEntries.id, entryId));
}

export async function runAISValidationQueue(): Promise<{ processed: number; validated: number; pending: number; apiCalls: number }> {
  const pendingEntries = await db
    .select()
    .from(seaTimeEntries)
    .where(
      and(
        eq(seaTimeEntries.aisValidated, false),
        or(
          isNull(seaTimeEntries.entrySource),
          ne(seaTimeEntries.entrySource, "manual_locked")
        )
      )
    );

  let validated = 0;
  let pending = 0;
  let apiCalls = 0;

  const vesselCache = new Map<number, { imo: string | null }>();

  for (const entry of pendingEntries) {
    if (isAISConfigured() && entry.vesselId) {
      if (!vesselCache.has(entry.vesselId)) {
        const [vessel] = await db.select().from(vessels).where(eq(vessels.id, entry.vesselId));
        vesselCache.set(entry.vesselId, { imo: vessel?.imo || null });
      }

      const vesselInfo = vesselCache.get(entry.vesselId);
      if (vesselInfo?.imo) {
        try {
          const livePos = await getLivePosition(vesselInfo.imo);
          apiCalls++;
          if (livePos) {
            const classification = classifyFromNavStatus(livePos.navStatus, livePos.speed);
            const liveResult: AISValidationResult = {
              aisValidated: true,
              aisAverageSog: livePos.speed,
              aisDistanceNm: 0,
              aisValidationScore: classification.confidence,
              validationStatus: "validated",
            };
            await applyAISValidation(entry.id, liveResult, {
              seaDayType: classification.type,
            });
            validated++;
            continue;
          }

          const vesselDetails = await getVesselDetails(vesselInfo.imo);
          apiCalls++;
          if (vesselDetails) {
            const confirmedResult: AISValidationResult = {
              aisValidated: true,
              aisAverageSog: 0,
              aisDistanceNm: 0,
              aisValidationScore: 60,
              validationStatus: "validated",
            };
            await applyAISValidation(entry.id, confirmedResult, {
              seaDayType: "onboard_service_day",
            });
            validated++;
            continue;
          }
        } catch (err) {
          console.warn(`[AIS] API call failed for entry ${entry.id}:`, (err as Error).message);
        }
      }
    }

    const avgSog = entry.aisAverageSog || 0;
    const distNm = entry.aisDistanceNm || 0;
    const days = entry.days || 1;
    const durationHours = days * 24;

    const result = validateAISData({
      averageSpeedKts: avgSog,
      distanceNm: distNm,
      durationHours,
    });

    await applyAISValidation(entry.id, result);

    if (result.aisValidated) {
      validated++;
    } else {
      pending++;
    }
  }

  return { processed: pendingEntries.length, validated, pending, apiCalls };
}
