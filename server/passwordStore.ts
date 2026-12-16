import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  CareContact,
  ChatThread,
  CheckupReport,
  MedicineItem,
  PrescriptionRecord,
  UserProfile,
} from '../src/types/health.ts';
import {
  clampStr,
  isValidDocumentId,
  validateCareContactPayload,
  validateChatThreadPayload,
  validateCheckupPayload,
  validateMedicinePayload,
  validatePrescriptionPayload,
  validateUserProfilePayload,
} from '../src/utils/validation.ts';

export interface StoredAccount {
  uid: string;
  loginId: string;
  displayLogin: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface PasswordResetChallenge {
  loginId: string;
  email: string;
  salt: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

export interface UserWorkspaceData {
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
  careContacts: CareContact[];
  chats: ChatThread[];
}

interface StoreFileShape {
  accountsByLogin: Record<string, StoredAccount>;
  workspacesByUid: Record<string, UserWorkspaceData>;
  resetChallenges?: Record<string, PasswordResetChallenge>;
}

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), '.data');
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
export const SESSION_COOKIE_NAME = 'velacare_pwd_session';

export class PasswordWorkspaceStore {
  private readonly storePath: string;
  private readonly secret: string;
  private data: StoreFileShape;
  private writeChain: Promise<void> = Promise.resolve();

  constructor(dataDir = DEFAULT_DATA_DIR, explicitSecret?: string) {
    let resolvedDir = dataDir;
    try {
      fs.mkdirSync(resolvedDir, { recursive: true });
    } catch {
      resolvedDir = path.join(os.tmpdir(), 'velacare-data');
      fs.mkdirSync(resolvedDir, { recursive: true });
    }
    this.storePath = path.join(resolvedDir, 'velacare-store.json');
    this.secret = explicitSecret || this.loadOrCreateSecret(resolvedDir);
    this.data = this.loadInitialData();
  }

  private loadOrCreateSecret(dataDir: string): string {
    const envSecret = process.env.SESSION_SECRET?.trim();
    if (envSecret && envSecret.length >= 16) return envSecret;

    const secretFile = path.join(dataDir, '.session-secret');
    if (fs.existsSync(secretFile)) {
      const saved = fs.readFileSync(secretFile, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    return generated;
  }

  private loadInitialData(): StoreFileShape {
    try {
      if (fs.existsSync(this.storePath)) {
        const raw = fs.readFileSync(this.storePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<StoreFileShape>;
        return {
          accountsByLogin: parsed.accountsByLogin ?? {},
          workspacesByUid: parsed.workspacesByUid ?? {},
          resetChallenges: parsed.resetChallenges ?? {},
        };
      }
    } catch {
      // ignore corrupt disk snapshot and start fresh
    }
    return { accountsByLogin: {}, workspacesByUid: {}, resetChallenges: {} };
  }

  private persist(): Promise<void> {
    const snapshot = JSON.stringify(this.data);
    this.writeChain = this.writeChain
      .then(() => fs.promises.writeFile(this.storePath, snapshot, { mode: 0o600 }))
      .catch((err) => {
        console.error('Failed to persist VelaCare store:', err);
      });
    return this.writeChain;
  }

  private hashPassword(password: string, salt: string): string {
    return crypto.scryptSync(password, salt, 64).toString('hex');
  }

  private verifyPassword(password: string, salt: string, expectedHash: string): boolean {
    const actual = Buffer.from(this.hashPassword(password, salt), 'hex');
    const expected = Buffer.from(expectedHash, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  }

  private hashResetCode(code: string, salt: string): string {
    return crypto.createHash('sha256').update(`${code}:${salt}`).digest('hex');
  }

  createSessionToken(uid: string): string {
    const exp = Date.now() + SESSION_TTL_MS;
    const payload = `${uid}.${exp}`;
    const sig = crypto.createHmac('sha256', this.secret).update(payload).digest('hex');
    return `${payload}.${sig}`;
  }

  verifySessionToken(token: string | undefined | null): string | null {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [uid, expStr, sig] = parts;
    if (!isValidDocumentId(uid)) return null;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp <= Date.now()) return null;

    if (!/^[0-9a-f]{64}$/i.test(sig)) return null;
    const payload = `${uid}.${expStr}`;
    const expectedSig = crypto.createHmac('sha256', this.secret).update(payload).digest('hex');
    const actualBuf = Buffer.from(sig, 'hex');
    const expectedBuf = Buffer.from(expectedSig, 'hex');
    if (actualBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return null;
    return this.data.workspacesByUid[uid] ? uid : null;
  }

  async signUp(rawLoginId: string, password: string): Promise<{ uid: string; email: string; token: string }> {
    const displayLogin = clampStr(rawLoginId, 160);
    const loginId = displayLogin.toLowerCase();
    if (loginId.length < 3) {
      throw new Error('Enter an email address or username with at least 3 characters.');
    }
    if (!password || password.length < 6 || password.length > 128) {
      throw new Error('Choose a password between 6 and 128 characters.');
    }
    if (this.data.accountsByLogin[loginId]) {
      throw new Error('An account already exists with this email/login ID. Please switch to Sign In.');
    }

    const uid = `pwd_${crypto.randomBytes(12).toString('hex')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = this.hashPassword(password, salt);
    const defaultFirst = (displayLogin.split('@')[0] || 'Friend').replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 60) || 'Friend';

    const account: StoredAccount = {
      uid,
      loginId,
      displayLogin,
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };

    this.data.accountsByLogin[loginId] = account;
    this.data.workspacesByUid[uid] = {
      profile: {
        uid,
        firstName: defaultFirst,
        surname: '',
        preferredName: defaultFirst,
        email: displayLogin,
        age: '',
        dob: '',
        weight: '',
        height: '',
        bloodGroup: '',
        symptoms: '',
        allergies: '',
        conditions: '',
        sosNote: 'Please check on me and bring my medicine list.',
        profileCompleted: false,
      },
      prescriptions: [],
      checkups: [],
      medicines: [],
      careContacts: [],
      chats: [],
    };

    await this.persist();
    return {
      uid,
      email: displayLogin,
      token: this.createSessionToken(uid),
    };
  }

  signIn(rawLoginId: string, password: string): { uid: string; email: string; token: string } {
    const loginId = clampStr(rawLoginId, 160).toLowerCase();
    const account = this.data.accountsByLogin[loginId];
    if (!account || !password || !this.verifyPassword(password, account.salt, account.passwordHash)) {
      throw new Error('Incorrect email/login ID or password.');
    }
    return {
      uid: account.uid,
      email: account.displayLogin,
      token: this.createSessionToken(account.uid),
    };
  }

  async changePassword(uid: string, currentPassword: string, newPassword: string): Promise<void> {
    const account = Object.values(this.data.accountsByLogin).find((acc) => acc.uid === uid);
    if (!account) {
      throw new Error('Password change is only available for password-authenticated accounts.');
    }
    if (!this.verifyPassword(currentPassword, account.salt, account.passwordHash)) {
      throw new Error('Your current password is incorrect.');
    }
    if (!newPassword || newPassword.length < 6 || newPassword.length > 128) {
      throw new Error('New password must be between 6 and 128 characters.');
    }
    const nextSalt = crypto.randomBytes(16).toString('hex');
    account.salt = nextSalt;
    account.passwordHash = this.hashPassword(newPassword, nextSalt);
    await this.persist();
  }

  async createPasswordResetChallenge(rawLoginId: string): Promise<{ email: string; code: string }> {
    const loginId = clampStr(rawLoginId, 160).toLowerCase();
    const account = this.data.accountsByLogin[loginId];
    if (!account) {
      throw new Error('No password account matches this email or login ID.');
    }
    const targetEmail = account.displayLogin.includes('@')
      ? account.displayLogin
      : this.data.workspacesByUid[account.uid]?.profile.email || '';
    if (!targetEmail.includes('@')) {
      throw new Error('This login ID does not have an email address linked for verification.');
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    if (!this.data.resetChallenges) this.data.resetChallenges = {};
    this.data.resetChallenges[loginId] = {
      loginId,
      email: targetEmail,
      salt,
      codeHash: this.hashResetCode(code, salt),
      expiresAt: Date.now() + 15 * 60 * 1000,
      attempts: 0,
    };
    await this.persist();
    return { email: targetEmail, code };
  }

  async clearPasswordResetChallenge(rawLoginId: string): Promise<void> {
    const loginId = clampStr(rawLoginId, 160).toLowerCase();
    if (this.data.resetChallenges?.[loginId]) {
      delete this.data.resetChallenges[loginId];
      await this.persist();
    }
  }

  async verifyAndResetPassword(
    rawLoginId: string,
    code: string,
    newPassword: string,
  ): Promise<void> {
    const loginId = clampStr(rawLoginId, 160).toLowerCase();
    const challenge = this.data.resetChallenges?.[loginId];
    if (!challenge || challenge.expiresAt <= Date.now()) {
      throw new Error('Verification code is missing or expired. Request a new code.');
    }
    if (challenge.attempts >= 5) {
      delete this.data.resetChallenges![loginId];
      await this.persist();
      throw new Error('Too many incorrect code attempts. Request a new verification code.');
    }

    const cleanedCode = clampStr(code, 16);
    const actualHash = Buffer.from(this.hashResetCode(cleanedCode, challenge.salt), 'hex');
    const expectedHash = Buffer.from(challenge.codeHash, 'hex');
    if (actualHash.length !== expectedHash.length || !crypto.timingSafeEqual(actualHash, expectedHash)) {
      challenge.attempts += 1;
      await this.persist();
      throw new Error('Incorrect verification code. Please check your email and try again.');
    }

    if (!newPassword || newPassword.length < 6 || newPassword.length > 128) {
      throw new Error('New password must be between 6 and 128 characters.');
    }

    const account = this.data.accountsByLogin[loginId];
    if (!account) {
      throw new Error('Account no longer exists.');
    }
    const nextSalt = crypto.randomBytes(16).toString('hex');
    account.salt = nextSalt;
    account.passwordHash = this.hashPassword(newPassword, nextSalt);
    delete this.data.resetChallenges![loginId];
    await this.persist();
  }

  getWorkspace(uid: string): UserWorkspaceData {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    return {
      profile: ws.profile,
      prescriptions: [...ws.prescriptions].sort((a, b) => b.recordedDate.localeCompare(a.recordedDate)),
      checkups: [...ws.checkups].sort((a, b) => a.reportDate.localeCompare(b.reportDate)),
      medicines: [...ws.medicines],
      careContacts: [...ws.careContacts],
      chats: [...(ws.chats ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    };
  }

  async saveProfile(uid: string, profile: UserProfile, requireOnboardingFields = false): Promise<UserProfile> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    const validated = validateUserProfilePayload({
      ...profile,
      uid,
      email: profile.email || ws.profile.email,
      requireOnboardingFields,
    });
    if (!validated.ok) throw new Error(validated.error);
    ws.profile = validated.data;
    await this.persist();
    return validated.data;
  }

  async savePrescription(uid: string, record: PrescriptionRecord): Promise<PrescriptionRecord> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    const validated = validatePrescriptionPayload({ ...record, ownerId: uid });
    if (!validated.ok) throw new Error(validated.error);
    const saved: PrescriptionRecord = {
      ...validated.data,
      ...(Array.isArray(record.extractedMedicines) && record.extractedMedicines.length > 0
        ? { extractedMedicines: record.extractedMedicines }
        : {}),
      ...(record.hindiTranslation ? { hindiTranslation: record.hindiTranslation } : {}),
    };
    ws.prescriptions = [saved, ...ws.prescriptions.filter((p) => p.id !== saved.id)].slice(0, 50);
    await this.persist();
    return saved;
  }

  async updatePrescriptionRefinement(
    uid: string,
    id: string,
    answeredSymptoms: string,
    refinedAdvice: string,
  ): Promise<void> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    ws.prescriptions = ws.prescriptions.map((p) =>
      p.id === id
        ? {
            ...p,
            answeredSymptoms: answeredSymptoms.slice(0, 1000),
            refinedAdvice: refinedAdvice.slice(0, 1200),
          }
        : p,
    );
    await this.persist();
  }

  async deletePrescription(uid: string, id: string): Promise<void> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    ws.prescriptions = ws.prescriptions.filter((p) => p.id !== id);
    await this.persist();
  }

  async saveCheckup(uid: string, report: CheckupReport): Promise<CheckupReport> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    const validated = validateCheckupPayload({ ...report, ownerId: uid });
    if (!validated.ok) throw new Error(validated.error);
    ws.checkups = [validated.data, ...ws.checkups.filter((c) => c.id !== validated.data.id)].slice(0, 50);
    await this.persist();
    return validated.data;
  }

  async deleteCheckup(uid: string, id: string): Promise<void> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    ws.checkups = ws.checkups.filter((c) => c.id !== id);
    await this.persist();
  }

  async saveMedicine(uid: string, item: MedicineItem): Promise<MedicineItem> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    const validated = validateMedicinePayload({ ...item, ownerId: uid });
    if (!validated.ok) throw new Error(validated.error);
    ws.medicines = [...ws.medicines.filter((m) => m.id !== validated.data.id), validated.data].slice(0, 50);
    await this.persist();
    return validated.data;
  }

  async toggleMedicine(uid: string, id: string, takenToday: boolean, lastTakenDate: string): Promise<void> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    ws.medicines = ws.medicines.map((m) =>
      m.id === id ? { ...m, takenToday: Boolean(takenToday), lastTakenDate: lastTakenDate.slice(0, 32) } : m,
    );
    await this.persist();
  }

  async updateMedicineCalendarEvent(uid: string, id: string, calendarEventId: string): Promise<void> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    ws.medicines = ws.medicines.map((m) =>
      m.id === id ? { ...m, calendarEventId: clampStr(calendarEventId, 160) } : m,
    );
    await this.persist();
  }

  async deleteMedicine(uid: string, id: string): Promise<void> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    ws.medicines = ws.medicines.filter((m) => m.id !== id);
    await this.persist();
  }

  async saveCareContact(uid: string, contact: CareContact): Promise<CareContact> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    const validated = validateCareContactPayload({ ...contact, ownerId: uid });
    if (!validated.ok) throw new Error(validated.error);
    ws.careContacts = [...ws.careContacts.filter((c) => c.id !== validated.data.id), validated.data].slice(0, 50);
    await this.persist();
    return validated.data;
  }

  async deleteCareContact(uid: string, id: string): Promise<void> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    ws.careContacts = ws.careContacts.filter((c) => c.id !== id);
    await this.persist();
  }

  async saveChatThread(uid: string, thread: ChatThread): Promise<ChatThread> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    const validated = validateChatThreadPayload({ ...thread, ownerId: uid });
    if (!validated.ok) throw new Error(validated.error);
    if (!ws.chats) ws.chats = [];
    ws.chats = [validated.data, ...ws.chats.filter((c) => c.id !== validated.data.id)].slice(0, 30);
    await this.persist();
    return validated.data;
  }

  async deleteChatThread(uid: string, id: string): Promise<void> {
    const ws = this.data.workspacesByUid[uid];
    if (!ws) throw new Error('Account workspace not found.');
    ws.chats = (ws.chats ?? []).filter((c) => c.id !== id);
    await this.persist();
  }
}
