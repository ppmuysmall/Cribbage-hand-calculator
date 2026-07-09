export function formatBestCutCards(cards) {
  const groups = new Map();

  for (const card of cards) {
    if (!groups.has(card.rank)) {
      groups.set(card.rank, []);
    }

    groups.get(card.rank).push(card);
  }

  return [...groups.entries()]
    .map(([rank, rankCards]) => (rankCards.length > 1 ? `Any ${rank}` : rankCards[0].label))
    .join(", ");
}

export function formatBestCutSummary(bestCut, suffix, decimals = 0) {
  const cards = formatBestCutCards(bestCut.cards);
  const value = decimals === 0 ? String(bestCut.value) : bestCut.value.toFixed(decimals);

  return `${cards} — ${value} ${suffix}`;
}
