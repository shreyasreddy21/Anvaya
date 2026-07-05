import React, { useState, useEffect } from 'react';
import { useAccessibility } from '../context/AccessibilityContext';
import SpeechService from '../services/SpeechService';
import SoundService from '../services/SoundService';
import { getConsent, setConsent, CONSENT_EVENT } from '../utils/cameraConsent';
import { clearBaseline } from '../utils/emotionCalibration';
import './AccessibilitySettingsModal.css';

const FONT_OPTIONS = [
  { value: 'opendyslexic', label: 'OpenDyslexic', desc: 'Dyslexia-friendly font' },
  { value: 'default',      label: 'Standard',     desc: 'System default font' },
];

const FONT_SIZE_OPTIONS = [
  { value: 'normal', label: 'Normal',      sample: 'Aa' },
  { value: 'large',  label: 'Large',       sample: 'Aa' },
  { value: 'xl',     label: 'Extra Large', sample: 'Aa' },
];

const LETTER_SPACING_OPTIONS = [
  { value: 'normal', label: 'Normal' },
  { value: 'wide',   label: 'Wide'   },
  { value: 'wider',  label: 'Wider'  },
];

const LINE_HEIGHT_OPTIONS = [
  { value: 'normal',  label: 'Normal'  },
  { value: 'relaxed', label: 'Relaxed' },
  { value: 'loose',   label: 'Loose'   },
];

const FEMALE_VOICES = [
  { id: 'FGY2WhTYpPnrIDTdsKH5', label: 'Laura' },
  { id: 'EXAVITQu4vr4xnSDxMaL', label: 'Sarah' },
  { id: 'XrExE9yKIg1WjnnlVkGX', label: 'Matilda' },
];

const MALE_VOICES = [
  { id: 'IKne3meq5aSn9XLyUdCD', label: 'Charlie' },
  { id: 'JBFqnCBsd6RMkjVDRZzb', label: 'George' },
  { id: 'nPczCjzI2devNBz1zQrb', label: 'Brian' },
];

const SPEED_OPTIONS = [
  { value: 0.65, label: '🐢 Slow' },
  { value: 0.82, label: '🚶 Medium' },
  { value: 1.0,  label: '🏃 Normal' },
];

export default function AccessibilitySettingsModal() {
  const { settings, updateSetting, resetSettings, modalOpen, setModalOpen } =
    useAccessibility();

  const [cameraOn, setCameraOn] = useState(getConsent() === 'granted');
  const [recalibrated, setRecalibrated] = useState(false);

  useEffect(() => {
    const onChange = () => setCameraOn(getConsent() === 'granted');
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, []);

  if (!modalOpen) return null;

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) setModalOpen(false);
  };

  return (
    <div
      className="a11y-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-modal-title"
      onClick={handleOverlayClick}
    >
      <div className="a11y-modal">
        {/* Header */}
        <div className="a11y-modal-header">
          <h2 id="a11y-modal-title" className="a11y-modal-title">
            Accessibility Settings
          </h2>
          <button
            className="a11y-close-btn"
            onClick={() => setModalOpen(false)}
            aria-label="Close accessibility settings"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="a11y-modal-body">

          {/* Font */}
          <section className="a11y-section">
            <h3 className="a11y-section-label">Font</h3>
            <div className="a11y-btn-group">
              {FONT_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  className={`a11y-option-btn a11y-font-btn ${settings.font === opt.value ? 'active' : ''}`}
                  onClick={() => updateSetting('font', opt.value)}
                  style={{
                    fontFamily:
                      opt.value === 'opendyslexic'
                        ? 'OpenDyslexic, sans-serif'
                        : "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
                  }}
                >
                  <span className="a11y-opt-label">{opt.label}</span>
                  <span className="a11y-opt-desc">{opt.desc}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Text Size */}
          <section className="a11y-section">
            <h3 className="a11y-section-label">Text Size</h3>
            <div className="a11y-btn-group">
              {FONT_SIZE_OPTIONS.map((opt, i) => (
                <button
                  key={opt.value}
                  className={`a11y-option-btn ${settings.fontSize === opt.value ? 'active' : ''}`}
                  onClick={() => updateSetting('fontSize', opt.value)}
                  style={{ fontSize: ['1rem', '1.15rem', '1.35rem'][i] }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Letter Spacing */}
          <section className="a11y-section">
            <h3 className="a11y-section-label">Letter Spacing</h3>
            <div className="a11y-btn-group">
              {LETTER_SPACING_OPTIONS.map((opt, i) => (
                <button
                  key={opt.value}
                  className={`a11y-option-btn ${settings.letterSpacing === opt.value ? 'active' : ''}`}
                  onClick={() => updateSetting('letterSpacing', opt.value)}
                  style={{ letterSpacing: ['normal', '0.06em', '0.14em'][i] }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Line Height */}
          <section className="a11y-section">
            <h3 className="a11y-section-label">Line Height</h3>
            <div className="a11y-btn-group">
              {LINE_HEIGHT_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  className={`a11y-option-btn ${settings.lineHeight === opt.value ? 'active' : ''}`}
                  onClick={() => updateSetting('lineHeight', opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Reading Voice */}
          <section className="a11y-section">
            <h3 className="a11y-section-label">Reading Voice</h3>
            <div className="a11y-voice-category">
              <p className="a11y-voice-cat-label">Female</p>
              <div className="a11y-btn-group">
                {FEMALE_VOICES.map(v => (
                  <button
                    key={v.id}
                    className={`a11y-option-btn ${settings.ttsVoiceId === v.id ? 'active' : ''}`}
                    onClick={() => updateSetting('ttsVoiceId', v.id)}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="a11y-voice-category">
              <p className="a11y-voice-cat-label">Male</p>
              <div className="a11y-btn-group">
                {MALE_VOICES.map(v => (
                  <button
                    key={v.id}
                    className={`a11y-option-btn ${settings.ttsVoiceId === v.id ? 'active' : ''}`}
                    onClick={() => updateSetting('ttsVoiceId', v.id)}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="a11y-voice-preview-row">
              <button
                type="button"
                className="a11y-voice-preview-btn"
                onClick={() => SpeechService.speak('Great job! You got it right.')}
                aria-label="Preview the selected reading voice"
              >
                🔊 Preview Voice
              </button>
            </div>
          </section>

          {/* Speaking Speed */}
          <section className="a11y-section">
            <h3 className="a11y-section-label">Speaking Speed</h3>
            <div className="a11y-btn-group">
              {SPEED_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  className={`a11y-option-btn ${settings.ttsSpeed === opt.value ? 'active' : ''}`}
                  onClick={() => updateSetting('ttsSpeed', opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Game Sounds — reward/encouragement sound effects */}
          <section className="a11y-section">
            <h3 className="a11y-section-label">Game Sounds</h3>
            <div className="a11y-btn-group">
              {[{ value: 'on', label: '🔊 On' }, { value: 'off', label: '🔇 Off' }].map(opt => (
                <button
                  key={opt.value}
                  className={`a11y-option-btn ${(settings.sound ?? 'on') === opt.value ? 'active' : ''}`}
                  onClick={() => {
                    updateSetting('sound', opt.value);
                    // Give immediate audible confirmation when turning sound on.
                    if (opt.value === 'on') SoundService.playCorrect();
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Expression sensing (camera) — privacy-first, opt-in */}
          <section className="a11y-section">
            <h3 className="a11y-section-label">Expression Sensing</h3>
            <label className="a11y-toggle-row">
              <input
                type="checkbox"
                checked={cameraOn}
                onChange={(e) => setConsent(e.target.checked ? 'granted' : 'denied')}
                aria-label="Enable on-device expression sensing"
              />
              <span className="a11y-toggle-text">
                Use the camera to gently adapt games to how I'm feeling.
                <span className="a11y-toggle-note">
                  Runs 100% on this device — no video or images are ever sent or saved.
                </span>
              </span>
            </label>
            {cameraOn && (
              <button
                type="button"
                className="a11y-voice-preview-btn"
                onClick={() => {
                  let user = null;
                  try { user = localStorage.getItem('username'); } catch (_) {}
                  clearBaseline(user);
                  setRecalibrated(true);
                  setTimeout(() => setRecalibrated(false), 2500);
                }}
                aria-label="Recalibrate expression sensing to a neutral face"
              >
                {recalibrated ? '✓ Will recalibrate' : '🎯 Recalibrate to my face'}
              </button>
            )}
          </section>

          {/* Live Preview */}
          <div className="a11y-preview" aria-label="Text preview">
            <p>The quick brown fox jumps over the lazy dog.</p>
            <p className="a11y-preview-letters">b &nbsp; d &nbsp; p &nbsp; q &nbsp; n &nbsp; u</p>
          </div>
        </div>

        {/* Footer */}
        <div className="a11y-modal-footer">
          <button className="a11y-reset-btn" onClick={resetSettings}>
            Reset to Default
          </button>
          <button className="a11y-done-btn" onClick={() => setModalOpen(false)}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
