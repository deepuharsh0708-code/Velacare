import type { MedicineItem } from '../types/health';
import { parseTimeStringTo24Hour } from '../utils/healthLogic';

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';

export class CalendarAuthExpiredError extends Error {
  constructor(message = 'Your Google Calendar session expired. Tap Connect Google Calendar to continue.') {
    super(message);
    this.name = 'CalendarAuthExpiredError';
  }
}

export async function createDailyMedicineCalendarEvent(
  accessToken: string,
  medicine: Pick<MedicineItem, 'name' | 'dosageQuantity' | 'scheduledTime' | 'mealInstruction' | 'notes'>,
): Promise<{ eventId: string; htmlLink?: string }> {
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
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const summary = `Take ${medicine.name} (${medicine.dosageQuantity})`;
  const descriptionParts = [
    medicine.mealInstruction ? `When to take: ${medicine.mealInstruction}` : '',
    medicine.notes ? `Notes: ${medicine.notes}` : '',
    'Scheduled via VelaCare with 10-minute and 5-minute reminders.',
  ].filter(Boolean);

  const response = await fetch(`${CALENDAR_API_BASE}/calendars/primary/events`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary,
      description: descriptionParts.join('\n'),
      start: {
        dateTime: start.toISOString(),
        timeZone,
      },
      end: {
        dateTime: end.toISOString(),
        timeZone,
      },
      recurrence: ['RRULE:FREQ=DAILY;COUNT=60'],
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 10 },
          { method: 'popup', minutes: 5 },
        ],
      },
    }),
  });

  if (response.status === 401 || response.status === 403) {
    throw new CalendarAuthExpiredError();
  }

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(
      errPayload.error?.message || `Google Calendar returned status ${response.status}.`,
    );
  }

  const created = (await response.json()) as { id: string; htmlLink?: string };
  return {
    eventId: created.id,
    htmlLink: created.htmlLink,
  };
}
