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
} from './server/resilience.ts';
import { PasswordWorkspaceStore, SESSION_COOKIE_NAME } from './server/passwordStore.ts';
import {
  isSmtpConfigured,
  sendPasswordResetCodeEmail,
  sendWelcomeAccountEmail,
} from './server/mailer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const ALLOWED_CHECKUP_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_BASE64_CHARS = 16 * 1024 * 1024;

const aiCache = new BoundedTtlCache<unknown>(150, 15 * 60 * 1000);
const aiInFlight = new Map<string, Promise<unknown>>();
const aiLimiter = new ConcurrencyLimiter(8, 48, 25000);
const passwordStore = new PasswordWorkspaceStore();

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
  if (bucket.count > 160) {
    res.status(429).json({
      error: 'Too many requests right now. Please wait a moment and try again.',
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
      message: 'The server Gemini API key is invalid or unauthorized. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (isTransientUpstreamError(err)) {
    return {
      status: 503,
      message: 'Our AI helper is busy right now. Please wait a few seconds and try again.',
    };
  }
  return {
    status: 502,
    message: raw || 'Unable to reach AI helper.',
  };
}

function validateImagePayload(
  imageBase64: unknown,
  mimeType: unknown,
): { ok: true; data: string; mime: string } | { ok: false; error: string } {
  if (typeof mimeType !== 'string' || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return { ok: false, error: 'Please upload a JPEG, PNG, or WebP photo.' };
  }
  if (typeof imageBase64 !== 'string' || imageBase64.length < 32 || imageBase64.length > MAX_BASE64_CHARS) {
    return { ok: false, error: 'Photo size must be under 12 MB.' };
  }
  const cleaned = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
  return { ok: true, data: cleaned, mime: mimeType };
}

function validateCheckupFilePayload(
  fileBase64: unknown,
  mimeType: unknown,
): { ok: true; data: string; mime: string; isPdf: boolean } | { ok: false; error: string } {
  if (typeof mimeType !== 'string' || !ALLOWED_CHECKUP_MIME_TYPES.has(mimeType)) {
    return { ok: false, error: 'Please upload a PDF file or a JPEG, PNG, or WebP photo.' };
  }
  if (typeof fileBase64 !== 'string' || fileBase64.length < 32 || fileBase64.length > MAX_BASE64_CHARS) {
    return { ok: false, error: 'File size must be under 12 MB.' };
  }
  const cleaned = fileBase64
    .replace(/^data:(?:image\/[a-zA-Z+]+|application\/pdf);base64,/, '')
    .trim();
  return {
    ok: true,
    data: cleaned,
    mime: mimeType,
    isPdf: mimeType === 'application/pdf',
  };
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
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
    return null;
  }
  return uid;
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '22mb' }));
  app.use('/api', rateLimitApi);

  app.get('/api/health', (_req, res) => {
    const aiConfigured = Boolean(getGeminiClient());
    const smtpConfigured = isSmtpConfigured();
    res.json({ ok: true, aiConfigured, smtpConfigured });
  });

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
      const emailResult = await sendWelcomeAccountEmail(created.email, created.email);
      res.json({
        uid: created.uid,
        email: created.email,
        workspace,
        welcomeEmailSent: emailResult.sent,
        welcomeEmailNote: emailResult.reason,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create account.' });
    }
  });

  app.post('/api/auth/welcome-email', async (req, res) => {
    const { email, name } = req.body ?? {};
    const safeEmail = typeof email === 'string' ? email.trim().slice(0, 160) : '';
    const safeName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : safeEmail;
    if (!safeEmail || !safeEmail.includes('@')) {
      res.json({ sent: false, reason: 'No email address provided.' });
      return;
    }
    const result = await sendWelcomeAccountEmail(safeEmail, safeName);
    res.json(result);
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
      res.status(401).json({ error: err instanceof Error ? err.message : 'Invalid login details.' });
    }
  });

  app.post('/api/auth/change-password', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const { currentPassword, newPassword } = req.body ?? {};
      await passwordStore.changePassword(
        uid,
        String(currentPassword ?? ''),
        String(newPassword ?? ''),
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to change password.' });
    }
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    try {
      const { loginId } = req.body ?? {};
      const challenge = await passwordStore.createPasswordResetChallenge(String(loginId ?? ''));
      try {
        await sendPasswordResetCodeEmail(challenge.email, challenge.code);
        res.json({
          ok: true,
          maskedEmail: challenge.email.replace(/(^.).*(@.*$)/, '$1***$2'),
        });
      } catch (mailErr) {
        await passwordStore.clearPasswordResetChallenge(String(loginId ?? ''));
        res.status(503).json({
          error: mailErr instanceof Error ? mailErr.message : 'Unable to send verification email right now.',
        });
      }
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to start password reset.' });
    }
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    try {
      const { loginId, code, newPassword } = req.body ?? {};
      await passwordStore.verifyAndResetPassword(
        String(loginId ?? ''),
        String(code ?? ''),
        String(newPassword ?? ''),
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to reset password.' });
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
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save details.' });
    }
  });

  app.post('/api/workspace/prescriptions', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const saved = await passwordStore.savePrescription(uid, req.body);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save explanation.' });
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
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update record.' });
    }
  });

  app.delete('/api/workspace/prescriptions/:id', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      await passwordStore.deletePrescription(uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete record.' });
    }
  });

  app.post('/api/workspace/checkups', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const saved = await passwordStore.saveCheckup(uid, req.body);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save checkup report.' });
    }
  });

  app.delete('/api/workspace/checkups/:id', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      await passwordStore.deleteCheckup(uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete report.' });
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

  app.patch('/api/workspace/medicines/:id/calendar', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const { calendarEventId } = req.body ?? {};
      await passwordStore.updateMedicineCalendarEvent(
        uid,
        String(req.params.id),
        String(calendarEventId ?? ''),
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save calendar link.' });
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

  app.put('/api/workspace/chats', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      const saved = await passwordStore.saveChatThread(uid, req.body);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save chat.' });
    }
  });

  app.delete('/api/workspace/chats/:id', async (req, res) => {
    const uid = requirePasswordSession(req, res);
    if (!uid) return;
    try {
      await passwordStore.deleteChatThread(uid, String(req.params.id));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete chat.' });
    }
  });

  // =========================================================================
  // Resilient Gemini AI Endpoints (Simple Language, Fast Response, Bilingual)
  // =========================================================================
  app.post('/api/analyze-prescription', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is missing on the server. Add GEMINI_API_KEY in Settings > Secrets.',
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
      ? `About this person: ${patientContext.trim().slice(0, 500)}`
      : 'No extra patient background given.';

    const prompt = [
      'Read this prescription/medical image and explain it in very clear, friendly, everyday words (no medical jargon). Be concise so it reads quickly.',
      contextNote,
      'Return JSON with:',
      '1. title: Short title (3-5 words, e.g. "Throat & Fever Visit").',
      '2. conditionName: Plain name of the health issue.',
      '3. diagnosisSummary: Clear 2-3 sentence summary of what happened and what the problem is.',
      '4. possibleCauses: 3 concise everyday reasons.',
      '5. preventionGuidance: 3 concise things to avoid or watch out for.',
      '6. medicalGuidance: 3 concise medical steps (medicine timing, when to revisit doctor).',
      '7. selfCareGuidance: 3 concise daily home care tips.',
      '8. symptomQuestions: 3 short follow-up questions about how they feel today.',
      '9. extractedMedicines: Visible medicines with name, dosageQuantity, timingSlot ("Morning" | "Afternoon" | "Evening" | "Night"), scheduledTime ("08:00 AM"), mealInstruction ("After breakfast"), and short notes.',
      '10. hindiTranslation: Concise, natural Hindi (Devanagari script) translation of conditionName, diagnosisSummary, possibleCauses, preventionGuidance, medicalGuidance, and selfCareGuidance.',
    ].join('\n');

    const cacheKey = hashRequestKey(['rx-v3', imgCheck.mime, imgCheck.data, contextNote]);

    try {
      const parsed = await executeResilientAi({
        cacheKey,
        cache: aiCache,
        inFlight: aiInFlight,
        limiter: aiLimiter,
        invokeModel: async (model) => {
          const interaction = await ai.interactions.create({
            model,
            system_instruction: 'You are a warm, fast family pharmacist who translates prescriptions into concise everyday English and Hindi. Never invent medicines that are not visible.',
            generation_config: { thinking_level: 'minimal' },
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
                  preventionGuidance: { type: 'array', items: { type: 'string' } },
                  medicalGuidance: { type: 'array', items: { type: 'string' } },
                  selfCareGuidance: { type: 'array', items: { type: 'string' } },
                  symptomQuestions: { type: 'array', items: { type: 'string' } },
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
                  hindiTranslation: {
                    type: 'object',
                    properties: {
                      conditionName: { type: 'string' },
                      diagnosisSummary: { type: 'string' },
                      possibleCauses: { type: 'array', items: { type: 'string' } },
                      preventionGuidance: { type: 'array', items: { type: 'string' } },
                      medicalGuidance: { type: 'array', items: { type: 'string' } },
                      selfCareGuidance: { type: 'array', items: { type: 'string' } },
                    },
                    required: [
                      'conditionName',
                      'diagnosisSummary',
                      'possibleCauses',
                      'preventionGuidance',
                      'medicalGuidance',
                      'selfCareGuidance',
                    ],
                  },
                },
                required: [
                  'title',
                  'conditionName',
                  'diagnosisSummary',
                  'possibleCauses',
                  'preventionGuidance',
                  'medicalGuidance',
                  'selfCareGuidance',
                  'symptomQuestions',
                  'extractedMedicines',
                  'hindiTranslation',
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

  app.post('/api/prescription-qa', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is missing on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { question, prescriptionContext, patientContext, preferredLanguage, history } = req.body ?? {};
    if (typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Please type a question first.' });
      return;
    }

    const langRule = preferredLanguage === 'hi'
      ? 'Reply clearly in simple, warm Hindi (Devanagari script).'
      : 'Reply in the same language the user asked in (if they write in Hindi or Hinglish, reply naturally in clear Hindi; otherwise reply in simple everyday English).';

    const recentTurns = Array.isArray(history)
      ? history
          .slice(-6)
          .map((m: Record<string, unknown>) => `${m.role === 'user' ? 'User' : 'VelaCare'}: ${String(m.text ?? '').slice(0, 400)}`)
          .join('\n')
      : '';

    const prompt = [
      `Prescription summary:\n${String(prescriptionContext ?? '').slice(0, 1800)}`,
      patientContext ? `Person profile:\n${String(patientContext).slice(0, 500)}` : '',
      recentTurns ? `Recent conversation:\n${recentTurns}` : '',
      `User question: ${question.trim().slice(0, 800)}`,
      langRule,
      'Give a practical, direct, plain-language answer in 2-5 short sentences or clean bullet points. Mention when to call a doctor if symptoms get severe.',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const parsed = await executeResilientAi({
        limiter: aiLimiter,
        invokeModel: async (model) => {
          const interaction = await ai.interactions.create({
            model,
            system_instruction: 'You are VelaCare Medicine Explainer Assistant. Answer questions about the user’s prescription, medicines, timing, food rules, side effects, and recovery in simple, everyday language.',
            generation_config: { thinking_level: 'minimal' },
            input: prompt,
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  reply: { type: 'string' },
                  language: { type: 'string', enum: ['en', 'hi'] },
                },
                required: ['reply', 'language'],
              },
            },
          });
          const rawJson = interaction.output_text?.trim();
          if (!rawJson) {
            throw new Error('503 Empty chat response returned.');
          }
          return parseJsonSafely<{ reply: string; language: 'en' | 'hi' }>(rawJson);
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
        error: 'Gemini API key is missing on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { conditionName, diagnosisSummary, symptomQuestions, userAnswers, patientContext } = req.body ?? {};
    if (typeof conditionName !== 'string' || typeof userAnswers !== 'string' || !userAnswers.trim()) {
      res.status(400).json({ error: 'Please share how you feel first.' });
      return;
    }

    const prompt = [
      `Condition: ${conditionName.slice(0, 200)}`,
      `Summary: ${String(diagnosisSummary ?? '').slice(0, 1000)}`,
      `Questions: ${Array.isArray(symptomQuestions) ? symptomQuestions.slice(0, 8).join(' | ') : ''}`,
      `Person answered: ${userAnswers.trim().slice(0, 1000)}`,
      patientContext ? `Profile: ${String(patientContext).slice(0, 400)}` : '',
      'Give easy-to-understand practical advice:',
      '1. refinedAdvice: Plain everyday next steps based on how they feel (max 800 chars), including simple warning signs to watch for.',
      '2. updatedSelfCare: 3 simple home care steps.',
    ].join('\n');

    const cacheKey = hashRequestKey(['refine-v2', prompt]);

    try {
      const parsed = await executeResilientAi({
        cacheKey,
        cache: aiCache,
        inFlight: aiInFlight,
        limiter: aiLimiter,
        invokeModel: async (model) => {
          const interaction = await ai.interactions.create({
            model,
            system_instruction: 'You are a caring health guide who explains next steps in plain, reassuring everyday words without medical jargon.',
            generation_config: { thinking_level: 'minimal' },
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
            throw new Error('503 Empty response returned.');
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
        error: 'Gemini API key is missing on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { fileBase64, imageBase64, mimeType, reportDate, title } = req.body ?? {};
    const payloadData = fileBase64 ?? imageBase64;
    const fileCheck = validateCheckupFilePayload(payloadData, mimeType);
    if (!fileCheck.ok) {
      res.status(400).json({ error: fileCheck.error });
      return;
    }

    const prompt = [
      'Read this checkup report or prescription (PDF or photo) and turn it into a clear, simple summary that anyone can understand.',
      title ? `Filename/hint: ${String(title).slice(0, 120)}` : '',
      reportDate ? `Date hint: ${String(reportDate).slice(0, 32)}` : '',
      'Return JSON with:',
      '- title: Short plain report name (e.g. "Sugar & Blood Pressure Checkup").',
      '- reportDate: Date in YYYY-MM-DD format shown on the report, or today if missing.',
      '- findingsSummary: Simple everyday summary of what the report says is healthy, improved, high, or low (max 850 chars).',
      '- markersText: Clear readings found (e.g. "BP 126/82 mmHg, Fasting Sugar 106 mg/dL, Vitamin D Normal").',
    ].join('\n');

    const cacheKey = hashRequestKey(['extract-checkup-v2', fileCheck.mime, fileCheck.data, prompt]);

    try {
      const parsed = await executeResilientAi({
        cacheKey,
        cache: aiCache,
        inFlight: aiInFlight,
        limiter: aiLimiter,
        invokeModel: async (model) => {
          const mediaPart = fileCheck.isPdf
            ? ({ type: 'document', mime_type: 'application/pdf', data: fileCheck.data } as const)
            : ({ type: 'image', mime_type: fileCheck.mime, data: fileCheck.data } as const);

          const interaction = await ai.interactions.create({
            model,
            generation_config: { thinking_level: 'minimal' },
            input: [
              mediaPart,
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
        error: 'Gemini API key is missing on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { reports, patientContext, uiLanguage } = req.body ?? {};
    if (!Array.isArray(reports) || reports.length === 0) {
      res.status(400).json({ error: 'Upload at least one checkup report first.' });
      return;
    }

    const serializedReports = reports
      .slice(0, 20)
      .map((r: Record<string, unknown>, idx: number) => (
        `Report ${idx + 1} (${String(r.reportDate ?? 'Unknown date')}): ${String(r.title ?? 'Checkup')}\nWhat it showed: ${String(r.findingsSummary ?? '').slice(0, 800)}\nReadings: ${String(r.markersText ?? '').slice(0, 600)}`
      ))
      .join('\n\n');

    const trendLangNote = uiLanguage === 'hi'
      ? 'Write headline, summary, interpretation, medicalSuggestions, and selfCareSuggestions in simple, clear Hindi (Devanagari script), keeping marker numbers readable.'
      : 'Explain clearly in simple everyday English without difficult medical jargon.';

    const prompt = [
      'Look at these checkup reports from earliest to latest and explain how the person is doing.',
      trendLangNote,
      patientContext ? `Person profile: ${String(patientContext).slice(0, 400)}` : '',
      serializedReports,
      'Return JSON with:',
      '1. overallStatus: "Improving", "Stable", or "Needs Attention".',
      '2. headline: One clear sentence telling them if things are getting better, staying steady, or need care.',
      '3. summary: Short plain summary of what improved and what is still a bit high or low.',
      '4. markerDeltas: List each test/reading with marker name, previousValue, latestValue, direction ("High" | "Low" | "Normal"), and a simple 1-line meaning.',
      '5. medicalSuggestions: 3 to 4 plain questions or checks to ask their doctor next.',
      '6. selfCareSuggestions: 3 to 4 simple daily habits (food, water, sleep, movement) that help improve these readings.',
    ].join('\n\n');

    const cacheKey = hashRequestKey(['trends-v3', uiLanguage === 'hi' ? 'hi' : 'en', prompt]);

    try {
      const parsed = await executeResilientAi({
        cacheKey,
        cache: aiCache,
        inFlight: aiInFlight,
        limiter: aiLimiter,
        invokeModel: async (model) => {
          const interaction = await ai.interactions.create({
            model,
            system_instruction: 'You explain medical report progress over time in simple, friendly everyday words so anyone can understand what is higher, lower, or getting better.',
            generation_config: { thinking_level: 'minimal' },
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

  app.post('/api/vc-chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is missing on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { message, healthContext, history, preferredLanguage } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Please type a message for VC Bot.' });
      return;
    }

    const trimmedMsg = message.trim().slice(0, 1200);
    const hasDevanagari = /[\u0900-\u097F]/.test(trimmedMsg);
    const hasHinglish =
      !hasDevanagari &&
      /\b(bhai|kes[aei]|kaise|kya|haal|theek|thik|hoon|dawai|dawa|kab|len[aei]|subah|shaam|bukh?ar|dard|batao|bataiye|samjha|mera|meri|mere|mujhe|namaste|shukriya|achh?a)\b/i.test(
        trimmedMsg,
      );

    const targetLang: 'en' | 'hi' =
      preferredLanguage === 'hi' || (preferredLanguage !== 'en' && (hasDevanagari || hasHinglish))
        ? 'hi'
        : 'en';

    const conversationTurns = Array.isArray(history)
      ? history
          .slice(-8)
          .map((m: Record<string, unknown>) => `${m.role === 'user' ? 'User' : 'VC Bot'}: ${String(m.text ?? '').slice(0, 450)}`)
          .join('\n')
      : '';

    const languageDirective =
      targetLang === 'hi'
        ? 'IMPORTANT: Reply naturally in clear, friendly Hindi using Devanagari script (do NOT write awkward Romanized Hindi words like "theek hoon" — write natural Devanagari Hindi like "मैं बढ़िया हूँ", while keeping English medicine brand names readable if needed).'
        : 'IMPORTANT: Reply in simple, warm, everyday English without jargon.';

    const prompt = [
      healthContext
        ? `User health context:\n${String(healthContext).slice(0, 3200)}`
        : 'No saved health records provided yet.',
      conversationTurns ? `Recent messages:\n${conversationTurns}` : '',
      `User: ${trimmedMsg}`,
      languageDirective,
      'Be quick, concise, warm, and practical. For simple greetings reply briefly and warmly; for health questions use their reports and medicines directly.',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const replyText = await executeResilientAi({
        limiter: aiLimiter,
        invokeModel: async (model) => {
          const interaction = await ai.interactions.create({
            model,
            system_instruction: 'You are VC Bot, a fast, calm, everyday health companion with read-only access to the user’s Health ID, medicines, prescriptions, and checkup reports. Answer in plain words without unnecessary filler. Return plain text only (no JSON wrapper).',
            generation_config: { thinking_level: 'minimal' },
            input: prompt,
            store: false,
          });

          const rawText = interaction.output_text?.trim();
          if (!rawText) {
            throw new Error('503 Empty chat response returned.');
          }
          return rawText;
        },
      });

      const replyLanguage: 'en' | 'hi' = /[\u0900-\u097F]/.test(replyText) || targetLang === 'hi' ? 'hi' : 'en';
      const suggestedTitle = trimmedMsg.replace(/\s+/g, ' ').slice(0, 56);
      res.json({
        reply: replyText,
        language: replyLanguage,
        suggestedTitle,
      });
    } catch (err) {
      const mapped = formatGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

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
