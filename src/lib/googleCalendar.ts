import type { MedicineItem } from '../types/health';
import { parseTimeStringTo24Hour } from '../utils/healthLogic';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatUtcCompact(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  );
}

function computeNextReminderWindow(
  medicine: Pick<MedicineItem, 'scheduledTime'>,
): { start: Date; end: Date } {
  const parsed = parseTimeStringTo24Hour(medicine.scheduledTime || '08:30 AM');
  const now = new Date();
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    parsed.hours,
    parsed.minutes,
    0,
    0,
  );
  if (start.getTime() < now.getTime() - 2 * 60_000) {
    start.setDate(start.getDate() + 1);
  }
  const end = new Date(start.getTime() + 15 * 60_000);
  return { start, end };
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Opens Google Calendar's official pre-filled event page for any user
 * without requiring restricted Google Workspace OAuth testing approval.
 */
export function buildGoogleCalendarEventUrl(
  medicine: Pick<MedicineItem, 'name' | 'dosageQuantity' | 'scheduledTime' | 'mealInstruction' | 'notes'>,
): string {
  const { start, end } = computeNextReminderWindow(medicine);
  const title = `Take ${medicine.name} (${medicine.dosageQuantity})`;
  const details = [
    medicine.mealInstruction ? `When to take: ${medicine.mealInstruction}` : '',
    medicine.notes ? `Notes: ${medicine.notes}` : '',
    'Daily medicine reminder from VelaCare.',
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${formatUtcCompact(start)}/${formatUtcCompact(end)}`,
    recur: 'RRULE:FREQ=DAILY;COUNT=60',
    details,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildMedicineCalendarIcs(
  medicine: Pick<MedicineItem, 'id' | 'name' | 'dosageQuantity' | 'scheduledTime' | 'mealInstruction' | 'notes'>,
): string {
  const { start, end } = computeNextReminderWindow(medicine);
  const summary = `Take ${medicine.name} (${medicine.dosageQuantity})`;
  const description = [
    medicine.mealInstruction ? `When to take: ${medicine.mealInstruction}` : '',
    medicine.notes ? `Notes: ${medicine.notes}` : '',
    'Scheduled via VelaCare with 10-minute and 5-minute reminders.',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VelaCare//Medicine Schedule//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(medicine.id)}@velacare`,
    `DTSTAMP:${formatUtcCompact(new Date())}`,
    `DTSTART:${formatUtcCompact(start)}`,
    `DTEND:${formatUtcCompact(end)}`,
    'RRULE:FREQ=DAILY;COUNT=60',
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-PT5M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadMedicineCalendarIcs(
  medicine: Pick<MedicineItem, 'id' | 'name' | 'dosageQuantity' | 'scheduledTime' | 'mealInstruction' | 'notes'>,
): void {
  const ics = buildMedicineCalendarIcs(medicine);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName = medicine.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'medicine';
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `velacare-${safeName}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
