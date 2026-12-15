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
  beginner: ["SOS", "MEET ME", "NOON", "TONE", "STONE", "AT ONE", "SOON"],
  intermediate: ["SAVE WATER", "TRUST YOURSELF", "KEEP MOVING", "MEET AT NOON", "SEND HELP"],
  advanced: ["PRACTICE MAKES PROGRESS", "THE QUICK BROWN FOX", "ALWAYS KEEP LEARNING", "MORSE CODE CONNECTS US"]
};

const modeButtons = [...document.querySelectorAll(".mode-tab")];
const ringPrompt = document.querySelector("#ring-prompt");
const ringFeedback = document.querySelector("#ring-feedback");
const randomizerPanel = document.querySelector("#randomizer-panel");
const letterGrid = document.querySelector("#letter-grid");
const batchSizeSelect = document.querySelector("#batch-size");
const wpmInput = document.querySelector("#wpm");
const wpmValue = document.querySelector("#wpm-value");
const letterGapInput = document.querySelector("#letter-gap");
const letterGapValue = document.querySelector("#letter-gap-value");
const autoAnswerInput = document.querySelector("#auto-answer");
const speakLettersInput = document.querySelector("#speak-letters");
const autoDelayInput = document.querySelector("#auto-delay");
const autoDelayValue = document.querySelector("#auto-delay-value");
const playbackStatus = document.querySelector("#playback-status");
const playRandomizerButton = document.querySelector("#play-randomizer");
const replayRandomizerButton = document.querySelector("#replay-randomizer");
const randomizerAnswerInput = document.querySelector("#randomizer-answer-input");
const randomizerSubmitButton = document.querySelector("#randomizer-submit");
const revealRandomizerAnswerButton = document.querySelector("#reveal-randomizer-answer");
const randomizerFeedback = document.querySelector("#randomizer-feedback");

let activeMode = "randomizer";
let score = 0;
let attempts = 0;
let answered = false;
let currentSentence = "";
let ringTokens = [];
let currentRingLetter = "";
let ringPressStartedAt = null;
let lastRingReleaseAt = 0;
let ringLetterTimer = null;
let keyboardPressKey = null;
let randomizerBatch = [];
let previousRandomizerBatch = "";
let playbackId = 0;
let audioContext = null;
let playbackCompletionTimer = null;
let autoAdvanceTimer = null;
const activeAudioNodes = new Set();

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
  const difficulty = difficultySelect.value;
  const allowedCharacters = new Set(DIFFICULTY_CHARACTERS[difficulty]);
  const matchingSentences = CHALLENGE_SENTENCES[difficulty].filter((sentence) =>
    [...sentence].every((character) => character === " " || allowedCharacters.has(character))
  );

  return randomItem(matchingSentences.length ? matchingSentences : CHALLENGE_SENTENCES[difficulty]);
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
  setFeedback(ringFeedback, "", false);
  setFeedback(randomizerFeedback, "", false);

  if (activeMode === "randomizer") {
    stopRandomizerPlayback();
    randomizerBatch = [];
    replayRandomizerButton.disabled = true;
    randomizerAnswerInput.value = "";
    randomizerAnswerInput.disabled = true;
    randomizerSubmitButton.disabled = true;
    revealRandomizerAnswerButton.disabled = true;
    playbackStatus.textContent = autoAnswerInput.checked
      ? "Preparing an automatic round..."
      : "Choose letters, then play.";
    if (autoAnswerInput.checked) {
      window.setTimeout(() => playRandomizerBatch(true), 100);
    }
  } else {
    currentSentence = chooseSentence();
    ringPrompt.textContent = currentSentence;
    resetRingInput();
  }
}

function setMode(mode) {
  stopRandomizerPlayback();
  activeMode = mode;
  for (const button of modeButtons) {
    const isActive = button.dataset.mode === mode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
  randomizerPanel.hidden = mode !== "randomizer";
  ringPanel.hidden = mode === "randomizer";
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

function getSelectedLetters() {
  return [...document.querySelectorAll(".randomizer-letter:checked")]
    .map((checkbox) => checkbox.value);
}

function buildLetterGrid() {
  const commonLetters = new Set("ETAINMSO");
  letterGrid.replaceChildren();

  for (const character of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "randomizer-letter";
    checkbox.value = character;
    checkbox.checked = commonLetters.has(character);

    const text = document.createElement("span");
    text.textContent = character;
    label.append(checkbox, text);
    letterGrid.append(label);
  }
}

function resetRandomizerRound() {
  prepareQuestion();
}

function generateRandomizerBatch() {
  const selectedLetters = getSelectedLetters();
  if (!selectedLetters.length) {
    playbackStatus.textContent = "Select at least one letter.";
    return false;
  }

  const configuredBatchSize = batchSizeSelect.value;
  const batchSize = configuredBatchSize === "random"
    ? 1 + Math.floor(Math.random() * selectedLetters.length)
    : Math.min(Number(configuredBatchSize), selectedLetters.length);
  let nextBatch = [];

  do {
    const pool = [...selectedLetters];
    nextBatch = [];
    while (nextBatch.length < batchSize) {
      const index = Math.floor(Math.random() * pool.length);
      nextBatch.push(pool.splice(index, 1)[0]);
    }
  } while (batchSize > 1 && nextBatch.join("") === previousRandomizerBatch && selectedLetters.length > 1);

  randomizerBatch = nextBatch;
  previousRandomizerBatch = nextBatch.join("");
  return true;
}

function stopRandomizerPlayback() {
  playbackId += 1;
  window.speechSynthesis?.cancel();
  window.clearTimeout(playbackCompletionTimer);
  window.clearTimeout(autoAdvanceTimer);
  playbackCompletionTimer = null;
  autoAdvanceTimer = null;
  for (const node of activeAudioNodes) {
    try {
      node.stop();
    } catch (_error) {
      // The node may already have stopped naturally.
    }
  }
  activeAudioNodes.clear();
}

async function playRandomizerBatch(generateNewBatch) {
  if (generateNewBatch && !generateRandomizerBatch()) {
    return;
  }
  if (!randomizerBatch.length) {
    playbackStatus.textContent = "Generate a round by pressing Play.";
    return;
  }

  stopRandomizerPlayback();
  const currentPlaybackId = playbackId;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    playbackStatus.textContent = "Web Audio is not supported in this browser.";
    return;
  }

  try {
    audioContext = audioContext || new AudioContextClass();
    await audioContext.resume();
  } catch (_error) {
    playbackStatus.textContent = "Audio could not be started.";
    return;
  }

  answered = false;
  setFeedback(randomizerFeedback, "", false);
  randomizerAnswerInput.value = "";
  randomizerAnswerInput.disabled = true;
  randomizerSubmitButton.disabled = true;
  revealRandomizerAnswerButton.disabled = true;
  replayRandomizerButton.disabled = true;
  playRandomizerButton.disabled = true;
  playbackStatus.textContent = "Playing...";

  const wpm = Number(wpmInput.value);
  const dotMs = 1200 / wpm;
  const letterGapDots = Number(letterGapInput.value);
  let elapsedMs = 250;

  for (let letterIndex = 0; letterIndex < randomizerBatch.length; letterIndex += 1) {
    const character = randomizerBatch[letterIndex];
    const code = MORSE_CODE[character];

    for (let symbolIndex = 0; symbolIndex < code.length; symbolIndex += 1) {
      const durationMs = code[symbolIndex] === "-" ? dotMs * 3 : dotMs;
      const startOffset = elapsedMs;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const startTime = audioContext.currentTime + startOffset / 1000;
      const endTime = startTime + durationMs / 1000;

      oscillator.type = "sine";
      oscillator.frequency.value = 600;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.28, startTime + 0.006);
      gain.gain.setValueAtTime(0.28, Math.max(startTime + 0.006, endTime - 0.006));
      gain.gain.exponentialRampToValueAtTime(0.0001, endTime);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      activeAudioNodes.add(oscillator);
      oscillator.addEventListener("ended", () => activeAudioNodes.delete(oscillator));
      oscillator.start(startTime);
      oscillator.stop(endTime);

      elapsedMs += durationMs;
      if (symbolIndex < code.length - 1) {
        elapsedMs += dotMs;
      }
    }

    if (letterIndex < randomizerBatch.length - 1) {
      elapsedMs += dotMs * letterGapDots;
    }
  }

  playbackCompletionTimer = window.setTimeout(() => {
    if (playbackId !== currentPlaybackId) {
      return;
    }

    replayRandomizerButton.disabled = false;
    playRandomizerButton.disabled = false;

    if (autoAnswerInput.checked) {
      randomizerAnswerInput.disabled = true;
      randomizerSubmitButton.disabled = true;
      revealRandomizerAnswerButton.disabled = true;
      playbackStatus.textContent = `Answer: ${randomizerBatch.join(" ")}`;

      if (speakLettersInput.checked && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(randomizerBatch.join(", "));
        utterance.rate = 0.8;
        utterance.pitch = 1;
        window.speechSynthesis.speak(utterance);
      }

      autoAdvanceTimer = window.setTimeout(() => {
        if (activeMode === "randomizer" && autoAnswerInput.checked) {
          prepareQuestion();
        }
      }, Number(autoDelayInput.value) * 1000);
    } else {
      playbackStatus.textContent = "Answer now.";
      randomizerAnswerInput.disabled = false;
      randomizerSubmitButton.disabled = false;
      revealRandomizerAnswerButton.disabled = false;
      randomizerAnswerInput.focus();
    }
  }, elapsedMs + 100);
}

function submitRandomizerAnswer() {
  if (answered || !randomizerBatch.length) {
    return;
  }

  const normalizedAnswer = randomizerAnswerInput.value.toUpperCase().replace(/[^A-Z]/g, "");
  const correctAnswer = randomizerBatch.join("");
  recordAnswer(normalizedAnswer === correctAnswer, randomizerFeedback, correctAnswer);
  randomizerAnswerInput.disabled = true;
  randomizerSubmitButton.disabled = true;
}

function revealRandomizerAnswer() {
  if (answered || !randomizerBatch.length) {
    return;
  }
  answered = true;
  playbackStatus.textContent = `Answer: ${randomizerBatch.join(" ")}`;
  setFeedback(randomizerFeedback, `The letters were ${randomizerBatch.join(" ")}.`, false);
  randomizerAnswerInput.disabled = true;
  randomizerSubmitButton.disabled = true;
  revealRandomizerAnswerButton.disabled = true;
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

buildLetterGrid();

document.querySelector("#select-all-letters").addEventListener("click", () => {
  for (const checkbox of document.querySelectorAll(".randomizer-letter")) {
    checkbox.checked = true;
  }
  resetRandomizerRound();
});

document.querySelector("#select-common-letters").addEventListener("click", () => {
  const commonLetters = new Set("ETAINMSO");
  for (const checkbox of document.querySelectorAll(".randomizer-letter")) {
    checkbox.checked = commonLetters.has(checkbox.value);
  }
  resetRandomizerRound();
});

document.querySelector("#clear-letters").addEventListener("click", () => {
  for (const checkbox of document.querySelectorAll(".randomizer-letter")) {
    checkbox.checked = false;
  }
  resetRandomizerRound();
});

letterGrid.addEventListener("change", resetRandomizerRound);
batchSizeSelect.addEventListener("change", resetRandomizerRound);
wpmInput.addEventListener("input", () => {
  wpmValue.textContent = `${wpmInput.value} WPM`;
  stopRandomizerPlayback();
});
wpmInput.addEventListener("change", resetRandomizerRound);
letterGapInput.addEventListener("input", () => {
  letterGapValue.textContent = `${letterGapInput.value} dots`;
  stopRandomizerPlayback();
});
letterGapInput.addEventListener("change", resetRandomizerRound);
autoAnswerInput.addEventListener("change", () => {
  stopRandomizerPlayback();
  if (activeMode === "randomizer") {
    resetRandomizerRound();
  }
});
speakLettersInput.addEventListener("change", () => {
  if (!speakLettersInput.checked) {
    window.speechSynthesis?.cancel();
  }
});
autoDelayInput.addEventListener("input", () => {
  autoDelayValue.textContent = `${autoDelayInput.value} seconds`;
  stopRandomizerPlayback();
});
autoDelayInput.addEventListener("change", resetRandomizerRound);
playRandomizerButton.addEventListener("click", () => playRandomizerBatch(true));
replayRandomizerButton.addEventListener("click", () => playRandomizerBatch(false));
randomizerSubmitButton.addEventListener("click", submitRandomizerAnswer);
revealRandomizerAnswerButton.addEventListener("click", revealRandomizerAnswer);
randomizerAnswerInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    submitRandomizerAnswer();
  }
});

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
  updateStats();
  prepareQuestion();
});

document.querySelector("#ring-submit").addEventListener("click", submitRingChallenge);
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
