# Local QA Checklist

- [ ] `npm ci` completes without errors.
- [ ] `npm test` reports 18 passing tests.
- [ ] `npm run build` creates `dist/` successfully.
- [ ] Test every required translation pair in both directions with a short everyday sentence.
- [ ] Check outputs for untranslated/unchanged text and review important translations manually.
- [ ] MyMemory's 500 UTF-8-byte limit is enforced before a request.
- [ ] API quota, unsupported machine-translation pair, offline and timeout errors are readable.
- [ ] Swap switches both language selectors and source/result text correctly.
- [ ] Copy works on localhost/HTTPS where clipboard permissions allow it.
- [ ] The speech voice list loads after browser voices become available.
- [ ] The voice selector shows only voices matching the selected target language.
- [ ] Refresh voices updates the list after installing a Windows speech voice.
- [ ] Listen works when a matching voice is installed; missing voices show a useful message.
- [ ] Recent translations restore source, target, input and result.
- [ ] Clear history removes local translation history.
- [ ] Layout remains usable at mobile and desktop widths.
- [ ] Privacy and provider-quality notices are visible.
