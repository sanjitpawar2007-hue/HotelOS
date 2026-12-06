export interface EtaInput {
  itemPrepMinutes: number[];
  activeKitchenBacklogCount: number;
  coursePriorityRank: 1 | 2 | 3;
}

/**
 * Estimates preparation minutes using item prep time + current kitchen load.
 * Result is explicitly communicated to guests as an estimate.
 */
export function estimatePrepMinutes(input: EtaInput): number {
  const maxItemPrep = input.itemPrepMinutes.length > 0 ? Math.max(...input.itemPrepMinutes) : 12;
  const loadBuffer = Math.min(18, Math.floor(input.activeKitchenBacklogCount * 1.5));
  const courseOffset = input.coursePriorityRank === 1 ? 0 : input.coursePriorityRank === 2 ? 4 : 2;
  return Math.max(5, maxItemPrep + loadBuffer + courseOffset);
}

export function formatElapsedTime(isoTimestamp: string, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(isoTimestamp).getTime()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
