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
import { SITE_STRINGS, type AppLanguage } from '../utils/i18n';
import { VALID_TIMING_SLOTS } from '../utils/validation';

interface MedicinesViewProps {
  uid: string;
  appLanguage: AppLanguage;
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
    bg: 'bg-[#78350F]/45',
    text: 'text-[#FCD34D]',
    border: 'border-[#FBBF24]/35',
    icon: Sunrise,
  },
  Afternoon: {
    bg: 'bg-[#0F766E]/45',
    text: 'text-[#5EEAD4]',
    border: 'border-[#2DD4BF]/35',
    icon: Sun,
  },
  Evening: {
    bg: 'bg-[#312E81]/50',
    text: 'text-[#A5B4FC]',
    border: 'border-[#818CF8]/35',
    icon: Sunset,
  },
  Night: {
    bg: 'bg-[#1E293B]/65',
    text: 'text-[#CBD5E1]',
    border: 'border-white/20',
    icon: Moon,
  },
};

export const MedicinesView: React.FC<MedicinesViewProps> = ({
  uid,
  appLanguage,
  medicines,
  isGoogleUser,
  calendarConnected,
  onConnectCalendar,
  onAddMedicine,
  onSyncMedicineToCalendar,
  onToggleTaken,
  onDeleteMedicine,
}) => {
  const [bannerImgFailed, setBannerImgFailed] = useState(false);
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

  const t = SITE_STRINGS[appLanguage].medicines;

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
    <div className="space-y-6">
      {/* Daily Progress Header with Apothecary Dark-Glass Artwork */}
      <section className="relative overflow-hidden glass-card-indigo rounded-3xl p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        {!bannerImgFailed && (
          <img
            src="/src/assets/images/medicines_evening_slate_1797429798988.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBannerImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none select-none"
          />
        )}
        <div className="relative z-10">
          <p className="text-xs font-semibold text-[#A5B4FC] mb-1">{t.eyebrow}</p>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#F0FDFA]">{t.title}</h1>
          <p className="text-sm text-[#E0E7FF] mt-1 max-w-2xl">{t.subtitle}</p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-4 shrink-0">
          {isGoogleUser && (
            <button
              type="button"
              onClick={() => void onConnectCalendar().catch((err) => setCalendarError(err instanceof Error ? err.message : 'Unable to connect Google Calendar.'))}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                calendarConnected
                  ? 'bg-[#064E3B]/75 border-[#34D399]/40 text-[#A7F3D0]'
                  : 'bg-white/12 border-white/20 text-[#F0FDFA] hover:bg-white/20'
              }`}
            >
              <CalendarCheck2 className="w-4 h-4" />
              {calendarConnected ? t.calConnected : t.connectCal}
            </button>
          )}

          <div className="flex items-center gap-5 bg-[#071821]/80 border border-white/15 rounded-2xl px-4 py-3">
            <div>
              <p className="text-[11px] font-medium text-[#A5B4FC]">{t.todaysProgress}</p>
              <p data-testid="medicine-progress-text" className="text-xl font-bold text-[#F0FDFA] font-mono tabular-nums">
                {progress.taken} / {progress.total} {t.takenSuffix}
              </p>
            </div>
            <div className="w-24 h-2.5 rounded-full bg-white/15 overflow-hidden" aria-hidden="true">
              <div
                className="h-full bg-[#2DD4BF] transition-all duration-200"
                style={{ width: `${progress.adherencePercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {calendarNotice && (
        <div role="status" className="p-3.5 rounded-2xl bg-[#064E3B]/75 border border-[#34D399]/35 text-xs text-[#A7F3D0] flex items-center gap-2">
          <CalendarCheck2 className="w-4 h-4 shrink-0" />
          <span>{calendarNotice}</span>
        </div>
      )}

      {calendarError && (
        <div role="alert" className="p-3.5 rounded-2xl bg-[#4C0519]/80 border border-[#FB7185]/35 text-xs text-[#FECDD3]">
          {calendarError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Schedule List */}
        <section className="lg:col-span-8 glass-panel rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/10">
            <h2 className="text-base font-semibold text-[#F0FDFA]">
              {t.listTitle} ({filteredMedicines.length})
            </h2>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-white/8 border border-white/15 rounded-xl">
              {(['All', ...VALID_TIMING_SLOTS] as const).map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setSlotFilter(slot)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    slotFilter === slot
                      ? 'bg-[#4F46E5] text-white'
                      : 'text-[#CBE7E3] hover:text-white'
                  }`}
                >
                  {slot === 'All' ? t.allSlot : t.slots[slot]}
                </button>
              ))}
            </div>
          </div>

          {grouped.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-[#9CD3CB]">
                {t.noMedsPrefix}{slotFilter !== 'All' ? ` (${t.slots[slotFilter]})` : ''}.
              </p>
            </div>
          ) : (
            <div className="space-y-6 mt-5">
              {grouped.map((group) => {
                const style = SLOT_STYLE[group.slot];
                const SlotIcon = style.icon;
                return (
                  <div key={group.slot}>
                    <div className="flex items-center gap-2.5 pb-2 border-b border-white/10">
                      <span className={`w-6 h-6 rounded-md border flex items-center justify-center ${style.bg} ${style.text} ${style.border}`}>
                        <SlotIcon className="w-3.5 h-3.5" />
                      </span>
                      <span className={`text-xs font-semibold ${style.text}`}>{t.slots[group.slot]}</span>
                    </div>

                    <ul className="divide-y divide-white/10 mt-2">
                      {group.items.map((med) => {
                        const taken = isMedicineTakenForDate(med, todayIso);
                        return (
                          <li key={med.id} className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`text-base font-semibold ${taken ? 'line-through text-[#64748B]' : 'text-[#F0FDFA]'}`}>
                                  {med.name}
                                </span>
                                <span className="text-xs font-mono text-[#A5B4FC] font-medium tabular-nums">
                                  {med.dosageQuantity}
                                </span>
                              </div>
                              <p className="text-xs text-[#CBE7E3] tabular-nums">
                                {t.timeLabel} {med.scheduledTime || med.timingSlot} · {med.mealInstruction || t.anytime}
                              </p>
                              {med.notes && (
                                <p className="text-xs text-[#9CD3CB]">{med.notes}</p>
                              )}
                              {med.calendarEventId && (
                                <p className="text-[11px] font-medium text-[#34D399] inline-flex items-center gap-1 pt-0.5">
                                  <BellRing className="w-3 h-3" />
                                  {t.calAlertActive}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {isGoogleUser && !med.calendarEventId && (
                                <button
                                  type="button"
                                  onClick={() => setPendingCalendarMed(med)}
                                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-medium text-[#A5B4FC] hover:bg-white/15 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                >
                                  <CalendarPlus className="w-3.5 h-3.5" />
                                  {t.calAlertBtn}
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => onToggleTaken(med.id)}
                                aria-pressed={taken}
                                aria-label={taken ? `Mark ${med.name} as not taken` : `Mark ${med.name} as taken`}
                                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                                  taken
                                    ? 'bg-[#064E3B]/80 text-[#A7F3D0] border-[#34D399]/40'
                                    : 'bg-white/10 text-[#F0FDFA] border-white/20 hover:bg-white/20'
                                }`}
                              >
                                <Check className="w-4 h-4" />
                                {taken ? t.takenTodayBtn : t.tickTakenBtn}
                              </button>

                              <button
                                type="button"
                                onClick={() => onDeleteMedicine(med.id)}
                                aria-label={`Delete ${med.name}`}
                                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#9CD3CB] hover:text-[#FDA4AF] hover:bg-white/10 transition-colors cursor-pointer"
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
          <h2 className="text-base font-semibold text-[#F0FDFA] pb-4 border-b border-white/10">
            {t.addTitle}
          </h2>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="med-name" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.medNameLabel}
              </label>
              <input
                id="med-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                placeholder="e.g., Vitamin D3"
                className="glass-input w-full px-3.5 py-2 rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="med-quantity" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.quantityLabel}
              </label>
              <input
                id="med-quantity"
                type="text"
                value={dosageQuantity}
                onChange={(e) => setDosageQuantity(e.target.value)}
                maxLength={80}
                placeholder="e.g., 1 tablet (500 mg)"
                className="glass-input w-full px-3.5 py-2 rounded-xl text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="med-slot" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                  {t.partOfDayLabel}
                </label>
                <select
                  id="med-slot"
                  value={timingSlot}
                  onChange={(e) => setTimingSlot(e.target.value as TimingSlot)}
                  className="glass-input w-full px-3 py-2 rounded-xl text-sm"
                >
                  {VALID_TIMING_SLOTS.map((s) => (
                    <option key={s} value={s}>{t.slots[s]}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="med-time" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                  {t.exactTimeLabel}
                </label>
                <input
                  id="med-time"
                  type="time"
                  value={time24}
                  onChange={(e) => setTime24(e.target.value)}
                  className="glass-input [color-scheme:dark] w-full px-3 py-2 rounded-xl text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="med-meal" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.foodRuleLabel}
              </label>
              <input
                id="med-meal"
                type="text"
                value={mealInstruction}
                onChange={(e) => setMealInstruction(e.target.value)}
                maxLength={80}
                placeholder="e.g., After breakfast"
                className="glass-input w-full px-3.5 py-2 rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="med-notes" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.noteLabel}
              </label>
              <textarea
                id="med-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={300}
                placeholder="e.g., Finish all 5 days"
                className="glass-input w-full px-3.5 py-2 rounded-xl text-sm"
              />
            </div>

            {formError && <p role="alert" className="text-xs text-[#FDA4AF]">{formError}</p>}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t.saveMedBtn}
            </button>

            {isGoogleUser && <p className="text-[11px] text-[#9CD3CB]">{t.calPromptNote}</p>}
          </form>
        </section>
      </div>

      {/* Explicit Confirmation Modal Before Creating Google Calendar Event */}
      {pendingCalendarMed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gcal-confirm-title"
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="glass-panel rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#A5B4FC]">{t.calModalEyebrow}</p>
                <h3 id="gcal-confirm-title" className="text-lg font-bold text-[#F0FDFA] mt-0.5">
                  {t.calModalTitlePrefix} {pendingCalendarMed.name}?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingCalendarMed(null)}
                aria-label="Cancel calendar reminder"
                className="p-1.5 rounded-lg text-[#CBE7E3] hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#CBE7E3] leading-relaxed">
              {t.calModalDescBefore}{' '}
              <strong className="font-mono text-[#F0FDFA]">{pendingCalendarMed.scheduledTime || '08:30 AM'}</strong>{' '}
              {t.calModalDescAfter}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingCalendarMed(null)}
                className="px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-[#F0FDFA] cursor-pointer"
              >
                {t.notNow}
              </button>
              <button
                type="button"
                disabled={syncingCalendar}
                onClick={() => void handleConfirmCalendarSync()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold hover:bg-[#6366F1] disabled:opacity-60 cursor-pointer"
              >
                {syncingCalendar ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {t.addingToCal}
                  </>
                ) : (
                  <>
                    <CalendarPlus className="w-3.5 h-3.5" />
                    {t.confirmAddAlert}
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
