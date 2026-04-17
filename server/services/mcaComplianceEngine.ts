import { db } from "../db";
import {
  seaTimeEntries,
  vessels,
  mcaCertProgress,
  crewRoles,
  certificates,
  positionCompletions,
  seaTimeDailyBreakdown,
  OFFICER_POSITIONS,
  type SeaTimeEntry,
  type Vessel,
  type VesselPosition,
} from "@shared/schema";
import { eq, and, inArray } from "drizzle-orm";
import {
  mcaCertificationRules,
  type McaCertificationRule,
  SEA_DAY_TYPE_FLAGS,
  MCA_OOW_CONSTANTS,
  MCA_ENGINEERING_CONSTANTS,
  CERTIFICATE_TYPE_TO_COURSE,
} from "../config/mcaRules";
import { validateStandby, type StandbyValidationResult } from "./mcaStandbyValidator";

export interface ComplianceResult {
  certificationType: string;
  displayName: string;
  department: "deck" | "engineering";
  requiredSeaDays: number;
  requiredActualSeaDays: number;
  requiredYachtServiceMonths: number;
  requiredOnboardServiceDays: number;
  requiredBridgeWatchDays: number;
  requiredEngineeringSeaDays: number;
  requiredEngineeringWatchkeepingDays: number;
  variesByPathway: boolean;
  onboardServiceDays: number;
  actualSeaDays: number;
  qualifyingSeaDays: number;
  bridgeWatchDays: number;
  engineeringSeaDays: number;
  engineeringYardDays: number;
  engineeringYardDaysCounted: number;
  engineeringWatchkeepingDays: number;
  engineeringWatchkeepingDaysCapped: number;
  anchorDaysRaw: number;
  yardDaysRaw: number;
  yardDaysCounted: number;
  yardDaysCap: number;
  standbyDaysRaw: number;
  standbyDaysCounted: number;
  standbyConsecutiveLimit: number;
  standbyValidation: StandbyValidationResult | null;
  totalQualifyingSeaService: number;
  yachtServiceMonths: number;
  onboardServiceProgress: number;
  actualSeaDaysProgress: number;
  qualifyingSeaProgress: number;
  yachtServiceMonthsProgress: number;
  bridgeWatchProgress: number;
  engineeringSeaProgress: number;
  engineeringWatchkeepingProgress: number;
  edhOnboardProgress: number;
  edhTimeHeldDays: number;
  edhTimeHeldTarget: number;
  edhTimeHeldProgress: number;
  edhIssueDate: string | null;
  overallProgress: number;
  isEligible: boolean;
  recentServiceMonths: number;
  recentServiceMet: boolean;
  dualRoleApplied: boolean;
  validatedSeaDays: number;
  manualSeaDays: number;
  certificatesUploaded: string[];
  certificatesMissing: string[];
  additionalCourses: {
    name: string;
    required: boolean;
    description: string;
    completed: boolean;
  }[];
}

interface SeaTimeWithVessel extends SeaTimeEntry {
  vessel: Vessel;
}

async function getSeaTimeWithVessels(userId: number, vesselId?: number): Promise<SeaTimeWithVessel[]> {
  let query = db
    .select()
    .from(seaTimeEntries)
    .where(
      vesselId
        ? and(eq(seaTimeEntries.userId, userId), eq(seaTimeEntries.vesselId, vesselId))
        : eq(seaTimeEntries.userId, userId)
    );

  const entries = await query;

  const results: SeaTimeWithVessel[] = [];
  for (const entry of entries) {
    const [vessel] = await db
      .select()
      .from(vessels)
      .where(eq(vessels.id, entry.vesselId));
    if (vessel) {
      results.push({ ...entry, vessel });
    }
  }
  return results;
}

function isYachtType(vesselType: string | null): boolean {
  if (!vesselType) return true;
  const lower = vesselType.toLowerCase();
  const yachtTypes = [
    "yacht", "motor_yacht", "sailing_yacht", "motor yacht", "sailing yacht",
    "pleasure craft", "pleasure", "superyacht", "super yacht", "mega yacht",
    "megayacht", "sailing vessel", "private",
  ];
  return yachtTypes.some((t) => lower.includes(t));
}

function getEntryFlags(entry: SeaTimeWithVessel): {
  countsOnboardService: boolean;
  countsActualSea: boolean;
  countsQualifyingSea: boolean;
  excludedFromOow: boolean;
  isYardPeriod: boolean;
  isStandby: boolean;
  isBridgeWatch: boolean;
} {
  if (entry.seaDayType) {
    const flags = SEA_DAY_TYPE_FLAGS[entry.seaDayType];
    if (flags) {
      return {
        countsOnboardService: entry.countsOnboardService ?? flags.countsOnboardService,
        countsActualSea: entry.countsActualSea ?? (entry.countsActualSeaService ?? flags.countsActualSea),
        countsQualifyingSea: entry.countsQualifyingSea ?? (entry.countsTotalSeatime ?? flags.countsQualifyingSea),
        excludedFromOow: entry.excludedFromOow ?? flags.excludedFromOow,
        isYardPeriod: flags.isYardPeriod,
        isStandby: flags.isStandby,
        isBridgeWatch: flags.isBridgeWatch || entry.watchkeepingDeck === true,
      };
    }
  }
  return {
    countsOnboardService: entry.countsOnboardService ?? true,
    countsActualSea: entry.countsActualSea ?? (entry.countsActualSeaService ?? false),
    countsQualifyingSea: entry.countsQualifyingSea ?? (entry.countsTotalSeatime ?? true),
    excludedFromOow: entry.excludedFromOow ?? false,
    isYardPeriod: false,
    isStandby: false,
    isBridgeWatch: entry.watchkeepingDeck === true,
  };
}

function isDeckEntry(entry: SeaTimeWithVessel): boolean {
  if (entry.deckRole != null) return entry.deckRole === true;
  return !entry.engineeringRole;
}

function isEngineeringEntry(entry: SeaTimeWithVessel): boolean {
  if (entry.engineeringRole != null) return entry.engineeringRole === true;
  return false;
}

function getOperationalStatus(entry: SeaTimeWithVessel): string {
  if (entry.operationalStatus) return entry.operationalStatus;
  if (entry.seaDayType) {
    const flags = SEA_DAY_TYPE_FLAGS[entry.seaDayType];
    if (flags) {
      if (flags.isYardPeriod) return 'yard';
      if (flags.excludedFromOow && !flags.countsOnboardService) return 'laid_up';
    }
  }
  return 'operational';
}

function getMovementHours(entry: SeaTimeWithVessel): number {
  if (entry.movementHours != null) return entry.movementHours;
  if (entry.met4hrThreshold === true) return 4;
  if (entry.met4hrThreshold === false) return 0;
  const flags = getEntryFlags(entry);
  return flags.countsActualSea ? 4 : 0;
}

function calculateMonthsDifference(startDate: Date, endDate: Date): number {
  const years = endDate.getFullYear() - startDate.getFullYear();
  const months = endDate.getMonth() - startDate.getMonth();
  const dayDiff = endDate.getDate() - startDate.getDate();
  let totalMonths = years * 12 + months;
  if (dayDiff > 0) {
    totalMonths += dayDiff / 30;
  }
  return Math.max(0, totalMonths);
}

const OFFICER_CERT_TYPES = new Set(["Master_Yacht_500", "Master_Yacht_3000", "Chief_Mate_3000"]);

export async function calculateComplianceProgress(
  userId: number,
  certificationType?: string,
  vesselId?: number
): Promise<ComplianceResult[]> {
  const entries = await getSeaTimeWithVessels(userId, vesselId);

  // Build a per-entry map of actual sea day counts from the daily breakdown table.
  // When an entry has been broken down, use per-day accuracy instead of entry-level flags.
  const entryIds = entries.map((e) => e.id);
  const breakdownActualSeaMap = new Map<number, number>();
  if (entryIds.length > 0) {
    const breakdownRows = await db
      .select({ entryId: seaTimeDailyBreakdown.entryId, seaDayType: seaTimeDailyBreakdown.seaDayType })
      .from(seaTimeDailyBreakdown)
      .where(inArray(seaTimeDailyBreakdown.entryId, entryIds));
    for (const row of breakdownRows) {
      const prev = breakdownActualSeaMap.get(row.entryId) ?? null;
      if (prev === null) {
        // Mark entry as broken-down (even if 0 actual sea days)
        breakdownActualSeaMap.set(row.entryId, row.seaDayType === "actual_sea_day" ? 1 : 0);
      } else if (row.seaDayType === "actual_sea_day") {
        breakdownActualSeaMap.set(row.entryId, prev + 1);
      }
    }
  }

  const rulesToCheck = certificationType
    ? mcaCertificationRules.filter((r) => r.certification === certificationType)
    : mcaCertificationRules;

  const userCertificates = await db
    .select()
    .from(certificates)
    .where(eq(certificates.userId, userId));

  const uploadedCertTypes = new Set(userCertificates.map((c) => c.certificateType));

  const edhCert = userCertificates.find((c) => c.certificateType === "edh");
  let edhTimeHeldDays = 0;
  const edhTimeHeldTarget = 548;
  if (edhCert && edhCert.issueDate) {
    const issueDate = new Date(edhCert.issueDate + "T00:00:00Z");
    const now = new Date();
    edhTimeHeldDays = Math.max(0, Math.floor((now.getTime() - issueDate.getTime()) / (1000 * 60 * 60 * 24)));
  }

  const userPositionCompletions = await db
    .select()
    .from(positionCompletions)
    .where(eq(positionCompletions.userId, userId));

  const oowComplete = userPositionCompletions.some(
    (pc) => pc.certification === "OOW_Yacht_3000" && (pc.status === "completed" || pc.cocNumber)
  );

  const results: ComplianceResult[] = [];

  // Determine the earliest date the user held an officer position across all entries
  const allOfficerEntries = entries.filter(
    (e) => OFFICER_POSITIONS.includes(e.position as VesselPosition)
  );
  const earliestOfficerDate: Date | null = allOfficerEntries.length > 0
    ? allOfficerEntries.reduce<Date>((min, e) => {
        const d = new Date(e.startDate + "T00:00:00Z");
        return d < min ? d : min;
      }, new Date(allOfficerEntries[0].startDate + "T00:00:00Z"))
    : null;

  for (const rule of rulesToCheck) {
    let onboardServiceDays = 0;
    let actualSeaDays = 0;
    let bridgeWatchDays = 0;
    let anchorDaysRaw = 0;
    let yardDaysRaw = 0;
    let standbyDaysRaw = 0;
    let validatedSeaDays = 0;
    let manualSeaDays = 0;
    let dualRoleApplied = false;

    let engineeringSeaDays = 0;
    let engineeringYardDays = 0;
    let engineeringWatchkeepingDays = 0;

    let earliestYachtStart: Date | null = null;
    let latestYachtEnd: Date | null = null;

    const isOfficerCert = OFFICER_CERT_TYPES.has(rule.certification);

    const fiveYearsAgo = new Date();
    fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - 5);
    let recentServiceDays = 0;

    for (const entry of entries) {
      const flags = getEntryFlags(entry);
      const days = entry.days || 0;
      const opStatus = getOperationalStatus(entry);
      const movHours = getMovementHours(entry);
      const entryIsDeck = isDeckEntry(entry);
      const entryIsEngineering = isEngineeringEntry(entry);

      if (rule.department === "deck" && entryIsDeck) {
        if (flags.excludedFromOow) {
          // still count for AIS stats
        } else {
          if (flags.countsOnboardService) {
            onboardServiceDays += days;
          }

          if (breakdownActualSeaMap.has(entry.id)) {
            // Use per-day accurate count from the daily breakdown table
            actualSeaDays += breakdownActualSeaMap.get(entry.id)!;
          } else if (opStatus === "operational" && movHours >= 4) {
            actualSeaDays += days;
          } else if (flags.countsActualSea) {
            actualSeaDays += days;
          }

          // Bridge watchkeeping: for officer certs, only count from first officer date
          if (flags.isBridgeWatch && oowComplete) {
            if (!isOfficerCert) {
              bridgeWatchDays += days;
            } else if (earliestOfficerDate) {
              const entryStartDate = new Date(entry.startDate + "T00:00:00Z");
              const entryEndDate = entry.endDate
                ? new Date(entry.endDate + "T00:00:00Z")
                : new Date();
              if (entryEndDate >= earliestOfficerDate) {
                // Count only days from the later of (startDate, earliestOfficerDate) to endDate
                const effectiveStart = entryStartDate >= earliestOfficerDate ? entryStartDate : earliestOfficerDate;
                const totalEntryDays = Math.max(
                  1,
                  Math.round((entryEndDate.getTime() - entryStartDate.getTime()) / (1000 * 60 * 60 * 24)) + 1
                );
                const qualifyingDays = Math.max(
                  0,
                  Math.round((entryEndDate.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24)) + 1
                );
                // Scale by the entry's recorded days to preserve any adjustments
                bridgeWatchDays += Math.round(days * (qualifyingDays / totalEntryDays));
              }
            }
            // If isOfficerCert && !earliestOfficerDate → no officer entries yet → count stays 0
          }
          if (flags.isYardPeriod) yardDaysRaw += days;
          if (flags.isStandby) standbyDaysRaw += days;
          if (flags.countsQualifyingSea && !flags.countsActualSea && !flags.isYardPeriod && !flags.isStandby) {
            anchorDaysRaw += days;
          }
        }

        if (entry.aisValidated) validatedSeaDays += days;
        else manualSeaDays += days;

        const isYacht = isYachtType(entry.vessel.vesselType);
        if (isYacht) {
          const entryStart = new Date(entry.startDate + "T00:00:00Z");
          const entryEnd = entry.endDate ? new Date(entry.endDate + "T00:00:00Z") : new Date();
          // For officer certs, only count yacht service from the first officer date
          if (!isOfficerCert) {
            if (!earliestYachtStart || entryStart < earliestYachtStart) earliestYachtStart = entryStart;
            if (!latestYachtEnd || entryEnd > latestYachtEnd) latestYachtEnd = entryEnd;
          } else if (earliestOfficerDate) {
            // Clamp start to earliest officer date
            const clampedStart = entryStart >= earliestOfficerDate ? entryStart : earliestOfficerDate;
            if (entryEnd >= earliestOfficerDate) {
              if (!earliestYachtStart || clampedStart < earliestYachtStart) earliestYachtStart = clampedStart;
              if (!latestYachtEnd || entryEnd > latestYachtEnd) latestYachtEnd = entryEnd;
            }
          }
          // If isOfficerCert && !earliestOfficerDate → no officer entries → yacht months stay 0
        }

        const entryStart = new Date(entry.startDate + "T00:00:00Z");
        if (entryStart >= fiveYearsAgo && flags.countsQualifyingSea) {
          recentServiceDays += days;
        }
      }

      if (rule.department === "engineering" && entryIsEngineering) {
        if (opStatus === "operational") {
          engineeringSeaDays += days;
        }
        if (opStatus === "yard") {
          engineeringYardDays += days;
        }
        if (entry.watchkeepingEngineering === true) {
          engineeringWatchkeepingDays += days;
        }

        if (entry.aisValidated) validatedSeaDays += days;
        else manualSeaDays += days;

        const entryStart = new Date(entry.startDate + "T00:00:00Z");
        if (entryStart >= fiveYearsAgo) {
          recentServiceDays += days;
        }
      }

      if (entryIsDeck && entryIsEngineering) {
        dualRoleApplied = true;
      }
    }

    const deckEntries = entries.filter(e => isDeckEntry(e));
    const standbyValidation = rule.department === "deck" ? validateStandby(deckEntries) : null;
    const standbyDaysCounted = standbyValidation ? standbyValidation.totalStandbyCounted : 0;

    const yardDaysCounted = Math.min(yardDaysRaw, MCA_OOW_CONSTANTS.MAX_YARD_DAYS_ALLOWED);
    const totalQualifyingSeaService = actualSeaDays + anchorDaysRaw + yardDaysCounted + standbyDaysCounted;

    const cappedBridgeWatchDays = Math.min(bridgeWatchDays, actualSeaDays);

    const engineeringYardDaysCounted = Math.min(engineeringYardDays, MCA_ENGINEERING_CONSTANTS.MAX_YARD_DAYS_REGISTRATION);
    const engineeringWatchkeepingDaysCapped = Math.min(engineeringWatchkeepingDays, engineeringSeaDays);

    let yachtServiceMonths = 0;
    if (earliestYachtStart && latestYachtEnd) {
      yachtServiceMonths = calculateMonthsDifference(earliestYachtStart, latestYachtEnd);
    }

    const recentServiceMonths = Math.round(recentServiceDays / 30);
    const recentServiceMet = recentServiceMonths >= 6;

    let onboardServiceProgress = 0;
    let actualSeaDaysProgress = 0;
    let qualifyingSeaProgress = 0;
    let yachtServiceMonthsProgress = 0;
    let bridgeWatchProgress = 0;
    let engineeringSeaProgress = 0;
    let engineeringWatchkeepingProgress = 0;
    let edhOnboardProgress = 0;
    let overallProgress = 0;
    let isEligible = false;

    const edhTarget = MCA_OOW_CONSTANTS.EDH_ONBOARD_SERVICE_TARGET;
    edhOnboardProgress = Math.min(100, (onboardServiceDays / edhTarget) * 100);

    const requiredBridgeWatch = rule.requiredBridgeWatchDays || 0;
    const requiredEngSea = rule.requiredEngineeringSeaDays || 0;
    const requiredEngWatch = rule.requiredEngineeringWatchkeepingDays || 0;

    const certsMissing = rule.requiredCertificates.filter((ct) => !uploadedCertTypes.has(ct));
    const certsUploaded = rule.requiredCertificates.filter((ct) => uploadedCertTypes.has(ct));
    const allCertsUploaded = certsMissing.length === 0;
    const edhTimeHeldMet = rule.certification === "OOW_Yacht_3000" ? edhTimeHeldDays >= edhTimeHeldTarget : true;

    if (rule.department === "deck") {
      const hasSeaOrOnboardReqs = rule.requiredSeaDays > 0 || rule.requiredOnboardServiceDays > 0 || rule.requiredYachtServiceMonths > 0 || requiredBridgeWatch > 0;

      if (!rule.variesByPathway && hasSeaOrOnboardReqs) {
        actualSeaDaysProgress = rule.requiredActualSeaDays > 0
          ? Math.min(100, (actualSeaDays / rule.requiredActualSeaDays) * 100)
          : 100;

        qualifyingSeaProgress = rule.requiredSeaDays > 0
          ? Math.min(100, (totalQualifyingSeaService / rule.requiredSeaDays) * 100)
          : 100;

        yachtServiceMonthsProgress = rule.requiredYachtServiceMonths > 0
          ? Math.min(100, (yachtServiceMonths / rule.requiredYachtServiceMonths) * 100)
          : 100;

        onboardServiceProgress = rule.requiredOnboardServiceDays > 0
          ? Math.min(100, (onboardServiceDays / rule.requiredOnboardServiceDays) * 100)
          : 100;

        bridgeWatchProgress = requiredBridgeWatch > 0
          ? Math.min(100, (cappedBridgeWatchDays / requiredBridgeWatch) * 100)
          : 100;

        const progressComponents = [];
        if (rule.requiredActualSeaDays > 0) progressComponents.push(actualSeaDaysProgress);
        if (rule.requiredSeaDays > 0) progressComponents.push(qualifyingSeaProgress);
        if (rule.requiredYachtServiceMonths > 0) progressComponents.push(yachtServiceMonthsProgress);
        if (rule.requiredOnboardServiceDays > 0) progressComponents.push(onboardServiceProgress);
        if (requiredBridgeWatch > 0) progressComponents.push(bridgeWatchProgress);
        overallProgress = progressComponents.length > 0
          ? Math.min(100, progressComponents.reduce((a, b) => a + b, 0) / progressComponents.length)
          : 0;

        const seaDaysMet = rule.requiredSeaDays > 0 ? totalQualifyingSeaService >= rule.requiredSeaDays : true;
        const actualSeaMet = rule.requiredActualSeaDays > 0 ? actualSeaDays >= rule.requiredActualSeaDays : true;
        const monthsMet = rule.requiredYachtServiceMonths > 0 ? yachtServiceMonths >= rule.requiredYachtServiceMonths : true;
        const onboardMet = rule.requiredOnboardServiceDays > 0 ? onboardServiceDays >= rule.requiredOnboardServiceDays : true;
        const bridgeWatchMet = requiredBridgeWatch > 0 ? cappedBridgeWatchDays >= requiredBridgeWatch : true;

        isEligible = seaDaysMet && actualSeaMet && monthsMet && onboardMet && bridgeWatchMet && allCertsUploaded && edhTimeHeldMet && recentServiceMet;
      } else if (!rule.variesByPathway && rule.requiredOnboardServiceDays > 0) {
        onboardServiceProgress = Math.min(100, (onboardServiceDays / rule.requiredOnboardServiceDays) * 100);
        overallProgress = onboardServiceProgress;
        isEligible = onboardServiceDays >= rule.requiredOnboardServiceDays && allCertsUploaded;
      }
    } else if (rule.department === "engineering") {
      if (requiredEngSea > 0 || requiredEngWatch > 0) {
        engineeringSeaProgress = requiredEngSea > 0
          ? Math.min(100, (engineeringSeaDays / requiredEngSea) * 100)
          : 100;

        engineeringWatchkeepingProgress = requiredEngWatch > 0
          ? Math.min(100, (engineeringWatchkeepingDaysCapped / requiredEngWatch) * 100)
          : 100;

        const progressComponents = [];
        if (requiredEngSea > 0) progressComponents.push(engineeringSeaProgress);
        if (requiredEngWatch > 0) progressComponents.push(engineeringWatchkeepingProgress);
        overallProgress = progressComponents.length > 0
          ? Math.min(100, progressComponents.reduce((a, b) => a + b, 0) / progressComponents.length)
          : 0;

        const engSeaMet = requiredEngSea > 0 ? engineeringSeaDays >= requiredEngSea : true;
        const engWatchMet = requiredEngWatch > 0 ? engineeringWatchkeepingDaysCapped >= requiredEngWatch : true;

        isEligible = engSeaMet && engWatchMet && allCertsUploaded;
      } else {
        isEligible = allCertsUploaded;
        overallProgress = allCertsUploaded ? 100 : 0;
      }
    }

    const coursesWithCompletion = rule.additionalCourses.map((course) => {
      const certType = Object.entries(CERTIFICATE_TYPE_TO_COURSE).find(([, name]) => name === course.name)?.[0];
      const hasCert = certType ? uploadedCertTypes.has(certType) : false;
      return {
        ...course,
        completed: hasCert,
      };
    });

    results.push({
      certificationType: rule.certification,
      displayName: rule.displayName,
      department: rule.department,
      requiredSeaDays: rule.requiredSeaDays,
      requiredActualSeaDays: rule.requiredActualSeaDays,
      requiredYachtServiceMonths: rule.requiredYachtServiceMonths,
      requiredOnboardServiceDays: rule.requiredOnboardServiceDays,
      requiredBridgeWatchDays: requiredBridgeWatch,
      requiredEngineeringSeaDays: requiredEngSea,
      requiredEngineeringWatchkeepingDays: requiredEngWatch,
      variesByPathway: rule.variesByPathway,
      onboardServiceDays,
      actualSeaDays,
      bridgeWatchDays: cappedBridgeWatchDays,
      qualifyingSeaDays: totalQualifyingSeaService,
      engineeringSeaDays,
      engineeringYardDays,
      engineeringYardDaysCounted,
      engineeringWatchkeepingDays,
      engineeringWatchkeepingDaysCapped,
      anchorDaysRaw,
      yardDaysRaw,
      yardDaysCounted,
      yardDaysCap: MCA_OOW_CONSTANTS.MAX_YARD_DAYS_ALLOWED,
      standbyDaysRaw,
      standbyDaysCounted,
      standbyConsecutiveLimit: MCA_OOW_CONSTANTS.MAX_STANDBY_BLOCK,
      standbyValidation,
      totalQualifyingSeaService,
      yachtServiceMonths,
      onboardServiceProgress,
      actualSeaDaysProgress,
      qualifyingSeaProgress,
      yachtServiceMonthsProgress,
      bridgeWatchProgress,
      engineeringSeaProgress,
      engineeringWatchkeepingProgress,
      edhOnboardProgress,
      edhTimeHeldDays,
      edhTimeHeldTarget,
      edhTimeHeldProgress: Math.min(100, (edhTimeHeldDays / edhTimeHeldTarget) * 100),
      edhIssueDate: edhCert?.issueDate || null,
      overallProgress,
      isEligible,
      recentServiceMonths,
      recentServiceMet,
      dualRoleApplied,
      validatedSeaDays,
      manualSeaDays,
      certificatesUploaded: certsUploaded,
      certificatesMissing: certsMissing,
      additionalCourses: coursesWithCompletion,
    });

    await db
      .insert(mcaCertProgress)
      .values({
        userId,
        certificationType: rule.certification,
        totalSeaDays: rule.department === "deck" ? totalQualifyingSeaService : engineeringSeaDays,
        yachtSeaDays: 0,
        onboardServiceDays,
        actualSeaDays: rule.department === "deck" ? actualSeaDays : engineeringSeaDays,
        qualifyingSeaDays: rule.department === "deck" ? totalQualifyingSeaService : engineeringSeaDays,
      })
      .onConflictDoNothing();

    const existing = await db
      .select()
      .from(mcaCertProgress)
      .where(
        and(
          eq(mcaCertProgress.userId, userId),
          eq(mcaCertProgress.certificationType, rule.certification)
        )
      );

    if (existing.length > 0) {
      await db
        .update(mcaCertProgress)
        .set({
          totalSeaDays: rule.department === "deck" ? totalQualifyingSeaService : engineeringSeaDays,
          onboardServiceDays,
          actualSeaDays: rule.department === "deck" ? actualSeaDays : engineeringSeaDays,
          qualifyingSeaDays: rule.department === "deck" ? totalQualifyingSeaService : engineeringSeaDays,
          lastCalculatedAt: new Date(),
        })
        .where(eq(mcaCertProgress.id, existing[0].id));
    }
  }

  return results;
}

export interface SeaTimeValidationError {
  field: string;
  message: string;
}

export function validateSeaTimeEntry(
  entry: {
    source: string;
    startDate: string;
    endDate?: string | null;
    days: number;
  },
  existingEntries: SeaTimeEntry[]
): SeaTimeValidationError[] {
  const errors: SeaTimeValidationError[] = [];

  const validSources = ["manual", "ais_imported", "historic_upload", "ais_live", "historical_upload"];
  if (!validSources.includes(entry.source)) {
    errors.push({
      field: "source",
      message: `Source must be one of: ${validSources.join(", ")}.`,
    });
  }

  if (entry.days <= 0) {
    errors.push({
      field: "days",
      message: "Sea days must be greater than 0.",
    });
  }

  const newStart = new Date(entry.startDate + "T00:00:00Z");
  const newEnd = entry.endDate ? new Date(entry.endDate + "T00:00:00Z") : new Date();

  for (const existing of existingEntries) {
    const existingStart = new Date(existing.startDate + "T00:00:00Z");
    const existingEnd = existing.endDate ? new Date(existing.endDate + "T00:00:00Z") : new Date();

    if (newStart <= existingEnd && newEnd >= existingStart) {
      errors.push({
        field: "dates",
        message: `Overlapping contract detected with entry from ${existing.startDate} to ${existing.endDate || "present"}.`,
      });
      break;
    }
  }

  return errors;
}

export interface TestimonialData {
  crewMemberName: string;
  rank: string;
  vesselName: string;
  vesselIMO: string | null;
  vesselMMSI: string | null;
  vesselGT: number | null;
  vesselType: string | null;
  vesselFlag: string | null;
  startDate: string;
  endDate: string | null;
  totalDays: number;
  onboardServiceDays: number;
  actualSeaDays: number;
  yardDays: number;
  standbyDays: number;
  qualifyingServiceDays: number;
  watersOperated: string;
  capacityServed: string;
  aisValidated: boolean;
  validationStatus: string | null;
}

export async function generateTestimonialData(
  userId: number,
  entryId?: number
): Promise<TestimonialData[]> {
  const entries = await getSeaTimeWithVessels(userId);
  const filteredEntries = entryId
    ? entries.filter((e) => e.id === entryId)
    : entries;

  const roles = await db
    .select()
    .from(crewRoles)
    .where(eq(crewRoles.userId, userId));

  return filteredEntries.map((entry) => {
    const role = roles.find(
      (r) =>
        r.vesselId === entry.vesselId &&
        new Date(r.startDate) <= new Date(entry.startDate)
    );

    const flags = getEntryFlags(entry);
    const days = entry.days || 0;

    return {
      crewMemberName: "",
      rank: role?.rank || "Deckhand",
      vesselName: entry.vessel.name,
      vesselIMO: entry.vessel.imo,
      vesselMMSI: entry.vessel.mmsi,
      vesselGT: entry.vessel.grossTonnage,
      vesselType: entry.vessel.vesselType,
      vesselFlag: entry.vessel.flag,
      startDate: entry.startDate,
      endDate: entry.endDate,
      totalDays: days,
      onboardServiceDays: flags.countsOnboardService ? days : 0,
      actualSeaDays: flags.countsActualSea ? days : 0,
      yardDays: flags.isYardPeriod ? days : 0,
      standbyDays: flags.isStandby ? days : 0,
      qualifyingServiceDays: flags.countsQualifyingSea ? days : 0,
      watersOperated: "As per AIS records",
      capacityServed: role?.rank || "Deckhand",
      aisValidated: entry.aisValidated || false,
      validationStatus: entry.validationStatus,
    };
  });
}
