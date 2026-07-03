import { useRef, useEffect, useCallback } from 'react';
import useEmotionDetection from './useEmotionDetection';
import { useAdaptationLogger } from './useAdaptationLogger';
import {
  DEFAULT_DIFFICULTY_CONFIG,
  clampDifficulty,
  nextSignal,
  decideStep,
  stepDifficulty,
} from '../utils/emotionDifficulty';

/**
 * useEmotionDifficulty — reusable, game-agnostic difficulty adviser driven by
 * the live emotion signal from <EmotionProvider>.
 *
 * It is an ADVISER, not a source of truth: the game keeps its own `difficulty`
 * state; this hook merely accumulates a smoothed emotional-load signal in the
 * background and, when asked, returns the difficulty the next question/round
 * should use. That avoids a second competing difficulty state.
 *
 * Usage in a game:
 *   const { suggestNext } = useEmotionDifficulty('phonemetap');
 *   // ...at a question/round boundary:
 *   const next = suggestNext(difficulty);
 *   if (next !== difficulty) setDifficulty(next);   // else keep current
 *
 * When the suggestion changes difficulty it is recorded via the existing
 * /api/adaptation-log pipeline (triggerType: 'emotion'), so the therapist
 * dashboard's adaptation log reflects emotion-driven changes.
 *
 * @param {string} gameKey  identifier for adaptation logging (e.g. 'phonemetap')
 * @param {object} [opts]
 * @param {boolean} [opts.enabled=true]  master switch; when false it's a no-op
 * @param {object}  [opts.config]        overrides for DEFAULT_DIFFICULTY_CONFIG
 */
export default function useEmotionDifficulty(gameKey, { enabled = true, config = DEFAULT_DIFFICULTY_CONFIG } = {}) {
  const { emotion, confidence } = useEmotionDetection();
  const { logAdaptation } = useAdaptationLogger(gameKey);

  const signalRef  = useRef(0); // smoothed emotional-load in [-1, 1]
  const samplesRef = useRef(0); // samples seen since the last difficulty step

  // Continuously fold the live emotion into the smoothed signal. This runs
  // whenever the shared emotion value updates (~every detection interval).
  useEffect(() => {
    if (!enabled) return;
    signalRef.current = nextSignal(signalRef.current, emotion, confidence, config);
    samplesRef.current += 1;
  }, [emotion, confidence, enabled, config]);

  /**
   * Given the game's current difficulty, return the difficulty the next
   * question/round should use — one gentle step easier/harder, or unchanged.
   * Applies a cooldown + post-step reset (hysteresis) so it can't oscillate.
   */
  const suggestNext = useCallback((currentDifficulty) => {
    const current = clampDifficulty(currentDifficulty);
    if (!enabled) return current;
    if (samplesRef.current < config.cooldownSamples) return current;

    const dir = decideStep(signalRef.current, config);
    if (dir === 0) return current;

    const next = stepDifficulty(current, dir);
    if (next !== current) {
      // Reset so we don't immediately step again on the next boundary.
      signalRef.current  = 0;
      samplesRef.current = 0;
      logAdaptation({
        emotionDetected:    emotion,
        previousDifficulty: current,
        newDifficulty:      next,
        triggerType:        'emotion',
      });
    }
    return next;
  }, [enabled, config, emotion, logAdaptation]);

  /** Clear the accumulated signal (e.g. when a fresh session starts). */
  const reset = useCallback(() => {
    signalRef.current  = 0;
    samplesRef.current = 0;
  }, []);

  return { suggestNext, reset, getSignal: () => signalRef.current };
}
