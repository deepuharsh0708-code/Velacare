import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHealthProgressSeries,
  buildHealthStatusPieData,
  buildSosMessage,
  computeMedicineProgress,
  groupMedicinesBySlot,
  parseTimeStringTo24Hour,
  sanitizeSmsHref,
  sanitizeTelHref,
  sortCheckupsChronologically,
} from './healthLogic';
import type { CareContact, CheckupReport, MedicineItem, UserProfile } from '../types/health';

const sampleMedicines: MedicineItem[] = [
  {
    id: 'm2',
    ownerId: 'u1',
    name: 'Metformin',
    dosageQuantity: '1 tablet (500 mg)',
    timingSlot: 'Evening',
    scheduledTime: '08:00 PM',
    mealInstruction: 'After dinner',
    notes: 'Take with water',
    takenToday: false,
    lastTakenDate: '2026-12-15',
  },
  {
    id: 'm1',
    ownerId: 'u1',
    name: 'Vitamin D3',
    dosageQuantity: '1 capsule (2000 IU)',
    timingSlot: 'Morning',
    scheduledTime: '08:30 AM',
    mealInstruction: 'After breakfast',
    notes: 'Daily supplement',
    takenToday: true,
    lastTakenDate: '2026-12-15',
  },
  {
    id: 'm3',
    ownerId: 'u1',
    name: 'Amoxicillin',
    dosageQuantity: '1 capsule (500 mg)',
    timingSlot: 'Morning',
    scheduledTime: '08:00 AM',
    mealInstruction: 'With food',
    notes: 'Complete 7-day course',
    takenToday: true,
    lastTakenDate: '2026-12-14',
  },
];

test('computeMedicineProgress counts only doses taken on target date', () => {
  const progress = computeMedicineProgress(sampleMedicines, '2026-12-15');
  assert.equal(progress.total, 3);
  assert.equal(progress.taken, 1);
  assert.equal(progress.remaining, 2);
  assert.equal(progress.adherencePercent, 33);
});

test('groupMedicinesBySlot orders slots chronologically and sorts within slots', () => {
  const grouped = groupMedicinesBySlot(sampleMedicines);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].slot, 'Morning');
  assert.equal(grouped[0].items[0].name, 'Amoxicillin');
  assert.equal(grouped[0].items[1].name, 'Vitamin D3');
  assert.equal(grouped[1].slot, 'Evening');
});

test('sortCheckupsChronologically orders reports ascending by date', () => {
  const reports: CheckupReport[] = [
    { id: 'c2', ownerId: 'u1', title: 'Dec Follow-up', reportDate: '2026-12-10', findingsSummary: 'Improved', markersText: 'WBC 7.2' },
    { id: 'c1', ownerId: 'u1', title: 'Oct Initial', reportDate: '2026-10-04', findingsSummary: 'Elevated', markersText: 'WBC 13.4' },
  ];
  const sorted = sortCheckupsChronologically(reports);
  assert.equal(sorted[0].id, 'c1');
  assert.equal(sorted[1].id, 'c2');
});

test('parseTimeStringTo24Hour converts 12h and 24h strings reliably', () => {
  const pm = parseTimeStringTo24Hour('08:30 PM');
  assert.equal(pm.hours, 20);
  assert.equal(pm.minutes, 30);
  assert.equal(pm.time24, '20:30');

  const am = parseTimeStringTo24Hour('07:15');
  assert.equal(am.time12, '07:15 AM');
});

test('buildHealthStatusPieData and buildHealthProgressSeries reflect checkup changes dynamically', () => {
  const reports: CheckupReport[] = [
    { id: 'c1', ownerId: 'u1', title: 'Oct Checkup', reportDate: '2026-10-01', findingsSummary: 'High inflammation', markersText: 'CRP High, Vitamin D Low' },
    { id: 'c2', ownerId: 'u1', title: 'Dec Checkup', reportDate: '2026-12-12', findingsSummary: 'Normal healthy recovery', markersText: 'CRP Normal, Vitamin D Normal' },
  ];
  const pie = buildHealthStatusPieData(reports, [], null);
  assert.ok(pie.length >= 2);
  const series = buildHealthProgressSeries(reports, []);
  assert.equal(series.length, 2);
  assert.ok(series[1].wellnessScore > series[0].wellnessScore);
});

test('sanitizeTelHref and sanitizeSmsHref produce safe dialer/message URIs', () => {
  assert.equal(sanitizeTelHref('+1 (555) 234-5678'), 'tel:+15552345678');
  assert.equal(sanitizeTelHref('abc'), null);
  const sms = sanitizeSmsHref('+1 555-234-5678', 'Need help');
  assert.equal(sms, 'sms:+15552345678?body=Need%20help');
});

test('buildSosMessage includes patient name, allergies, and medicines', () => {
  const profile: UserProfile = {
    uid: 'u1',
    firstName: 'Maya',
    surname: 'Sharma',
    preferredName: 'Maya',
    email: 'maya@example.com',
    age: '34',
    dob: '1992-05-14',
    weight: '62 kg',
    height: '165 cm',
    bloodGroup: 'O+',
    symptoms: 'Mild cough',
    allergies: 'Penicillin',
    conditions: 'Mild asthma',
    sosNote: 'Call before entering',
    profileCompleted: true,
  };
  const contact: CareContact = {
    id: 'k1',
    ownerId: 'u1',
    name: 'Dr. Nair',
    role: 'Primary Physician',
    phone: '+1 555 0199',
    notes: 'Clinic line',
    isPrimary: true,
  };
  const msg = buildSosMessage({ profile, contact, medicines: sampleMedicines });
  assert.match(msg, /Maya/);
  assert.match(msg, /Penicillin/);
  assert.match(msg, /O\+/);
  assert.match(msg, /Dr\. Nair/);
});
