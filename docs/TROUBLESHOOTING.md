# Translation and speech troubleshooting

## A translation is incorrect or remains in the source language

This application sends the text and ISO language pair to MyMemory. MyMemory can return translation-memory matches and machine-translation output. The quality and availability vary by language pair, context, spelling, grammar, and sentence length. A successful HTTP/API status does not guarantee a correct translation.

Try these checks:

1. Confirm the source and target selectors match the text.
2. Test a short, simple sentence in both directions.
3. Check whether the output is identical to the source; the app now warns when this happens.
4. Read the provider's response note and match indicator. The indicator is not a translation-accuracy score.
5. For important content, compare with a second trusted translator or a human speaker. Do not rely on one free translation-memory provider for legal, medical, financial or safety-critical text.

MyMemory documents a 500 UTF-8-byte maximum for the request text and `mt=1` for machine-translation results: https://mymemory.translated.net/doc/spec.php.

## Listen button says no voice is available

Speech voices come from the browser and operating system; the app cannot create or download voices itself.

1. In the translation result panel, inspect the **Speech voice** selector.
2. If it says no voice is available, check Windows speech support for the target language.
3. In Windows 11, open **Settings → Time & language → Language & region**. Add the desired language, open its language options, and check whether a **Text-to-speech** feature is offered.
4. You can also open Narrator settings with **Win + Ctrl + N**, then use **Add legacy voices → Manage voices → Add voices** where that option is available.
5. Return to the app and click **Refresh voices**, or reload the page.
6. Select the matching voice from the dropdown, then click Listen.

Windows does not offer speech features for every language. Microsoft's published voice table lists Hindi and Tamil, among other languages, but does not list Malayalam or Kannada in that table. Availability can vary by Windows version, browser and installed voice provider. See:

- https://support.microsoft.com/en-us/accessibility/windows/narrator/appendix-a-supported-languages-and-voices
- https://support.microsoft.com/en-us/windows/hardware/input-devices/manage-the-language-and-keyboard-input-layout-settings-in-windows

If no matching voice is available, translation still works; speech playback for that language will not.
