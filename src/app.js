import {
  STANDARD_DECK,
  calculateActualResult,
  calculateDiscardOptions,
  formatCards,
  getSuits,
  parseCardsInput,
  validateSixCards,
} from "./cribbage.js?v=crib-ev-model";
import { formatBestCutSummary } from "./formatting.js?v=crib-ev-model";
import {
  getDiscardDropdownOptions,
  getDiscardOptionByRank,
  getDiscardToggleLabel,
  getDiscardVisibilityStatus,
  getVisibleDiscardOptions,
} from "./tableView.js?v=crib-ev-model";

const state = {
  selectedCards: [],
  cribOwner: "my",
  cribEVModel: "realistic",
  isSyncingInput: false,
  discardOptions: [],
  selectedOptionRank: null,
  showAllDiscards: false,
};

const elements = {
  manualCards: document.querySelector("#manualCards"),
  selectedCards: document.querySelector("#selectedCards"),
  validation: document.querySelector("#validation"),
  deckGrid: document.querySelector("#deckGrid"),
  calculateButton: document.querySelector("#calculateButton"),
  clearButton: document.querySelector("#clearButton"),
  resultPanel: document.querySelector("#resultPanel"),
  bestDiscard: document.querySelector("#bestDiscard"),
  handEV: document.querySelector("#handEV"),
  cribEV: document.querySelector("#cribEV"),
  totalEV: document.querySelector("#totalEV"),
  resultsTableBody: document.querySelector("#resultsTableBody"),
  discardTableStatus: document.querySelector("#discardTableStatus"),
  toggleDiscardsButton: document.querySelector("#toggleDiscardsButton"),
  elapsedTime: document.querySelector("#elapsedTime"),
  actualSelectedRank: document.querySelector("#actualSelectedRank"),
  actualDiscardOption: document.querySelector("#actualDiscardOption"),
  actualKeptHand: document.querySelector("#actualKeptHand"),
  actualDiscardedCards: document.querySelector("#actualDiscardedCards"),
  actualCribMode: document.querySelector("#actualCribMode"),
  actualCutCard: document.querySelector("#actualCutCard"),
  opponentCribWrap: document.querySelector("#opponentCribWrap"),
  opponentCribLabel: document.querySelector("#opponentCribLabel"),
  actualOpponentCribCards: document.querySelector("#actualOpponentCribCards"),
  scoreActualButton: document.querySelector("#scoreActualButton"),
  actualValidation: document.querySelector("#actualValidation"),
  actualScoreOutput: document.querySelector("#actualScoreOutput"),
  actualResultCutCard: document.querySelector("#actualResultCutCard"),
  actualResultOpponentWrap: document.querySelector("#actualResultOpponentWrap"),
  actualResultOpponentCards: document.querySelector("#actualResultOpponentCards"),
  actualHandScore: document.querySelector("#actualHandScore"),
  actualHandBreakdown: document.querySelector("#actualHandBreakdown"),
  actualCribScoreMetric: document.querySelector("#actualCribScoreMetric"),
  actualCribScore: document.querySelector("#actualCribScore"),
  actualCribBreakdown: document.querySelector("#actualCribBreakdown"),
  actualTotalScoreLabel: document.querySelector("#actualTotalScoreLabel"),
  actualTotalScore: document.querySelector("#actualTotalScore"),
  actualScoreNote: document.querySelector("#actualScoreNote"),
  cribEVModel: document.querySelector("#cribEVModel"),
  cribInputs: [...document.querySelectorAll('input[name="cribOwner"]')],
};

function renderCard(card, size = "normal") {
  const colorClass = card.suit === "H" || card.suit === "D" ? "is-red" : "is-black";
  return `<span class="mini-card ${colorClass} ${size === "small" ? "mini-card--small" : ""}">${card.label}</span>`;
}

function renderCardGroup(cards, size = "normal") {
  return cards.map((card) => renderCard(card, size)).join("");
}

function cribModeLabel() {
  return state.cribOwner === "my" ? "My crib" : "Opponent's crib";
}

function setValidation(message, type = "neutral") {
  elements.validation.textContent = message;
  elements.validation.dataset.type = type;
}

function setActualValidation(message, type = "neutral") {
  elements.actualValidation.textContent = message;
  elements.actualValidation.dataset.type = type;
}

function selectedIds() {
  return new Set(state.selectedCards.map((card) => card.id));
}

function getSelectedOption() {
  return getDiscardOptionByRank(state.discardOptions, state.selectedOptionRank);
}

function resetActualScore({ clearInputs = true } = {}) {
  setActualValidation("", "neutral");
  elements.actualScoreOutput.hidden = true;
  elements.actualScoreNote.textContent = "";
  elements.actualTotalScoreLabel.textContent = "Total points";

  if (clearInputs) {
    elements.actualCutCard.value = "";
    elements.actualOpponentCribCards.value = "";
  }
}

function resetCalculatedResults() {
  state.discardOptions = [];
  state.selectedOptionRank = null;
  state.showAllDiscards = false;
  elements.resultPanel.hidden = true;
  resetActualScore();
}

function syncManualInput() {
  state.isSyncingInput = true;
  elements.manualCards.value = formatCards(state.selectedCards, "text");
  state.isSyncingInput = false;
}

function updateDeckButtons() {
  const ids = selectedIds();

  for (const button of elements.deckGrid.querySelectorAll("button[data-card-id]")) {
    const isSelected = ids.has(button.dataset.cardId);
    button.classList.toggle("is-selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  }
}

function updateSelectedCards() {
  if (state.selectedCards.length === 0) {
    elements.selectedCards.innerHTML = '<span class="empty-selection">No cards selected</span>';
  } else {
    elements.selectedCards.innerHTML = renderCardGroup(state.selectedCards);
  }
}

function validateSelection() {
  try {
    validateSixCards(state.selectedCards);
    setValidation("Ready to calculate.", "success");
    elements.calculateButton.disabled = false;
    return true;
  } catch (error) {
    const suffix = state.selectedCards.length > 0 ? ` (${state.selectedCards.length}/6 selected)` : "";
    setValidation(`${error.message}${suffix}`, "error");
    elements.calculateButton.disabled = true;
    return false;
  }
}

function renderSelection({ syncInput = true } = {}) {
  if (syncInput) {
    syncManualInput();
  }

  updateDeckButtons();
  updateSelectedCards();
  validateSelection();
}

function createDeckControls() {
  const suits = getSuits();
  const rows = suits
    .map((suit) => {
      const cards = STANDARD_DECK.filter((card) => card.suit === suit.id)
        .map((card) => {
          const colorClass = card.suit === "H" || card.suit === "D" ? "is-red" : "is-black";
          return `
            <button
              class="deck-card ${colorClass}"
              type="button"
              data-card-id="${card.id}"
              aria-pressed="false"
              title="${card.label}"
            >
              <span>${card.rank}</span>
              <span>${suit.symbol}</span>
            </button>
          `;
        })
        .join("");

      return `
        <div class="suit-row" aria-label="${suit.name}">
          <div class="suit-label ${suit.id === "H" || suit.id === "D" ? "is-red" : "is-black"}">${suit.symbol}</div>
          <div class="card-strip">${cards}</div>
        </div>
      `;
    })
    .join("");

  elements.deckGrid.innerHTML = rows;
}

function toggleCard(cardId) {
  const existingIndex = state.selectedCards.findIndex((card) => card.id === cardId);

  if (existingIndex >= 0) {
    state.selectedCards.splice(existingIndex, 1);
    resetCalculatedResults();
    renderSelection();
    return;
  }

  if (state.selectedCards.length >= 6) {
    setValidation("Remove a card before adding another.", "error");
    return;
  }

  const card = STANDARD_DECK.find((deckCard) => deckCard.id === cardId);
  state.selectedCards.push(card);
  resetCalculatedResults();
  renderSelection();
}

function handleManualInput() {
  if (state.isSyncingInput) {
    return;
  }

  const raw = elements.manualCards.value.trim();
  resetCalculatedResults();

  if (!raw) {
    state.selectedCards = [];
    renderSelection({ syncInput: false });
    return;
  }

  try {
    const parsed = parseCardsInput(raw);
    const ids = new Set(parsed.map((card) => card.id));

    if (ids.size !== parsed.length) {
      throw new Error("Each card must be unique.");
    }

    if (parsed.length > 6) {
      throw new Error("Enter exactly 6 cards.");
    }

    state.selectedCards = parsed;
    renderSelection({ syncInput: false });
  } catch (error) {
    updateDeckButtons();
    updateSelectedCards();
    setValidation(error.message, "error");
    elements.calculateButton.disabled = true;
  }
}

function renderResults(options, elapsedMs) {
  const best = options[0];

  state.discardOptions = options;
  state.selectedOptionRank = best.rank;
  state.showAllDiscards = false;

  elements.bestDiscard.innerHTML = renderCardGroup(best.discard);
  elements.handEV.textContent = best.handEV.toFixed(2);
  elements.cribEV.textContent = best.cribEV.toFixed(2);
  elements.totalEV.textContent = best.totalEV.toFixed(2);
  elements.elapsedTime.textContent = `${Math.round(elapsedMs)} ms`;

  renderDiscardTable();
  renderActualDropdown();
  renderActualPanel();
  resetActualScore();

  elements.resultPanel.hidden = false;
}

function renderDiscardTable() {
  const selectedOption = getSelectedOption();
  const visibleOptions = getVisibleDiscardOptions(state.discardOptions, state.showAllDiscards);

  elements.resultsTableBody.innerHTML = visibleOptions
    .map(
      (option) => {
        const isSelected = option.rank === selectedOption?.rank;

        return `
        <tr
          class="discard-row ${isSelected ? "is-selected" : ""}"
          data-rank="${option.rank}"
          tabindex="0"
          aria-selected="${isSelected}"
        >
          <td class="rank-cell">${option.rank}</td>
          <td>${renderCardGroup(option.discard, "small")}</td>
          <td>${renderCardGroup(option.hand, "small")}</td>
          <td class="number-cell total-cell">${option.totalEV.toFixed(2)}</td>
          <td class="cut-cell">${formatBestCutSummary(option.bestTotalCut, "total", 2)}</td>
          <td class="number-cell">${option.handEV.toFixed(2)}</td>
          <td class="cut-cell">${formatBestCutSummary(option.bestHandCut, "pts")}</td>
          <td class="number-cell">${option.cribEV.toFixed(2)}</td>
          <td class="cut-cell">${formatBestCutSummary(option.bestCribCut, "avg", 2)}</td>
        </tr>
      `;
      },
    )
    .join("");

  renderDiscardTableControls();
}

function renderActualDropdown() {
  elements.actualDiscardOption.innerHTML = getDiscardDropdownOptions(state.discardOptions)
    .map((option) => `<option value="${option.value}">${option.label}</option>`)
    .join("");
  elements.actualDiscardOption.value = String(state.selectedOptionRank ?? state.discardOptions[0]?.rank ?? "");
}

function renderDiscardTableControls() {
  elements.discardTableStatus.textContent = getDiscardVisibilityStatus(
    state.discardOptions,
    state.showAllDiscards,
  );
  elements.toggleDiscardsButton.textContent = getDiscardToggleLabel(state.showAllDiscards);
}

function renderActualPanel() {
  const option = getSelectedOption();

  if (!option) {
    return;
  }

  elements.actualSelectedRank.textContent = `Option #${option.rank}`;
  elements.actualKeptHand.innerHTML = renderCardGroup(option.hand, "small");
  elements.actualDiscardedCards.innerHTML = renderCardGroup(option.discard, "small");
  elements.actualCribMode.textContent = cribModeLabel();
  elements.opponentCribWrap.hidden = state.cribOwner !== "my";
  elements.actualCribScoreMetric.hidden = state.cribOwner !== "my";
  elements.opponentCribLabel.textContent =
    state.cribOwner === "my" ? "Opponent crib cards (optional until known)" : "Opponent crib cards";
  elements.actualDiscardOption.value = String(option.rank);

  if (state.cribOwner !== "my") {
    elements.actualOpponentCribCards.value = "";
  }
}

function selectDiscardOption(rank) {
  const option = state.discardOptions.find((discardOption) => discardOption.rank === rank);

  if (!option) {
    return;
  }

  state.selectedOptionRank = rank;
  renderDiscardTable();
  renderActualPanel();
  resetActualScore({ clearInputs: false });
}

function handleActualDropdownChange() {
  state.selectedOptionRank = Number(elements.actualDiscardOption.value);
  renderDiscardTable();
  renderActualPanel();
  resetActualScore({ clearInputs: false });
}

function handleCribEVModelChange() {
  state.cribEVModel = elements.cribEVModel.value;

  if (state.discardOptions.length > 0) {
    void calculate();
  }
}

function toggleDiscardVisibility() {
  state.showAllDiscards = !state.showAllDiscards;
  renderDiscardTable();
  renderActualPanel();
}

function parseExactCardCount(input, count, message) {
  const cards = parseCardsInput(input);

  if (cards.length !== count) {
    throw new Error(message);
  }

  return cards;
}

function parseOptionalOpponentCribCards(input) {
  if (!input) {
    return [];
  }

  return parseExactCardCount(input, 2, "Enter exactly 2 opponent crib cards.");
}

function renderBreakdown(container, breakdown) {
  const rows = [
    ["Fifteens", breakdown.fifteens],
    ["Pairs", breakdown.pairs],
    ["Runs", breakdown.runs],
    ["Flush", breakdown.flush],
    ["Nobs", breakdown.nobs],
  ];

  container.innerHTML = rows
    .map(
      ([label, value]) => `
        <div>
          <dt>${label}</dt>
          <dd>${value}</dd>
        </div>
      `,
    )
    .join("");
}

function renderActualResult(result) {
  elements.actualResultCutCard.innerHTML = renderCard(result.cutCard, "small");
  elements.actualResultOpponentWrap.hidden = result.cribMode !== "my";
  elements.actualCribScoreMetric.hidden = result.cribMode !== "my";
  renderBreakdown(elements.actualHandBreakdown, result.handBreakdown);

  if (result.cribMode === "my") {
    if (result.cribScore === null) {
      elements.actualResultOpponentWrap.hidden = true;
      elements.actualCribScoreMetric.hidden = true;
      elements.actualResultOpponentCards.innerHTML = "";
      elements.actualCribScore.textContent = "";
      elements.actualCribBreakdown.innerHTML = "";
      elements.actualTotalScoreLabel.textContent = "Known points so far";
      elements.actualScoreNote.textContent = "Enter opponent crib cards to calculate crib score and total points.";
    } else {
      elements.actualResultOpponentWrap.hidden = false;
      elements.actualCribScoreMetric.hidden = false;
      elements.actualResultOpponentCards.innerHTML = renderCardGroup(result.opponentCribCards, "small");
      elements.actualCribScore.textContent = result.cribScore;
      renderBreakdown(elements.actualCribBreakdown, result.cribBreakdown);
      elements.actualTotalScoreLabel.textContent = "Total points";
      elements.actualScoreNote.textContent = "";
    }
  } else {
    elements.actualResultOpponentCards.innerHTML = "";
    elements.actualCribBreakdown.innerHTML = "";
    elements.actualTotalScoreLabel.textContent = "Total points";
    elements.actualScoreNote.textContent = "";
  }

  elements.actualHandScore.textContent = result.handScore;
  elements.actualTotalScore.textContent = result.totalScore;
  elements.actualScoreOutput.hidden = false;
}

function scoreActualResult() {
  const option = getSelectedOption();

  if (!option) {
    setActualValidation("Calculate discard options first.", "error");
    return;
  }

  try {
    const [cutCard] = parseExactCardCount(
      elements.actualCutCard.value.trim(),
      1,
      "Enter exactly 1 actual cut card.",
    );
    const opponentCribCards =
      state.cribOwner === "my"
        ? parseOptionalOpponentCribCards(elements.actualOpponentCribCards.value.trim())
        : [];
    const result = calculateActualResult({
      keptCards: option.hand,
      discardedCards: option.discard,
      cutCard,
      opponentCribCards,
      cribMode: state.cribOwner,
      knownCards: state.selectedCards,
    });

    renderActualResult(result);
    setActualValidation("Actual result scored.", "success");
  } catch (error) {
    elements.actualScoreOutput.hidden = true;
    setActualValidation(error.message, "error");
  }
}

async function calculate() {
  if (!validateSelection()) {
    return;
  }

  elements.calculateButton.disabled = true;
  elements.calculateButton.textContent = "Calculating...";
  await new Promise((resolve) => requestAnimationFrame(resolve));

  try {
    const start = performance.now();
    const options = calculateDiscardOptions(state.selectedCards, state.cribOwner, state.cribEVModel);
    const elapsedMs = performance.now() - start;
    renderResults(options, elapsedMs);
  } catch (error) {
    setValidation(error.message, "error");
  } finally {
    elements.calculateButton.disabled = false;
    elements.calculateButton.textContent = "Calculate Best Discard";
  }
}

function clearSelection() {
  state.selectedCards = [];
  resetCalculatedResults();
  renderSelection();
}

function bindEvents() {
  elements.deckGrid.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-card-id]");
    if (button) {
      toggleCard(button.dataset.cardId);
    }
  });

  elements.manualCards.addEventListener("input", handleManualInput);
  elements.calculateButton.addEventListener("click", calculate);
  elements.clearButton.addEventListener("click", clearSelection);
  elements.toggleDiscardsButton.addEventListener("click", toggleDiscardVisibility);
  elements.actualDiscardOption.addEventListener("change", handleActualDropdownChange);
  elements.cribEVModel.addEventListener("change", handleCribEVModelChange);
  elements.scoreActualButton.addEventListener("click", scoreActualResult);
  elements.resultsTableBody.addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-rank]");

    if (row) {
      selectDiscardOption(Number(row.dataset.rank));
    }
  });
  elements.resultsTableBody.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    const row = event.target.closest("tr[data-rank]");

    if (row) {
      event.preventDefault();
      selectDiscardOption(Number(row.dataset.rank));
    }
  });

  for (const input of elements.cribInputs) {
    input.addEventListener("change", () => {
      state.cribOwner = input.value;
      resetCalculatedResults();
    });
  }
}

createDeckControls();
bindEvents();
elements.cribEVModel.value = state.cribEVModel;
renderSelection();
