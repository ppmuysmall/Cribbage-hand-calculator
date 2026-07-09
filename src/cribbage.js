const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS = [
  { id: "S", symbol: "\u2660", name: "spades" },
  { id: "H", symbol: "\u2665", name: "hearts" },
  { id: "D", symbol: "\u2666", name: "diamonds" },
  { id: "C", symbol: "\u2663", name: "clubs" },
];

const SUIT_ALIASES = new Map([
  ["S", "S"],
  ["\u2660", "S"],
  ["H", "H"],
  ["\u2665", "H"],
  ["D", "D"],
  ["\u2666", "D"],
  ["C", "C"],
  ["\u2663", "C"],
]);

const RANK_VALUES = new Map(RANKS.map((rank, index) => [rank, index + 1]));
const SUIT_BY_ID = new Map(SUITS.map((suit) => [suit.id, suit]));
const STRONG_CRIB_RANKS = new Set(["5", "6", "7", "8", "9", "J"]);
const MIN_OPPONENT_DISCARD_WEIGHT = 0.1;

/**
 * @typedef {Object} Card
 * @property {string} id
 * @property {string} rank
 * @property {string} suit
 * @property {number} rankValue
 * @property {number} value
 * @property {string} label
 * @property {string} text
 */

/**
 * @typedef {Object} ScoreDetails
 * @property {number} fifteens
 * @property {number} pairs
 * @property {number} runs
 * @property {number} flush
 * @property {number} nobs
 * @property {number} total
 */

/**
 * @typedef {Object} ScoreBreakdown
 * @property {number} fifteens
 * @property {number} pairs
 * @property {number} runs
 * @property {number} flush
 * @property {number} nobs
 */

/**
 * @typedef {Object} BestCutResult
 * @property {Card[]} cards
 * @property {number} value
 */

/**
 * @typedef {Object} DiscardOption
 * @property {number} rank
 * @property {Card[]} discard
 * @property {Card[]} hand
 * @property {BestCutResult} bestHandCut
 * @property {BestCutResult} bestCribCut
 * @property {BestCutResult} bestTotalCut
 * @property {number} handEV
 * @property {number} cribEV
 * @property {number} totalEV
 */

/**
 * @typedef {"random" | "realistic"} CribEVModel
 */

/**
 * @typedef {Object} ActualResult
 * @property {Card[]} keptCards
 * @property {Card[]} discardedCards
 * @property {Card} cutCard
 * @property {Card[]} opponentCribCards
 * @property {"my" | "opponent"} cribMode
 * @property {number} handScore
 * @property {number | null} cribScore
 * @property {ScoreBreakdown} handBreakdown
 * @property {ScoreBreakdown | null} cribBreakdown
 * @property {boolean} isComplete
 * @property {number} totalScore
 */

function makeCard(rank, suit) {
  const rankValue = RANK_VALUES.get(rank);
  const suitMeta = SUIT_BY_ID.get(suit);

  return Object.freeze({
    id: `${rank}${suit}`,
    rank,
    suit,
    rankValue,
    value: Math.min(rankValue, 10),
    label: `${rank}${suitMeta.symbol}`,
    text: `${rank}${suit}`,
  });
}

export const STANDARD_DECK = Object.freeze(
  SUITS.flatMap((suit) => RANKS.map((rank) => makeCard(rank, suit.id))),
);

export function getRanks() {
  return [...RANKS];
}

export function getSuits() {
  return SUITS.map((suit) => ({ ...suit }));
}

export function createDeck() {
  return [...STANDARD_DECK];
}

export function parseCard(input) {
  const raw = String(input ?? "").trim();
  if (!raw) {
    throw new Error("Enter a card.");
  }

  const normalized = raw.toUpperCase().replace(/\s+/g, "");
  const suitToken = normalized.slice(-1);
  const suit = SUIT_ALIASES.get(suitToken);

  if (!suit) {
    throw new Error(`${raw} is missing a valid suit.`);
  }

  const rank = normalized.slice(0, -1);
  if (!RANK_VALUES.has(rank)) {
    throw new Error(`${raw} has an invalid rank.`);
  }

  return makeCard(rank, suit);
}

function isIgnoredInputCharacter(character) {
  return /[\s,;]/.test(character);
}

function inputSnippet(input, index) {
  const snippet = input.slice(index, index + 4).trim();
  return snippet || "the end of the input";
}

export function parseCardsInput(input) {
  const raw = String(input ?? "");
  const cards = [];
  let index = 0;

  while (index < raw.length) {
    const current = raw[index];

    if (isIgnoredInputCharacter(current)) {
      index += 1;
      continue;
    }

    const remaining = raw.slice(index).toUpperCase();
    let rank = "";

    if (remaining.startsWith("10")) {
      rank = "10";
      index += 2;
    } else {
      const rankToken = raw[index].toUpperCase();

      if (RANK_VALUES.has(rankToken) && rankToken !== "10") {
        rank = rankToken;
        index += 1;
      } else {
        throw new Error(`Could not parse a card starting at "${inputSnippet(raw, index)}".`);
      }
    }

    if (index >= raw.length) {
      throw new Error(`${rank} is missing a valid suit.`);
    }

    const suitToken = raw[index].toUpperCase();
    const suit = SUIT_ALIASES.get(suitToken);

    if (!suit) {
      throw new Error(`${rank}${raw[index]} is missing a valid suit.`);
    }

    cards.push(makeCard(rank, suit));
    index += 1;
  }

  return cards;
}

export function parseCardList(input) {
  return parseCardsInput(input);
}

export function formatCards(cards, style = "symbol") {
  return cards.map((card) => (style === "text" ? card.text : card.label)).join(" ");
}

export function validateSixCards(cards) {
  if (cards.length !== 6) {
    throw new Error("Enter exactly 6 cards.");
  }

  const ids = new Set(cards.map((card) => card.id));
  if (ids.size !== cards.length) {
    throw new Error("Each card must be unique.");
  }
}

function ensureUniqueCards(cards) {
  const ids = new Set(cards.map((card) => card.id));
  if (ids.size !== cards.length) {
    throw new Error("Cards must be unique.");
  }
}

function cardSet(cards) {
  return new Set(cards.map((card) => card.id));
}

function hasAnyCard(cards, ids) {
  return cards.some((card) => ids.has(card.id));
}

export function scoreFifteens(cards) {
  let score = 0;
  const combinationCount = 1 << cards.length;

  for (let mask = 1; mask < combinationCount; mask += 1) {
    let sum = 0;

    for (let index = 0; index < cards.length; index += 1) {
      if ((mask & (1 << index)) !== 0) {
        sum += cards[index].value;
      }
    }

    if (sum === 15) {
      score += 2;
    }
  }

  return score;
}

export function scorePairs(cards) {
  let score = 0;

  for (let left = 0; left < cards.length; left += 1) {
    for (let right = left + 1; right < cards.length; right += 1) {
      if (cards[left].rank === cards[right].rank) {
        score += 2;
      }
    }
  }

  return score;
}

export function scoreRuns(cards) {
  const counts = new Map();

  for (const card of cards) {
    counts.set(card.rankValue, (counts.get(card.rankValue) ?? 0) + 1);
  }

  const ranks = [...counts.keys()].sort((a, b) => a - b);
  let longestRunLength = 0;
  let multipliedRunCount = 0;

  for (let start = 0; start < ranks.length; start += 1) {
    let multiplicity = 1;

    for (let end = start; end < ranks.length; end += 1) {
      if (end > start && ranks[end] !== ranks[end - 1] + 1) {
        break;
      }

      multiplicity *= counts.get(ranks[end]);
      const runLength = end - start + 1;

      if (runLength >= 3) {
        if (runLength > longestRunLength) {
          longestRunLength = runLength;
          multipliedRunCount = multiplicity;
        } else if (runLength === longestRunLength) {
          multipliedRunCount += multiplicity;
        }
      }
    }
  }

  return longestRunLength * multipliedRunCount;
}

export function scoreFlush(handCards, cutCard, isCrib = false) {
  const suit = handCards[0]?.suit;

  if (!suit || !handCards.every((card) => card.suit === suit)) {
    return 0;
  }

  if (cutCard.suit === suit) {
    return 5;
  }

  return isCrib ? 0 : 4;
}

export function scoreNobs(handCards, cutCard) {
  return handCards.some((card) => card.rank === "J" && card.suit === cutCard.suit) ? 1 : 0;
}

export function scoreHandDetails(handCards, cutCard, isCrib = false) {
  if (handCards.length !== 4) {
    throw new Error("A cribbage hand must contain exactly 4 cards plus a cut card.");
  }

  const cards = [...handCards, cutCard];
  ensureUniqueCards(cards);

  const fifteens = scoreFifteens(cards);
  const pairs = scorePairs(cards);
  const runs = scoreRuns(cards);
  const flush = scoreFlush(handCards, cutCard, isCrib);
  const nobs = scoreNobs(handCards, cutCard);

  return {
    fifteens,
    pairs,
    runs,
    flush,
    nobs,
    total: fifteens + pairs + runs + flush + nobs,
  };
}

export function scoreHandWithBreakdown(handCards, cutCard, isCrib = false) {
  const details = scoreHandDetails(handCards, cutCard, isCrib);
  const breakdown = {
    fifteens: details.fifteens,
    pairs: details.pairs,
    runs: details.runs,
    flush: details.flush,
    nobs: details.nobs,
  };

  return {
    total: details.total,
    breakdown,
  };
}

export function scoreHand(handCards, cutCard, isCrib = false) {
  return scoreHandWithBreakdown(handCards, cutCard, isCrib).total;
}

export function calculateActualResult({
  keptCards,
  discardedCards,
  cutCard,
  opponentCribCards = [],
  cribMode = "my",
  knownCards = [...keptCards, ...discardedCards],
}) {
  if (keptCards.length !== 4) {
    throw new Error("The kept hand must contain exactly 4 cards.");
  }

  if (discardedCards.length !== 2) {
    throw new Error("The discarded cards must contain exactly 2 cards.");
  }

  ensureUniqueCards(knownCards);

  const knownIds = cardSet(knownCards);
  if (knownIds.has(cutCard.id)) {
    throw new Error("Cut card cannot be one of your 6 known cards.");
  }

  const handResult = scoreHandWithBreakdown(keptCards, cutCard, false);

  if (cribMode !== "my") {
    return {
      keptCards,
      discardedCards,
      cutCard,
      opponentCribCards: [],
      cribMode,
      handScore: handResult.total,
      cribScore: null,
      handBreakdown: handResult.breakdown,
      cribBreakdown: null,
      isComplete: true,
      totalScore: handResult.total,
    };
  }

  if (opponentCribCards.length === 0) {
    return {
      keptCards,
      discardedCards,
      cutCard,
      opponentCribCards: [],
      cribMode,
      handScore: handResult.total,
      cribScore: null,
      handBreakdown: handResult.breakdown,
      cribBreakdown: null,
      isComplete: false,
      totalScore: handResult.total,
    };
  }

  if (opponentCribCards.length !== 2) {
    throw new Error("Enter exactly 2 opponent crib cards.");
  }

  if (cardSet(opponentCribCards).size !== opponentCribCards.length) {
    throw new Error("Opponent crib cards must be unique.");
  }

  if (hasAnyCard(opponentCribCards, knownIds)) {
    throw new Error("Opponent crib cards cannot duplicate your known cards.");
  }

  if (opponentCribCards.some((card) => card.id === cutCard.id)) {
    throw new Error("Opponent crib cards cannot duplicate the cut card.");
  }

  const cribResult = scoreHandWithBreakdown([...discardedCards, ...opponentCribCards], cutCard, true);

  return {
    keptCards,
    discardedCards,
    cutCard,
    opponentCribCards,
    cribMode,
    handScore: handResult.total,
    cribScore: cribResult.total,
    handBreakdown: handResult.breakdown,
    cribBreakdown: cribResult.breakdown,
    isComplete: true,
    totalScore: handResult.total + cribResult.total,
  };
}

function discardPairs(cards) {
  const pairs = [];

  for (let left = 0; left < cards.length; left += 1) {
    for (let right = left + 1; right < cards.length; right += 1) {
      pairs.push([left, right]);
    }
  }

  return pairs;
}

function scoreCacheKey(handCards, cutCard, isCrib) {
  const handKey = handCards
    .map((card) => card.id)
    .sort()
    .join("-");

  return `${isCrib ? "crib" : "hand"}:${handKey}|${cutCard.id}`;
}

function cachedScore(handCards, cutCard, isCrib, cache) {
  const key = scoreCacheKey(handCards, cutCard, isCrib);
  const cached = cache.get(key);

  if (cached !== undefined) {
    return cached;
  }

  const score = scoreHand(handCards, cutCard, isCrib);
  cache.set(key, score);
  return score;
}

function averageHandScore(handCards, cutCards, cache) {
  let total = 0;

  for (const cutCard of cutCards) {
    total += cachedScore(handCards, cutCard, false, cache);
  }

  return total / cutCards.length;
}

function normalizeCribOwner(cribOwner) {
  return cribOwner === "opponent" || cribOwner === "opponent-crib" ? "opponent" : "my";
}

function normalizeCribEVModel(model) {
  return model === "realistic" ? "realistic" : "random";
}

function hasTenValueLowCard(discardPair) {
  const [left, right] = discardPair;
  const leftIsTenValue = left.value === 10;
  const rightIsTenValue = right.value === 10;

  return (
    (leftIsTenValue && right.rankValue <= 4) ||
    (rightIsTenValue && left.rankValue <= 4)
  );
}

export function getOpponentDiscardWeight(discardPair, cribOwner = "my", model = "random") {
  if (normalizeCribEVModel(model) === "random") {
    return 1;
  }

  const [left, right] = discardPair;
  const owner = normalizeCribOwner(cribOwner);
  const rankGap = Math.abs(left.rankValue - right.rankValue);
  const containsFive = left.rank === "5" || right.rank === "5";
  const isPair = left.rank === right.rank;
  const sumsToFifteen = left.value + right.value === 15;
  const bothStrongCribRanks = STRONG_CRIB_RANKS.has(left.rank) && STRONG_CRIB_RANKS.has(right.rank);
  const sameSuitAndClose = left.suit === right.suit && rankGap <= 2;
  const tenValueLowCard = hasTenValueLowCard(discardPair) && !sumsToFifteen;
  let weight = 1;

  if (owner === "my") {
    if (containsFive) weight *= 0.15;
    if (isPair) weight *= 0.35;
    if (sumsToFifteen) weight *= 0.35;
    if (rankGap === 1) weight *= 0.5;
    if (rankGap === 2) weight *= 0.7;
    if (bothStrongCribRanks) weight *= 0.65;
    if (sameSuitAndClose) weight *= 0.8;
    if (rankGap >= 5) weight *= 1.25;
    if (tenValueLowCard) weight *= 1.15;
  } else {
    if (containsFive) weight *= 2.2;
    if (isPair) weight *= 1.7;
    if (sumsToFifteen) weight *= 1.8;
    if (rankGap === 1) weight *= 1.6;
    if (rankGap === 2) weight *= 1.3;
    if (bothStrongCribRanks) weight *= 1.35;
    if (sameSuitAndClose) weight *= 1.15;
    if (rankGap >= 5) weight *= 0.8;
    if (tenValueLowCard) weight *= 0.85;
  }

  return Math.max(MIN_OPPONENT_DISCARD_WEIGHT, weight);
}

function calculateHandCutStats(handCards, cutCards, cache) {
  let total = 0;
  const cuts = [];

  for (const cutCard of cutCards) {
    const score = cachedScore(handCards, cutCard, false, cache);
    total += score;
    cuts.push({ cutCard, score });
  }

  return {
    average: total / cutCards.length,
    cuts,
  };
}

function calculateCribCutStats(userDiscards, unknownDeck, cache, cribOwner = "my", model = "random") {
  const cutTotals = new Map(
    unknownDeck.map((cutCard) => [cutCard.id, { cutCard, total: 0, weight: 0 }]),
  );
  let total = 0;
  let totalWeight = 0;
  const cribEVModel = normalizeCribEVModel(model);

  for (let left = 0; left < unknownDeck.length; left += 1) {
    for (let right = left + 1; right < unknownDeck.length; right += 1) {
      const opponentDiscards = [unknownDeck[left], unknownDeck[right]];
      const cribHand = [...userDiscards, ...opponentDiscards];
      const opponentDiscardWeight = getOpponentDiscardWeight(opponentDiscards, cribOwner, cribEVModel);

      for (let cut = 0; cut < unknownDeck.length; cut += 1) {
        if (cut === left || cut === right) {
          continue;
        }

        const cutCard = unknownDeck[cut];
        const score = cachedScore(cribHand, cutCard, true, cache);
        const cutTotal = cutTotals.get(cutCard.id);

        total += score * opponentDiscardWeight;
        totalWeight += opponentDiscardWeight;
        cutTotal.total += score * opponentDiscardWeight;
        cutTotal.weight += opponentDiscardWeight;
      }
    }
  }

  return {
    average: total / totalWeight,
    cuts: unknownDeck.map((cutCard) => {
      const cutTotal = cutTotals.get(cutCard.id);

      return {
        cutCard,
        average: cutTotal.total / cutTotal.weight,
      };
    }),
  };
}

function averageCribScore(userDiscards, unknownDeck, cache, cribOwner = "my", model = "random") {
  return calculateCribCutStats(userDiscards, unknownDeck, cache, cribOwner, model).average;
}

function chooseBestCut(cutValues, direction = "max") {
  const epsilon = 1e-9;
  let bestValue = direction === "min" ? Infinity : -Infinity;
  let cards = [];

  for (const { cutCard, value } of cutValues) {
    const isBetter =
      direction === "min" ? value < bestValue - epsilon : value > bestValue + epsilon;
    const isTie = Math.abs(value - bestValue) <= epsilon;

    if (isBetter) {
      bestValue = value;
      cards = [cutCard];
    } else if (isTie) {
      cards.push(cutCard);
    }
  }

  return { cards, value: bestValue };
}

export function calculateBestHandCut(handCards, cutCards, cache = new Map()) {
  const handStats = calculateHandCutStats(handCards, cutCards, cache);

  return chooseBestCut(
    handStats.cuts.map(({ cutCard, score }) => ({ cutCard, value: score })),
    "max",
  );
}

export function calculateBestCribCut(
  userDiscards,
  unknownDeck,
  cribOwner = "my",
  cache = new Map(),
  cribEVModel = "random",
) {
  const cribStats = calculateCribCutStats(userDiscards, unknownDeck, cache, cribOwner, cribEVModel);
  const direction = normalizeCribOwner(cribOwner) === "opponent" ? "min" : "max";

  return chooseBestCut(
    cribStats.cuts.map(({ cutCard, average }) => ({ cutCard, value: average })),
    direction,
  );
}

export function calculateBestTotalCut(
  handCards,
  userDiscards,
  unknownDeck,
  cribOwner = "my",
  cache = new Map(),
  cribEVModel = "random",
) {
  const handStats = calculateHandCutStats(handCards, unknownDeck, cache);
  const cribStats = calculateCribCutStats(userDiscards, unknownDeck, cache, cribOwner, cribEVModel);
  const sign = normalizeCribOwner(cribOwner) === "opponent" ? -1 : 1;

  return chooseBestCut(
    handStats.cuts.map(({ cutCard, score }, index) => ({
      cutCard,
      value: score + sign * cribStats.cuts[index].average,
    })),
    "max",
  );
}

function calculateCutAnalysis(handCards, userDiscards, unknownDeck, cribOwner, cache, cribEVModel) {
  const handStats = calculateHandCutStats(handCards, unknownDeck, cache);
  const cribStats = calculateCribCutStats(userDiscards, unknownDeck, cache, cribOwner, cribEVModel);
  const normalizedCribOwner = normalizeCribOwner(cribOwner);
  const sign = normalizedCribOwner === "opponent" ? -1 : 1;
  const bestCribDirection = normalizedCribOwner === "opponent" ? "min" : "max";

  const bestHandCut = chooseBestCut(
    handStats.cuts.map(({ cutCard, score }) => ({ cutCard, value: score })),
    "max",
  );
  const bestCribCut = chooseBestCut(
    cribStats.cuts.map(({ cutCard, average }) => ({ cutCard, value: average })),
    bestCribDirection,
  );
  const bestTotalCut = chooseBestCut(
    handStats.cuts.map(({ cutCard, score }, index) => ({
      cutCard,
      value: score + sign * cribStats.cuts[index].average,
    })),
    "max",
  );

  return {
    bestHandCut,
    bestCribCut,
    bestTotalCut,
    handEV: handStats.average,
    cribEV: cribStats.average,
  };
}

export function calculateDiscardOptions(cards, cribOwner = "my", cribEVModel = "random") {
  validateSixCards(cards);

  const knownIds = new Set(cards.map((card) => card.id));
  const unknownDeck = STANDARD_DECK.filter((card) => !knownIds.has(card.id));
  const cache = new Map();
  const sign = normalizeCribOwner(cribOwner) === "opponent" ? -1 : 1;

  const options = discardPairs(cards).map(([left, right]) => {
    const discard = [cards[left], cards[right]];
    const hand = cards.filter((_, index) => index !== left && index !== right);
    const cutAnalysis = calculateCutAnalysis(hand, discard, unknownDeck, cribOwner, cache, cribEVModel);
    const handEV = cutAnalysis.handEV;
    const cribEV = cutAnalysis.cribEV;

    return {
      rank: 0,
      discard,
      hand,
      bestHandCut: cutAnalysis.bestHandCut,
      bestCribCut: cutAnalysis.bestCribCut,
      bestTotalCut: cutAnalysis.bestTotalCut,
      handEV,
      cribEV,
      totalEV: handEV + sign * cribEV,
    };
  });

  options.sort((a, b) => {
    if (b.totalEV !== a.totalEV) {
      return b.totalEV - a.totalEV;
    }

    if (b.handEV !== a.handEV) {
      return b.handEV - a.handEV;
    }

    return formatCards(a.discard, "text").localeCompare(formatCards(b.discard, "text"));
  });

  return options.map((option, index) => ({ ...option, rank: index + 1 }));
}
