# CodeAlpha Language Translation Tool

A lightweight React + Vite translation workspace for the CodeAlpha AI internship Language Translation Tool task. It uses the MyMemory Translation API and browser-native Clipboard and Speech Synthesis APIs. It is a conventional translation utility; it does not use an LLM or paid AI API.

## Features

- Translate between 10 configured languages: English, Malayalam, Hindi, Tamil, Kannada, Spanish, French, German, Arabic and Japanese.
- Select source and target languages and swap them.
- UTF-8 byte-count validation before requests (MyMemory documents a 500-byte maximum for `q`).
- Request timeout, cancellation of stale requests, API error and quota handling.
- Copy translated text and read it aloud when the browser/device has a suitable speech voice. The app discovers voices asynchronously, filters them to the selected target language, and lets the user choose a voice.
- Recent translation history stored in this browser's `localStorage` (maximum 10 entries) with a clear-history action.
- Privacy notice explaining that entered text is sent to MyMemory.
- Responsive layout and accessible labels/status announcements.

## Requirements

- Node.js 18 or newer (Node 20 LTS or newer recommended).
- npm.
- Internet access to call MyMemory's API.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

## Tests and production build

```bash
npm test
npm run build
npm run preview
```

The tests use Node's built-in test runner and do not require a live API connection. The production build creates `dist/`.

## Translation provider and limits

Translations are requested from:

`https://api.mymemory.translated.net/get`

The app uses `q`, `langpair` and `mt=1` parameters. MyMemory's API specification documents a maximum of 500 UTF-8 bytes for `q`; the app enforces that limit before sending a request. Availability, output quality and daily quotas are controlled by MyMemory, not this application. The API may return human translation-memory matches or machine-translation output; its match indicator is not a guarantee of translation accuracy. Quality varies by language pair and context. See the [MyMemory API specification](https://mymemory.translated.net/doc/spec.php) and [usage limits](https://mymemory.translated.net/doc/usagelimits.php).

The free public service has usage limits and may return a quota error. This app does not include a paid API key or guarantee service availability. A source language must be selected explicitly; automatic language detection is not implemented.

## Privacy

Text entered for translation is transmitted to MyMemory. Do not submit passwords, personal identification numbers, financial data, confidential business information or other sensitive text. Recent translations are stored in the browser's local storage on the current device/browser profile. Use **Clear history** to remove them from this app's local history. Clearing browser storage also removes the saved history.

The app does not operate its own backend and does not intentionally send translation history to a separate analytics service.

## Browser capabilities and speech troubleshooting

- Copy uses the browser Clipboard API and may require HTTPS or localhost permissions.
- Listen uses the browser's Speech Synthesis API and installed system voices. The application waits for the browser's `voiceschanged` event, lists only voices matching the selected target language, and allows a voice to be selected explicitly.
- The app cannot create or install voices. If the voice selector says that no voice is available, install a matching Windows text-to-speech voice where Windows provides one, then click **Refresh voices** or reload the page.
- Windows voice installation instructions: [Microsoft — supported languages and voices](https://support.microsoft.com/en-us/accessibility/windows/narrator/appendix-a-supported-languages-and-voices) and [Microsoft — manage language and speech features](https://support.microsoft.com/en-us/windows/hardware/input-devices/manage-the-language-and-keyboard-input-layout-settings-in-windows).
- The current published Windows Narrator voice table includes Hindi, Tamil, Japanese, Arabic, Spanish, French, German and English voices, but does not list Malayalam or Kannada in that table. Other browser/voice providers may expose additional voices; check the voice selector on the actual device. Windows notes that not all languages have speech features.

For practical translation-quality and missing-voice diagnostics, see [Troubleshooting](docs/TROUBLESHOOTING.md).

## Project structure

```text
CodeAlpha_LanguageTranslationTool/
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── src/
│   ├── main.jsx
│   ├── styles.css
│   └── translation.js
└── tests/
    └── translation.test.js
```

## Internship repository

Suggested GitHub repository name: `CodeAlpha_LanguageTranslationTool`.

Do not commit `node_modules/`, `dist/`, local `.env` files or generated logs. The `.gitignore` excludes these items.
