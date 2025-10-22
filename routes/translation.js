import express from 'express';
import axios from 'axios';
import { cache } from '../server.js';

const router = express.Router();
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * POST /api/translate
 * Translate text using Gemini 2.5 Pro
 */
router.post('/', async (req, res) => {
  try {
    const { text, sourceLanguage, targetLanguage, tone = 'neutral', preserveNames = true } = req.body;

    // Validation
    if (!text || !sourceLanguage || !targetLanguage) {
      return res.status(400).json({
        error: 'Missing required fields: text, sourceLanguage, targetLanguage'
      });
    }

    // Check cache
    const cacheKey = `translate:${sourceLanguage}:${targetLanguage}:${tone}:${text}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      return res.json({ translation: cached, cached: true });
    }

    // Build translation prompt
    const prompt = buildTranslationPrompt(text, sourceLanguage, targetLanguage, tone, preserveNames);

    // Call Gemini API
    const response = await axios.post(
      `${GEMINI_BASE_URL}/gemini-2.5-pro:generateContent?key=${GEMINI_API_KEY}`,
      {
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1024,
          topP: 0.95,
          topK: 40
        }
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 30000
      }
    );

    const translation = response.data.candidates[0]?.content?.parts[0]?.text?.trim();

    if (!translation) {
      throw new Error('No translation result from Gemini');
    }

    // Cache the result
    cache.set(cacheKey, translation);

    res.json({
      translation,
      cached: false,
      sourceLanguage,
      targetLanguage,
      tone
    });

  } catch (error) {
    console.error('Translation error:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({
      error: 'Translation failed',
      details: error.response?.data?.error?.message || error.message
    });
  }
});

/**
 * POST /api/translate/batch
 * Batch translate multiple texts
 */
router.post('/batch', async (req, res) => {
  try {
    const { texts, sourceLanguage, targetLanguage, tone = 'neutral' } = req.body;

    if (!texts || !Array.isArray(texts) || texts.length === 0) {
      return res.status(400).json({ error: 'texts array is required' });
    }

    if (texts.length > 10) {
      return res.status(400).json({ error: 'Maximum 10 texts per batch' });
    }

    const translations = await Promise.all(
      texts.map(async (text) => {
        const cacheKey = `translate:${sourceLanguage}:${targetLanguage}:${tone}:${text}`;
        const cached = cache.get(cacheKey);

        if (cached) {
          return { original: text, translation: cached, cached: true };
        }

        try {
          const prompt = buildTranslationPrompt(text, sourceLanguage, targetLanguage, tone);
          const response = await axios.post(
            `${GEMINI_BASE_URL}/gemini-2.5-pro:generateContent?key=${GEMINI_API_KEY}`,
            {
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.3, maxOutputTokens: 1024 }
            },
            { timeout: 30000 }
          );

          const translation = response.data.candidates[0]?.content?.parts[0]?.text?.trim();
          cache.set(cacheKey, translation);

          return { original: text, translation, cached: false };
        } catch (error) {
          return { original: text, error: error.message, cached: false };
        }
      })
    );

    res.json({ translations });

  } catch (error) {
    console.error('Batch translation error:', error);
    res.status(500).json({ error: 'Batch translation failed' });
  }
});

/**
 * Build translation prompt
 */
function buildTranslationPrompt(text, sourceLang, targetLang, tone, preserveNames = true) {
  const languageName = (code) => {
    const names = {
      en: 'English', ko: 'Korean', ja: 'Japanese', es: 'Spanish',
      fr: 'French', de: 'German', zh: 'Chinese', ar: 'Arabic',
      hi: 'Hindi', pt: 'Portuguese', ru: 'Russian', it: 'Italian'
    };
    return names[code] || code.toUpperCase();
  };

  let prompt = `You are a professional interpreter.\n`;
  prompt += `Task: Translate the following text from ${languageName(sourceLang)} to ${languageName(targetLang)}.\n`;

  // Tone instructions
  switch (tone) {
    case 'casual':
      prompt += 'Use casual, conversational tone.\n';
      break;
    case 'business_formal':
      prompt += 'Use formal business tone';
      if (targetLang === 'ko') {
        prompt += ' with polite -습니다/-니다 forms';
      }
      prompt += '.\n';
      break;
    default:
      prompt += 'Use neutral, professional tone.\n';
  }

  if (preserveNames) {
    prompt += 'Keep brand names, product names, and acronyms as-is.\n';
  }

  prompt += 'If the source and target language are the same, return the original text unchanged.\n';
  prompt += 'Output only the translation, without any additional explanation.\n\n';
  prompt += `Text to translate:\n${text}`;

  return prompt;
}

export default router;
