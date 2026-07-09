export const DEFAULT_VISIBLE_DISCARD_COUNT = 3;

export function getVisibleDiscardOptions(options, showAllDiscards) {
  return showAllDiscards ? options : options.slice(0, DEFAULT_VISIBLE_DISCARD_COUNT);
}

export function getDiscardVisibilityStatus(options, showAllDiscards) {
  if (showAllDiscards) {
    return `Showing all ${options.length} discard options`;
  }

  return `Showing top ${Math.min(DEFAULT_VISIBLE_DISCARD_COUNT, options.length)} of ${options.length} discard options`;
}

export function getDiscardToggleLabel(showAllDiscards) {
  return showAllDiscards ? "Show top 3 only" : "Show all discards";
}

function formatCardText(cards) {
  return cards.map((card) => card.text).join(" ");
}

export function formatDiscardOptionLabel(option) {
  return formatCardText(option.discard);
}

export function getDiscardDropdownOptions(options) {
  return options.map((option) => ({
    value: String(option.rank),
    label: formatDiscardOptionLabel(option),
  }));
}

export function getDiscardOptionByRank(options, rank) {
  return options.find((option) => option.rank === Number(rank)) ?? options[0] ?? null;
}

export function normalizeSelectedDiscardRank(options, selectedRank, showAllDiscards) {
  if (options.length === 0) {
    return null;
  }

  const visibleOptions = getVisibleDiscardOptions(options, showAllDiscards);
  const isSelectedVisible = visibleOptions.some((option) => option.rank === selectedRank);

  return isSelectedVisible ? selectedRank : options[0].rank;
}
