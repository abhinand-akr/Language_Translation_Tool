import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import {
  HISTORY_LIMIT,
  LANGUAGES,
  MAX_BYTES,
  REQUEST_TIMEOUT_MS,
  SPEECH_LOCALES,
  clearTranslationHistory,
  describeTranslationError,
  findSpeechVoice,
  getMatchingVoices,
  getUtf8ByteLength,
  getVoiceKey,
  readTranslationHistory,
  requestTranslation,
  saveTranslationHistory,
  validateTranslationInput,
} from "./translation.js";

function App() {
  const [from, setFrom] = useState("en");
  const [to, setTo] = useState("ml");
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [providerMatch, setProviderMatch] = useState(null);
  const [note, setNote] = useState("");
  const [noteType, setNoteType] = useState("info");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(() => readTranslationHistory());
  const [showHistory, setShowHistory] = useState(false);
  const [voices, setVoices] = useState([]);
  const [selectedVoiceKey, setSelectedVoiceKey] = useState("");
  const latestRequest = useRef(0);
  const abortController = useRef(null);
  const byteLength = useMemo(() => getUtf8ByteLength(text), [text]);
  const targetVoices = useMemo(() => getMatchingVoices(voices, to), [voices, to]);

  function setStatus(message, type = "info") {
    setNote(message);
    setNoteType(type);
  }

  function refreshVoices() {
    if (!("speechSynthesis" in window)) return;
    setVoices(window.speechSynthesis.getVoices());
  }

  useEffect(() => {
    if (!("speechSynthesis" in window)) return undefined;
    const synthesis = window.speechSynthesis;
    const updateVoices = () => setVoices(synthesis.getVoices());
    updateVoices();
    synthesis.addEventListener("voiceschanged", updateVoices);
    return () => synthesis.removeEventListener("voiceschanged", updateVoices);
  }, []);

  useEffect(() => {
    if (!targetVoices.length) {
      setSelectedVoiceKey("");
      return;
    }
    const currentStillAvailable = targetVoices.some((voice) => getVoiceKey(voice) === selectedVoiceKey);
    if (!currentStillAvailable) setSelectedVoiceKey(getVoiceKey(targetVoices[0]));
  }, [targetVoices, selectedVoiceKey]);

  function invalidateCurrentRequest() {
    latestRequest.current += 1;
    abortController.current?.abort();
    abortController.current = null;
    setBusy(false);
    window.speechSynthesis?.cancel();
  }

  function resetResult() {
    invalidateCurrentRequest();
    setResult("");
    setProviderMatch(null);
    setStatus("");
  }

  useEffect(() => () => {
    abortController.current?.abort();
    window.speechSynthesis?.cancel();
  }, []);

  function handleSwap() {
    invalidateCurrentRequest();
    setStatus("");
    if (result) {
      setText(result);
      setResult(text);
      setProviderMatch(null);
    }
    setFrom(to);
    setTo(from);
  }

  async function handleTranslate(event) {
    event.preventDefault();
    invalidateCurrentRequest();
    setResult("");
    setProviderMatch(null);

    const validation = validateTranslationInput({ text, from, to });
    if (!validation.valid) {
      setStatus(validation.message, "error");
      return;
    }

    const requestId = latestRequest.current;
    const controller = new AbortController();
    abortController.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    setBusy(true);
    setStatus("Translating…");

    try {
      const translation = await requestTranslation({
        text,
        from,
        to,
        signal: controller.signal,
      });

      if (requestId !== latestRequest.current) return;
      setResult(translation.text);
      setProviderMatch(translation.matchScore);
      const isUnchanged = translation.text.trim().toLocaleLowerCase() === text.trim().toLocaleLowerCase();
      if (isUnchanged) {
        setStatus("The provider returned text identical to the input. This pair or phrase may not have translated; review it before use.", "error");
      } else if (translation.matchScore !== null && translation.matchScore < 0.9) {
        setStatus(`Translation returned. MyMemory match indicator: ${Math.round(translation.matchScore * 100)}% (not an accuracy score). Please review the wording.`, "info");
      } else {
        setStatus("Translation completed. Review the result before relying on it.", "success");
      }

      const item = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: text.trim(),
        translation: translation.text,
        from,
        to,
        createdAt: new Date().toISOString(),
      };
      setHistory(saveTranslationHistory(item));
    } catch (error) {
      if (requestId === latestRequest.current) {
        setStatus(describeTranslationError(error), "error");
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (requestId === latestRequest.current) {
        setBusy(false);
        abortController.current = null;
      }
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(result);
      setStatus("Translation copied to clipboard.", "success");
    } catch {
      setStatus("Clipboard access failed. Select the translated text and copy it manually.", "error");
    }
  }

  function handleListen() {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setStatus("Text-to-speech is not supported by this browser.", "error");
      return;
    }

    const availableVoices = window.speechSynthesis.getVoices();
    if (availableVoices.length) setVoices(availableVoices);
    const voice = findSpeechVoice(availableVoices.length ? availableVoices : voices, to, selectedVoiceKey);
    if (!voice) {
      const languageName = LANGUAGES[to];
      if (!availableVoices.length && !voices.length) {
        setStatus("The browser has not loaded any speech voices yet. Use Refresh voices or reopen the page.", "error");
      } else {
        setStatus(`No ${languageName} speech voice is installed or exposed to this browser. Install a Windows text-to-speech voice if one is available, then refresh voices.`, "error");
      }
      return;
    }

    const utterance = new SpeechSynthesisUtterance(result);
    utterance.lang = voice.lang || SPEECH_LOCALES[to];
    utterance.voice = voice;
    utterance.rate = 0.92;
    utterance.onstart = () => setStatus(`Speaking with ${voice.name} (${voice.lang}).`, "success");
    utterance.onend = () => setStatus("Playback finished.", "success");
    utterance.onerror = (event) => {
      setStatus(`Speech playback failed${event.error ? ` (${event.error})` : ""}. Check the selected system voice and audio output.`, "error");
    };

    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(utterance);
  }

  function restoreHistory(item) {
    invalidateCurrentRequest();
    setFrom(item.from);
    setTo(item.to);
    setText(item.text);
    setResult(item.translation);
    setProviderMatch(null);
    setStatus("Loaded a previous translation.", "success");
    setShowHistory(false);
  }

  function handleClearHistory() {
    clearTranslationHistory();
    setHistory([]);
    setStatus("Translation history cleared.", "success");
  }

  const languageOptions = Object.entries(LANGUAGES);
  const speechSupported = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Lingua home">
          <span className="brand-mark">L</span>
          <span>lingua<span className="brand-dot">.</span></span>
        </a>
        <div className="topbar-meta"><span className="status-dot" /> Free translation workspace</div>
      </header>

      <main id="top" className="page-wrap">
        <section className="hero">
          <p className="eyebrow">CODEALPHA · LANGUAGE TRANSLATION TOOL</p>
          <h1>Words connect<br /><em>worlds.</em></h1>
          <p className="hero-copy">Translate short messages between languages with a simple, focused workspace.</p>
        </section>

        <section className="translator-card" aria-label="Translation workspace">
          <form onSubmit={handleTranslate}>
            <div className="language-row">
              <label className="field-label" htmlFor="source-language">
                <span>Translate from</span>
                <select id="source-language" value={from} onChange={(event) => { resetResult(); setFrom(event.target.value); }}>
                  {languageOptions.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                </select>
              </label>
              <button type="button" className="swap-button" onClick={handleSwap} aria-label="Swap source and target languages" title="Swap languages">⇄</button>
              <label className="field-label" htmlFor="target-language">
                <span>Translate to</span>
                <select id="target-language" value={to} onChange={(event) => { resetResult(); setTo(event.target.value); }}>
                  {languageOptions.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                </select>
              </label>
            </div>

            <div className="translation-panels">
              <div className="panel input-panel">
                <div className="panel-heading"><span>YOUR TEXT</span><span className="language-chip">{LANGUAGES[from]}</span></div>
                <textarea
                  value={text}
                  onChange={(event) => { resetResult(); setText(event.target.value); }}
                  placeholder="Type or paste something to translate…"
                  aria-label="Text to translate"
                  dir="auto"
                  maxLength={500}
                />
                <div className={`panel-footer ${byteLength > MAX_BYTES ? "over-limit" : ""}`}>
                  <span>{byteLength} / {MAX_BYTES} UTF-8 bytes</span>
                  <button type="button" className="text-button" onClick={() => { resetResult(); setText(""); }} disabled={!text}>Clear</button>
                </div>
              </div>

              <div className="panel output-panel">
                <div className="panel-heading"><span>TRANSLATION</span><span className="language-chip target-chip">{LANGUAGES[to]}</span></div>
                <textarea value={result} readOnly placeholder="Your translation will appear here…" aria-label="Translated text" dir="auto" />
                <div className="panel-footer output-footer">
                  <span>{result ? `${getUtf8ByteLength(result)} bytes${providerMatch !== null ? ` · provider match ${Math.round(providerMatch * 100)}%` : ""}` : "Ready when you are"}</span>
                  <span className="output-actions">
                    <button type="button" className="icon-button" onClick={handleCopy} disabled={!result} aria-label="Copy translation" title="Copy">▢</button>
                    <button type="button" className="icon-button" onClick={handleListen} disabled={!result} aria-label="Listen to translation" title="Listen">♫</button>
                  </span>
                </div>
                <div className="speech-controls">
                  <label htmlFor="speech-voice">Speech voice</label>
                  <select
                    id="speech-voice"
                    value={selectedVoiceKey}
                    onChange={(event) => setSelectedVoiceKey(event.target.value)}
                    disabled={!targetVoices.length}
                    aria-describedby="voice-help"
                  >
                    {targetVoices.length === 0
                      ? <option value="">No {LANGUAGES[to]} voice available</option>
                      : targetVoices.map((voice) => (
                        <option key={getVoiceKey(voice)} value={getVoiceKey(voice)}>
                          {voice.name} ({voice.lang}){voice.default ? " · default" : ""}
                        </option>
                      ))}
                  </select>
                  <button type="button" className="text-button" onClick={refreshVoices} disabled={!speechSupported}>Refresh voices</button>
                </div>
                <p id="voice-help" className="voice-help">
                  {targetVoices.length
                    ? `${targetVoices.length} ${LANGUAGES[to]} voice${targetVoices.length === 1 ? "" : "s"} available in this browser.`
                    : speechSupported
                      ? `No ${LANGUAGES[to]} voice is currently exposed by this browser/device.`
                      : "This browser does not support speech synthesis."}
                </p>
              </div>
            </div>

            <div className="submit-row">
              <div className={`status-message ${noteType}`} role="status" aria-live="polite">{note}</div>
              <button className="translate-button" type="submit" disabled={busy || byteLength > MAX_BYTES || !text.trim()}>
                {busy ? <><span className="spinner" /> Translating</> : <>Translate <span aria-hidden="true">↗</span></>}
              </button>
            </div>
          </form>

          <div className="privacy-notice">
            <span className="notice-icon">ⓘ</span>
            <p>Your text is sent to <a href="https://mymemory.translated.net/" target="_blank" rel="noreferrer">MyMemory</a>. Translation quality varies by language pair and context; review important results. Do not submit passwords, financial details, or other sensitive information. Recent translations are saved only in this browser and can be cleared below. Browser speech voices are supplied by your device and may not exist for every language.</p>
          </div>
        </section>

        <section className="history-section">
          <button className="history-toggle" type="button" onClick={() => setShowHistory((visible) => !visible)} aria-expanded={showHistory}>
            <span><span className="history-icon">◷</span> Recent translations <span className="history-count">{history.length}</span></span>
            <span>{showHistory ? "Hide −" : "Show +"}</span>
          </button>
          {showHistory && (
            <div className="history-content">
              {history.length === 0 ? <p className="empty-history">Your recent translations will appear here.</p> : (
                <>
                  <div className="history-list">
                    {history.slice(0, HISTORY_LIMIT).map((item) => (
                      <button type="button" className="history-item" key={item.id} onClick={() => restoreHistory(item)}>
                        <span className="history-pair">{LANGUAGES[item.from]} → {LANGUAGES[item.to]}</span>
                        <span className="history-source">{item.text}</span>
                        <span className="history-result">{item.translation}</span>
                      </button>
                    ))}
                  </div>
                  <button type="button" className="clear-history" onClick={handleClearHistory}>Clear history</button>
                </>
              )}
            </div>
          )}
        </section>

        <footer className="page-footer"><span>LINGUA · CODEALPHA AI INTERNSHIP</span><span>Translation powered by MyMemory</span></footer>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
