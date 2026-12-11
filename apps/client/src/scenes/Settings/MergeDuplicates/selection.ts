import { IsrcMergeState } from "../../../services/apis/api";

export type MergeGroup = IsrcMergeState["plan"]["groups"][number];

export interface ApprovedMergeGroup {
  isrc: string;
  trackIds: string[];
}

export const hasArtistMismatch = (group: MergeGroup) =>
  group.secondaries.some((track) => track.artist !== group.primary.artist);

export const isGroupIncluded = (
  group: MergeGroup,
  overrides: Readonly<Record<string, boolean>>,
) => overrides[group.isrc] ?? !hasArtistMismatch(group);

export function summarizeSelectedMerge(
  groups: MergeGroup[],
  overrides: Readonly<Record<string, boolean>>,
) {
  let groupCount = 0;
  let tracksToMerge = 0;
  let listensToRepoint = 0;
  let skippedCount = 0;
  const approvedGroups: ApprovedMergeGroup[] = [];
  for (const group of groups) {
    if (!isGroupIncluded(group, overrides)) {
      skippedCount += 1;
      continue;
    }
    groupCount += 1;
    approvedGroups.push({
      isrc: group.isrc,
      trackIds: [group.primary.id, ...group.secondaries.map((t) => t.id)],
    });
    tracksToMerge += group.secondaries.length;
    for (const track of group.secondaries) {
      listensToRepoint += track.plays;
    }
  }
  return {
    groupCount,
    tracksToMerge,
    listensToRepoint,
    skippedCount,
    approvedGroups,
  };
}
