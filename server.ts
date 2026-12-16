import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  BoundedTtlCache,
  ConcurrencyLimiter,
  executeResilientAi,
  hashRequestKey,
  isAuthOrConfigError,
  isTransientUpstreamError,
  parseJsonSafely,
} from './server/resilience';
import { PasswordWorkspaceStore, SESSION_COOKIE_NAME } from './server/passwordStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_BASE64_CHARS = 12 * 1024 * 1024; // ~9 MB binary image

const aiCache = new BoundedTtlCache<unknown>(150, 15 * 60 * 1000);
const aiInFlight = new Map<string, Promise<unknown>>();
const aiLimiter = new ConcurrencyLimiter(8, 48, 25000);
const passwordStore = new PasswordWorkspaceStore();

// Lightweight sliding-window rate limiter to protect Node under heavy traffic spikes
const ipRequestBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimitApi(req: Request, res: Response, next: NextFunction): void {
  if (req.path === '/api/health') {
    next();
    return;
  }
  const now = Date.now();
  const ip = req.ip || 'unknown';
  let bucket = ipRequestBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    if (ipRequestBuckets.size > 5000) {
      ipRequestBuckets.clear();
    }
    bucket = { count: 0, resetAt: now + 60_000 };
    ipRequestBuckets.set(ip, bucket);
  }
  bucket.count += 1;
  if (bucket.count > 120) {
    res.status(429).json({
      error: 'Too many requests from this session. Please wait a moment and try again.',
    });
    return;
  }
  next();
}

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
  if (isAuthOrConfigError(err)) {
    return {
      status: 403,
      message: 'The server Gemini API key is invalid or unauthorized. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (isTransientUpstreamError(err)) {
    return {
      status: 503,
      message: 'Our AI medical analyzer is experiencing very high demand right now. We retried automatically across primary and backup capacity — please wait a few seconds and tap Analyze again.',
    };
  }
  return {
    status: 502,
    message: raw || 'Unable to reach AI analysis service.',
  };
}

function validateImagePayload(
  imageBase64: unknown,
  mimeType: unknown,
): { ok: true; data: string; mime: string } | { ok: false; error: string } {
  if (typeof mimeType !== 'string' || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return { ok: false, error: 'Please upload a JPEG, PNG, or WebP image.' };
  }
  if (typeof imageBase64 !== 'string' || imageBase64.length < 32 || imageBase64.length > MAX_BASE64_CHARS) {
    return { ok: false, error: 'Image size must be between 32 bytes and 9 MB.' };
  }
  const cleaned = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
  return { ok: true, data: cleaned, mime: mimeType };
}

function parseCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
    return true;
  }
  return Boolean(req.secure);
}

function writeSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isHttpsRequest(req);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    path: '/',
    maxAge: 14 * 24 * 60 * 60 * 1000,
  });
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    path: '/',
  });
}

function getAuthenticatedUid(req: Request): string | null {
  const cookies = parseCookies(req.headers.cookie);
  return passwordStore.verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

function requirePasswordSession(req: Request, res: Response): string | null {
  const uid = getAuthenticatedUid(req);
  if (!uid) {
    res.status(401).json({ error: 'Your session expired. Please sign in with your password again.' });
    return null;
  }
  return uid;
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));
  app.use('/api', rateLimitApi);

  app.get('/api/health', (_req, res) => {
    const aiConfigured = Boolean(getGeminiClient());
    res.json({ ok: true, aiConfigured });
  });

  // =========================================================================
  // Password Authentication & Private Workspace Routes
  // =========================================================================
  app.get('/api/auth/session', (req, res) => {
    const uid = getAuthenticatedUid(req);
    if (!uid) {
      res.json({ authenticated: false });
      return;
    }
    try {
      const workspace = passwordStore.getWorkspace(uid);
      res.json({
        authenticated: true,
        uid,
        email: workspace.profile.email,
        workspace,
      });
    } catch {
      clearSessionCookie(req, res);
      res.json({ authenticated: false });
    }
  });

  app.post('/api/auth/signup', async (req, res) => {
    try {
      const { loginId, password } = req.body ?? {};
      const created = await passwordStore.signUp(String(loginId ?? ''), String(password ?? ''));
      writeSessionCookie(req, res, created.token);
      const workspace = passwordStore.getWorkspace(created.uid);
      res.json({
        uid: created.uid,
        email: created.email,
        workspace,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create account.' });
    }
  });

  app.post('/api/auth/signin', (req, res) => {
    try {
      const { loginId, password } = req.body ?? {};
      const loggedIn = passwordStore.signIn(String(loginId ?? ''), String(password ?? ''));
      writeSessionCookie(req, res, loggedIn.token);
      const workspace = passwordStore.getWorkspace(loggedIn.uid);
      res.json({
        uid: loggedIn.uid,
        email: loggedIn.email,
        workspace,
      });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Invalid credentials.' });
    }
  });

  app.post('/api/auth/signout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.put('/api/workspace/profile', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const { profile, requireOnboardingFields } = req.body ?? {};
      const saved = await passwordStore.saveProfile(uid, profile, Boolean(requireOnboardingFields));
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save profile.' });
    }
  });

  app.post('/api/workspace/prescriptions', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const saved = await passwordStore.savePrescription(uid, req.body);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save prescription.' });
    }
  });

  app.patch('/api/workspace/prescriptions/:id', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const { answeredSymptoms, refinedAdvice } = req.body ?? {};
      await passwordStore.updatePrescriptionRefinement(
        uid,
        String(req.params.id),
        String(answeredSymptoms ?? ''),
        String(refinedAdvice ?? ''),
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update prescription.' });
    }
  });

  app.delete('/api/workspace/prescriptions/:id', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      await passwordStore.deletePrescription(uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete prescription.' });
    }
  });

  app.post('/api/workspace/checkups', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const saved = await passwordStore.saveCheckup(uid, req.body);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save checkup.' });
    }
  });

  app.delete('/api/workspace/checkups/:id', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      await passwordStore.deleteCheckup(uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete checkup.' });
    }
  });

  app.post('/api/workspace/medicines', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const saved = await passwordStore.saveMedicine(uid, req.body);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save medicine.' });
    }
  });

  app.patch('/api/workspace/medicines/:id', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const { takenToday, lastTakenDate } = req.body ?? {};
      await passwordStore.toggleMedicine(
        uid,
        String(req.params.id),
        Boolean(takenToday),
        String(lastTakenDate ?? ''),
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update medicine.' });
    }
  });

  app.delete('/api/workspace/medicines/:id', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      await passwordStore.deleteMedicine(uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete medicine.' });
    }
  });

  app.post('/api/workspace/careContacts', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const saved = await passwordStore.saveCareContact(uid, req.body);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save contact.' });
    }
  });

  app.delete('/api/workspace/careContacts/:id', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      await passwordStore.deleteCareContact(uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete contact.' });
    }
  });

  // =========================================================================
  // Resilient Gemini AI Endpoints (Retry + Fallback Model + Coalescing Cache)
  // =========================================================================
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

    const cacheKey = hashRequestKey(['rx', imgCheck.mime, imgCheck.data, contextNote]);

    try {
      const parsed = await executeResilientAi({
        cacheKey,
        cache: aiCache,
        inFlight: aiInFlight,
        limiter: aiLimiter,
        invokeModel: async (model) => {
          const interaction = await ai.interactions.create({
            model,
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
            throw new Error('503 Empty diagnosis response returned by AI model.');
          }
          return parseJsonSafely<Record<string, unknown>>(rawJson);
        },
      });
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

    const cacheKey = hashRequestKey(['refine', prompt]);

    try {
      const parsed = await executeResilientAi({
        cacheKey,
        cache: aiCache,
        inFlight: aiInFlight,
        limiter: aiLimiter,
        invokeModel: async (model) => {
          const interaction = await ai.interactions.create({
            model,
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
            throw new Error('503 Empty symptom refinement response returned.');
          }
          return parseJsonSafely<Record<string, unknown>>(rawJson);
        },
      });
      res.json(parsed);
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

    const cacheKey = hashRequestKey(['extract-checkup', imgCheck.mime, imgCheck.data, prompt]);

    try {
      const parsed = await executeResilientAi({
        cacheKey,
        cache: aiCache,
        inFlight: aiInFlight,
        limiter: aiLimiter,
        invokeModel: async (model) => {
          const interaction = await ai.interactions.create({
            model,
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
            throw new Error('503 Empty checkup extraction response returned.');
          }
          return parseJsonSafely<Record<string, unknown>>(rawJson);
        },
      });
      res.json(parsed);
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

    const cacheKey = hashRequestKey(['trends', prompt]);

    try {
      const parsed = await executeResilientAi({
        cacheKey,
        cache: aiCache,
        inFlight: aiInFlight,
        limiter: aiLimiter,
        invokeModel: async (model) => {
          const interaction = await ai.interactions.create({
            model,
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
            throw new Error('503 Empty trend analysis returned.');
          }
          return parseJsonSafely<Record<string, unknown>>(rawJson);
        },
      });
      res.json(parsed);
    } catch (err) {
      const mapped = formatGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Global Express JSON error middleware so malformed payloads never crash the process
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled request error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unexpected server error. Please try again.' });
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
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`VelaCare server listening on http://0.0.0.0:${PORT}`);
  });
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});

createApp().catch((err) => {
  console.error('Failed to start VelaCare server:', err);
  process.exit(1);
});
