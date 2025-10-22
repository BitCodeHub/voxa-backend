import express from 'express';
import axios from 'axios';

const router = express.Router();
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * POST /api/command
 * Parse voice command and extract intent
 */
router.post('/', async (req, res) => {
  try {
    const { command } = req.body;

    if (!command) {
      return res.status(400).json({ error: 'command is required' });
    }

    // Try simple rule-based matching first
    const simpleIntent = matchSimpleCommand(command);
    if (simpleIntent) {
      return res.json(simpleIntent);
    }

    // Fall back to Gemini for complex commands
    const prompt = buildCommandPrompt(command);

    const response = await axios.post(
      `${GEMINI_BASE_URL}/gemini-2.5-pro:generateContent?key=${GEMINI_API_KEY}`,
      {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 256
        }
      },
      { timeout: 10000 }
    );

    const responseText = response.data.candidates[0]?.content?.parts[0]?.text?.trim();

    if (!responseText) {
      throw new Error('No response from Gemini');
    }

    // Parse JSON from response
    const intent = parseCommandResponse(responseText);
    res.json(intent);

  } catch (error) {
    console.error('Command parsing error:', error);
    res.status(500).json({
      error: 'Command parsing failed',
      details: error.message
    });
  }
});

/**
 * Match simple rule-based commands
 */
function matchSimpleCommand(command) {
  const lowercased = command.toLowerCase();

  // Language switching
  const languageMap = {
    'japanese': 'ja', 'japan': 'ja',
    'korean': 'ko', 'korea': 'ko',
    'spanish': 'es', 'spain': 'es',
    'french': 'fr', 'france': 'fr',
    'german': 'de', 'germany': 'de',
    'chinese': 'zh', 'china': 'zh',
    'arabic': 'ar',
    'hindi': 'hi',
    'portuguese': 'pt',
    'russian': 'ru',
    'italian': 'it'
  };

  if (lowercased.includes('switch to') || lowercased.includes('change to')) {
    for (const [key, code] of Object.entries(languageMap)) {
      if (lowercased.includes(key)) {
        return {
          intent: 'switch_language',
          parameters: { language: code },
          confidence: 0.95
        };
      }
    }
  }

  // Mode commands
  if (lowercased.includes('text only') || lowercased.includes('text mode')) {
    return {
      intent: 'set_mode',
      parameters: { mode: 'text_only' },
      confidence: 0.9
    };
  }

  if (lowercased.includes('speech only') || lowercased.includes('voice only')) {
    return {
      intent: 'set_mode',
      parameters: { mode: 'speech_only' },
      confidence: 0.9
    };
  }

  // Control commands
  if (lowercased.includes('pause') || lowercased.includes('stop translating')) {
    return {
      intent: 'pause',
      parameters: {},
      confidence: 0.95
    };
  }

  if (lowercased.includes('resume') || lowercased.includes('continue')) {
    return {
      intent: 'resume',
      parameters: {},
      confidence: 0.95
    };
  }

  if (lowercased.includes('repeat') || lowercased.includes('say again')) {
    return {
      intent: 'repeat',
      parameters: {},
      confidence: 0.9
    };
  }

  if (lowercased.includes('explain')) {
    return {
      intent: 'explain',
      parameters: {},
      confidence: 0.85
    };
  }

  if (lowercased.includes('summarize') || lowercased.includes('summary')) {
    return {
      intent: 'summarize',
      parameters: {},
      confidence: 0.9
    };
  }

  return null;
}

/**
 * Build command parsing prompt
 */
function buildCommandPrompt(command) {
  return `You are a command parser for a multilingual translation app.
Parse the following user command and identify the intent.

Available intents:
- switch_language: User wants to change target language (extract language code)
- set_mode: User wants to change output mode (speech_and_text, text_only, speech_only)
- summarize: User wants a summary of recent conversation
- repeat: User wants to hear the last translation again
- explain: User wants more detail about the last utterance
- pause: User wants to pause translation
- resume: User wants to resume translation
- unknown: Command not recognized

Command: "${command}"

Respond in JSON format:
{
  "intent": "intent_name",
  "parameters": {
    "key": "value"
  },
  "confidence": 0.95
}`;
}

/**
 * Parse command response from Gemini
 */
function parseCommandResponse(text) {
  try {
    // Remove markdown code blocks if present
    let cleaned = text.trim();
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/```\n?/g, '');
    }

    const parsed = JSON.parse(cleaned);

    // Validate structure
    if (!parsed.intent) {
      throw new Error('Invalid response: missing intent');
    }

    return {
      intent: parsed.intent,
      parameters: parsed.parameters || {},
      confidence: parsed.confidence || 0.5
    };
  } catch (error) {
    console.error('Failed to parse command response:', error);
    return {
      intent: 'unknown',
      parameters: {},
      confidence: 0
    };
  }
}

export default router;
