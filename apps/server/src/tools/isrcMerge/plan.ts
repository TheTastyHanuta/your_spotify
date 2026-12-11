// Pure part of the ISRC merge

import { normalizeIsrc } from "../isrc";

export interface PlanTrack {
  id: string;
  isrc: string;
  plays: number;
  createdAtMs: number;
}

export interface MergeGroup {
  isrc: string;
  primaryId: string;
  secondaryIds: string[];
}

// The track with the most plays stays, then the oldest, then the smallest id
const byPrimaryOrder = (a: PlanTrack, b: PlanTrack) =>
  b.plays - a.plays ||
  a.createdAtMs - b.createdAtMs ||
  a.id.localeCompare(b.id);

// Tracks sharing an ISRC are the same recording, every group keeps one track
// and merges the others into it. Groups come ordered by the plays of the
// track that stays.
export function planMerge(tracks: PlanTrack[]): MergeGroup[] {
  const byIsrc = new Map<string, PlanTrack[]>();
  for (const track of tracks) {
    const group = byIsrc.get(track.isrc) ?? [];
    group.push(track);
    byIsrc.set(track.isrc, group);
  }
  return [...byIsrc.entries()]
    .filter(([, group]) => group.length > 1)
    .map(([isrc, group]) => {
      const [primary, ...secondaries] = [...group].sort(byPrimaryOrder);
      return {
        isrc,
        primary: primary!,
        secondaryIds: secondaries.map((track) => track.id),
      };
    })
    .sort((a, b) => b.primary.plays - a.primary.plays)
    .map(({ isrc, primary, secondaryIds }) => ({
      isrc,
      primaryId: primary.id,
      secondaryIds,
    }));
}

export interface ApprovedMergeGroup {
  isrc: string;
  trackIds: string[];
}

export function filterMergeGroups(
  groups: MergeGroup[],
  approved?: Iterable<ApprovedMergeGroup>,
): MergeGroup[] {
  if (approved === undefined) {
    return groups;
  }
  const approvedByIsrc = new Map<string, Set<string>>();
  for (const item of approved) {
    const isrc = normalizeIsrc(item.isrc);
    if (isrc) {
      approvedByIsrc.set(isrc, new Set(item.trackIds));
    }
  }
  return groups.filter((group) => {
    const allowedIds = approvedByIsrc.get(group.isrc);
    if (!allowedIds) {
      return false;
    }
    const currentIds = [group.primaryId, ...group.secondaryIds];
    return (
      currentIds.length === allowedIds.size &&
      currentIds.every((id) => allowedIds.has(id))
    );
  });
}
