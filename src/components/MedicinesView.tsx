import React, { useState } from 'react';
import {
  BellRing,
  CalendarCheck2,
  CalendarPlus,
  Check,
  Loader2,
  Moon,
  Plus,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  X,
} from 'lucide-react';
import type { MedicineItem, TimingSlot } from '../types/health';
import {
  computeMedicineProgress,
  getTodayIsoDate,
  groupMedicinesBySlot,
  isMedicineTakenForDate,
  makeSafeId,
  parseTimeStringTo24Hour,
} from '../utils/healthLogic';
import { VALID_TIMING_SLOTS } from '../utils/validation';

interface MedicinesViewProps {
  uid: string;
  medicines: MedicineItem[];
  isGoogleUser: boolean;
  calendarConnected: boolean;
  onConnectCalendar: () => Promise<string | null>;
  onAddMedicine: (item: MedicineItem) => Promise<MedicineItem>;
  onSyncMedicineToCalendar: (med: MedicineItem) => Promise<void>;
  onToggleTaken: (medicineId: string) => Promise<void>;
  onDeleteMedicine: (medicineId: string) => Promise<void>;
}

const SLOT_STYLE: Record<TimingSlot, { bg: string; text: string; border: string; icon: typeof Sunrise }> = {
  Morning: {
    bg: 'bg-[#FEF3E6]',
    text: 'text-[#B45309]',
    border: 'border-[#F5D6B3]',
    icon: Sunrise,
  },
  Afternoon: {
    bg: 'bg-[#EAF4FE]',
    text: 'text-[#1D4ED8]',
    border: 'border-[#C8E0FA]',
    icon: Sun,
  },
  Evening: {
    bg: 'bg-[#EEF2FF]',
    text: 'text-[#3B5BDB]',
    border: 'border-[#CFD8FE]',
    icon: Sunset,
  },
  Night: {
    bg: 'bg-[#EDF2F7]',
    text: 'text-[#334155]',
    border: 'border-[#CBD5E1]',
    icon: Moon,
  },
};

export const MedicinesView: React.FC<MedicinesViewProps> = ({
  uid,
  medicines,
  isGoogleUser,
  calendarConnected,
  onConnectCalendar,
  onAddMedicine,
  onSyncMedicineToCalendar,
  onToggleTaken,
  onDeleteMedicine,
}) => {
  const [slotFilter, setSlotFilter] = useState<'All' | TimingSlot>('All');
  const [name, setName] = useState('');
  const [dosageQuantity, setDosageQuantity] = useState('');
  const [timingSlot, setTimingSlot] = useState<TimingSlot>('Morning');
  const [time24, setTime24] = useState('08:30');
  const [mealInstruction, setMealInstruction] = useState('After breakfast');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [pendingCalendarMed, setPendingCalendarMed] = useState<MedicineItem | null>(null);
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [calendarNotice, setCalendarNotice] = useState<string | null>(null);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  const todayIso = getTodayIsoDate();
  const progress = computeMedicineProgress(medicines, todayIso);

  const filteredMedicines =
    slotFilter === 'All'
      ? medicines
      : medicines.filter((m) => m.timingSlot === slotFilter);
  const grouped = groupMedicinesBySlot(filteredMedicines);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setCalendarNotice(null);
    setCalendarError(null);

    if (!name.trim() || !dosageQuantity.trim()) {
      setFormError('Please enter both medicine name and how much to take.');
      return;
    }

    const formattedTime = parseTimeStringTo24Hour(time24).time12;
    try {
      const saved = await onAddMedicine({
        id: makeSafeId('med'),
        ownerId: uid,
        name: name.trim(),
        dosageQuantity: dosageQuantity.trim(),
        timingSlot,
        scheduledTime: formattedTime,
        mealInstruction: mealInstruction.trim(),
        notes: notes.trim(),
        takenToday: false,
        lastTakenDate: '',
      });
      setName('');
      setDosageQuantity('');
      setNotes('');

      if (isGoogleUser) {
        setPendingCalendarMed(saved);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add medicine.');
    }
  };

  const handleConfirmCalendarSync = async () => {
    if (!pendingCalendarMed) return;
    setSyncingCalendar(true);
    setCalendarError(null);
    try {
      if (!calendarConnected) {
        await onConnectCalendar();
      }
      await onSyncMedicineToCalendar(pendingCalendarMed);
      setCalendarNotice(
        `Added "${pendingCalendarMed.name}" at ${pendingCalendarMed.scheduledTime} to Google Calendar with 10-minute and 5-minute reminders.`,
      );
      setPendingCalendarMed(null);
    } catch (err) {
      setCalendarError(err instanceof Error ? err.message : 'Could not add reminder to Google Calendar.');
    } finally {
      setSyncingCalendar(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Daily Progress Header + Calendar Banner */}
      <section className="glass-panel rounded-3xl p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div>
          <p className="text-xs font-semibold text-[#4338CA] mb-1">Daily Medicine Schedule &amp; Reminders</p>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#102421]">Your Daily Medicines</h1>
          <p className="text-sm text-[#47605C] mt-1">
            Written times, exact quantities, food rules, a quick tick box, and Google Calendar alerts (10 min &amp; 5 min before each dose).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          {isGoogleUser && (
            <button
              type="button"
              onClick={() => void onConnectCalendar().catch((err) => setCalendarError(err instanceof Error ? err.message : 'Unable to connect Google Calendar.'))}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                calendarConnected
                  ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#15803D]'
                  : 'bg-white/90 border-white text-[#4338CA] hover:bg-white'
              }`}
            >
              <CalendarCheck2 className="w-4 h-4" />
              {calendarConnected ? 'Google Calendar Connected' : 'Connect Google Calendar'}
            </button>
          )}

          <div className="flex items-center gap-5 bg-white/75 border border-white rounded-2xl px-4 py-3">
            <div>
              <p className="text-[11px] font-medium text-[#4338CA]">Today&apos;s Progress</p>
              <p data-testid="medicine-progress-text" className="text-xl font-bold text-[#102421] font-mono tabular-nums">
                {progress.taken} / {progress.total} taken
              </p>
            </div>
            <div className="w-24 h-2.5 rounded-full bg-[#DCE4FA] overflow-hidden" aria-hidden="true">
              <div
                className="h-full bg-[#4338CA] transition-all duration-200"
                style={{ width: `${progress.adherencePercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {calendarNotice && (
        <div role="status" className="p-3.5 rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] text-xs text-[#15803D] flex items-center gap-2">
          <CalendarCheck2 className="w-4 h-4 shrink-0" />
          <span>{calendarNotice}</span>
        </div>
      )}

      {calendarError && (
        <div role="alert" className="p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
          {calendarError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Schedule List */}
        <section className="lg:col-span-8 glass-panel rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/75">
            <h2 className="text-base font-semibold text-[#102421]">
              Medicine List ({filteredMedicines.length})
            </h2>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-white/65 border border-white rounded-xl">
              {(['All', ...VALID_TIMING_SLOTS] as const).map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setSlotFilter(slot)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    slotFilter === slot
                      ? 'bg-white text-[#102421] shadow-xs'
                      : 'text-[#47605C] hover:text-[#102421]'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {grouped.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-[#47605C]">
                No medicines listed{slotFilter !== 'All' ? ` for ${slotFilter}` : ''}. Add one on the right.
              </p>
            </div>
          ) : (
            <div className="space-y-6 mt-5">
              {grouped.map((group) => {
                const style = SLOT_STYLE[group.slot];
                const SlotIcon = style.icon;
                return (
                  <div key={group.slot}>
                    <div className="flex items-center gap-2.5 pb-2 border-b border-white/75">
                      <span className={`w-6 h-6 rounded-md border flex items-center justify-center ${style.bg} ${style.text} ${style.border}`}>
                        <SlotIcon className="w-3.5 h-3.5" />
                      </span>
                      <span className={`text-xs font-semibold ${style.text}`}>{group.slot}</span>
                    </div>

                    <ul className="divide-y divide-white/75 mt-2">
                      {group.items.map((med) => {
                        const taken = isMedicineTakenForDate(med, todayIso);
                        return (
                          <li key={med.id} className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`text-base font-semibold ${taken ? 'line-through text-[#64748B]' : 'text-[#102421]'}`}>
                                  {med.name}
                                </span>
                                <span className="text-xs font-mono text-[#4338CA] font-medium tabular-nums">
                                  {med.dosageQuantity}
                                </span>
                              </div>
                              <p className="text-xs text-[#47605C] tabular-nums">
                                Time: {med.scheduledTime || med.timingSlot} · {med.mealInstruction || 'Anytime'}
                              </p>
                              {med.notes && (
                                <p className="text-xs text-[#64748B]">{med.notes}</p>
                              )}
                              {med.calendarEventId && (
                                <p className="text-[11px] font-medium text-[#15803D] inline-flex items-center gap-1 pt-0.5">
                                  <BellRing className="w-3 h-3" />
                                  Google Calendar alert active (10m &amp; 5m before)
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {isGoogleUser && !med.calendarEventId && (
                                <button
                                  type="button"
                                  onClick={() => setPendingCalendarMed(med)}
                                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/80 border border-white text-xs font-medium text-[#4338CA] hover:bg-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                >
                                  <CalendarPlus className="w-3.5 h-3.5" />
                                  Calendar Alert
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => onToggleTaken(med.id)}
                                aria-pressed={taken}
                                aria-label={taken ? `Mark ${med.name} as not taken` : `Mark ${med.name} as taken`}
                                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                                  taken
                                    ? 'bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]'
                                    : 'bg-white/90 text-[#102421] border border-white hover:bg-white'
                                }`}
                              >
                                <Check className="w-4 h-4" />
                                {taken ? 'Taken Today' : 'Tick Taken'}
                              </button>

                              <button
                                type="button"
                                onClick={() => onDeleteMedicine(med.id)}
                                aria-label={`Delete ${med.name}`}
                                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#B91C1C] hover:bg-white/80 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Add Medicine Form */}
        <section className="lg:col-span-4 glass-panel rounded-3xl p-6">
          <h2 className="text-base font-semibold text-[#102421] pb-4 border-b border-white/75">
            Add a Medicine
          </h2>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="med-name" className="block text-xs font-medium text-[#47605C] mb-1">
                Medicine Name
              </label>
              <input
                id="med-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                placeholder="e.g., Vitamin D3"
                className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            <div>
              <label htmlFor="med-quantity" className="block text-xs font-medium text-[#47605C] mb-1">
                How Much to Take
              </label>
              <input
                id="med-quantity"
                type="text"
                value={dosageQuantity}
                onChange={(e) => setDosageQuantity(e.target.value)}
                maxLength={80}
                placeholder="e.g., 1 tablet (500 mg)"
                className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="med-slot" className="block text-xs font-medium text-[#47605C] mb-1">
                  Part of Day
                </label>
                <select
                  id="med-slot"
                  value={timingSlot}
                  onChange={(e) => setTimingSlot(e.target.value as TimingSlot)}
                  className="w-full px-3 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
                >
                  {VALID_TIMING_SLOTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="med-time" className="block text-xs font-medium text-[#47605C] mb-1">
                  Exact Clock Time
                </label>
                <input
                  id="med-time"
                  type="time"
                  value={time24}
                  onChange={(e) => setTime24(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421] font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="med-meal" className="block text-xs font-medium text-[#47605C] mb-1">
                Food Rule
              </label>
              <input
                id="med-meal"
                type="text"
                value={mealInstruction}
                onChange={(e) => setMealInstruction(e.target.value)}
                maxLength={80}
                placeholder="e.g., After breakfast"
                className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            <div>
              <label htmlFor="med-notes" className="block text-xs font-medium text-[#47605C] mb-1">
                Short Note (Optional)
              </label>
              <textarea
                id="med-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={300}
                placeholder="e.g., Finish all 5 days"
                className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            {formError && <p role="alert" className="text-xs text-[#B91C1C]">{formError}</p>}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#4338CA] text-white text-sm font-semibold hover:bg-[#3730A3] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Save Medicine
            </button>

            {isGoogleUser && (
              <p className="text-[11px] text-[#47605C]">
                After saving, we will ask if you want a daily Google Calendar reminder (10 min &amp; 5 min early alerts).
              </p>
            )}
          </form>
        </section>
      </div>

      {/* Explicit Confirmation Modal Before Creating Google Calendar Event */}
      {pendingCalendarMed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gcal-confirm-title"
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="glass-panel rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#4338CA]">Google Calendar Reminder</p>
                <h3 id="gcal-confirm-title" className="text-lg font-bold text-[#102421] mt-0.5">
                  Add daily alert for {pendingCalendarMed.name}?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingCalendarMed(null)}
                aria-label="Cancel calendar reminder"
                className="p-1.5 rounded-lg text-[#47605C] hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#3B524E] leading-relaxed">
              This will create a daily repeating event on your primary Google Calendar at{' '}
              <strong className="font-mono">{pendingCalendarMed.scheduledTime || '08:30 AM'}</strong> with{' '}
              <strong>10-minute</strong> and <strong>5-minute</strong> before alerts.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingCalendarMed(null)}
                className="px-4 py-2 rounded-xl bg-white/80 border border-white text-xs font-semibold text-[#334155] cursor-pointer"
              >
                Not Now
              </button>
              <button
                type="button"
                disabled={syncingCalendar}
                onClick={() => void handleConfirmCalendarSync()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4338CA] text-white text-xs font-semibold hover:bg-[#3730A3] disabled:opacity-60 cursor-pointer"
              >
                {syncingCalendar ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Adding to Calendar...
                  </>
                ) : (
                  <>
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Confirm &amp; Add Alert
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
