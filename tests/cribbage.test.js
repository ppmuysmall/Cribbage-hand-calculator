import {
  calculateActualResult,
  calculateBestCribCut,
  calculateBestHandCut,
  calculateBestTotalCut,
  calculateDiscardOptions,
  parseCard,
  parseCardsInput,
  getOpponentDiscardWeight,
  scoreFlush,
  scoreHand,
  scoreHandDetails,
  scoreHandWithBreakdown,
  scorePairs,
  scoreRuns,
} from "../src/cribbage.js";
import { formatBestCutCards, formatBestCutSummary } from "../src/formatting.js";
import {
  getDiscardDropdownOptions,
  getDiscardOptionByRank,
  getVisibleDiscardOptions,
  normalizeSelectedDiscardRank,
} from "../src/tableView.js";

function cards(values) {
  return values.map(parseCard);
}

function cardIds(values) {
  return values.map((card) => card.id).join(" ");
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

function assertClose(actual, expected, message, tolerance = 0.000001) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

function assertThrows(callback, expectedMessage, message) {
  try {
    callback();
  } catch (error) {
    if (!error.message.includes(expectedMessage)) {
      throw new Error(`${message}: expected "${expectedMessage}", received "${error.message}"`);
    }

    return;
  }

  throw new Error(`${message}: expected an error`);
}

function assertCardResult(actual, expected, message) {
  assertEqual(cardIds(actual.cards), cardIds(expected.cards), `${message} cards`);
  assertClose(actual.value, expected.value, `${message} value`);
}

function chooseExpectedBest(values, direction = "max") {
  const epsilon = 1e-9;
  let bestValue = direction === "min" ? Infinity : -Infinity;
  let bestCards = [];

  for (const item of values) {
    const isBetter =
      direction === "min" ? item.value < bestValue - epsilon : item.value > bestValue + epsilon;
    const isTie = Math.abs(item.value - bestValue) <= epsilon;

    if (isBetter) {
      bestValue = item.value;
      bestCards = [item.cutCard];
    } else if (isTie) {
      bestCards.push(item.cutCard);
    }
  }

  return { cards: bestCards, value: bestValue };
}

function averageCribScoreForCut(userDiscards, unknownDeck, cutCard) {
  const availableCards = unknownDeck.filter((card) => card.id !== cutCard.id);
  let total = 0;
  let count = 0;

  for (let left = 0; left < availableCards.length; left += 1) {
    for (let right = left + 1; right < availableCards.length; right += 1) {
      total += scoreHand([...userDiscards, availableCards[left], availableCards[right]], cutCard, true);
      count += 1;
    }
  }

  return total / count;
}

function expectedBestCribCut(userDiscards, unknownDeck, cribOwner = "my") {
  const direction = cribOwner === "opponent" ? "min" : "max";
  const values = unknownDeck.map((cutCard) => ({
    cutCard,
    value: averageCribScoreForCut(userDiscards, unknownDeck, cutCard),
  }));

  return chooseExpectedBest(values, direction);
}

function expectedBestTotalCut(handCards, userDiscards, unknownDeck, cribOwner = "my") {
  const sign = cribOwner === "opponent" ? -1 : 1;
  const values = unknownDeck.map((cutCard) => ({
    cutCard,
    value:
      scoreHand(handCards, cutCard) +
      sign * averageCribScoreForCut(userDiscards, unknownDeck, cutCard),
  }));

  return chooseExpectedBest(values, "max");
}

export function runScoringTests() {
  const results = [];

  function test(name, callback) {
    try {
      callback();
      results.push({ name, passed: true });
    } catch (error) {
      results.push({ name, passed: false, error: error.message });
    }
  }

  test("Parser accepts spaced, unspaced, and symbol card input", () => {
    const expected = "3D 4H 6S 8C 10H JD";

    assertEqual(cardIds(parseCardsInput("3D 4H 6S 8C 10H JD")), expected, "Spaced text input");
    assertEqual(cardIds(parseCardsInput("3D4H6S8C10HJD")), expected, "Unspaced text input");
    assertEqual(cardIds(parseCardsInput("3♦4♥6♠8♣10♥J♦")), expected, "Unspaced symbol input");
  });

  test("29 hand scores 29", () => {
    const hand = cards(["5C", "5D", "5H", "JS"]);
    const cut = parseCard("5S");
    assertEqual(scoreHand(hand, cut), 29, "5C 5D 5H JS with 5S cut");
  });

  test("A-2-3-4 with 5 cut contains a 5-card run", () => {
    const hand = cards(["AS", "2D", "3H", "4C"]);
    const cut = parseCard("5S");
    const details = scoreHandDetails(hand, cut);
    assertEqual(details.runs, 5, "Run score");
    assertEqual(details.total, 7, "Total score includes the fifteen");
  });

  test("5-5-6-7 with 8 cut scores double runs correctly", () => {
    const hand = cards(["5C", "5D", "6H", "7S"]);
    const cut = parseCard("8C");
    const details = scoreHandDetails(hand, cut);
    assertEqual(details.runs, 8, "Double run score");
    assertEqual(details.total, 12, "Total score");
  });

  test("Four of a kind scores 12 from pairs", () => {
    const fiveCards = cards(["9C", "9D", "9H", "9S", "KC"]);
    assertEqual(scorePairs(fiveCards), 12, "Pair score");
    assertEqual(scoreHand(fiveCards.slice(0, 4), fiveCards[4]), 12, "Total score");
  });

  test("Crib flush only scores when all 5 cards match suit", () => {
    const hand = cards(["AC", "3C", "7C", "JC"]);
    assertEqual(scoreFlush(hand, parseCard("9D"), true), 0, "Crib 4-card flush");
    assertEqual(scoreFlush(hand, parseCard("9C"), true), 5, "Crib 5-card flush");
  });

  test("Regular hand 4-card flush scores without a matching cut", () => {
    const hand = cards(["AC", "3C", "7C", "JC"]);
    assertEqual(scoreFlush(hand, parseCard("9D"), false), 4, "Regular 4-card flush");
  });

  test("Runs are not double-counted below the longest run", () => {
    const hand = cards(["4S", "5C", "5D", "6H"]);
    const cut = parseCard("7S");
    assertEqual(scoreRuns([...hand, cut]), 8, "Two 4-card runs");
  });

  test("Best Hand Cut helper finds the highest scoring cut", () => {
    const hand = cards(["5C", "5D", "5H", "JS"]);
    const cutCards = cards(["5S", "KC", "2D"]);
    const best = calculateBestHandCut(hand, cutCards);

    assertEqual(cardIds(best.cards), "5S", "Best cut card");
    assertEqual(best.value, 29, "Best cut score");
  });

  test("Best Crib Cut helper matches brute force cut averages", () => {
    const userDiscards = cards(["AC", "KD"]);
    const unknownDeck = cards(["5H", "9C", "10D", "JS", "QC", "2S"]);
    const bestMyCrib = calculateBestCribCut(userDiscards, unknownDeck, "my");
    const bestOpponentCrib = calculateBestCribCut(userDiscards, unknownDeck, "opponent");

    assertCardResult(bestMyCrib, expectedBestCribCut(userDiscards, unknownDeck, "my"), "My crib");
    assertCardResult(
      bestOpponentCrib,
      expectedBestCribCut(userDiscards, unknownDeck, "opponent"),
      "Opponent crib",
    );
  });

  test("Best Total Cut helper matches brute force user-perspective totals", () => {
    const hand = cards(["5C", "6D", "7H", "8S"]);
    const userDiscards = cards(["AC", "KD"]);
    const unknownDeck = cards(["5H", "9C", "10D", "JS", "QC", "2S"]);
    const best = calculateBestTotalCut(hand, userDiscards, unknownDeck, "opponent");

    assertCardResult(
      best,
      expectedBestTotalCut(hand, userDiscards, unknownDeck, "opponent"),
      "Opponent crib total",
    );
  });

  test("Opponent discard weight returns 1 for random model", () => {
    assertEqual(getOpponentDiscardWeight(cards(["5C", "5D"]), "my", "random"), 1, "My crib random weight");
    assertEqual(
      getOpponentDiscardWeight(cards(["5C", "5D"]), "opponent", "random"),
      1,
      "Opponent crib random weight",
    );
  });

  test("Realistic model penalizes throwing a 5 into my crib", () => {
    const riskyFive = getOpponentDiscardWeight(cards(["5C", "KD"]), "my", "realistic");
    const saferDiscard = getOpponentDiscardWeight(cards(["2C", "KD"]), "my", "realistic");

    assertEqual(riskyFive < saferDiscard, true, "5 discard should be less likely into my crib");
  });

  test("Realistic model rewards throwing a 5 into opponent crib", () => {
    const cribFriendlyFive = getOpponentDiscardWeight(cards(["5C", "KD"]), "opponent", "realistic");
    const awkwardDiscard = getOpponentDiscardWeight(cards(["2C", "KD"]), "opponent", "realistic");

    assertEqual(cribFriendlyFive > awkwardDiscard, true, "5 discard should be more likely into opponent crib");
  });

  test("Realistic model penalizes pairs and fifteens for my crib", () => {
    const safeDiscard = getOpponentDiscardWeight(cards(["2C", "KD"]), "my", "realistic");
    const pairDiscard = getOpponentDiscardWeight(cards(["8C", "8D"]), "my", "realistic");
    const fifteenDiscard = getOpponentDiscardWeight(cards(["7C", "8D"]), "my", "realistic");

    assertEqual(pairDiscard < safeDiscard, true, "Pair should be penalized into my crib");
    assertEqual(fifteenDiscard < safeDiscard, true, "Fifteen should be penalized into my crib");
  });

  test("Realistic model rewards pairs and fifteens for opponent crib", () => {
    const awkwardDiscard = getOpponentDiscardWeight(cards(["2C", "KD"]), "opponent", "realistic");
    const pairDiscard = getOpponentDiscardWeight(cards(["8C", "8D"]), "opponent", "realistic");
    const fifteenDiscard = getOpponentDiscardWeight(cards(["7C", "8D"]), "opponent", "realistic");

    assertEqual(pairDiscard > awkwardDiscard, true, "Pair should be rewarded into opponent crib");
    assertEqual(fifteenDiscard > awkwardDiscard, true, "Fifteen should be rewarded into opponent crib");
  });

  test("Realistic crib EV differs from random crib EV", () => {
    const dealt = cards(["5C", "5D", "6H", "7S", "8C", "JD"]);
    const randomOptions = calculateDiscardOptions(dealt, "my", "random");
    const realisticOptions = calculateDiscardOptions(dealt, "my", "realistic");
    const realisticByDiscard = new Map(
      realisticOptions.map((option) => [cardIds(option.discard), option.cribEV]),
    );
    const hasDifferentCribEV = randomOptions.some((option) => {
      const realisticCribEV = realisticByDiscard.get(cardIds(option.discard));

      return Math.abs(option.cribEV - realisticCribEV) > 0.000001;
    });

    assertEqual(hasDifferentCribEV, true, "Realistic crib EV should differ from random");
  });

  test("Best-cut formatter groups tied same-rank cuts", () => {
    const bestCut = { cards: cards(["5S", "5H", "5D"]), value: 16 };

    assertEqual(formatBestCutCards(bestCut.cards), "Any 5", "Grouped cut cards");
    assertEqual(formatBestCutSummary(bestCut, "pts"), "Any 5 — 16 pts", "Grouped summary");
  });

  test("Best-cut formatter groups multiple tied ranks separately", () => {
    const bestCut = { cards: cards(["5S", "JS", "5H", "JH"]), value: 12 };

    assertEqual(formatBestCutCards(bestCut.cards), "Any 5, Any J", "Grouped cut cards");
    assertEqual(formatBestCutSummary(bestCut, "total", 2), "Any 5, Any J — 12.00 total", "Grouped summary");
  });

  test("Discard table view shows top 3 by default", () => {
    const options = Array.from({ length: 15 }, (_, index) => ({ rank: index + 1 }));

    assertEqual(getVisibleDiscardOptions(options, false).length, 3, "Collapsed row count");
    assertEqual(getVisibleDiscardOptions(options, false).map((option) => option.rank).join(","), "1,2,3", "Collapsed ranks");
  });

  test("Discard table view expands to all 15 and collapses back to 3", () => {
    const options = Array.from({ length: 15 }, (_, index) => ({ rank: index + 1 }));

    assertEqual(getVisibleDiscardOptions(options, true).length, 15, "Expanded row count");
    assertEqual(getVisibleDiscardOptions(options, false).length, 3, "Collapsed row count");
  });

  test("Discard table selection resets to top when hidden by collapse", () => {
    const options = Array.from({ length: 15 }, (_, index) => ({ rank: index + 1 }));

    assertEqual(normalizeSelectedDiscardRank(options, 8, false), 1, "Hidden selection reset");
    assertEqual(normalizeSelectedDiscardRank(options, 2, false), 2, "Visible selection preserved");
  });

  test("Actual-result dropdown options include all discards in EV order", () => {
    const dealt = cards(["5C", "5D", "6H", "7S", "8C", "JD"]);
    const options = calculateDiscardOptions(dealt, "my");
    const dropdownOptions = getDiscardDropdownOptions(options);

    assertEqual(dropdownOptions.length, 15, "Dropdown option count");
    assertEqual(dropdownOptions.map((option) => option.value).join(","), "1,2,3,4,5,6,7,8,9,10,11,12,13,14,15", "Dropdown order");
    assertEqual(dropdownOptions[0].label, cardIds(options[0].discard), "Dropdown label shows only discarded cards");
    assertEqual(dropdownOptions[0].label.includes("Keep"), false, "Dropdown label omits kept hand");
    assertEqual(dropdownOptions[0].label.includes("Total EV"), false, "Dropdown label omits total EV");
  });

  test("Actual-result dropdown defaults to the top-ranked discard", () => {
    const dealt = cards(["5C", "5D", "6H", "7S", "8C", "JD"]);
    const options = calculateDiscardOptions(dealt, "my");
    const [defaultOption] = getDiscardDropdownOptions(options);

    assertEqual(defaultOption.value, String(options[0].rank), "Default dropdown rank");
  });

  test("Selecting a dropdown discard changes the cards used for actual scoring", () => {
    const dealt = cards(["5C", "5D", "6H", "7S", "8C", "JD"]);
    const options = calculateDiscardOptions(dealt, "my");
    const selected = getDiscardOptionByRank(options, 3);
    const result = calculateActualResult({
      keptCards: selected.hand,
      discardedCards: selected.discard,
      cutCard: parseCard("9S"),
      cribMode: "my",
      knownCards: dealt,
    });

    assertEqual(cardIds(result.keptCards), cardIds(selected.hand), "Selected kept cards");
    assertEqual(cardIds(result.discardedCards), cardIds(selected.discard), "Selected discarded cards");
    assertEqual(result.cribScore, null, "Hand-only until crib cards are known");
  });

  test("Score breakdown returns category scores for a known hand", () => {
    const result = scoreHandWithBreakdown(cards(["5C", "5D", "6H", "7S"]), parseCard("8C"));

    assertEqual(result.total, 12, "Total score");
    assertEqual(result.breakdown.fifteens, 2, "Fifteens");
    assertEqual(result.breakdown.pairs, 2, "Pairs");
    assertEqual(result.breakdown.runs, 8, "Runs");
    assertEqual(result.breakdown.flush, 0, "Flush");
    assertEqual(result.breakdown.nobs, 0, "Nobs");
  });

  test("29-hand breakdown totals correctly", () => {
    const result = scoreHandWithBreakdown(cards(["5C", "5D", "5H", "JS"]), parseCard("5S"));

    assertEqual(result.total, 29, "Total score");
    assertEqual(result.breakdown.fifteens, 16, "Fifteens");
    assertEqual(result.breakdown.pairs, 12, "Pairs");
    assertEqual(result.breakdown.runs, 0, "Runs");
    assertEqual(result.breakdown.flush, 0, "Flush");
    assertEqual(result.breakdown.nobs, 1, "Nobs");
  });

  test("Regular hand flush breakdown works", () => {
    const result = scoreHandWithBreakdown(cards(["AC", "3C", "7C", "JC"]), parseCard("9D"));

    assertEqual(result.total, 4, "Total score");
    assertEqual(result.breakdown.flush, 4, "Flush");
  });

  test("Crib flush breakdown only scores when all 5 cards match suit", () => {
    const cribNoFlush = scoreHandWithBreakdown(cards(["AC", "3C", "7C", "JC"]), parseCard("9D"), true);
    const cribFlush = scoreHandWithBreakdown(cards(["AC", "3C", "7C", "JC"]), parseCard("9C"), true);

    assertEqual(cribNoFlush.breakdown.flush, 0, "Crib 4-card flush");
    assertEqual(cribNoFlush.total, 0, "Crib 4-card flush total");
    assertEqual(cribFlush.breakdown.flush, 5, "Crib 5-card flush");
    assertEqual(cribFlush.breakdown.nobs, 1, "Crib nobs");
    assertEqual(cribFlush.total, 6, "Crib 5-card flush total");
  });

  test("Actual result scoring counts hand and crib for my crib", () => {
    const keptCards = cards(["AS", "2D", "3H", "4C"]);
    const discardedCards = cards(["5C", "JD"]);
    const cutCard = parseCard("5S");
    const opponentCribCards = cards(["5H", "5D"]);
    const result = calculateActualResult({
      keptCards,
      discardedCards,
      cutCard,
      opponentCribCards,
      cribMode: "my",
      knownCards: [...keptCards, ...discardedCards],
    });

    assertEqual(result.handScore, 7, "Hand score");
    assertEqual(result.cribScore, 28, "Crib score");
    assertEqual(result.totalScore, 35, "Total score");
  });

  test("Actual result scoring allows my-crib hand-only scoring", () => {
    const keptCards = cards(["AS", "2D", "3H", "4C"]);
    const discardedCards = cards(["5C", "JD"]);
    const result = calculateActualResult({
      keptCards,
      discardedCards,
      cutCard: parseCard("5S"),
      cribMode: "my",
      knownCards: [...keptCards, ...discardedCards],
    });

    assertEqual(result.handScore, 7, "Hand score");
    assertEqual(result.handBreakdown.runs, 5, "Hand run breakdown");
    assertEqual(result.cribScore, null, "Crib score not known");
    assertEqual(result.cribBreakdown, null, "Crib breakdown not known");
    assertEqual(result.totalScore, 7, "Known points so far");
    assertEqual(result.isComplete, false, "Incomplete crib result");
  });

  test("Actual result scoring counts only hand for opponent crib", () => {
    const keptCards = cards(["AS", "2D", "3H", "4C"]);
    const discardedCards = cards(["5C", "JD"]);
    const cutCard = parseCard("5S");
    const result = calculateActualResult({
      keptCards,
      discardedCards,
      cutCard,
      cribMode: "opponent",
      knownCards: [...keptCards, ...discardedCards],
    });

    assertEqual(result.handScore, 7, "Hand score");
    assertEqual(result.cribScore, null, "Crib score");
    assertEqual(result.totalScore, 7, "Total score");
  });

  test("Actual result validation rejects cut card duplicating a known card", () => {
    const keptCards = cards(["AS", "2D", "3H", "4C"]);
    const discardedCards = cards(["5C", "JD"]);

    assertThrows(
      () =>
        calculateActualResult({
          keptCards,
          discardedCards,
          cutCard: parseCard("AS"),
          opponentCribCards: cards(["5H", "5D"]),
          cribMode: "my",
          knownCards: [...keptCards, ...discardedCards],
        }),
      "Cut card cannot be one of your 6 known cards",
      "Known cut duplicate",
    );
  });

  test("Actual result validation rejects opponent crib duplicates", () => {
    const keptCards = cards(["AS", "2D", "3H", "4C"]);
    const discardedCards = cards(["5C", "JD"]);
    const cutCard = parseCard("5S");

    assertThrows(
      () =>
        calculateActualResult({
          keptCards,
          discardedCards,
          cutCard,
          opponentCribCards: cards(["AS", "5D"]),
          cribMode: "my",
          knownCards: [...keptCards, ...discardedCards],
        }),
      "Opponent crib cards cannot duplicate your known cards",
      "Opponent known duplicate",
    );
    assertThrows(
      () =>
        calculateActualResult({
          keptCards,
          discardedCards,
          cutCard,
          opponentCribCards: cards(["5S", "5D"]),
          cribMode: "my",
          knownCards: [...keptCards, ...discardedCards],
        }),
      "Opponent crib cards cannot duplicate the cut card",
      "Opponent cut duplicate",
    );
  });

  test("Blank my-crib opponent cards do not error, but invalid entered cards still do", () => {
    const keptCards = cards(["AS", "2D", "3H", "4C"]);
    const discardedCards = cards(["5C", "JD"]);
    const cutCard = parseCard("5S");
    const knownCards = [...keptCards, ...discardedCards];
    const blankResult = calculateActualResult({
      keptCards,
      discardedCards,
      cutCard,
      opponentCribCards: [],
      cribMode: "my",
      knownCards,
    });

    assertEqual(blankResult.handScore, 7, "Blank crib cards hand score");
    assertThrows(
      () =>
        calculateActualResult({
          keptCards,
          discardedCards,
          cutCard,
          opponentCribCards: cards(["9D"]),
          cribMode: "my",
          knownCards,
        }),
      "Enter exactly 2 opponent crib cards",
      "One opponent crib card",
    );
  });

  test("Discard calculator returns all 15 ranked options", () => {
    const dealt = cards(["5C", "5D", "6H", "7S", "8C", "JD"]);
    const options = calculateDiscardOptions(dealt, "my");
    assertEqual(options.length, 15, "Option count");
    assertEqual(options[0].rank, 1, "Top rank");
    assertClose(options[0].totalEV, Math.max(...options.map((option) => option.totalEV)), "Sorted EV");
    assertEqual(options.every((option) => option.bestHandCut.cards.length > 0), true, "Best hand cuts");
    assertEqual(options.every((option) => option.bestCribCut.cards.length > 0), true, "Best crib cuts");
    assertEqual(options.every((option) => option.bestTotalCut.cards.length > 0), true, "Best total cuts");
  });

  return {
    passed: results.filter((result) => result.passed).length,
    failed: results.filter((result) => !result.passed).length,
    results,
  };
}

if (typeof window !== "undefined") {
  window.runScoringTests = runScoringTests;
}
