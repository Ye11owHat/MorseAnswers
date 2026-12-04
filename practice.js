"use strict";

const MORSE_CODE = MorseEngine.MORSE_CODE;
const difficultySelect = document.querySelector("#difficulty-level");
const scoreOutput = document.querySelector("#score");
const accuracyOutput = document.querySelector("#accuracy");
const nextButton = document.querySelector("#next-button");
const restartButton = document.querySelector("#restart-button");
const ringButton = document.querySelector("#ring-button");
const ringStatus = document.querySelector("#ring-status");
const ringPreview = document.querySelector("#ring-preview");
const wordGapButton = document.querySelector("#word-gap-button");
const flashPanel = document.querySelector("#flashcards-panel");
const ringPanel = document.querySelector("#ring-panel");
const ringTitle = document.querySelector("#ring-title");
const ringStepLabel = document.querySelector("#ring-step-label");
const ringInstruction = document.querySelector("#ring-instruction");

const DIFFICULTY_CHARACTERS = {
  beginner: [..."ETAINMSO"],
  intermediate: [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"],
  advanced: Object.keys(MORSE_CODE)
};

const CHALLENGE_SENTENCES = {
  beginner: ["SOS", "MEET ME", "GO NOW", "STAY CALM", "HELLO"],
  intermediate: ["SAVE WATER", "TRUST YOURSELF", "KEEP MOVING", "MEET AT NOON", "SEND HELP"],
  advanced: ["PRACTICE MAKES PROGRESS", "THE QUICK BROWN FOX", "ALWAYS KEEP LEARNING", "MORSE CODE CONNECTS US"]
};

const modeButtons = [...document.querySelectorAll(".mode-tab")];
const flashPrompt = document.querySelector("#flash-prompt");
const flashAnswer = document.querySelector("#flash-answer");
const flashFeedback = document.querySelector("#flash-feedback");
const ringPrompt = document.querySelector("#ring-prompt");
const ringFeedback = document.querySelector("#ring-feedback");

let activeMode = "flashcards";
let score = 0;
let attempts = 0;
let answered = false;
let currentCharacter = "";
let currentSentence = "";
let lastFlashCharacter = "";
let ringTokens = [];
let currentRingLetter = "";
let ringPressStartedAt = null;
let lastRingReleaseAt = 0;
let ringLetterTimer = null;
let keyboardPressKey = null;

const DOT_DASH_THRESHOLD_MS = 230;
const LETTER_PAUSE_MS = 700;
const WORD_PAUSE_MS = 1500;

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function setFeedback(element, message, isCorrect) {
  element.textContent = message;
  element.classList.toggle("is-correct", isCorrect);
  element.classList.toggle("is-incorrect", !isCorrect && Boolean(message));
}

function updateStats() {
  scoreOutput.textContent = String(score);
  accuracyOutput.textContent = attempts ? `${Math.round((score / attempts) * 100)}%` : "—";
}

function chooseSentence() {
  return randomItem(CHALLENGE_SENTENCES[difficultySelect.value]);
}

function resetRingInput() {
  window.clearTimeout(ringLetterTimer);
  ringTokens = [];
  currentRingLetter = "";
  ringPressStartedAt = null;
  lastRingReleaseAt = 0;
  ringButton.setAttribute("aria-pressed", "false");
  ringButton.classList.remove("is-pressed");
  ringStatus.textContent = "Ready when you are.";
  ringPreview.textContent = "Your Morse will appear here.";
}

function prepareQuestion() {
  answered = false;
  flashAnswer.value = "";
  setFeedback(flashFeedback, "", false);
  setFeedback(ringFeedback, "", false);

  if (activeMode === "flashcards") {
    const availableCharacters = DIFFICULTY_CHARACTERS[difficultySelect.value]
      .filter((character) => character !== lastFlashCharacter);
    currentCharacter = randomItem(availableCharacters.length ? availableCharacters : DIFFICULTY_CHARACTERS[difficultySelect.value]);
    lastFlashCharacter = currentCharacter;
    flashPrompt.textContent = MORSE_CODE[currentCharacter];
    flashAnswer.focus();
  } else {
    currentSentence = chooseSentence();
    ringPrompt.textContent = currentSentence;
    resetRingInput();
  }
}

function setMode(mode) {
  activeMode = mode;
  for (const button of modeButtons) {
    const isActive = button.dataset.mode === mode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
  flashPanel.hidden = mode !== "flashcards";
  ringPanel.hidden = mode === "flashcards";
  ringTitle.textContent = mode === "press" ? "Press challenge" : "Ring challenge";
  ringStepLabel.textContent = mode === "press" ? "02 / PRESS" : "03 / RING";
  ringInstruction.textContent = mode === "press"
    ? "Tap the simulated button for a dot, or press and hold for a dash. Pause between letters; select Word gap between words."
    : "Send the sentence with the simulated ring button. Tap for a dot, press and hold for a dash. Pause between letters; select Word gap between words.";
  prepareQuestion();
}

function finishCurrentRingLetter() {
  window.clearTimeout(ringLetterTimer);
  ringLetterTimer = null;
  if (currentRingLetter) {
    ringTokens.push(currentRingLetter);
    currentRingLetter = "";
    updateRingPreview();
  }
}

function updateRingPreview() {
  const tokens = [...ringTokens];
  if (currentRingLetter) {
    tokens.push(currentRingLetter);
  }
  const morse = tokens.join(" ").replace(/\s*\/\s*/g, " / ");
  ringPreview.textContent = morse || "Your Morse will appear here.";
}

function enterWordGap() {
  if (answered || (!currentRingLetter && !ringTokens.length)) {
    return;
  }
  finishCurrentRingLetter();
  if (ringTokens[ringTokens.length - 1] !== "/") {
    ringTokens.push("/");
  }
  updateRingPreview();
  ringStatus.textContent = "Word gap added.";
}

function beginRingPress() {
  if (answered || ringPressStartedAt !== null) {
    return;
  }
  window.clearTimeout(ringLetterTimer);
  ringLetterTimer = null;
  ringPressStartedAt = performance.now();
  ringButton.setAttribute("aria-pressed", "true");
  ringButton.classList.add("is-pressed");
  ringStatus.textContent = "Release to send your signal.";
}

function endRingPress() {
  if (ringPressStartedAt === null) {
    return;
  }

  const releasedAt = performance.now();
  const pressDuration = releasedAt - ringPressStartedAt;
  ringPressStartedAt = null;
  ringButton.setAttribute("aria-pressed", "false");
  ringButton.classList.remove("is-pressed");

  if (lastRingReleaseAt && releasedAt - lastRingReleaseAt >= WORD_PAUSE_MS) {
    finishCurrentRingLetter();
    if (ringTokens.length && ringTokens[ringTokens.length - 1] !== "/") {
      ringTokens.push("/");
    }
  }

  currentRingLetter += pressDuration >= DOT_DASH_THRESHOLD_MS ? "-" : ".";
  lastRingReleaseAt = releasedAt;
  ringStatus.textContent = pressDuration >= DOT_DASH_THRESHOLD_MS ? "Dash entered." : "Dot entered.";
  updateRingPreview();
  ringLetterTimer = window.setTimeout(() => {
    finishCurrentRingLetter();
    ringStatus.textContent = "Letter saved. Keep going.";
  }, LETTER_PAUSE_MS);
}

function recordAnswer(isCorrect, feedbackElement, correctAnswer) {
  if (answered) {
    return;
  }
  answered = true;
  attempts += 1;
  if (isCorrect) {
    score += 1;
    setFeedback(feedbackElement, "Correct. Nice signal!", true);
  } else {
    setFeedback(feedbackElement, `Not quite. The correct answer is ${correctAnswer}.`, false);
  }
  updateStats();
}

function submitFlashcard() {
  if (answered) {
    return;
  }
  const guess = flashAnswer.value.trim().toUpperCase();
  if (!guess) {
    flashAnswer.focus();
    return;
  }
  recordAnswer(guess === currentCharacter, flashFeedback, `${currentCharacter} (${MORSE_CODE[currentCharacter]})`);
}

function submitRingChallenge() {
  if (answered) {
    return;
  }
  finishCurrentRingLetter();
  const ringCode = ringTokens.join(" ").replace(/\s*\/\s*/g, " / ");
  if (!ringCode) {
    ringStatus.textContent = "Send a few signals before checking.";
    return;
  }
  const decoded = MorseEngine.decodeMorse(ringCode);
  const correctAnswer = MorseEngine.encodeText(currentSentence).value;
  recordAnswer(
    decoded.invalidCount === 0 && decoded.value === currentSentence,
    ringFeedback,
    correctAnswer
  );
  ringStatus.textContent = "Signal checked.";
}

for (const button of modeButtons) {
  button.addEventListener("click", () => setMode(button.dataset.mode));
}

difficultySelect.addEventListener("change", () => {
  score = 0;
  attempts = 0;
  updateStats();
  prepareQuestion();
});

nextButton.addEventListener("click", prepareQuestion);
restartButton.addEventListener("click", () => {
  score = 0;
  attempts = 0;
  lastFlashCharacter = "";
  updateStats();
  prepareQuestion();
});

document.querySelector("#flash-submit").addEventListener("click", submitFlashcard);
document.querySelector("#ring-submit").addEventListener("click", submitRingChallenge);
flashAnswer.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    submitFlashcard();
  }
});
ringButton.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  ringButton.setPointerCapture(event.pointerId);
  beginRingPress();
});
ringButton.addEventListener("pointerup", endRingPress);
ringButton.addEventListener("pointercancel", endRingPress);
ringButton.addEventListener("keydown", (event) => {
  if ((event.key === " " || event.key === "Enter") && !event.repeat) {
    event.preventDefault();
    keyboardPressKey = event.key;
    beginRingPress();
  }
});
ringButton.addEventListener("keyup", (event) => {
  if (keyboardPressKey === event.key) {
    event.preventDefault();
    keyboardPressKey = null;
    endRingPress();
  }
});
ringButton.addEventListener("blur", () => {
  if (ringPressStartedAt !== null) {
    keyboardPressKey = null;
    endRingPress();
  }
});
wordGapButton.addEventListener("click", enterWordGap);

setMode(activeMode);
updateStats();
