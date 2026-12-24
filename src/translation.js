export const LANGUAGES = Object.freeze({
  en: "English",
  ml: "Malayalam",
  hi: "Hindi",
  ta: "Tamil",
  kn: "Kannada",
  es: "Spanish",
  fr: "French",
  de: "German",
  ar: "Arabic",
  ja: "Japanese",
});

// Regional tags improve voice selection. MyMemory still receives ISO language
// codes (en, ml, hi, etc.) as required by its REST API.
export const SPEECH_LOCALES = Object.freeze({
  en: "en-IN",
  ml: "ml-IN",
  hi: "hi-IN",
  ta: "ta-IN",
  kn: "kn-IN",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  ar: "ar-SA",
  ja: "ja-JP",
});

export const MAX_BYTES = 500;
export const REQUEST_TIMEOUT_MS = 15000;
export const HISTORY_LIMIT = 10;
export const HISTORY_STORAGE_KEY = "codealpha-translation-history-v1";
export const MYMEMORY_ENDPOINT = "https://api.mymemory.translated.net/get";

export function getUtf8ByteLength(value) {
  return new TextEncoder().encode(String(value ?? "")).length;
}

export function validateTranslationInput({ text, from, to }) {
  if (typeof text !== "string" || !text.trim()) {
    return { valid: false, message: "Enter some text to translate." };
  }

  const byteLength = getUtf8ByteLength(text);
  if (byteLength > MAX_BYTES) {
    return {
      valid: false,
      message: `Your text is ${byteLength} bytes. MyMemory accepts up to ${MAX_BYTES} UTF-8 bytes per request.`,
    };
  }

  if (!LANGUAGES[from] || !LANGUAGES[to]) {
    return { valid: false, message: "Choose supported source and target languages." };
  }

  if (from === to) {
    return { valid: false, message: "Choose two different languages." };
  }

  return { valid: true, byteLength };
}

export function parseMyMemoryResponse(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error("The translation service returned an invalid response.");
  }

  const responseStatus = Number(payload.responseStatus);
  const translatedText = payload.responseData?.translatedText;

  if (payload.quotaFinished) {
    throw new Error("The MyMemory daily translation quota has been reached. Try again later.");
  }

  if (payload.mtLangSupported === false || payload.mtlangsupported === false) {
    throw new Error("MyMemory does not currently provide machine translation for this language pair.");
  }

  if (responseStatus !== 200) {
    const details = typeof payload.responseDetails === "string"
      ? payload.responseDetails.trim()
      : "";
    throw new Error(details || "The translation service could not complete this request.");
  }

  if (typeof translatedText !== "string" || !translatedText.trim()) {
    throw new Error("The translation service returned an empty translation.");
  }

  const rawMatchValue = payload.responseData?.match;
  const rawMatch = rawMatchValue === null || rawMatchValue === undefined
    ? Number.NaN
    : Number(rawMatchValue);
  const matchScore = Number.isFinite(rawMatch) && rawMatch >= 0 && rawMatch <= 1
    ? rawMatch
    : null;

  return { text: translatedText, matchScore };
}

export function describeTranslationError(error) {
  if (error?.name === "AbortError") {
    return "The request timed out or was cancelled. Please try again.";
  }
  if (error instanceof TypeError) {
    return "Could not reach MyMemory. Check your internet connection and try again.";
  }
  return error?.message || "Translation failed. Please try again later.";
}

export async function requestTranslation({ text, from, to, signal, fetchImpl = fetch }) {
  const validation = validateTranslationInput({ text, from, to });
  if (!validation.valid) throw new Error(validation.message);

  const params = new URLSearchParams({
    q: text.trim(),
    langpair: `${from}|${to}`,
    mt: "1",
  });

  const response = await fetchImpl(`${MYMEMORY_ENDPOINT}?${params.toString()}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("MyMemory returned an unreadable response. Please try again later.");
  }

  if (!response.ok) {
    throw new Error(`Translation request failed (HTTP ${response.status}).`);
  }

  return parseMyMemoryResponse(payload);
}

export function getVoiceKey(voice) {
  return voice?.voiceURI || `${voice?.name || ""}|${voice?.lang || ""}`;
}

export function getMatchingVoices(voices, languageCode) {
  if (!Array.isArray(voices) || !LANGUAGES[languageCode]) return [];
  const prefix = `${languageCode.toLowerCase()}-`;
  return voices
    .filter((voice) => typeof voice?.lang === "string"
      && (voice.lang.toLowerCase() === languageCode.toLowerCase()
        || voice.lang.toLowerCase().startsWith(prefix)))
    .sort((a, b) => {
      const desired = SPEECH_LOCALES[languageCode].toLowerCase();
      const aExact = a.lang.toLowerCase() === desired ? 1 : 0;
      const bExact = b.lang.toLowerCase() === desired ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      return Number(Boolean(b.default)) - Number(Boolean(a.default));
    });
}

export function findSpeechVoice(voices, languageCode, preferredVoiceKey = "") {
  const matches = getMatchingVoices(voices, languageCode);
  if (!matches.length) return null;
  return matches.find((voice) => getVoiceKey(voice) === preferredVoiceKey) || matches[0];
}

export function readTranslationHistory(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(HISTORY_STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === "string"
        && typeof item.text === "string"
        && typeof item.translation === "string"
        && LANGUAGES[item.from] && LANGUAGES[item.to])
      .slice(0, HISTORY_LIMIT);
  } catch {
    return [];
  }
}

export function saveTranslationHistory(item, storage = globalThis.localStorage) {
  const existing = readTranslationHistory(storage);
  const next = [item, ...existing].slice(0, HISTORY_LIMIT);
  try {
    storage?.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable or full; translation itself should still succeed.
  }
  return next;
}

export function clearTranslationHistory(storage = globalThis.localStorage) {
  try {
    storage?.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // Ignore storage errors; caller still clears in-memory state.
  }
}
