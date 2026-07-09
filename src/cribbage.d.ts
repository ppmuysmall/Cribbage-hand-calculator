export interface Card {
  id: string;
  rank: string;
  suit: string;
  rankValue: number;
  value: number;
  label: string;
  text: string;
}

export interface ScoreDetails {
  fifteens: number;
  pairs: number;
  runs: number;
  flush: number;
  nobs: number;
  total: number;
}

export interface ScoreBreakdown {
  fifteens: number;
  pairs: number;
  runs: number;
  flush: number;
  nobs: number;
}

export interface ScoreWithBreakdown {
  total: number;
  breakdown: ScoreBreakdown;
}

export interface BestCutResult {
  cards: Card[];
  value: number;
}

export interface DiscardOption {
  rank: number;
  discard: Card[];
  hand: Card[];
  bestHandCut: BestCutResult;
  bestCribCut: BestCutResult;
  bestTotalCut: BestCutResult;
  handEV: number;
  cribEV: number;
  totalEV: number;
}

export interface ActualResult {
  keptCards: Card[];
  discardedCards: Card[];
  cutCard: Card;
  opponentCribCards: Card[];
  cribMode: "my" | "opponent";
  handScore: number;
  cribScore: number | null;
  handBreakdown: ScoreBreakdown;
  cribBreakdown: ScoreBreakdown | null;
  isComplete: boolean;
  totalScore: number;
}

export type CribEVModel = "random" | "realistic";
export type CribOwner = "my" | "opponent" | "my-crib" | "opponent-crib";

export const STANDARD_DECK: readonly Card[];

export function getRanks(): string[];
export function getSuits(): Array<{ id: string; symbol: string; name: string }>;
export function createDeck(): Card[];
export function parseCard(input: string): Card;
export function parseCardsInput(input: string): Card[];
export function parseCardList(input: string): Card[];
export function formatCards(cards: Card[], style?: "symbol" | "text"): string;
export function validateSixCards(cards: Card[]): void;
export function scoreFifteens(cards: Card[]): number;
export function scorePairs(cards: Card[]): number;
export function scoreRuns(cards: Card[]): number;
export function scoreFlush(handCards: Card[], cutCard: Card, isCrib?: boolean): number;
export function scoreNobs(handCards: Card[], cutCard: Card): number;
export function scoreHandDetails(handCards: Card[], cutCard: Card, isCrib?: boolean): ScoreDetails;
export function scoreHandWithBreakdown(
  handCards: Card[],
  cutCard: Card,
  isCrib?: boolean,
): ScoreWithBreakdown;
export function scoreHand(handCards: Card[], cutCard: Card, isCrib?: boolean): number;
export function getOpponentDiscardWeight(
  discardPair: Card[],
  cribOwner?: CribOwner,
  model?: CribEVModel,
): number;
export function calculateActualResult(options: {
  keptCards: Card[];
  discardedCards: Card[];
  cutCard: Card;
  opponentCribCards?: Card[];
  cribMode?: "my" | "opponent";
  knownCards?: Card[];
}): ActualResult;
export function calculateBestHandCut(
  handCards: Card[],
  cutCards: Card[],
  cache?: Map<string, number>,
): BestCutResult;
export function calculateBestCribCut(
  userDiscards: Card[],
  unknownDeck: Card[],
  cribOwner?: CribOwner,
  cache?: Map<string, number>,
  cribEVModel?: CribEVModel,
): BestCutResult;
export function calculateBestTotalCut(
  handCards: Card[],
  userDiscards: Card[],
  unknownDeck: Card[],
  cribOwner?: CribOwner,
  cache?: Map<string, number>,
  cribEVModel?: CribEVModel,
): BestCutResult;
export function calculateDiscardOptions(
  cards: Card[],
  cribOwner?: CribOwner,
  cribEVModel?: CribEVModel,
): DiscardOption[];
