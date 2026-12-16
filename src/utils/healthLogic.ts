import type {
  CareContact,
  CheckupReport,
  MedicineItem,
  PrescriptionRecord,
  TimingSlot,
  UserProfile,
} from '../types/health';

const SLOT_ORDER: Record<TimingSlot, number> = {
  Morning: 0,
  Afternoon: 1,
  Evening: 2,
  Night: 3,
};

export function getTodayIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isMedicineTakenForDate(med: MedicineItem, todayIso: string): boolean {
  return med.takenToday && med.lastTakenDate === todayIso;
}

export function computeMedicineProgress(
  medicines: MedicineItem[],
  todayIso: string,
): { total: number; taken: number; remaining: number; adherencePercent: number } {
  const total = medicines.length;
  const taken = medicines.filter((m) => isMedicineTakenForDate(m, todayIso)).length;
  const remaining = Math.max(0, total - taken);
  const adherencePercent = total === 0 ? 0 : Math.round((taken / total) * 100);
  return { total, taken, remaining, adherencePercent };
}

export function groupMedicinesBySlot(
  medicines: MedicineItem[],
): Array<{ slot: TimingSlot; items: MedicineItem[] }> {
  const slots: TimingSlot[] = ['Morning', 'Afternoon', 'Evening', 'Night'];
  return slots
    .map((slot) => ({
      slot,
      items: medicines
        .filter((m) => m.timingSlot === slot)
        .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime)),
    }))
    .filter((group) => group.items.length > 0);
}

export function sortMedicinesChronologically(medicines: MedicineItem[]): MedicineItem[] {
  return [...medicines].sort((a, b) => {
    const slotDiff = SLOT_ORDER[a.timingSlot] - SLOT_ORDER[b.timingSlot];
    if (slotDiff !== 0) return slotDiff;
    return a.scheduledTime.localeCompare(b.scheduledTime);
  });
}

export function sortCheckupsChronologically(checkups: CheckupReport[]): CheckupReport[] {
  return [...checkups].sort((a, b) => a.reportDate.localeCompare(b.reportDate));
}

export function sanitizeTelHref(phone: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.length < 5) return null;
  return `tel:${cleaned}`;
}

export function buildSosMessage(params: {
  profile: UserProfile;
  contact?: CareContact;
  latestPrescription?: PrescriptionRecord;
  medicines: MedicineItem[];
  customUrgency?: string;
}): string {
  const { profile, contact, latestPrescription, medicines, customUrgency } = params;
  const lines: string[] = [
    `URGENT HEALTH SOS from ${profile.preferredName || 'Patient'}`,
    contact ? `To: ${contact.name} (${contact.role})` : '',
    customUrgency?.trim() ? `Situation: ${customUrgency.trim()}` : 'Situation: Immediate assistance requested.',
    latestPrescription ? `Recent Condition: ${latestPrescription.conditionName}` : '',
    profile.allergies ? `Allergies: ${profile.allergies}` : '',
    profile.bloodGroup ? `Blood Group: ${profile.bloodGroup}` : '',
    medicines.length > 0
      ? `Current Medicines: ${medicines.slice(0, 5).map((m) => `${m.name} (${m.dosageQuantity})`).join(', ')}`
      : '',
    profile.sosNote ? `Note: ${profile.sosNote}` : '',
  ].filter(Boolean);

  return lines.join('\n');
}

export function sanitizeSmsHref(phone: string, body: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.length < 5) return null;
  return `sms:${cleaned}?body=${encodeURIComponent(body)}`;
}

export function makeSafeId(prefix = 'rec'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}
