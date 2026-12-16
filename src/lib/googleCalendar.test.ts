import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleCalendarEventUrl,
  buildMedicineCalendarIcs,
} from './googleCalendar.ts';

test('buildGoogleCalendarEventUrl creates valid Google Calendar template URL without OAuth', () => {
  const url = buildGoogleCalendarEventUrl({
    name: 'Vitamin D3',
    dosageQuantity: '1 tablet',
    scheduledTime: '09:00 AM',
    mealInstruction: 'After breakfast',
    notes: 'Daily bone health',
  });

  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://calendar.google.com');
  assert.equal(parsed.pathname, '/calendar/render');
  assert.equal(parsed.searchParams.get('action'), 'TEMPLATE');
  assert.equal(parsed.searchParams.get('text'), 'Take Vitamin D3 (1 tablet)');
  assert.equal(parsed.searchParams.get('recur'), 'RRULE:FREQ=DAILY;COUNT=60');
  assert.match(parsed.searchParams.get('details') || '', /After breakfast/);
});

test('buildMedicineCalendarIcs produces RFC 5545 calendar event with 10m and 5m reminders', () => {
  const ics = buildMedicineCalendarIcs({
    id: 'med_123',
    name: 'Paracetamol',
    dosageQuantity: '500 mg',
    scheduledTime: '08:30 PM',
    mealInstruction: 'After dinner',
    notes: 'Take with water',
  });

  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /UID:med_123@velacare/);
  assert.match(ics, /RRULE:FREQ=DAILY;COUNT=60/);
  assert.match(ics, /SUMMARY:Take Paracetamol \(500 mg\)/);
  assert.match(ics, /TRIGGER:-PT10M/);
  assert.match(ics, /TRIGGER:-PT5M/);
  assert.match(ics, /END:VCALENDAR/);
});
