import type { SeaTimeEntry, Vessel } from "@shared/schema";
import { MCA_OOW_CONSTANTS, SEA_DAY_TYPE_FLAGS } from "../config/mcaRules";

interface EntryWithVessel extends SeaTimeEntry {
  vessel: Vessel;
}

interface StandbyBlock {
  vesselId: number;
  entries: EntryWithVessel[];
  totalStandbyDays: number;
  previousVoyageSeaDays: number;
  countedDays: number;
  capped: boolean;
  capReason: string | null;
}

export interface StandbyValidationResult {
  totalStandbyRaw: number;
  totalStandbyCounted: number;
  blocks: StandbyBlock[];
  wasCapped: boolean;
}

function isActualSeaDay(entry: EntryWithVessel): boolean {
  if (!entry.seaDayType) return false;
  const flags = SEA_DAY_TYPE_FLAGS[entry.seaDayType];
  if (!flags) return false;
  return flags.countsActualSea;
}

function isStandbyDay(entry: EntryWithVessel): boolean {
  if (!entry.seaDayType) return false;
  return entry.seaDayType === 'standby_day' || entry.seaDayType === 'standby_operational_day';
}

function getEntryEndDate(entry: EntryWithVessel): Date {
  if (entry.endDate) return new Date(entry.endDate + "T00:00:00Z");
  const start = new Date(entry.startDate + "T00:00:00Z");
  start.setDate(start.getDate() + (entry.days - 1));
  return start;
}

function getEntryStartDate(entry: EntryWithVessel): Date {
  return new Date(entry.startDate + "T00:00:00Z");
}

function daysDiff(a: Date, b: Date): number {
  return Math.abs(Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)));
}

export function validateStandby(entries: EntryWithVessel[]): StandbyValidationResult {
  const sorted = [...entries].sort((a, b) =>
    getEntryStartDate(a).getTime() - getEntryStartDate(b).getTime()
  );

  const byVessel: Map<number, EntryWithVessel[]> = new Map();
  for (const e of sorted) {
    if (!byVessel.has(e.vesselId)) byVessel.set(e.vesselId, []);
    byVessel.get(e.vesselId)!.push(e);
  }

  const blocks: StandbyBlock[] = [];
  let totalStandbyRaw = 0;
  let totalStandbyCounted = 0;

  for (const [vesselId, vesselEntries] of Array.from(byVessel.entries())) {
    let i = 0;
    while (i < vesselEntries.length) {
      const entry = vesselEntries[i];

      if (!isStandbyDay(entry)) {
        i++;
        continue;
      }

      let previousVoyageSeaDays = 0;
      for (let j = i - 1; j >= 0; j--) {
        const prev = vesselEntries[j];
        if (isActualSeaDay(prev)) {
          previousVoyageSeaDays += prev.days || 0;
        } else {
          break;
        }
      }

      const blockEntries: EntryWithVessel[] = [entry];
      let blockDays = entry.days || 0;
      let j = i + 1;

      while (j < vesselEntries.length && isStandbyDay(vesselEntries[j])) {
        const prevEnd = getEntryEndDate(vesselEntries[j - 1]);
        const nextStart = getEntryStartDate(vesselEntries[j]);
        if (daysDiff(prevEnd, nextStart) <= 1) {
          blockEntries.push(vesselEntries[j]);
          blockDays += vesselEntries[j].days || 0;
          j++;
        } else {
          break;
        }
      }

      const maxBlock = MCA_OOW_CONSTANTS.MAX_STANDBY_BLOCK;
      const counted = Math.min(blockDays, maxBlock, previousVoyageSeaDays);
      let capReason: string | null = null;
      const capped = counted < blockDays;
      if (capped) {
        if (previousVoyageSeaDays === 0) {
          capReason = "No preceding voyage sea days";
        } else if (previousVoyageSeaDays < blockDays && previousVoyageSeaDays <= maxBlock) {
          capReason = `Limited to ${previousVoyageSeaDays} preceding voyage days`;
        } else if (maxBlock < blockDays) {
          capReason = `Limited to ${maxBlock}-day MCA cap`;
        }
      }

      totalStandbyRaw += blockDays;
      totalStandbyCounted += counted;

      blocks.push({
        vesselId,
        entries: blockEntries,
        totalStandbyDays: blockDays,
        previousVoyageSeaDays,
        countedDays: counted,
        capped,
        capReason,
      });

      i = j;
    }
  }

  return {
    totalStandbyRaw,
    totalStandbyCounted,
    blocks,
    wasCapped: totalStandbyCounted < totalStandbyRaw,
  };
}
