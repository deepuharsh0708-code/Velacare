import React, { useState } from 'react';
import { Check, Clock, Plus, Trash2 } from 'lucide-react';
import type { MedicineItem, TimingSlot } from '../types/health';
import {
  computeMedicineProgress,
  getTodayIsoDate,
  groupMedicinesBySlot,
  isMedicineTakenForDate,
  makeSafeId,
} from '../utils/healthLogic';
import { VALID_TIMING_SLOTS } from '../utils/validation';

interface MedicinesViewProps {
  uid: string;
  medicines: MedicineItem[];
  onAddMedicine: (item: MedicineItem) => Promise<void>;
  onToggleTaken: (medicineId: string) => Promise<void>;
  onDeleteMedicine: (medicineId: string) => Promise<void>;
}

export const MedicinesView: React.FC<MedicinesViewProps> = ({
  uid,
  medicines,
  onAddMedicine,
  onToggleTaken,
  onDeleteMedicine,
}) => {
  const [slotFilter, setSlotFilter] = useState<'All' | TimingSlot>('All');
  const [name, setName] = useState('');
  const [dosageQuantity, setDosageQuantity] = useState('');
  const [timingSlot, setTimingSlot] = useState<TimingSlot>('Morning');
  const [scheduledTime, setScheduledTime] = useState('08:30 AM');
  const [mealInstruction, setMealInstruction] = useState('After breakfast');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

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
    if (!name.trim() || !dosageQuantity.trim()) {
      setFormError('Please enter both medicine name and dosage quantity.');
      return;
    }
    try {
      await onAddMedicine({
        id: makeSafeId('med'),
        ownerId: uid,
        name: name.trim(),
        dosageQuantity: dosageQuantity.trim(),
        timingSlot,
        scheduledTime: scheduledTime.trim(),
        mealInstruction: mealInstruction.trim(),
        notes: notes.trim(),
        takenToday: false,
        lastTakenDate: '',
      });
      setName('');
      setDosageQuantity('');
      setNotes('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add medicine.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Daily Progress Header */}
      <section className="bg-white border border-[#E2E8E5] rounded-2xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold text-[#132320]">Daily Medicine Schedule</h1>
          <p className="text-sm text-[#4E615D] mt-1">
            Written timings, exact quantities, meal instructions, and a tick marker to track what you have taken today.
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0">
          <div className="text-right">
            <p className="text-xs font-medium text-[#4E615D]">Today&apos;s Adherence</p>
            <p data-testid="medicine-progress-text" className="text-2xl font-semibold text-[#132320] font-mono tabular-nums">
              {progress.taken} / {progress.total} taken
            </p>
          </div>
          <div className="w-28 h-2.5 rounded-full bg-[#E2E8E5] overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-[#0F766E] transition-all duration-200"
              style={{ width: `${progress.adherencePercent}%` }}
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Schedule List */}
        <section className="lg:col-span-8 bg-white border border-[#E2E8E5] rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E2E8E5]">
            <h2 className="text-base font-semibold text-[#132320]">
              Scheduled Medicines ({filteredMedicines.length})
            </h2>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F7F9F8] border border-[#E2E8E5] rounded-lg">
              {(['All', ...VALID_TIMING_SLOTS] as const).map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setSlotFilter(slot)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    slotFilter === slot
                      ? 'bg-white text-[#132320] shadow-xs border border-[#E2E8E5]'
                      : 'text-[#4E615D] hover:text-[#132320]'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {grouped.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-[#4E615D]">
                No medicines scheduled{slotFilter !== 'All' ? ` for ${slotFilter}` : ''}. Use the form to add a medicine.
              </p>
            </div>
          ) : (
            <div className="space-y-6 mt-5">
              {grouped.map((group) => (
                <div key={group.slot}>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E] pb-2 border-b border-[#E2E8E5]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{group.slot}</span>
                  </div>

                  <ul className="divide-y divide-[#E2E8E5]">
                    {group.items.map((med) => {
                      const taken = isMedicineTakenForDate(med, todayIso);
                      return (
                        <li key={med.id} className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`text-base font-semibold ${taken ? 'line-through text-[#64748B]' : 'text-[#132320]'}`}>
                                {med.name}
                              </span>
                              <span className="text-xs font-mono text-[#0F766E] tabular-nums">
                                {med.dosageQuantity}
                              </span>
                            </div>
                            <p className="text-xs text-[#4E615D] tabular-nums">
                              When: {med.scheduledTime || med.timingSlot} · {med.mealInstruction || 'Anytime'}
                            </p>
                            {med.notes && (
                              <p className="text-xs text-[#64748B]">{med.notes}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleTaken(med.id)}
                              aria-pressed={taken}
                              aria-label={taken ? `Mark ${med.name} as not taken` : `Mark ${med.name} as taken`}
                              className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                                taken
                                  ? 'bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]'
                                  : 'bg-white text-[#132320] border border-[#CBD5E1] hover:bg-[#F7F9F8]'
                              }`}
                            >
                              <Check className="w-4 h-4" />
                              {taken ? 'Taken Today' : 'Tick Taken'}
                            </button>

                            <button
                              type="button"
                              onClick={() => onDeleteMedicine(med.id)}
                              aria-label={`Delete ${med.name}`}
                              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Add Medicine Form */}
        <section className="lg:col-span-4 bg-white border border-[#E2E8E5] rounded-2xl p-6">
          <h2 className="text-base font-semibold text-[#132320] pb-4 border-b border-[#E2E8E5]">
            Add Medicine
          </h2>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="med-name" className="block text-xs font-medium text-[#4E615D] mb-1">
                Medicine Name
              </label>
              <input
                id="med-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                placeholder="e.g., Azithromycin"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <div>
              <label htmlFor="med-quantity" className="block text-xs font-medium text-[#4E615D] mb-1">
                Quantity &amp; Dosage
              </label>
              <input
                id="med-quantity"
                type="text"
                value={dosageQuantity}
                onChange={(e) => setDosageQuantity(e.target.value)}
                maxLength={80}
                placeholder="e.g., 1 tablet (500 mg)"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="med-slot" className="block text-xs font-medium text-[#4E615D] mb-1">
                  Time of Day
                </label>
                <select
                  id="med-slot"
                  value={timingSlot}
                  onChange={(e) => setTimingSlot(e.target.value as TimingSlot)}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] bg-white"
                >
                  {VALID_TIMING_SLOTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="med-time" className="block text-xs font-medium text-[#4E615D] mb-1">
                  Exact Time
                </label>
                <input
                  id="med-time"
                  type="text"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  maxLength={20}
                  placeholder="08:30 AM"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="med-meal" className="block text-xs font-medium text-[#4E615D] mb-1">
                Meal Instruction
              </label>
              <input
                id="med-meal"
                type="text"
                value={mealInstruction}
                onChange={(e) => setMealInstruction(e.target.value)}
                maxLength={80}
                placeholder="e.g., After breakfast"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <div>
              <label htmlFor="med-notes" className="block text-xs font-medium text-[#4E615D] mb-1">
                Written Notes (Optional)
              </label>
              <textarea
                id="med-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={300}
                placeholder="e.g., Complete full 5-day course"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[#B91C1C]">{formError}</p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add to Schedule
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
