import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidDocumentId,
  validateCareContactPayload,
  validateMedicinePayload,
  validatePrescriptionPayload,
  validateUserProfilePayload,
} from './src/utils/validation';

test('rejects dirty dozen adversarial payloads', () => {
  // Oversized / invalid ID poisoning
  assert.equal(isValidDocumentId('bad$id/path'), false);
  assert.equal(isValidDocumentId('x'.repeat(129)), false);

  // Invalid phone injection on CareContact
  const badPhone = validateCareContactPayload({
    id: 'c1',
    ownerId: 'u1',
    name: 'Alex',
    role: 'Sibling',
    phone: 'javascript:alert(1)',
    notes: '',
    isPrimary: true,
  });
  assert.equal(badPhone.ok, false);

  // Invalid timing slot enum on MedicineItem
  const badSlot = validateMedicinePayload({
    id: 'm1',
    ownerId: 'u1',
    name: 'Ibuprofen',
    dosageQuantity: '200 mg',
    timingSlot: 'MidnightSnack' as any,
    scheduledTime: '12:00 AM',
    mealInstruction: 'With water',
    notes: '',
    takenToday: false,
    lastTakenDate: '',
  });
  assert.equal(badSlot.ok, false);

  // Missing preferred name on profile
  const emptyName = validateUserProfilePayload({
    uid: 'u1',
    preferredName: '   ',
  });
  assert.equal(emptyName.ok, false);

  // Missing mandatory onboarding fields (dob, bloodGroup) rejected when requireOnboardingFields is true
  const incompleteOnboarding = validateUserProfilePayload({
    uid: 'u1',
    firstName: 'Aarav',
    surname: 'Verma',
    age: '29',
    dob: '',
    bloodGroup: '',
    requireOnboardingFields: true,
  });
  assert.equal(incompleteOnboarding.ok, false);

  // Array flood clamped safely on PrescriptionRecord
  const flooded = validatePrescriptionPayload({
    id: 'p1',
    ownerId: 'u1',
    title: 'Sinusitis Rx',
    recordedDate: '2026-12-15',
    conditionName: 'Acute Sinusitis',
    diagnosisSummary: 'Inflammation of sinus lining.',
    possibleCauses: Array.from({ length: 15 }, (_, i) => `Cause ${i}`),
    medicalGuidance: ['Complete antibiotics'],
    selfCareGuidance: ['Steam inhalation'],
    symptomQuestions: ['Do you have facial pressure?'],
    answeredSymptoms: '',
    refinedAdvice: '',
    status: 'active',
  });
  assert.equal(flooded.ok, true);
  if (flooded.ok) {
    assert.equal(flooded.data.possibleCauses.length, 8);
  }
});
