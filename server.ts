import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
const production = process.env.NODE_ENV === 'production' || process.argv.includes('--production');

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('AI service key is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripEmEnDashes(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.replace(/[—–]/g, ', ');
  }
  if (Array.isArray(value)) {
    return value.map(stripEmEnDashes);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = stripEmEnDashes(v);
    }
    return out;
  }
  return value;
}

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

const KIT_RULES_PROMPT = `KIT RULES
Use ONLY the facts given. Never invent numbers, prices, amenities, distances, landmarks, views, brands or features; list anything left out under "removed".
Never use em dashes or en dashes anywhere in any string.
Simple, warm Indian English, no hype words (avoid luxury, stunning, breathtaking, dream home, prime, unmatched, world class, nestled, boasts).
Return ONE valid JSON object and NOTHING else (no markdown fences, no commentary):
{
  "title": string,
  "style": "teal" | "ivory" | "dusk",
  "music": "calm" | "bright" | "luxe",
  "reel": [
    {
      "page": number,
      "photo": number,
      "seconds": number,
      "label": string,
      "on_screen": string,
      "voice": string,
      "motion": "push-in" | "pull-out" | "pan-left" | "pan-right" | "rise"
    }
  ],
  "voice_script": string,
  "listing": {
    "portal": string,
    "instagram": string,
    "whatsapp": string
  },
  "faq": [
    { "q": string, "a": string }
  ],
  "price_card": {
    "tag": "For sale" | "For rent",
    "price": string,
    "line": string,
    "facts": [string, string, string],
    "cta": string
  },
  "fact_check": [
    { "claim": string, "source": string }
  ],
  "removed": [string]
}

STRICT CONTENT RULES:
- reel: one page per reel photo in exact order (photo 1 is the first reel photo, photo 2 is the second, etc.), then a final end card page with photo 0 (the price card end card as the call to action with the contact number).
- Page 1 is the headline with home type, locality and price, and its voice line starts with a warm hook.
- The second to last page (the last photo page before photo 0) states carpet area, floor and possession if known from the facts.
- Page 1 and the last page (photo 0) are 4 seconds each; the middle pages share the remaining 22 seconds evenly so total reel duration is 30 seconds.
- Voice lines across all pages combined must be 55 to 70 words total, with numbers written as spoken (for example "eighty five lakh", "eight hundred fifty square feet", "seventh floor").
- voice_script is the full joined spoken script matching the reel pages' voice lines.
- label: at most 3 words.
- on_screen: at most 5 words.
- each page's voice line: at most 12 words.
- listing.portal: 120 to 150 words, warm, clear, factual Indian English.
- listing.instagram: at most 40 words ending with a question, followed on a new line by exactly 8 relevant hashtags.
- listing.whatsapp: at most 60 words and MUST include the contact number from the facts.
- faq: exactly 8 items covering common Indian buyer/tenant questions; answer "Please ask the owner." whenever the facts are silent on that point.
- price_card: tag is "For sale" or "For rent", price is EXACTLY as written in the facts, line is "<home type> in <locality>", facts is an array of exactly 3 short factual highlights from the facts, cta is "Book a visit, WhatsApp " plus the contact number.
- fact_check: list every factual claim used in the kit paired with the exact fact field it came from.
- removed: list any details intentionally left out because they were missing from the facts (for example building name if blank, metro distance, RERA number, maintenance charges).`;

function formatFactsBlock(facts: Record<string, unknown>): string {
  const safe = (key: string) => {
    const val = facts[key];
    return typeof val === 'string' ? val.trim().slice(0, 500) : '';
  };
  return [
    `Listing type: ${safe('listingType') || 'Sale'}`,
    `Home type: ${safe('homeType')}`,
    `Locality and city: ${safe('localityCity')}`,
    `Building or society: ${safe('buildingSociety') || '(not provided)'}`,
    `Carpet area (sq ft): ${safe('carpetArea') || '(not provided)'}`,
    `Floor: ${safe('floor') || '(not provided)'}`,
    `Price: ${safe('price')}`,
    `Furnishing: ${safe('furnishing') || '(not provided)'}`,
    `Possession: ${safe('possession') || '(not provided)'}`,
    `Parking: ${safe('parking') || '(not provided)'}`,
    `Light and facing: ${safe('lightFacing') || '(not provided)'}`,
    `Amenities: ${safe('amenities') || '(not provided)'}`,
    `Nearby: ${safe('nearby') || '(not provided)'}`,
    `Contact number: ${safe('contactNumber')}`,
  ].join('\n');
}

function formatPhotoLines(photos: unknown): string {
  if (!Array.isArray(photos) || photos.length === 0) {
    return 'Photo 1: Living room\nPhoto 2: Kitchen\nPhoto 3: Bedroom';
  }
  return photos
    .slice(0, 8)
    .map((p, idx) => {
      const obj = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
      const room = typeof obj.roomName === 'string' && obj.roomName.trim() ? obj.roomName.trim().slice(0, 60) : `Room ${idx + 1}`;
      const detail = typeof obj.detail === 'string' && obj.detail.trim() ? `, ${obj.detail.trim().slice(0, 120)}` : '';
      return `Photo ${idx + 1}: ${room}${detail}`;
    })
    .join('\n');
}

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function startServer() {
  const app = express();
  if (production) app.set('env', 'production');
  app.disable('x-powered-by');
  app.use(express.json({ limit: '14mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Station 2: Look at ticked photos (512px JPEGs) and return room names, visible details, flags, and best walk order
  app.post('/api/analyze-photos', async (req: Request, res: Response) => {
    try {
      const { images } = (req.body ?? {}) as {
        images?: Array<{ index: number; mimeType: string; data: string }>;
      };

      if (!Array.isArray(images) || images.length < 1 || images.length > 8) {
        res.status(400).json({ error: 'Please send between 1 and 8 photos.' });
        return;
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
        {
          text: `You are inspecting ${images.length} photos of an Indian residential home for a 30 second property walkthrough reel.
For EACH photo (indexed 0 to ${images.length - 1} in the exact order shown below), return:
- index: integer (0 to ${images.length - 1})
- room_name: concise room label in at most 3 words (for example "Living room", "Master bedroom", "Modular kitchen", "Balcony view", "Main bathroom", "Dining area")
- detail: one true, clearly visible detail in at most 8 words (do NOT invent anything not clearly visible in the photo; never use em dashes or en dashes)
- flag: one of "good", "dark", "blurry", "tilted"

Also return "order": an array containing every index from 0 to ${images.length - 1} exactly once, ordered for the best natural home walkthrough (typically living room or entrance first, then dining/kitchen, balcony, bedrooms, bathrooms last).`,
        },
      ];

      for (let i = 0; i < images.length; i++) {
        const img = images[i];
        if (
          !img ||
          typeof img.data !== 'string' ||
          typeof img.mimeType !== 'string' ||
          !ALLOWED_IMAGE_MIMES.has(img.mimeType) ||
          img.data.length > 1_500_000
        ) {
          res.status(400).json({ error: 'Invalid photo payload.' });
          return;
        }
        parts.push({ text: `Photo index ${i}:` });
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.data,
          },
        });
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    index: { type: Type.INTEGER },
                    room_name: { type: Type.STRING },
                    detail: { type: Type.STRING },
                    flag: { type: Type.STRING },
                  },
                  required: ['index', 'room_name', 'detail', 'flag'],
                },
              },
              order: {
                type: Type.ARRAY,
                items: { type: Type.INTEGER },
              },
            },
            required: ['items', 'order'],
          },
        },
      });

      const raw = stripCodeFence(response.text ?? '{}');
      const parsed = stripEmEnDashes(JSON.parse(raw));
      res.json(parsed);
    } catch (err) {
      console.error('analyze-photos failed:', err instanceof Error ? err.name : 'UnknownError');
      res.status(500).json({ error: 'Could not inspect photos right now.' });
    }
  });

  // Station 3: Generate full listing kit with live streaming + server-side JSON verification + 1 automatic retry
  app.post('/api/generate-kit', async (req: Request, res: Response) => {
    const { facts, photos } = (req.body ?? {}) as {
      facts?: Record<string, unknown>;
      photos?: Array<{ roomName?: string; detail?: string }>;
    };

    if (!facts || typeof facts !== 'object' || Array.isArray(facts)) {
      res.status(400).json({ error: 'Home facts are required.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, payload: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    const userPrompt = `HOME FACTS (THE ONLY SOURCE OF TRUTH):
${formatFactsBlock(facts)}

REEL PHOTOS IN ORDER (${Array.isArray(photos) ? photos.length : 0} photos):
${formatPhotoLines(photos)}

${KIT_RULES_PROMPT}

Return ONLY the raw JSON object.`;

    try {
      const ai = getAiClient();

      const attemptGenerate = async (isRetry: boolean, previousError?: string): Promise<string> => {
        const prompt = isRetry
          ? `${userPrompt}\n\nYour previous output was not valid JSON (${previousError}). Return ONLY one strictly valid JSON object with no markdown fences or extra text.`
          : userPrompt;

        let accumulated = '';
        const stream = await ai.models.generateContentStream({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'You are a careful Indian real estate copywriter and reel director. Follow every rule strictly. Never invent facts. Never use em dashes or en dashes. Output strictly valid JSON only.',
            responseMimeType: 'application/json',
          },
        });

        for await (const chunk of stream) {
          const text = chunk.text ?? '';
          if (text) {
            accumulated += text;
            sendEvent('chunk', { text });
          }
        }
        return accumulated;
      };

      let rawText = await attemptGenerate(false);
      let parsed: unknown = null;

      try {
        parsed = JSON.parse(stripCodeFence(rawText));
      } catch (parseErr) {
        sendEvent('retry', { message: 'Validating JSON structure and retrying once...' });
        rawText = await attemptGenerate(true, parseErr instanceof Error ? parseErr.message : 'parse error');
        parsed = JSON.parse(stripCodeFence(rawText));
      }

      const cleaned = stripEmEnDashes(parsed);
      sendEvent('done', { kit: cleaned });
      res.end();
    } catch (err) {
      console.error('generate-kit failed:', err instanceof Error ? err.name : 'UnknownError');
      sendEvent('error', {
        error: 'Could not write the kit right now. Your work is safe, please try again or build a template without AI.',
      });
      res.end();
    }
  });

  // Station 3: Ask Google AI Studio to change anything in the kit JSON
  app.post('/api/refine-kit', async (req: Request, res: Response) => {
    try {
      const { currentKit, facts, photos, requestText } = (req.body ?? {}) as {
        currentKit?: Record<string, unknown>;
        facts?: Record<string, unknown>;
        photos?: Array<{ roomName?: string; detail?: string }>;
        requestText?: string;
      };

      if (!currentKit || typeof currentKit !== 'object' || Array.isArray(currentKit) || typeof requestText !== 'string' || !requestText.trim()) {
        res.status(400).json({ error: 'Current kit and change request are required.' });
        return;
      }

      const trimmedReq = requestText.trim().slice(0, 600);
      const ai = getAiClient();

      const basePrompt = `HOME FACTS (THE ONLY SOURCE OF TRUTH):
${formatFactsBlock(facts ?? {})}

REEL PHOTOS IN ORDER:
${formatPhotoLines(photos)}

CURRENT KIT JSON:
${JSON.stringify(currentKit)}

USER CHANGE REQUEST:
${trimmedReq}

Apply the user's requested change carefully while preserving all KIT RULES (no invented facts, no em dashes or en dashes, valid reel structure ending with photo 0 end card, exact JSON schema).
Return the FULL updated kit as ONE valid JSON object and NOTHING else.`;

      const callModel = async (extraNote = ''): Promise<string> => {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: extraNote ? `${basePrompt}\n\n${extraNote}` : basePrompt,
          config: {
            systemInstruction:
              'You update a real estate listing kit JSON according to the user request while strictly respecting the source facts. Never use em dashes or en dashes. Return only valid JSON.',
            responseMimeType: 'application/json',
          },
        });
        return response.text ?? '';
      };

      let raw = await callModel();
      let parsed: unknown;
      try {
        parsed = JSON.parse(stripCodeFence(raw));
      } catch {
        raw = await callModel('Return strictly valid JSON with no markdown fences.');
        parsed = JSON.parse(stripCodeFence(raw));
      }

      const cleaned = stripEmEnDashes(parsed);
      res.json({ kit: cleaned });
    } catch (err) {
      console.error('refine-kit failed:', err instanceof Error ? err.name : 'UnknownError');
      res.status(500).json({
        error: 'Could not apply that change right now. Your current kit is untouched.',
      });
    }
  });

  // Mount Vite in development or serve built dist in production
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));

  if (!production) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Listing Studio running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
