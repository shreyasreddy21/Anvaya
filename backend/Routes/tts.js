import express from 'express';

const router = express.Router();

const MODEL_ID = 'eleven_flash_v2_5';
const DEFAULT_VOICE = 'FGY2WhTYpPnrIDTdsKH5'; // Laura

// Only premade (free-tier) ElevenLabs voices are allowed.
const ALLOWED_VOICES = new Set([
  'FGY2WhTYpPnrIDTdsKH5', // Laura  (female)
  'EXAVITQu4vr4xnSDxMaL', // Sarah  (female)
  'XrExE9yKIg1WjnnlVkGX', // Matilda (female)
  'IKne3meq5aSn9XLyUdCD', // Charlie (male)
  'JBFqnCBsd6RMkjVDRZzb', // George  (male)
  'nPczCjzI2devNBz1zQrb', // Brian   (male)
]);

router.get('/', async (req, res) => {
  const text    = String(req.query.text || '').slice(0, 500).trim();
  const voiceId = ALLOWED_VOICES.has(req.query.voice) ? req.query.voice : DEFAULT_VOICE;
  const speed   = Math.min(1.2, Math.max(0.5, parseFloat(req.query.speed) || 0.65));
  console.log('[TTS] request:', JSON.stringify(text.slice(0, 40)), '| voice:', voiceId, '| speed:', speed);
  if (!text) return res.status(400).json({ error: 'Missing text' });

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    console.error('[TTS] ELEVENLABS_API_KEY not set');
    return res.status(503).json({ error: 'TTS unavailable: ELEVENLABS_API_KEY not set' });
  }

  try {
    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          'Accept': 'audio/mpeg',
        },
        body: JSON.stringify({
          text,
          model_id: MODEL_ID,
          voice_settings: { stability: 0.95, similarity_boost: 0.80, style: 0.0, use_speaker_boost: true },
          speed,
        }),
      }
    );

    console.log('[TTS] ElevenLabs status:', upstream.status);
    if (!upstream.ok) {
      const errText = await upstream.text();
      console.error(`[TTS] ElevenLabs error body:`, errText);
      return res.status(502).json({ error: 'ElevenLabs request failed' });
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    console.log('[TTS] sending', buffer.length, 'bytes');
    res.set('Content-Type', 'audio/mpeg');
    res.set('Cache-Control', 'no-store');
    res.send(buffer);
  } catch (err) {
    console.error('[TTS] Request error:', err.message);
    if (!res.headersSent) res.status(500).json({ error: 'TTS request failed' });
  }
});

export default router;
