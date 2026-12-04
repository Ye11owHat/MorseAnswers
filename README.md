# MorseAnswers

A lightweight, static Morse code converter prototype. It runs entirely in the browser with HTML, CSS, and vanilla JavaScript; no build step, API, account, or hardware is required.

## Run locally

Open `index.html` in a browser, or serve this directory with any static file server.

## Use

- Enter text and select **Convert to Morse** to encode it.
- Enter International Morse code and select **Convert to text** to decode it.
- Separate letters with spaces and words with `/` when decoding.
- Unsupported text characters and invalid Morse sequences are skipped and reported.
- Select **Clear all** to reset both converters.

Letters A–Z, digits 0–9, and standard International Morse punctuation are supported. Word boundaries in encoded text use `/`.

## Deploy to GitHub Pages

Push these files to a GitHub repository, then in **Settings → Pages**, choose the branch and folder containing `index.html` as the deployment source. The site has no build or deployment dependencies.
