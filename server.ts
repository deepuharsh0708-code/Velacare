import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_BASE64_CHARS = 12 * 1024 * 1024; // ~9 MB binary image

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('401')) {
    return {
      status: 403,
      message: 'The server Gemini API key is invalid or unauthorized. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 502,
    message: raw || 'Unable to reach AI analysis service.',
  };
}

function validateImagePayload(imageBase64: unknown, mimeType: unknown): { ok: true; data: string; mime: string } | { ok: false; error: string } {
  if (typeof mimeType !== 'string' || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return { ok: false, error: 'Please upload a JPEG, PNG, or WebP image.' };
  }
  if (typeof imageBase64 !== 'string' || imageBase64.length < 32 || imageBase64.length > MAX_BASE64_CHARS) {
    return { ok: false, error: 'Image size must be between 32 bytes and 9 MB.' };
  }
  const cleaned = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
  return { ok: true, data: cleaned, mime: mimeType };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    const aiConfigured = Boolean(getGeminiClient());
    res.json({ ok: true, aiConfigured });
  });

  app.post('/api/analyze-prescription', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to analyze prescriptions.',
      });
      return;
    }

    const { imageBase64, mimeType, patientContext } = req.body ?? {};
    const imgCheck = validateImagePayload(imageBase64, mimeType);
    if (!imgCheck.ok) {
      res.status(400).json({ error: imgCheck.error });
      return;
    }

    const contextNote = typeof patientContext === 'string' && patientContext.trim()
      ? `Patient profile context: ${patientContext.trim().slice(0, 500)}`
      : 'No additional patient profile context provided.';

    const prompt = [
      'Analyze this medical prescription or clinical checkup document image carefully.',
      contextNote,
      'Provide a clear, empathetic, structured clinical breakdown for the patient:',
      '1. title: A short descriptive visit/prescription title (max 80 chars).',
      '2. conditionName: The exact suspected or diagnosed medical problem/condition.',
      '3. diagnosisSummary: Plain-English + clinical explanation of what happened to the patient and what the exact problem is (max 900 chars).',
      '4. possibleCauses: 3 to 5 clear possible causes or triggers behind this condition.',
      '5. symptomQuestions: 3 to 5 targeted follow-up questions about the patient’s current symptoms or severity to clarify care.',
      '6. medicalGuidance: 3 to 5 concrete medical next steps (medication adherence, doctor follow-ups, diagnostic tests, red flags).',
      '7. selfCareGuidance: 3 to 5 practical actions the patient can take from their own side (hydration, rest, nutrition, trigger avoidance) to help resolve this specific problem.',
      '8. extractedMedicines: List every medication written on the prescription with name, dosageQuantity (e.g. "1 tablet (500 mg)"), timingSlot (strictly one of "Morning", "Afternoon", "Evening", "Night"), scheduledTime (e.g. "08:00 AM"), mealInstruction (e.g. "After breakfast"), and short notes.',
      'Always include accurate, non-alarmist wording and remind the patient to confirm changes with their prescribing doctor.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: 'You are a careful clinical pharmacist and health literacy specialist translating handwritten or printed prescriptions into accurate, understandable patient guidance. Never invent medications not visible on the document.',
        input: [
          {
            type: 'image',
            mime_type: imgCheck.mime,
            data: imgCheck.data,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              conditionName: { type: 'string' },
              diagnosisSummary: { type: 'string' },
              possibleCauses: { type: 'array', items: { type: 'string' } },
              symptomQuestions: { type: 'array', items: { type: 'string' } },
              medicalGuidance: { type: 'array', items: { type: 'string' } },
              selfCareGuidance: { type: 'array', items: { type: 'string' } },
              extractedMedicines: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    dosageQuantity: { type: 'string' },
                    timingSlot: { type: 'string', enum: ['Morning', 'Afternoon', 'Evening', 'Night'] },
                    scheduledTime: { type: 'string' },
                    mealInstruction: { type: 'string' },
                    notes: { type: 'string' },
                  },
                  required: ['name', 'dosageQuantity', 'timingSlot', 'scheduledTime', 'mealInstruction', 'notes'],
                },
              },
            },
            required: [
              'title',
              'conditionName',
              'diagnosisSummary',
              'possibleCauses',
              'symptomQuestions',
              'medicalGuidance',
              'selfCareGuidance',
              'extractedMedicines',
            ],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'No structured diagnosis returned from AI model.' });
        return;
      }
      const parsed = JSON.parse(rawJson);
      res.json(parsed);
    } catch (err) {
      const mapped = formatGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/refine-diagnosis', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { conditionName, diagnosisSummary, symptomQuestions, userAnswers, patientContext } = req.body ?? {};
    if (typeof conditionName !== 'string' || typeof userAnswers !== 'string' || !userAnswers.trim()) {
      res.status(400).json({ error: 'Please provide your symptom answers before refining guidance.' });
      return;
    }

    const prompt = [
      `Condition: ${conditionName.slice(0, 200)}`,
      `Initial diagnosis summary: ${String(diagnosisSummary ?? '').slice(0, 1000)}`,
      `Questions asked: ${Array.isArray(symptomQuestions) ? symptomQuestions.slice(0, 8).join(' | ') : ''}`,
      `Patient answers: ${userAnswers.trim().slice(0, 1000)}`,
      patientContext ? `Profile context: ${String(patientContext).slice(0, 400)}` : '',
      'Based on the patient answers, provide:',
      '1. refinedAdvice: Personalized clinical & practical next-step interpretation (max 900 chars), including any warning signs requiring prompt doctor contact.',
      '2. updatedSelfCare: 3 targeted self-care actions adjusted for their answers.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: 'You are a calm, safety-first clinical health educator. Give clear, practical guidance tailored to reported symptoms and specify when to seek medical care.',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              refinedAdvice: { type: 'string' },
              updatedSelfCare: { type: 'array', items: { type: 'string' } },
            },
            required: ['refinedAdvice', 'updatedSelfCare'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Unable to parse symptom refinement response.' });
        return;
      }
      res.json(JSON.parse(rawJson));
    } catch (err) {
      const mapped = formatGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/extract-checkup', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { imageBase64, mimeType, reportDate, title } = req.body ?? {};
    const imgCheck = validateImagePayload(imageBase64, mimeType);
    if (!imgCheck.ok) {
      res.status(400).json({ error: imgCheck.error });
      return;
    }

    const prompt = [
      'Extract key checkup or lab/prescription details from this medical report image so it can be compared chronologically with other reports.',
      title ? `User provided title hint: ${String(title).slice(0, 120)}` : '',
      reportDate ? `User provided date hint: ${String(reportDate).slice(0, 32)}` : '',
      'Return:',
      '- title: Short report title (e.g. "Follow-up Lipid & Glucose Panel" or "ENT Checkup Prescription").',
      '- reportDate: Date in YYYY-MM-DD format if visible on the report, else the provided date hint or today.',
      '- findingsSummary: Clear summary of diagnosis, symptoms, or physician assessment (max 900 chars).',
      '- markersText: Key numeric readings, vitals, or prescription dosages found (e.g. "BP 134/86 mmHg, Fasting Glucose 118 mg/dL, HbA1c 6.4%").',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          { type: 'image', mime_type: imgCheck.mime, data: imgCheck.data },
          { type: 'text', text: prompt },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              reportDate: { type: 'string' },
              findingsSummary: { type: 'string' },
              markersText: { type: 'string' },
            },
            required: ['title', 'reportDate', 'findingsSummary', 'markersText'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'No checkup details extracted.' });
        return;
      }
      res.json(JSON.parse(rawJson));
    } catch (err) {
      const mapped = formatGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/analyze-trends', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { reports, patientContext } = req.body ?? {};
    if (!Array.isArray(reports) || reports.length === 0) {
      res.status(400).json({ error: 'Upload or select at least one checkup report to analyze trends.' });
      return;
    }

    const serializedReports = reports
      .slice(0, 20)
      .map((r: Record<string, unknown>, idx: number) => (
        `Report ${idx + 1} (${String(r.reportDate ?? 'Unknown date')}): ${String(r.title ?? 'Checkup')}\nFindings: ${String(r.findingsSummary ?? '').slice(0, 800)}\nMarkers/Vitals: ${String(r.markersText ?? '').slice(0, 600)}`
      ))
      .join('\n\n');

    const prompt = [
      'Compare these chronological checkup prescriptions and medical reports up to the latest date.',
      patientContext ? `Patient context: ${String(patientContext).slice(0, 400)}` : '',
      serializedReports,
      'Determine:',
      '1. overallStatus: Strictly one of "Improving", "Stable", or "Needs Attention".',
      '2. headline: Concise 1-sentence conclusion about whether the underlying health problem is resolving or needs attention.',
      '3. summary: Clear comparison across the timeline explaining what improved, stayed elevated, or dropped.',
      '4. markerDeltas: Specific readings, vitals, or clinical indicators showing previousValue, latestValue, direction ("High", "Low", or "Normal"), and brief interpretation.',
      '5. medicalSuggestions: 3 to 5 clear medical follow-up questions or actions to review with a doctor.',
      '6. selfCareSuggestions: 3 to 5 concrete daily habits to help stabilize or resolve remaining high/low indicators.',
    ].join('\n\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: 'You are a meticulous clinical trend analyst helping patients understand longitudinal checkup progress across multiple dates.',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              overallStatus: { type: 'string', enum: ['Improving', 'Stable', 'Needs Attention'] },
              headline: { type: 'string' },
              summary: { type: 'string' },
              markerDeltas: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    marker: { type: 'string' },
                    previousValue: { type: 'string' },
                    latestValue: { type: 'string' },
                    direction: { type: 'string', enum: ['High', 'Low', 'Normal'] },
                    interpretation: { type: 'string' },
                  },
                  required: ['marker', 'previousValue', 'latestValue', 'direction', 'interpretation'],
                },
              },
              medicalSuggestions: { type: 'array', items: { type: 'string' } },
              selfCareSuggestions: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'overallStatus',
              'headline',
              'summary',
              'markerDeltas',
              'medicalSuggestions',
              'selfCareSuggestions',
            ],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'No trend analysis returned from AI model.' });
        return;
      }
      res.json(JSON.parse(rawJson));
    } catch (err) {
      const mapped = formatGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VelaCare server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start VelaCare server:', err);
  process.exit(1);
});
