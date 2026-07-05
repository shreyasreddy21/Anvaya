/**
 * SoundService — short, rewarding UI sound effects for game feedback.
 *
 * Why Web Audio (not <audio> + mp3 files):
 *   • Zero-latency: the clips are synthesised from oscillators, so there is no
 *     network fetch and no decode delay on the first play.
 *   • No binary assets to ship or cache; nothing to leak. One-shot oscillator
 *     nodes are stopped and disconnected on end, so they are garbage-collected.
 *   • Works on every modern browser (desktop + mobile). Autoplay policies are
 *     satisfied because these only ever fire in response to a child's answer
 *     (a click/tap), i.e. inside a user gesture — we resume() the context then.
 *
 * Public API (mirrors the SpeechService singleton style):
 *   init()          — optional warm-up; safe to call once at startup
 *   playCorrect()   — bright ascending success chime + sparkle (~0.7s)
 *   playWrong()     — soft two-note descending marimba (~0.4s), gentle
 *   setEnabled(bool)— mute / unmute (also read live from a11y settings)
 *   isSupported()   — true if the Web Audio API is available
 *
 * Muting: reads `sound` ('on' | 'off') from the persisted accessibility
 * settings (localStorage['joyverse-a11y']), the same store SpeechService uses
 * for `ttsVoice`. Defaults to on.
 */

const A11Y_KEY = 'joyverse-a11y';

// Master output levels — kept well under 1.0 so summed partials never clip.
const CORRECT_VOLUME = 0.5;
const WRONG_VOLUME = 0.38;

// Ignore repeat triggers of the SAME cue fired closer than this together, so a
// rapid double-render or double-tap can't stack into a harsh spike. Distinct
// cues (correct vs wrong) are never throttled against each other.
const THROTTLE_MS = 70;

let _ctx = null; // lazily-created AudioContext (shared)
let _master = null; // master GainNode
let _enabledOverride = null; // explicit setEnabled() wins over the a11y setting
const _lastPlayed = { correct: 0, wrong: 0 };

const AudioCtx =
  typeof window !== 'undefined'
    ? window.AudioContext || window.webkitAudioContext
    : null;

function _supported() {
  return !!AudioCtx;
}

// Sound is on unless the user explicitly muted it (setEnabled(false)) or the
// persisted accessibility setting says 'off'.
function _isEnabled() {
  if (_enabledOverride !== null) return _enabledOverride;
  try {
    const raw = localStorage.getItem(A11Y_KEY);
    if (!raw) return true;
    return JSON.parse(raw).sound !== 'off';
  } catch (_) {
    return true;
  }
}

// Create (once) and return the shared AudioContext, or null if unsupported.
function _getCtx() {
  if (!_supported()) return null;
  if (!_ctx) {
    try {
      _ctx = new AudioCtx();
      _master = _ctx.createGain();
      _master.gain.value = 1;
      _master.connect(_ctx.destination);
    } catch (_) {
      _ctx = null;
      _master = null;
    }
  }
  // Browsers suspend the context until a gesture; our callers ARE gestures.
  if (_ctx && _ctx.state === 'suspended') {
    _ctx.resume().catch(() => {});
  }
  return _ctx;
}

/**
 * Schedule one bell/marimba-like note.
 * A short attack + exponential decay avoids clicks and sudden spikes. Extra
 * partials give the tone a warmer, less synthetic timbre.
 */
function _note(ctx, dest, { freq, start, duration, peak, type = 'sine', partials = [] }) {
  const t0 = start;
  const attack = 0.006; // 6 ms — smooth, click-free onset
  const end = t0 + duration;

  const voices = [{ mult: 1, gain: 1, type }, ...partials];
  for (const v of voices) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = v.type || type;
    osc.frequency.value = freq * v.mult;

    const amp = peak * v.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + attack);
    // Exponential decay toward (near) zero — natural, mellow tail.
    g.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(end + 0.02);
    // Release nodes promptly so nothing accumulates across a long session.
    osc.onended = () => {
      try { osc.disconnect(); } catch (_) {}
      try { g.disconnect(); } catch (_) {}
    };
  }
}

function _now(type) {
  // Light throttle so the same cue can't machine-gun into a spike.
  const stamp = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (stamp - _lastPlayed[type] < THROTTLE_MS) return null;
  _lastPlayed[type] = stamp;
  return stamp;
}

const SoundService = {
  /** Optional: pre-create the context after startup so the first cue is instant. */
  init() {
    // Intentionally do NOT create the context here — some browsers only allow
    // creation inside a gesture. It's created lazily on the first play (which
    // is always a gesture). This method exists for API symmetry / future use.
  },

  isSupported() {
    return _supported();
  },

  /** Explicit mute control. Pass null to defer back to the a11y setting. */
  setEnabled(on) {
    _enabledOverride = on === null ? null : !!on;
  },

  /**
   * Correct answer — "Great job!": a bright ascending major arpeggio
   * (C5-E5-G5-C6) with a light high sparkle. ~0.7s, rewarding but not shrill.
   */
  playCorrect() {
    if (!_isEnabled() || _now('correct') === null) return;
    const ctx = _getCtx();
    if (!ctx) return;

    const bus = ctx.createGain();
    bus.gain.value = CORRECT_VOLUME;
    bus.connect(_master);

    const t = ctx.currentTime + 0.001;
    const arp = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    arp.forEach((freq, i) => {
      _note(ctx, bus, {
        freq,
        start: t + i * 0.085,
        duration: 0.34,
        peak: 0.9,
        type: 'triangle',
        // A soft octave partial rounds out the bell tone.
        partials: [{ mult: 2, gain: 0.18, type: 'sine' }],
      });
    });

    // Sparkle: two brief high shimmers layered over the final note.
    _note(ctx, bus, { freq: 2093.0, start: t + 0.26, duration: 0.22, peak: 0.22, type: 'sine' });
    _note(ctx, bus, { freq: 2793.8, start: t + 0.32, duration: 0.2, peak: 0.16, type: 'sine' });

    setTimeout(() => { try { bus.disconnect(); } catch (_) {} }, 900);
  },

  /**
   * Wrong answer — "Almost! Try again": two gentle descending marimba notes
   * (A4 → F4, a warm major third). ~0.4s, soft, encouraging — no buzzer.
   */
  playWrong() {
    if (!_isEnabled() || _now('wrong') === null) return;
    const ctx = _getCtx();
    if (!ctx) return;

    const bus = ctx.createGain();
    bus.gain.value = WRONG_VOLUME;
    bus.connect(_master);

    const t = ctx.currentTime + 0.001;
    // Marimba-ish timbre: fundamental + a quiet 4th partial, quick mellow decay.
    const marimba = [{ mult: 4, gain: 0.12, type: 'sine' }];
    _note(ctx, bus, { freq: 440.0, start: t, duration: 0.2, peak: 0.9, type: 'triangle', partials: marimba });
    _note(ctx, bus, { freq: 349.23, start: t + 0.13, duration: 0.24, peak: 0.85, type: 'triangle', partials: marimba });

    setTimeout(() => { try { bus.disconnect(); } catch (_) {} }, 600);
  },
};

export default SoundService;
