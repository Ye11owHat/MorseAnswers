# MorseAnswers

A lightweight, static Morse code and ring-practice prototype. It runs entirely in the browser with HTML, CSS, and vanilla JavaScript; no build step, API, account, or hardware is required.

## Run locally

Open `index.html` in a browser and select **Open Morse translator** or **Start practicing**, or serve this directory with any static file server.

## Use

- From the homepage, open the Morse translator.
- Enter text and select **Convert to Morse** to encode it.
- Enter International Morse code and select **Convert to text** to decode it.
- Separate letters with spaces and words with `/` when decoding.
- Unsupported text characters and invalid Morse sequences are skipped and reported.
- Select **Clear all** to reset both converters.
- Open **Start practicing** to try flashcards, the Press challenge, or the Ring challenge. The Press and Ring modes use the simulated ring button. Select a difficulty, answer each prompt, and use the score, accuracy, next-question, and restart controls to track practice.
- In the Press and Ring challenges, tap for a dot, hold for a dash, allow a short pause between letters, and use **Word gap** between words.

Letters A–Z, digits 0–9, and standard International Morse punctuation are supported. Word boundaries in encoded text use `/`.

The Morse mappings and encoding/decoding helpers are shared in `morseEngine.js`. The translator is in `morseTranslator.html` and `morseTranslator.js`; practice is in `practice.html` and `practice.js`. All pages share `style.css`.
