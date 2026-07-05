/**
 * SpeechService — text-to-speech via ElevenLabs (server) + Web Audio API.
 *
 * Uses fetch() + AudioContext instead of <audio>.play() to bypass the browser's
 * autoplay restriction. Once the AudioContext is resumed on the first user gesture
 * (clicking a link, button, or anywhere on the page), it stays unlocked for all
 * subsequent async speak() calls — even those fired from useEffect/setTimeout.
 *
 * Public API:
 *   init()              — call once at app startup
 *   isSupported()       — always true in modern browsers
 *   speak(text, opts)   — opts: { onEnd, onWord }
 *   stop()              — stop current playback immediately
 *   isSpeaking()        — true while audio is active
 */

import { API_BASE } from '../config/api';

// ── Module state ───────────────────────────────────────────────────────────────
let _audioCtx    = null;   // shared AudioContext, created on first use
let _curSource   = null;   // active AudioBufferSourceNode
let _wordTimer   = null;   // word-progress interval
let _serverOk    = null;   // null = untried, true = working, false = error (resets after 20s)

// ── Accessibility settings helpers ─────────────────────────────────────────────
const _A11Y_KEY        = 'joyverse-a11y';
const _DEFAULT_VOICE   = 'FGY2WhTYpPnrIDTdsKH5';
const _DEFAULT_SPEED   = 0.65;

function _getA11y() {
  try { return JSON.parse(localStorage.getItem(_A11Y_KEY) || '{}'); } catch (_) { return {}; }
}
function _ttsVoiceId() { return _getA11y().ttsVoiceId || _DEFAULT_VOICE; }
function _ttsSpeed()   { const s = parseFloat(_getA11y().ttsSpeed); return s > 0 ? s : _DEFAULT_SPEED; }

// ── AudioContext unlock ────────────────────────────────────────────────────────
// Browsers require a user gesture before AudioContext can play sound.
// We resume the context on the very first pointer/key event so that all
// subsequent speak() calls — even async ones — work without restriction.
function _getCtx() {
  if (!_audioCtx) {
    _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return _audioCtx;
}

async function _unlockCtx() {
  try {
    const ctx = _getCtx();
    if (ctx.state === 'suspended') await ctx.resume();
  } catch (_) {}
}

function _installUnlock() {
  if (typeof window === 'undefined') return;
  const handler = () => {
    _unlockCtx();
    window.removeEventListener('pointerdown', handler, true);
    window.removeEventListener('keydown',     handler, true);
  };
  window.addEventListener('pointerdown', handler, { capture: true, passive: true });
  window.addEventListener('keydown',     handler, { capture: true, passive: true });
}

// ── Playback helpers ───────────────────────────────────────────────────────────
function _clearWordTimer() {
  if (_wordTimer) { clearInterval(_wordTimer); _wordTimer = null; }
}

function _stopCurrent() {
  _clearWordTimer();
  if (_curSource) {
    const src = _curSource;
    _curSource = null;           // null first so onended guard fires
    try { src.stop(); } catch (_) {}
  }
}

// ── Core speak path (ElevenLabs → fetch → Web Audio) ──────────────────────────
async function _speakServer(cleanText, { onEnd, onWord } = {}) {
  const words   = cleanText.split(/\s+/);
  const voice   = _ttsVoiceId();
  const speed   = _ttsSpeed();
  const url     = `${API_BASE}/api/tts?text=${encodeURIComponent(cleanText)}&voice=${encodeURIComponent(voice)}&speed=${speed}`;

  let response;
  try {
    response = await fetch(url);
  } catch (err) {
    console.warn('[SpeechService] fetch failed:', err.message);
    _markServerDown();
    onEnd?.();
    return;
  }

  if (!response.ok) {
    console.warn('[SpeechService] TTS server returned', response.status);
    _markServerDown();
    onEnd?.();
    return;
  }

  let arrayBuffer;
  try {
    arrayBuffer = await response.arrayBuffer();
  } catch (err) {
    console.warn('[SpeechService] arrayBuffer() failed:', err.message);
    _markServerDown();
    onEnd?.();
    return;
  }

  try {
    const ctx = _getCtx();
    if (ctx.state === 'suspended') await ctx.resume();

    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    _curSource = source;
    _serverOk  = true;

    const startAt = ctx.currentTime;

    if (onWord && words.length > 0) {
      _clearWordTimer();
      _wordTimer = setInterval(() => {
        const frac = Math.min(1, (ctx.currentTime - startAt) / audioBuffer.duration);
        const idx  = Math.min(words.length - 1, Math.floor(frac * words.length));
        onWord(idx, words.length);
      }, 80);
    }

    source.onended = () => {
      _clearWordTimer();
      if (_curSource === source) { _curSource = null; onEnd?.(); }
    };

    source.start();
  } catch (err) {
    console.warn('[SpeechService] decode/play failed:', err.message);
    _markServerDown();
    onEnd?.();
  }
}

function _markServerDown() {
  _serverOk = false;
  setTimeout(() => { if (_serverOk === false) _serverOk = null; }, 20000);
}

// ── Public service ─────────────────────────────────────────────────────────────
const SpeechService = {
  init() { _installUnlock(); },

  isSupported() {
    return typeof window !== 'undefined'
      && (typeof AudioContext !== 'undefined' || typeof webkitAudioContext !== 'undefined');
  },

  speak(text, opts = {}) {
    if (!text?.toString().trim()) { opts.onEnd?.(); return; }
    const cleanText = String(text).trim();
    _stopCurrent();
    _speakServer(cleanText, opts);
  },

  stop() { _stopCurrent(); },

  isSpeaking() { return _curSource !== null; },
};

if (typeof window !== 'undefined') _installUnlock();

export default SpeechService;
