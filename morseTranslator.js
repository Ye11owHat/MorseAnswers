"use strict";

const textInput = document.querySelector("#text-input");
const morseInput = document.querySelector("#morse-input");
const morseOutput = document.querySelector("#morse-output");
const textOutput = document.querySelector("#text-output");
const encodeFeedback = document.querySelector("#encode-feedback");
const decodeFeedback = document.querySelector("#decode-feedback");

document.querySelector("#encode-button").addEventListener("click", () => {
  const { value, unsupportedCount } = MorseEngine.encodeText(textInput.value);
  morseOutput.textContent = value || "Enter supported text to see its Morse code.";
  encodeFeedback.textContent = unsupportedCount
    ? `${unsupportedCount} unsupported character${unsupportedCount === 1 ? " was" : "s were"} skipped.`
    : "";
});

document.querySelector("#decode-button").addEventListener("click", () => {
  const { value, invalidCount } = MorseEngine.decodeMorse(morseInput.value);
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
