# CodeAlpha Language Translation Tool — Improvement Review

## Scope

This release improves the uploaded React + Vite + MyMemory application. It remains a conventional translation utility and does not introduce an LLM, Ollama, Python backend, or paid API.

## Changes in v1.2.0

1. Added explicit regional speech locales for all ten languages (for example, `ml-IN`, `hi-IN`, `ta-IN`, `kn-IN`, and `ja-JP`). Translation requests continue to use MyMemory's ISO language codes.
2. Added asynchronous browser voice discovery using the `voiceschanged` event, because browsers may populate speech voices after the page initially loads.
3. Added a target-language voice picker, a Refresh voices action, and clearer status when the selected language has no installed/exposed voice.
4. The app now selects only a voice whose language matches the target language; it will not silently speak Malayalam text using an unrelated English voice.
5. Added speech start/end/error feedback and speech queue reset/resume handling.
6. Added the MyMemory `mt=1` request parameter explicitly, surfaces a `mtLangSupported=false` response, and displays the API's match indicator without presenting it as a translation-accuracy guarantee.
7. Warns when the provider returns text identical to the input and reminds users to review output because provider quality varies by language pair and context.
8. Updated troubleshooting documentation for Windows speech voices and MyMemory limitations.

## Automated validation

The local Node test suite in the packaging environment reports **18 passed, 0 failed**. Run `npm test` on the target machine as well. The suite covers UTF-8 input validation, MyMemory response parsing and errors, request construction and timeout signalling, browser voice language filtering, regional voice preference, and local translation history.

## Known limitations

- MyMemory is an external translation-memory/machine-translation service. Quality and availability vary by language pair and sentence context; this app cannot make a provider's translation model more accurate.
- MyMemory's documented `q` maximum is 500 UTF-8 bytes. See https://mymemory.translated.net/doc/spec.php.
- Text-to-speech voices are provided by the browser/operating system. The app can select and use a matching installed voice, but it cannot create or install a voice. Windows does not list speech features for every language; its current published legacy Narrator table includes Hindi and Tamil, but not Malayalam or Kannada. Voice exposure still varies by browser/device.
- Automatic language detection and long-text chunking are not implemented.
- Translation requests leave the browser and are sent to MyMemory. Do not submit sensitive information.
- Recent translations are stored in the current browser profile's local storage. This is not encrypted storage.

## Local acceptance steps

```powershell
npm ci
npm test
npm run build
npm run dev
```

Test the language pairs that matter to your use case, especially both directions, and use the Speech voice selector to confirm which target-language voices your Windows/browser exposes.
