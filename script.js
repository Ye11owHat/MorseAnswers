"use strict";

const MORSE_CODE = Object.freeze({
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.",
  G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..",
  M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.",
  S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-",
  Y: "-.--", Z: "--..",
  0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-",
  5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "'": ".----.",
  "!": "-.-.--", "/": "-..-.", "(": "-.--.", ")": "-.--.-",
  "&": ".-...", ":": "---...", ";": "-.-.-.", "=": "-...-",
  "+": ".-.-.", "-": "-....-", "_": "..--.-", "\"": ".-..-.",
  "$": "...-..-", "@": ".--.-."
});

const REVERSE_MORSE = Object.freeze(
  Object.fromEntries(Object.entries(MORSE_CODE).map(([character, code]) => [code, character]))
);

const textInput = document.querySelector("#text-input");
const morseInput = document.querySelector("#morse-input");
const morseOutput = document.querySelector("#morse-output");
const textOutput = document.querySelector("#text-output");
const encodeFeedback = document.querySelector("#encode-feedback");
const decodeFeedback = document.querySelector("#decode-feedback");

function encodeText(text) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  let unsupportedCount = 0;

  const encodedWords = words.map((word) => {
    const encodedCharacters = [];
    for (const character of word.toUpperCase()) {
      if (Object.hasOwn(MORSE_CODE, character)) {
        encodedCharacters.push(MORSE_CODE[character]);
      } else {
        unsupportedCount += 1;
      }
    }
    return encodedCharacters.join(" ");
  }).filter(Boolean);

  return {
    value: encodedWords.join(" / "),
    unsupportedCount
  };
}

function decodeMorse(code) {
  const words = code.trim().split(/\s*\/\s*/).filter(Boolean);
  let invalidCount = 0;

  const decodedWords = words.map((word) => {
    const decodedCharacters = [];
    for (const token of word.trim().split(/\s+/).filter(Boolean)) {
      if (Object.hasOwn(REVERSE_MORSE, token)) {
        decodedCharacters.push(REVERSE_MORSE[token]);
      } else {
        invalidCount += 1;
      }
    }
    return decodedCharacters.join("");
  }).filter(Boolean);

  return {
    value: decodedWords.join(" "),
    invalidCount
  };
}

document.querySelector("#encode-button").addEventListener("click", () => {
  const { value, unsupportedCount } = encodeText(textInput.value);
  morseOutput.textContent = value || "Enter supported text to see its Morse code.";
  encodeFeedback.textContent = unsupportedCount
    ? `${unsupportedCount} unsupported character${unsupportedCount === 1 ? " was" : "s were"} skipped.`
    : "";
});

document.querySelector("#decode-button").addEventListener("click", () => {
  const { value, invalidCount } = decodeMorse(morseInput.value);
  textOutput.textContent = value || "Enter valid Morse code to see the decoded message.";
  decodeFeedback.textContent = invalidCount
    ? `${invalidCount} invalid Morse sequence${invalidCount === 1 ? " was" : "s were"} skipped.`
    : "";
});

document.querySelector("#clear-button").addEventListener("click", () => {
  textInput.value = "";
  morseInput.value = "";
  morseOutput.textContent = "Your Morse code will appear here.";
  textOutput.textContent = "Your decoded message will appear here.";
  encodeFeedback.textContent = "";
  decodeFeedback.textContent = "";
  textInput.focus();
});
