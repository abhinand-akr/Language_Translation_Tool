import test from "node:test";
import assert from "node:assert/strict";
import {
  HISTORY_LIMIT,
  HISTORY_STORAGE_KEY,
  LANGUAGES,
  SPEECH_LOCALES,
  findSpeechVoice,
  getMatchingVoices,
  MAX_BYTES,
  clearTranslationHistory,
  describeTranslationError,
  getUtf8ByteLength,
  parseMyMemoryResponse,
  readTranslationHistory,
  requestTranslation,
  saveTranslationHistory,
  validateTranslationInput,
} from "../src/translation.js";

function makeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, value); },
    removeItem(key) { data.delete(key); },
  };
}

test("has ten configured languages", () => {
  assert.equal(Object.keys(LANGUAGES).length, 10);
});

test("counts UTF-8 bytes rather than JavaScript characters", () => {
  assert.equal(getUtf8ByteLength("hello"), 5);
  assert.ok(getUtf8ByteLength("മലയാളം") > "മലയാളം".length);
});

test("accepts valid short translation input", () => {
  assert.equal(validateTranslationInput({ text: "Hello", from: "en", to: "ml" }).valid, true);
});

test("rejects empty text", () => {
  assert.match(validateTranslationInput({ text: "  ", from: "en", to: "ml" }).message, /text/i);
});

test("rejects requests above the 500-byte service limit", () => {
  const validation = validateTranslationInput({ text: "a".repeat(MAX_BYTES + 1), from: "en", to: "ml" });
  assert.equal(validation.valid, false);
  assert.match(validation.message, /500/);
});

test("rejects unsupported and identical languages", () => {
  assert.equal(validateTranslationInput({ text: "Hi", from: "xx", to: "ml" }).valid, false);
  assert.equal(validateTranslationInput({ text: "Hi", from: "en", to: "en" }).valid, false);
});

test("parses a successful MyMemory response and preserves its match indicator", () => {
  assert.deepEqual(
    parseMyMemoryResponse({ responseStatus: 200, responseData: { translatedText: "നമസ്കാരം", match: 0.85 } }),
    { text: "നമസ്കാരം", matchScore: 0.85 },
  );
});

test("maps the ten target languages to regional speech locales", () => {
  assert.equal(SPEECH_LOCALES.ml, "ml-IN");
  assert.equal(SPEECH_LOCALES.hi, "hi-IN");
  assert.equal(SPEECH_LOCALES.kn, "kn-IN");
  assert.equal(Object.keys(SPEECH_LOCALES).length, 10);
});

test("filters speech voices by language and prefers the configured locale", () => {
  const voices = [
    { name: "Hindi generic", lang: "hi", default: true, voiceURI: "hi-generic" },
    { name: "Hindi India", lang: "hi-IN", default: false, voiceURI: "hi-in" },
    { name: "Tamil India", lang: "ta-IN", default: false, voiceURI: "ta-in" },
    { name: "English US", lang: "en-US", default: false, voiceURI: "en-us" },
  ];
  const matching = getMatchingVoices(voices, "hi");
  assert.deepEqual(matching.map((voice) => voice.voiceURI), ["hi-in", "hi-generic"]);
  assert.equal(findSpeechVoice(voices, "ta").voiceURI, "ta-in");
  assert.equal(findSpeechVoice(voices, "ml"), null);
});

test("surfaces MyMemory quota errors even when response body is present", () => {
  assert.throws(() => parseMyMemoryResponse({ quotaFinished: true, responseStatus: 200 }), /quota/i);
});

test("surfaces API response details on unsuccessful translation", () => {
  assert.throws(() => parseMyMemoryResponse({ responseStatus: 403, responseDetails: "Daily quota reached" }), /Daily quota reached/);
});

test("rejects missing translation payload", () => {
  assert.throws(() => parseMyMemoryResponse({ responseStatus: 200, responseData: {} }), /empty translation/i);
});

test("requestTranslation encodes text and returns translated text", async () => {
  let requestedUrl = "";
  const fetchImpl = async (url) => {
    requestedUrl = url;
    return {
      ok: true,
      json: async () => ({ responseStatus: 200, responseData: { translatedText: "Hola", match: 1 } }),
    };
  };
  const translated = await requestTranslation({ text: "Hello & goodbye", from: "en", to: "es", fetchImpl });
  assert.deepEqual(translated, { text: "Hola", matchScore: 1 });
  assert.match(requestedUrl, /langpair=en%7Ces/);
  assert.match(requestedUrl, /Hello\+%26\+goodbye/);
  assert.match(requestedUrl, /mt=1/);
});

test("requestTranslation rejects HTTP errors", async () => {
  const fetchImpl = async () => ({ ok: false, status: 503, json: async () => ({}) });
  await assert.rejects(requestTranslation({ text: "Hello", from: "en", to: "es", fetchImpl }), /HTTP 503/);
});

test("requestTranslation passes the AbortSignal to fetch", async () => {
  const controller = new AbortController();
  let receivedSignal;
  const fetchImpl = async (_url, options) => {
    receivedSignal = options.signal;
    return { ok: true, json: async () => ({ responseStatus: 200, responseData: { translatedText: "Salut", match: 0.85 } }) };
  };
  await requestTranslation({ text: "Hello", from: "en", to: "fr", signal: controller.signal, fetchImpl });
  assert.equal(receivedSignal, controller.signal);
});

test("history is saved newest-first and capped at ten entries", () => {
  const storage = makeStorage();
  let history = [];
  for (let index = 0; index < HISTORY_LIMIT + 2; index += 1) {
    history = saveTranslationHistory({
      id: String(index), text: `text ${index}`, translation: `result ${index}`, from: "en", to: "ml",
    }, storage);
  }
  assert.equal(history.length, HISTORY_LIMIT);
  assert.equal(history[0].id, "11");
  assert.equal(readTranslationHistory(storage).length, HISTORY_LIMIT);
  assert.equal(storage.getItem(HISTORY_STORAGE_KEY) !== null, true);
});

test("history tolerates malformed storage and can be cleared", () => {
  const storage = makeStorage({ [HISTORY_STORAGE_KEY]: "not-json" });
  assert.deepEqual(readTranslationHistory(storage), []);
  saveTranslationHistory({ id: "1", text: "Hi", translation: "ഹായ്", from: "en", to: "ml" }, storage);
  clearTranslationHistory(storage);
  assert.equal(storage.getItem(HISTORY_STORAGE_KEY), null);
});

test("describes aborted requests clearly", () => {
  const error = new Error("aborted");
  error.name = "AbortError";
  assert.match(describeTranslationError(error), /timed out|cancelled/i);
});
