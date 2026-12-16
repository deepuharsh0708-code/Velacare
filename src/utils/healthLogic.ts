import type {
  CareContact,
  CheckupReport,
  MedicineItem,
  PrescriptionRecord,
  TimingSlot,
  TrendAnalysisResult,
  UserProfile,
} from '../types/health';

const SLOT_ORDER: Record<TimingSlot, number> = {
  Morning: 0,
  Afternoon: 1,
  Evening: 2,
  Night: 3,
};

export interface PieChartSlice {
  label: string;
  value: number;
  color: string;
}

export interface ProgressChartPoint {
  label: string;
  date: string;
  wellnessScore: number;
  summaryNote: string;
  normalCount: number;
  attentionCount: number;
}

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

export function parseTimeStringTo24Hour(timeInput: string): {
  hours: number;
  minutes: number;
  time24: string;
  time12: string;
} {
  const cleaned = timeInput.trim().toUpperCase();
  const match12 = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (match12) {
    let h = Number(match12[1]);
    const m = Math.min(59, Math.max(0, Number(match12[2])));
    const meridiem = match12[3];
    if (meridiem === 'PM' && h < 12) h += 12;
    if (meridiem === 'AM' && h === 12) h = 0;
    h = Math.min(23, Math.max(0, h));
    return {
      hours: h,
      minutes: m,
      time24: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      time12: `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`,
    };
  }
  const match24 = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h = Math.min(23, Math.max(0, Number(match24[1])));
    const m = Math.min(59, Math.max(0, Number(match24[2])));
    return {
      hours: h,
      minutes: m,
      time24: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      time12: `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`,
    };
  }
  return { hours: 8, minutes: 30, time24: '08:30', time12: '08:30 AM' };
}

export function buildHealthStatusPieData(
  checkups: CheckupReport[],
  prescriptions: PrescriptionRecord[],
  trendAnalysis: TrendAnalysisResult | null,
): PieChartSlice[] {
  if (trendAnalysis && trendAnalysis.markerDeltas.length > 0) {
    const normal = trendAnalysis.markerDeltas.filter((m) => m.direction === 'Normal').length;
    const high = trendAnalysis.markerDeltas.filter((m) => m.direction === 'High').length;
    const low = trendAnalysis.markerDeltas.filter((m) => m.direction === 'Low').length;
    const slices: PieChartSlice[] = [];
    if (normal > 0) slices.push({ label: 'In Healthy Range', value: normal, color: '#0D9488' });
    if (high > 0) slices.push({ label: 'Higher Than Usual', value: high, color: '#E11D48' });
    if (low > 0) slices.push({ label: 'Lower Than Usual', value: low, color: '#D97706' });
    if (slices.length > 0) return slices;
  }

  let normalHits = 0;
  let attentionHits = 0;
  for (const rep of checkups) {
    const blob = `${rep.findingsSummary} ${rep.markersText}`.toLowerCase();
    const normals = blob.match(/\b(normal|healthy|improved|improving|clear|stable|better|steady|good)\b/g);
    const cautions = blob.match(/\b(high|elevated|low|borderline|deficiency|fever|infection|inflammation|slightly high)\b/g);
    normalHits += normals ? normals.length : 0;
    attentionHits += cautions ? cautions.length : 0;
  }
  const activeRx = prescriptions.filter((p) => p.status === 'active').length;
  const resolvedRx = prescriptions.filter((p) => p.status === 'resolved').length;

  const slices: PieChartSlice[] = [];
  if (normalHits + resolvedRx > 0) {
    slices.push({ label: 'Healthy & Improving', value: normalHits + resolvedRx, color: '#0D9488' });
  }
  if (attentionHits > 0) {
    slices.push({ label: 'Needs Watching', value: attentionHits, color: '#D97706' });
  }
  if (activeRx > 0) {
    slices.push({ label: 'Active Care Plans', value: activeRx, color: '#4F46E5' });
  }
  return slices;
}

export function buildHealthProgressSeries(
  checkups: CheckupReport[],
  prescriptions: PrescriptionRecord[],
): ProgressChartPoint[] {
  const sorted = sortCheckupsChronologically(checkups);
  if (sorted.length > 0) {
    return sorted.map((rep, idx) => {
      const text = `${rep.findingsSummary} ${rep.markersText}`.toLowerCase();
      const normalCount = (text.match(/\b(normal|healthy|improved|improving|clear|returned|baseline|steady|better|good)\b/g) || []).length;
      const attentionCount = (text.match(/\b(high|elevated|low|borderline|deficiency|fever|infection|inflammation|pain)\b/g) || []).length;
      const totalSignals = normalCount + attentionCount;
      let score = totalSignals > 0
        ? Math.round(45 + ((normalCount / totalSignals) * 48))
        : Math.min(85, 58 + idx * 8);
      score = Math.max(25, Math.min(96, score));
      return {
        label: rep.reportDate.slice(5) || `Visit ${idx + 1}`,
        date: rep.reportDate,
        wellnessScore: score,
        summaryNote: rep.title,
        normalCount,
        attentionCount,
      };
    });
  }

  return [...prescriptions]
    .sort((a, b) => a.recordedDate.localeCompare(b.recordedDate))
    .map((rx, idx) => ({
      label: rx.recordedDate.slice(5) || `Note ${idx + 1}`,
      date: rx.recordedDate,
      wellnessScore: rx.status === 'resolved' ? 90 : rx.status === 'monitoring' ? 72 : 55,
      summaryNote: rx.conditionName,
      normalCount: rx.status === 'resolved' ? 1 : 0,
      attentionCount: rx.status === 'active' ? 1 : 0,
    }));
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
    customUrgency?.trim() ? `Situation: ${customUrgency.trim()}` : 'Situation: Need help right away.',
    latestPrescription ? `Recent Issue: ${latestPrescription.conditionName}` : '',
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
