import { describe, it, expect } from 'vitest';
import {
  DIFFICULTY_LADDER,
  clampDifficulty,
  stepDifficulty,
  valenceOf,
  nextSignal,
  decideStep,
  DEFAULT_DIFFICULTY_CONFIG,
} from './emotionDifficulty';

describe('emotionDifficulty engine', () => {
  it('clamps unknown/invalid difficulties to easy, case-insensitively', () => {
    expect(clampDifficulty('MEDIUM')).toBe('medium');
    expect(clampDifficulty('nonsense')).toBe('easy');
    expect(clampDifficulty(undefined)).toBe('easy');
  });

  it('steps one rung at a time and never leaves the ladder', () => {
    expect(stepDifficulty('easy', +1)).toBe('medium');
    expect(stepDifficulty('medium', +1)).toBe('hard');
    expect(stepDifficulty('hard', +1)).toBe('hard');   // clamp at top
    expect(stepDifficulty('easy', -1)).toBe('easy');   // clamp at bottom
    // A single call can only move one rung — the "no sudden jumps" guarantee.
    expect(DIFFICULTY_LADDER.indexOf(stepDifficulty('easy', +1))).toBe(1);
  });

  it('maps struggling emotions negative and engaged emotions positive', () => {
    expect(valenceOf('Angry')).toBeLessThan(0);
    expect(valenceOf('Sad')).toBeLessThan(0);
    expect(valenceOf('Confused')).toBeLessThan(0);
    expect(valenceOf('Neutral')).toBe(0);
    expect(valenceOf('Happy')).toBeGreaterThan(0);
    expect(valenceOf('unknown-label')).toBe(0);
  });

  it('ignores low-confidence samples (keeps the previous signal)', () => {
    const prev = 0.3;
    expect(nextSignal(prev, 'Angry', 0.1)).toBe(prev); // below minConfidence
  });

  it('decideStep only fires past the threshold', () => {
    expect(decideStep(0)).toBe(0);
    expect(decideStep(-DEFAULT_DIFFICULTY_CONFIG.stepThreshold - 0.01)).toBe(-1);
    expect(decideStep(DEFAULT_DIFFICULTY_CONFIG.stepThreshold + 0.01)).toBe(1);
    expect(decideStep(0.3)).toBe(0); // inside the dead-band → hold
  });

  it('sustained frustration eventually recommends easing down; sustained joy ramps up', () => {
    // Frustrated child: repeated Angry samples drive the smoothed signal down.
    let s = 0;
    for (let i = 0; i < 12; i++) s = nextSignal(s, 'Angry', 0.9);
    expect(decideStep(s)).toBe(-1);

    // Happy child: repeated Happy samples drive the signal up.
    let h = 0;
    for (let i = 0; i < 12; i++) h = nextSignal(h, 'Happy', 0.9);
    expect(decideStep(h)).toBe(1);

    // Neutral child: signal stays in the dead-band → difficulty holds.
    let n = 0;
    for (let i = 0; i < 12; i++) n = nextSignal(n, 'Neutral', 0.9);
    expect(decideStep(n)).toBe(0);
  });
});
