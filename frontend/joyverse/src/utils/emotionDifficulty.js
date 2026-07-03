/**
 * emotionDifficulty — pure, reusable engine that maps a child's detected
 * emotion into a gentle difficulty adjustment.
 *
 * Design goals (all game-agnostic — no game-specific behaviour lives here):
 *   • Frustrated / sad / overwhelmed  → ease the next challenge DOWN.
 *   • Happy / engaged / confident      → ramp the next challenge UP.
 *   • Neutral                          → hold steady.
 *   • Smooth, never jumpy: a running EMA of "emotional load" must cross a
 *     threshold before difficulty moves, and it only ever moves ONE ladder
 *     step at a time (never easy→hard in one go).
 *   • Configurable: every threshold lives in DEFAULT_DIFFICULTY_CONFIG and can
 *     be overridden per call site.
 *
 * The stateful smoothing lives in the React hook (useEmotionDifficulty); the
 * functions here are pure so they can be unit-tested in isolation.
 */

// The canonical difficulty ladder (matches every game's lowercase difficulty
// values and the backend DIFFICULTY_LADDER in utils/adaptiveDifficulty.js).
export const DIFFICULTY_LADDER = ['easy', 'medium', 'hard'];

// Per-emotion "valence" in [-1, 1]: negative = struggling (ease down),
// positive = engaged/confident (ramp up), 0 = hold. Keyed to EMOTION_CLASSES
// (GeometricEmotion.js): Angry, Confused, Happy, Neutral, Sad, Surprise.
export const EMOTION_VALENCE = {
  Angry:    -1.0,  // frustration → easier
  Sad:      -1.0,  // discouraged → easier
  Confused: -0.8,  // overwhelmed → easier
  Neutral:   0.0,  // steady → hold
  Surprise:  0.4,  // mild engagement → nudge up
  Happy:     1.0,  // confident/engaged → harder
};

export const DEFAULT_DIFFICULTY_CONFIG = {
  alpha:           0.25, // EMA smoothing (0..1). Lower = smoother/slower to react.
  stepThreshold:   0.55, // |signal| must exceed this to move one step.
  minConfidence:   0.40, // ignore emotion samples below this detector confidence.
  cooldownSamples: 4,    // minimum emotion samples between two difficulty steps.
};

/** Clamp any value to a valid ladder rung (case-insensitive), defaulting to easy. */
export function clampDifficulty(d) {
  const v = String(d || '').toLowerCase();
  return DIFFICULTY_LADDER.includes(v) ? v : 'easy';
}

/** Move one step along the ladder: dir < 0 easier, dir > 0 harder, clamped. */
export function stepDifficulty(current, dir) {
  const i = Math.max(0, DIFFICULTY_LADDER.indexOf(clampDifficulty(current)));
  const j = Math.min(DIFFICULTY_LADDER.length - 1, Math.max(0, i + Math.sign(dir)));
  return DIFFICULTY_LADDER[j];
}

/** Valence for an emotion label (0 for unknown labels). */
export function valenceOf(emotion) {
  return EMOTION_VALENCE[emotion] ?? 0;
}

/**
 * Fold one emotion sample into the running signal via an EMA. Low-confidence
 * samples are ignored (they carry the previous signal forward unchanged) so a
 * flickery detection can't yank difficulty around.
 */
export function nextSignal(prev, emotion, confidence, config = DEFAULT_DIFFICULTY_CONFIG) {
  if (confidence != null && confidence < config.minConfidence) return prev;
  const target = valenceOf(emotion);
  return prev + config.alpha * (target - prev);
}

/**
 * Decide a single step from a smoothed signal: -1 (easier), 0 (hold), +1
 * (harder). Only ever ±1 — the "no sudden jumps" guarantee.
 */
export function decideStep(signal, config = DEFAULT_DIFFICULTY_CONFIG) {
  if (signal <= -config.stepThreshold) return -1;
  if (signal >= config.stepThreshold) return +1;
  return 0;
}
