import express from 'express';
import axios from 'axios';
import { cache } from '../server.js';

const router = express.Router();
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * POST /api/tts
 * Generate speech using Gemini 2.5 Pro Preview TTS
 */
router.post('/', async (req, res) => {
  try {
    const { text, languageCode, voiceName } = req.body;

    // Validation
    if (!text) {
      return res.status(400).json({ error: 'text is required' });
    }

    if (text.length > 5000) {
      return res.status(400).json({ error: 'Text too long (max 5000 characters)' });
    }

    // Check cache
    const cacheKey = `tts:${languageCode || 'auto'}:${voiceName || 'default'}:${text}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      // Return base64 audio
      return res.json({
        audio: cached,
        mimeType: 'audio/mpeg',
        cached: true
      });
    }

    // Build speech config
    const speechConfig = buildSpeechConfig(languageCode, voiceName);

    // Call Gemini TTS API
    const response = await axios.post(
      `${GEMINI_BASE_URL}/gemini-2.5-pro-preview-tts:generateContent?key=${GEMINI_API_KEY}`,
      {
        contents: [
          {
            parts: [{ text }]
          }
        ],
        generationConfig: {
          responseMimeType: 'audio/mpeg',
          speechConfig
        }
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 60000 // TTS can take longer
      }
    );

    const audioData = response.data.candidates[0]?.content?.parts[0]?.inlineData?.data;

    if (!audioData) {
      throw new Error('No audio data in response');
    }

    // Cache the audio (base64 string)
    cache.set(cacheKey, audioData);

    res.json({
      audio: audioData,
      mimeType: 'audio/mpeg',
      cached: false
    });

  } catch (error) {
    console.error('TTS error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({
      error: 'TTS generation failed',
      details: error.response?.data?.error?.message || error.message
    });
  }
});

/**
 * POST /api/tts/stream
 * Stream audio response (for large text)
 */
router.post('/stream', async (req, res) => {
  try {
    const { text, languageCode, voiceName } = req.body;

    if (!text) {
      return res.status(400).json({ error: 'text is required' });
    }

    const speechConfig = buildSpeechConfig(languageCode, voiceName);

    const response = await axios.post(
      `${GEMINI_BASE_URL}/gemini-2.5-pro-preview-tts:generateContent?key=${GEMINI_API_KEY}`,
      {
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseMimeType: 'audio/mpeg',
          speechConfig
        }
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 60000,
        responseType: 'stream'
      }
    );

    res.setHeader('Content-Type', 'audio/mpeg');
    response.data.pipe(res);

  } catch (error) {
    console.error('TTS stream error:', error);
    res.status(500).json({ error: 'TTS streaming failed' });
  }
});

/**
 * Build speech configuration
 */
function buildSpeechConfig(languageCode, voiceName) {
  const config = {};

  if (voiceName) {
    config.voiceConfig = { name: voiceName };
  } else if (languageCode) {
    // Use preset voices based on language
    const preset = getVoicePreset(languageCode);
    if (preset) {
      config.voiceConfig = preset;
    }
  }

  return config;
}

/**
 * Get voice preset for language
 */
function getVoicePreset(languageCode) {
  const presets = {
    'en': { presetVoice: 'Puck' },
    'en-US': { presetVoice: 'Puck' },
    'en-GB': { presetVoice: 'Charon' },
    // Add more presets as needed
  };

  return presets[languageCode] || null;
}

/**
 * GET /api/tts/voices
 * List available voice presets
 */
router.get('/voices', (req, res) => {
  res.json({
    voices: [
      { name: 'Puck', language: 'en', characteristics: 'Natural, conversational' },
      { name: 'Charon', language: 'en', characteristics: 'Deep, authoritative' },
      { name: 'Kore', language: 'en', characteristics: 'Soft, pleasant' },
      { name: 'Fenrir', language: 'en', characteristics: 'Energetic, dynamic' },
      { name: 'Aoede', language: 'en', characteristics: 'Warm, expressive' }
    ],
    note: 'Non-English languages use automatic voice selection'
  });
});

export default router;
