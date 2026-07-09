import type { DiscardOption } from "./cribbage.js";

export const DEFAULT_VISIBLE_DISCARD_COUNT: number;

export function getVisibleDiscardOptions(
  options: DiscardOption[],
  showAllDiscards: boolean,
): DiscardOption[];
export function getDiscardVisibilityStatus(
  options: DiscardOption[],
  showAllDiscards: boolean,
): string;
export function getDiscardToggleLabel(showAllDiscards: boolean): string;
export function formatDiscardOptionLabel(option: DiscardOption): string;
export function getDiscardDropdownOptions(
  options: DiscardOption[],
): Array<{ value: string; label: string }>;
export function getDiscardOptionByRank(
  options: DiscardOption[],
  rank: number | string,
): DiscardOption | null;
export function normalizeSelectedDiscardRank(
  options: DiscardOption[],
  selectedRank: number | null,
  showAllDiscards: boolean,
): number | null;
