import type {
  CareContact,
  ChatMessage,
  ChatThread,
  CheckupReport,
  MedicineItem,
  PrescriptionRecord,
  TimingSlot,
  UserProfile,
} from '../types/health.ts';

export const BLUEPRINT_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  firstNameMax: 60,
  surnameMax: 60,
  preferredNameMax: 80,
  emailMax: 160,
  ageMax: 12,
  dobMax: 20,
  weightMax: 24,
  heightMax: 24,
  bloodGroupMax: 12,
  symptomsMax: 400,
  allergiesMax: 300,
  conditionsMax: 300,
  sosNoteMax: 300,
  titleMax: 140,
  dateMax: 32,
  conditionNameMax: 160,
  summaryMax: 1200,
  markersMax: 800,
  answeredSymptomsMax: 1000,
  refinedAdviceMax: 1200,
  medicineNameMax: 120,
  dosageMax: 80,
  scheduledTimeMax: 20,
  mealMax: 80,
  notesMax: 300,
  calendarEventIdMax: 160,
  contactNameMax: 100,
  contactRoleMax: 80,
  phoneMin: 5,
  phoneMax: 32,
  phonePattern: /^[+0-9\s\-()]{5,32}$/,
  contactNotesMax: 240,
  maxArrayItems: 8,
  maxArrayItemLen: 400,
  chatTitleMax: 120,
  chatMessagesMax: 60,
  chatTextMax: 3000,
} as const;

export const VALID_TIMING_SLOTS: readonly TimingSlot[] = [
  'Morning',
  'Afternoon',
  'Evening',
  'Night',
];

export const VALID_BLOOD_GROUPS = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
] as const;

export const VALID_PRESCRIPTION_STATUSES = [
  'active',
  'monitoring',
  'resolved',
] as const;

export function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function clampStringList(list: unknown, maxItems = BLUEPRINT_LIMITS.maxArrayItems): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, BLUEPRINT_LIMITS.maxArrayItemLen));
}

export function isValidDocumentId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.idMax &&
    BLUEPRINT_LIMITS.idPattern.test(id)
  );
}

export function validateUserProfilePayload(
  input: Partial<UserProfile> & { uid?: unknown; preferredName?: unknown; requireOnboardingFields?: boolean },
): { ok: true; data: UserProfile } | { ok: false; error: string } {
  const uid = clampStr(input.uid, BLUEPRINT_LIMITS.idMax);
  const firstName = clampStr(input.firstName || input.preferredName, BLUEPRINT_LIMITS.firstNameMax);
  const surname = clampStr(input.surname, BLUEPRINT_LIMITS.surnameMax);
  const preferredName = clampStr(input.preferredName || firstName, BLUEPRINT_LIMITS.preferredNameMax);
  const age = clampStr(input.age, BLUEPRINT_LIMITS.ageMax);
  const dob = clampStr(input.dob, BLUEPRINT_LIMITS.dobMax);
  const bloodGroup = clampStr(input.bloodGroup, BLUEPRINT_LIMITS.bloodGroupMax);

  if (!uid || !isValidDocumentId(uid)) {
    return { ok: false, error: 'Invalid user ID.' };
  }
  if (!firstName) {
    return { ok: false, error: 'First name is required.' };
  }
  if (input.requireOnboardingFields) {
    if (!surname) {
      return { ok: false, error: 'Surname is required.' };
    }
    if (!age) {
      return { ok: false, error: 'Age is required.' };
    }
    if (!dob) {
      return { ok: false, error: 'Date of birth is required.' };
    }
    if (!bloodGroup) {
      return { ok: false, error: 'Blood group is required.' };
    }
  }

  return {
    ok: true,
    data: {
      uid,
      firstName,
      surname,
      preferredName: preferredName || firstName,
      email: clampStr(input.email, BLUEPRINT_LIMITS.emailMax),
      age,
      dob,
      weight: clampStr(input.weight, BLUEPRINT_LIMITS.weightMax),
      height: clampStr(input.height, BLUEPRINT_LIMITS.heightMax),
      bloodGroup,
      symptoms: clampStr(input.symptoms, BLUEPRINT_LIMITS.symptomsMax),
      allergies: clampStr(input.allergies, BLUEPRINT_LIMITS.allergiesMax),
      conditions: clampStr(input.conditions, BLUEPRINT_LIMITS.conditionsMax),
      sosNote: clampStr(input.sosNote, BLUEPRINT_LIMITS.sosNoteMax),
      profileCompleted: Boolean(input.profileCompleted),
    },
  };
}

export function validatePrescriptionPayload(input: Partial<PrescriptionRecord>): { ok: true; data: PrescriptionRecord } | { ok: false; error: string } {
  if (!isValidDocumentId(input.id) || !isValidDocumentId(input.ownerId)) {
    return { ok: false, error: 'Invalid prescription or owner identifier.' };
  }
  const title = clampStr(input.title, BLUEPRINT_LIMITS.titleMax);
  const recordedDate = clampStr(input.recordedDate, BLUEPRINT_LIMITS.dateMax);
  const conditionName = clampStr(input.conditionName, BLUEPRINT_LIMITS.conditionNameMax);
  const diagnosisSummary = clampStr(input.diagnosisSummary, BLUEPRINT_LIMITS.summaryMax);

  if (!title || !recordedDate || !conditionName || !diagnosisSummary) {
    return { ok: false, error: 'Prescription title, date, condition, and summary are required.' };
  }
  const status = VALID_PRESCRIPTION_STATUSES.includes(input.status as any)
    ? (input.status as PrescriptionRecord['status'])
    : 'active';

  return {
    ok: true,
    data: {
      id: input.id,
      ownerId: input.ownerId,
      title,
      recordedDate,
      conditionName,
      diagnosisSummary,
      possibleCauses: clampStringList(input.possibleCauses),
      preventionGuidance: clampStringList(input.preventionGuidance),
      medicalGuidance: clampStringList(input.medicalGuidance),
      selfCareGuidance: clampStringList(input.selfCareGuidance),
      symptomQuestions: clampStringList(input.symptomQuestions),
      answeredSymptoms: clampStr(input.answeredSymptoms, BLUEPRINT_LIMITS.answeredSymptomsMax),
      refinedAdvice: clampStr(input.refinedAdvice, BLUEPRINT_LIMITS.refinedAdviceMax),
      status,
    },
  };
}

export function validateCheckupPayload(input: Partial<CheckupReport>): { ok: true; data: CheckupReport } | { ok: false; error: string } {
  if (!isValidDocumentId(input.id) || !isValidDocumentId(input.ownerId)) {
    return { ok: false, error: 'Invalid checkup or owner identifier.' };
  }
  const title = clampStr(input.title, BLUEPRINT_LIMITS.titleMax);
  const reportDate = clampStr(input.reportDate, BLUEPRINT_LIMITS.dateMax);
  const findingsSummary = clampStr(input.findingsSummary, BLUEPRINT_LIMITS.summaryMax);
  if (!title || !reportDate || !findingsSummary) {
    return { ok: false, error: 'Report title, date, and findings summary are required.' };
  }
  return {
    ok: true,
    data: {
      id: input.id,
      ownerId: input.ownerId,
      title,
      reportDate,
      findingsSummary,
      markersText: clampStr(input.markersText, BLUEPRINT_LIMITS.markersMax),
    },
  };
}

export function validateMedicinePayload(input: Partial<MedicineItem>): { ok: true; data: MedicineItem } | { ok: false; error: string } {
  if (!isValidDocumentId(input.id) || !isValidDocumentId(input.ownerId)) {
    return { ok: false, error: 'Invalid medicine or owner identifier.' };
  }
  const name = clampStr(input.name, BLUEPRINT_LIMITS.medicineNameMax);
  const dosageQuantity = clampStr(input.dosageQuantity, BLUEPRINT_LIMITS.dosageMax);
  if (!name || !dosageQuantity) {
    return { ok: false, error: 'Medicine name and dosage quantity are required.' };
  }
  if (!VALID_TIMING_SLOTS.includes(input.timingSlot as TimingSlot)) {
    return { ok: false, error: 'Timing slot must be Morning, Afternoon, Evening, or Night.' };
  }
  const calendarEventId = clampStr(input.calendarEventId, BLUEPRINT_LIMITS.calendarEventIdMax);
  return {
    ok: true,
    data: {
      id: input.id,
      ownerId: input.ownerId,
      name,
      dosageQuantity,
      timingSlot: input.timingSlot as TimingSlot,
      scheduledTime: clampStr(input.scheduledTime, BLUEPRINT_LIMITS.scheduledTimeMax),
      mealInstruction: clampStr(input.mealInstruction, BLUEPRINT_LIMITS.mealMax),
      notes: clampStr(input.notes, BLUEPRINT_LIMITS.notesMax),
      takenToday: Boolean(input.takenToday),
      lastTakenDate: clampStr(input.lastTakenDate, BLUEPRINT_LIMITS.dateMax),
      ...(calendarEventId ? { calendarEventId } : {}),
    },
  };
}

export function validateCareContactPayload(input: Partial<CareContact>): { ok: true; data: CareContact } | { ok: false; error: string } {
  if (!isValidDocumentId(input.id) || !isValidDocumentId(input.ownerId)) {
    return { ok: false, error: 'Invalid contact or owner identifier.' };
  }
  const name = clampStr(input.name, BLUEPRINT_LIMITS.contactNameMax);
  const role = clampStr(input.role, BLUEPRINT_LIMITS.contactRoleMax);
  const phone = clampStr(input.phone, BLUEPRINT_LIMITS.phoneMax);
  if (!name || !role) {
    return { ok: false, error: 'Contact name and role are required.' };
  }
  if (!BLUEPRINT_LIMITS.phonePattern.test(phone)) {
    return { ok: false, error: 'Enter a valid phone number (5–32 digits, +, spaces, hyphens, or parentheses).' };
  }
  return {
    ok: true,
    data: {
      id: input.id,
      ownerId: input.ownerId,
      name,
      role,
      phone,
      notes: clampStr(input.notes, BLUEPRINT_LIMITS.contactNotesMax),
      isPrimary: Boolean(input.isPrimary),
    },
  };
}

export function validateChatThreadPayload(input: Partial<ChatThread>): { ok: true; data: ChatThread } | { ok: false; error: string } {
  if (!isValidDocumentId(input.id) || !isValidDocumentId(input.ownerId)) {
    return { ok: false, error: 'Invalid chat thread or owner identifier.' };
  }
  const title = clampStr(input.title || 'New Health Chat', BLUEPRINT_LIMITS.chatTitleMax) || 'New Health Chat';
  const updatedAt = clampStr(input.updatedAt || new Date().toISOString(), 40);
  const rawMsgs = Array.isArray(input.messages) ? input.messages : [];
  const messages: ChatMessage[] = rawMsgs
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .slice(-BLUEPRINT_LIMITS.chatMessagesMax)
    .map((m, idx) => ({
      id: isValidDocumentId(m.id) ? m.id : `msg_${idx}_${Date.now()}`,
      role: m.role,
      text: clampStr(m.text, BLUEPRINT_LIMITS.chatTextMax),
      createdAt: clampStr(m.createdAt || updatedAt, 40),
      language: m.language === 'hi' ? 'hi' : 'en',
    }));

  return {
    ok: true,
    data: {
      id: input.id,
      ownerId: input.ownerId,
      title,
      updatedAt,
      messages,
    },
  };
}
