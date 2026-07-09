import type { BestCutResult, Card } from "./cribbage.js";

export function formatBestCutCards(cards: Card[]): string;
export function formatBestCutSummary(
  bestCut: BestCutResult,
  suffix: string,
  decimals?: number,
): string;
