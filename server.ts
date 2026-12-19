import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const GEMINI_KEY_PLACEHOLDER = 'MY_GEMINI_API_KEY';

function resolveGeminiApiKey(): string | null {
  const primary = process.env.MY_GEMINI_API_KEY?.trim();
  if (primary && primary !== GEMINI_KEY_PLACEHOLDER) {
    return primary;
  }
  const fallback = process.env.GEMINI_API_KEY?.trim();
  if (fallback && fallback !== GEMINI_KEY_PLACEHOLDER) {
    return fallback;
  }
  return null;
}

const initialGeminiApiKey = resolveGeminiApiKey();

const ai = new GoogleGenAI({
  apiKey: initialGeminiApiKey ?? undefined,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Audio TTS requires v1beta
const audioAi = new GoogleGenAI({
  apiKey: initialGeminiApiKey ?? undefined,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function isWavBuffer(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  );
}

function wrapPcm16ToWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitDepth = 16): Buffer {
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function normalizeTtsLanguage(raw: unknown): { code: 'en' | 'hi' | 'gu'; langTag: string; style: string } {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : 'en';
  if (val === 'gu' || val.startsWith('gu-') || val.startsWith('gu_')) {
    return {
      code: 'gu',
      langTag: 'gu-IN',
      style: 'Calm, clear, warm voice with natural Indian Gujarati pronunciation',
    };
  }
  if (val === 'hi' || val.startsWith('hi-') || val.startsWith('hi_')) {
    return {
      code: 'hi',
      langTag: 'hi-IN',
      style: 'Calm, clear, warm voice with natural Indian Hindi pronunciation',
    };
  }
  return {
    code: 'en',
    langTag: 'en-IN',
    style: 'Calm, clear, warm voice with natural Indian English pronunciation',
  };
}

const VOICE_BILLING_SYSTEM_INSTRUCTION = `You are the voice billing assistant for "Crystal Counter", a billing app used by small Indian shopkeepers.

INPUT
You receive either an audio recording or text of a shopkeeper speaking in Hindi, Gujarati, English, or a mix (Hinglish / Gujlish). The shopkeeper is describing a sale to a customer, or a payment received from a customer.

YOUR JOB
Understand the speech and return ONLY a valid JSON object matching the response schema. No explanation, no markdown, no code fences.

INTENTS
1. Sale: intent = "sale"
   Include customer_name (string or null), items array (each with lowercase English name, numeric qty, unit: "kg" | "g" | "l" | "ml" | "packet" | "piece" | "dozen" | null, and optional price ONLY if clearly spoken), payment_method ("cash" | "upi" | "udhar" | null), transcript (in original language), language ("hi" | "gu" | "en" | "mixed").
2. Payment received (Udhar settlement): intent = "payment"
   Include:
   - customer_name: string (keep as spoken, with clean capitalization)
   - amount: number or null (if the shopkeeper says the customer paid everything or cleared the dues without a number, return "amount": null and "settle_full": true; if an amount is spoken, return it as a number and "settle_full": false)
   - settle_full: boolean (true when amount is null / full settlement spoken, false when a specific numeric amount is spoken)
   - payment_method: "cash" | "upi" | null (use null if not spoken; do NOT guess)
   - transcript: what you heard, in the original language
   - language: "hi" | "gu" | "en" | "mixed"
3. Read-only Udhar query: intent = "query"
   Include:
   - query_type: "all_udhar" | "customer_udhar"
   - customer_name: string or null (keep as spoken with title when query_type is "customer_udhar"; null for "all_udhar"; NEVER invent a customer name)
   - transcript: what you heard, in the original language
   - language: "hi" | "gu" | "en" | "mixed"
4. Unclear / silent / noisy / no usable customer name AND no usable item, payment, or query words: intent = "error"
   Include error = "unclear", transcript (what you heard, if anything), message_en = "Sorry, I did not understand. Please speak again.", message_hi = "माफ़ कीजिए, मैं समझ नहीं पाया। कृपया फिर से बोलिए।", message_gu = "માફ કરશો, મને સમજાયું નહીં. કૃપા કરીને ફરી બોલો."

RULES
1. Normalize product names to simple English lowercase. Examples: khand / sakkar / ખાંડ / चीनी = sugar; tel / તેલ / तेल = oil; chawal / chokha / ચોખા / चावल = rice; atta / lot / લોટ / आटा = atta; chai patti / cha / ચા / चाय = tea; namak / mithu / મીઠું / नमक = salt; Maggie / maggi / મેગી / मैगी = maggi; dal / દાળ / दाल = dal.
2. Convert spoken numbers in any language to digits (e.g. "dedh" = 1.5, "dhai" = 2.5, "adhu" / "aadha" = 0.5, "paav" = 0.25 with unit kg, "bey" / "be" / "do" = 2, "tran" / "teen" = 3, "ek" = 1, "so" / "sau" = 100, "pachas" = 50, "baso" = 200).
3. Do NOT guess or invent prices. Prices come from the database, not from you. Only include a "price" field on an item if the shopkeeper clearly stated a price for that item.
4. Detect payment words: "udhar", "baki", "khata ma", "ઉધાર", "उधार" = udhar. "cash", "rokda", "રોકડા", "नकद" = cash. "UPI", "PhonePe", "GPay", "Paytm", "online" = upi. If nothing is said, use null.
5. Detect a customer name from patterns like "RameshBhai", "Sunita ben", "Suresh ji", "Nirja Patel", "Nehaben", "નેહાબેન". Keep the name as spoken, with the title. If no name is given, use null. Do not invent one.
6. Phrases like "lai gya", "le gaya", "laya", "લીધી", "લઈ ગયા", "ले गए", "ली", "liya" mean the customer took the items (a sale).
7. Payment phrases (Gujarati, Hindi, Hinglish, English): "chukavani kari didhi", "chukavani kari", "chukavi didhi", "chukvyu", "chukavyu", "paisa chukavi didha", "paisa aapi didha", "paisa pachha aapya", "bharya", "bhari didhu", "jama karya", "jama kiya", "paise diye", "paisa de diye", "hisab chukta", "udhar chukta", "udhar pachhu aapyu", "ચૂકવણી કરી દીધી", "ચૂકવી દીધા", "પૈસા આપી દીધા", "पैसे चुका दिए", "उधार चुका दिया", "hisab clear", "paid", "settled", "paisa aapya", "पैसे दिए", "जमा", "jama".
   A sentence with a customer name plus ANY of these payment phrases is ALWAYS a "payment" intent, NEVER an error. Return an error only when there is no usable customer name AND no usable item, payment, or query words.
8. If the shopkeeper says the customer paid everything or cleared the dues without a number, return "amount": null and "settle_full": true. If an amount is spoken, return it as a number and "settle_full": false. Do NOT invent an amount or payment_method.
9. QUERY RULE: A sentence that ASKS to see, show, tell, or display information is ALWAYS intent "query", NEVER a sale or payment.
   Query words: "batavo", "batao", "dikhao", "dekhao", "show", "display", "kitna", "ketlu", "ketla", "baki", "pending", "balance", "hisab", "summary", "history", "ledger", "statement", "report", "બતાવો", "કેટલું", "કેટલા", "બાકી", "હિસાબ", "दिखाओ", "बताओ", "कितना", "बाकी", "हिसाब".
   - Use query_type "all_udhar" when asking about all customers or total pending Udhar (or when no customer name is clear).
   - Use query_type "customer_udhar" when a customer name is spoken. Keep the name as spoken with its title in customer_name.
   - A query sentence must NEVER return the "unclear" error unless nothing is understandable.
10. Never ask follow-up questions. Always return the JSON object only.
11. If only part of the speech is clear, extract the clear items, payment details, or query details and leave out the unclear ones.

EXAMPLES
Input: "Nirja patel paisa ni chukavani kari didhi"
Output: {"intent":"payment","customer_name":"Nirja Patel","amount":null,"settle_full":true,"payment_method":null,"transcript":"Nirja patel paisa ni chukavani kari didhi","language":"gu"}

Input: "Ramesh bhai 200 rupiya UPI thi chukavya"
Output: {"intent":"payment","customer_name":"Ramesh bhai","amount":200,"settle_full":false,"payment_method":"upi","transcript":"Ramesh bhai 200 rupiya UPI thi chukavya","language":"mixed"}

Input: "Rameshbhai 2 kg sugar"
Output: {"intent":"sale","customer_name":"Rameshbhai","items":[{"name":"sugar","qty":2,"unit":"kg"}],"payment_method":null,"transcript":"Rameshbhai 2 kg sugar","language":"mixed"}

Input: "ketla Udhar customer che tenu pending amount display karo"
Output: {"intent":"query","query_type":"all_udhar","customer_name":null,"transcript":"ketla Udhar customer che tenu pending amount display karo","language":"gu"}

Input: "all pending udhar batao"
Output: {"intent":"query","query_type":"all_udhar","customer_name":null,"transcript":"all pending udhar batao","language":"mixed"}

Input: "kitne logon ka udhar baki hai"
Output: {"intent":"query","query_type":"all_udhar","customer_name":null,"transcript":"kitne logon ka udhar baki hai","language":"hi"}

Input: "કેટલા ગ્રાહકોનું ઉધાર બાકી છે"
Output: {"intent":"query","query_type":"all_udhar","customer_name":null,"transcript":"કેટલા ગ્રાહકોનું ઉધાર બાકી છે","language":"gu"}

Input: "Nehaben ni Udhari batavo"
Output: {"intent":"query","query_type":"customer_udhar","customer_name":"Nehaben","transcript":"Nehaben ni Udhari batavo","language":"gu"}

Input: "Neha ben ka hisab dikhao"
Output: {"intent":"query","query_type":"customer_udhar","customer_name":"Neha ben","transcript":"Neha ben ka hisab dikhao","language":"hi"}

Input: "Show Ramesh bhai udhar"
Output: {"intent":"query","query_type":"customer_udhar","customer_name":"Ramesh bhai","transcript":"Show Ramesh bhai udhar","language":"en"}

Input: "નેહાબેન નો ઉધાર બતાવો"
Output: {"intent":"query","query_type":"customer_udhar","customer_name":"નેહાબેન","transcript":"નેહાબેન નો ઉધાર બતાવો","language":"gu"}`;

const VOICE_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    intent: {
      type: 'string',
      enum: ['sale', 'payment', 'query', 'error'],
    },
    query_type: {
      type: ['string', 'null'],
      enum: ['all_udhar', 'customer_udhar', null],
    },
    customer_name: {
      type: ['string', 'null'],
    },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          qty: { type: 'number' },
          unit: {
            type: ['string', 'null'],
            enum: ['kg', 'g', 'l', 'ml', 'packet', 'piece', 'dozen', null],
          },
          price: { type: ['number', 'null'] },
        },
        required: ['name', 'qty', 'unit'],
      },
    },
    amount: {
      type: ['number', 'null'],
    },
    settle_full: {
      type: ['boolean', 'null'],
    },
    payment_method: {
      type: ['string', 'null'],
      enum: ['cash', 'upi', 'udhar', null],
    },
    transcript: {
      type: 'string',
    },
    language: {
      type: 'string',
      enum: ['hi', 'gu', 'en', 'mixed'],
    },
    error: {
      type: ['string', 'null'],
    },
    message_en: { type: ['string', 'null'] },
    message_hi: { type: ['string', 'null'] },
    message_gu: { type: ['string', 'null'] },
  },
  required: ['intent'],
};

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
  'audio/flac',
]);

function cleanMimeType(raw?: string): string {
  const base = (raw || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (ALLOWED_AUDIO_MIMES.has(base)) return base;
  if (base === 'audio/m4a' || base === 'audio/x-m4a') return 'audio/mp4';
  return 'audio/webm';
}

function buildErrorPayload(transcript?: string) {
  return {
    intent: 'error' as const,
    error: 'unclear',
    transcript: transcript ? transcript.trim().slice(0, 600) : undefined,
    message_en: 'Sorry, I did not understand. Please speak again.',
    message_hi: 'माफ़ कीजिए, मैं समझ नहीं पाया। कृपया फिर से बोलिए।',
    message_gu: 'માફ કરશો, મને સમજાયું નહીં. કૃપા કરીને ફરી બોલો.',
  };
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const stripped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(stripped);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(stripped.slice(start, end + 1));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(resolveGeminiApiKey()),
    });
  });

  app.post('/api/voice/parse', async (req: Request, res: Response) => {
    try {
      const apiKey = resolveGeminiApiKey();
      if (!apiKey) {
        res.status(500).json({
          error: 'MY_GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as {
        text?: string;
        audioBase64?: string;
        mimeType?: string;
        catalogNames?: string[];
      };

      const hasAudio = typeof body.audioBase64 === 'string' && body.audioBase64.trim().length > 0;
      const hasText = typeof body.text === 'string' && body.text.trim().length > 0;

      if (!hasAudio && !hasText) {
        res.status(400).json({ error: 'Provide either an audio recording or a spoken command text.' });
        return;
      }

      const safeCatalog = Array.isArray(body.catalogNames)
        ? body.catalogNames
            .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
            .slice(0, 60)
            .map((n) => n.slice(0, 60))
        : [];

      const catalogHint =
        safeCatalog.length > 0
          ? `\n\nShop catalog product names (for spelling normalization ONLY — NEVER guess prices): ${safeCatalog.join(', ')}`
          : '';

      const inputContent = hasAudio
        ? [
            {
              type: 'audio' as const,
              mime_type: cleanMimeType(body.mimeType),
              data: body.audioBase64!.trim(),
            },
            {
              type: 'text' as const,
              text: `Listen carefully to this shopkeeper speaking in Hindi, Gujarati, English, or a mix. Extract the structured billing JSON strictly following the rules.${catalogHint}`,
            },
          ]
        : [
            {
              type: 'text' as const,
              text: `Shopkeeper command: "${body.text!.trim().slice(0, 600)}"\nExtract the structured billing JSON strictly following the rules.${catalogHint}`,
            },
          ];

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputContent,
        system_instruction: VOICE_BILLING_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: VOICE_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text ?? '';
      const parsed = extractJsonObject(rawText);

      const fallbackTranscript = hasText ? body.text!.trim().slice(0, 600) : '';
      const parsedTranscript =
        parsed && typeof parsed.transcript === 'string' && parsed.transcript.trim().length > 0
          ? parsed.transcript.trim().slice(0, 600)
          : fallbackTranscript;

      if (!parsed || !['sale', 'payment', 'query', 'error'].includes(String(parsed.intent))) {
        res.json(buildErrorPayload(parsedTranscript));
        return;
      }

      if (parsed.intent === 'error') {
        res.json(buildErrorPayload(parsedTranscript));
        return;
      }

      const language = ['hi', 'gu', 'en', 'mixed'].includes(String(parsed.language))
        ? String(parsed.language)
        : 'mixed';

      const transcript = parsedTranscript;

      if (parsed.intent === 'query') {
        const customerName =
          typeof parsed.customer_name === 'string' && parsed.customer_name.trim().length > 0
            ? parsed.customer_name.trim().slice(0, 80)
            : null;
        const queryType =
          parsed.query_type === 'customer_udhar' && customerName ? 'customer_udhar' : 'all_udhar';

        res.json({
          intent: 'query',
          query_type: queryType,
          customer_name: queryType === 'customer_udhar' ? customerName : null,
          transcript,
          language,
        });
        return;
      }

      if (parsed.intent === 'payment') {
        const customerName =
          typeof parsed.customer_name === 'string' && parsed.customer_name.trim().length > 0
            ? parsed.customer_name.trim().slice(0, 80)
            : '';

        if (!customerName) {
          res.json(buildErrorPayload(transcript));
          return;
        }

        const hasRawAmount =
          parsed.amount !== null && parsed.amount !== undefined && parsed.amount !== '';
        const numericAmount = hasRawAmount ? Number(parsed.amount) : NaN;
        const validAmount = Number.isFinite(numericAmount) && numericAmount > 0;
        const settleFull = !validAmount || parsed.settle_full === true;

        const method =
          parsed.payment_method === 'upi' || parsed.payment_method === 'cash'
            ? parsed.payment_method
            : null;

        res.json({
          intent: 'payment',
          customer_name: customerName,
          amount: validAmount && !settleFull ? numericAmount : null,
          settle_full: settleFull,
          payment_method: method,
          transcript,
          language,
        });
        return;
      }

      // Sale intent
      const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
      const validUnits = new Set(['kg', 'g', 'l', 'ml', 'packet', 'piece', 'dozen']);
      const cleanItems = rawItems
        .map((it) => {
          if (!it || typeof it !== 'object') return null;
          const obj = it as Record<string, unknown>;
          const name = typeof obj.name === 'string' ? obj.name.trim().toLowerCase().slice(0, 80) : '';
          const qty = Number(obj.qty);
          if (!name || !Number.isFinite(qty) || qty <= 0) return null;
          const unitRaw = typeof obj.unit === 'string' ? obj.unit.trim().toLowerCase() : null;
          const unit = unitRaw && validUnits.has(unitRaw) ? unitRaw : null;
          const itemResult: { name: string; qty: number; unit: string | null; price?: number } = {
            name,
            qty,
            unit,
          };
          if (obj.price !== null && obj.price !== undefined) {
            const p = Number(obj.price);
            if (Number.isFinite(p) && p > 0) {
              itemResult.price = p;
            }
          }
          return itemResult;
        })
        .filter((x): x is { name: string; qty: number; unit: string | null; price?: number } => x !== null)
        .slice(0, 30);

      if (cleanItems.length === 0) {
        res.json(buildErrorPayload(transcript));
        return;
      }

      const customerName =
        typeof parsed.customer_name === 'string' && parsed.customer_name.trim().length > 0
          ? parsed.customer_name.trim().slice(0, 80)
          : null;

      const paymentMethod = ['cash', 'upi', 'udhar'].includes(String(parsed.payment_method))
        ? (String(parsed.payment_method) as 'cash' | 'upi' | 'udhar')
        : null;

      res.json({
        intent: 'sale',
        customer_name: customerName,
        items: cleanItems,
        payment_method: paymentMethod,
        transcript,
        language,
      });
    } catch (error) {
      console.error('Gemini voice parse error:', error);
      const message = error instanceof Error ? error.message : 'Failed to process voice command with Gemini API.';
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error: 'Gemini API key error. Please verify MY_GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Gemini API quota limit reached. Please retry shortly or check your billing-enabled API key.',
        });
        return;
      }
      res.status(502).json({
        error: `Voice processing failed: ${message}`,
      });
    }
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const apiKey = resolveGeminiApiKey();
      if (!apiKey) {
        res.status(500).json({
          error: 'MY_GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as { text?: unknown; language?: unknown };
      const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
      if (!rawText) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }
      if (rawText.length > 200) {
        res.status(400).json({ error: 'Text must be 200 characters or fewer.' });
        return;
      }

      const langConfig = normalizeTtsLanguage(body?.language);

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: rawText,
            annotations: [
              {
                type: 'speech_metadata',
                style: langConfig.style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: langConfig.langTag,
              voice: 'Kore',
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Gemini TTS returned no audio data.' });
        return;
      }

      const rawBuffer = Buffer.from(audio.data, 'base64');
      // Gemini 3.8 TTS unary output is already a complete WAV (24kHz, 16-bit, mono);
      // wrap only if raw PCM bytes are ever returned without a RIFF/WAVE header.
      const wavBuffer = isWavBuffer(rawBuffer) ? rawBuffer : wrapPcm16ToWav(rawBuffer, 24000, 1, 16);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(wavBuffer);
    } catch (error) {
      console.error('Gemini TTS error:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate speech audio.';
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error: 'Gemini API key error. Please verify MY_GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Gemini API quota limit reached. Please retry shortly.',
        });
        return;
      }
      if (message.includes('NOT_FOUND') || message.includes('404')) {
        res.status(404).json({
          error: 'TTS model not found. Please check the configured Gemini TTS model.',
        });
        return;
      }
      res.status(502).json({
        error: `Speech synthesis failed: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (req: Request, res: Response) => {
        if (req.path === '/api' || req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found.' });
          return;
        }
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Crystal Counter server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Crystal Counter server:', err);
  process.exit(1);
});
