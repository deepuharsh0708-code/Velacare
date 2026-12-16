import React from 'react';
import {
  Activity,
  ArrowRight,
  Camera,
  Check,
  FileSpreadsheet,
  PhoneCall,
  Pill,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AppTab,
  CareContact,
  CheckupReport,
  MedicineItem,
  PrescriptionRecord,
  UserProfile,
} from '../types/health';
import {
  computeMedicineProgress,
  getTodayIsoDate,
  isMedicineTakenForDate,
  sortMedicinesChronologically,
} from '../utils/healthLogic';

interface OverviewViewProps {
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
  contacts: CareContact[];
  onNavigate: (tab: AppTab) => void;
  onToggleMedicine: (medicineId: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  profile,
  prescriptions,
  checkups,
  medicines,
  contacts,
  onNavigate,
  onToggleMedicine,
}) => {
  const todayIso = getTodayIsoDate();
  const progress = computeMedicineProgress(medicines, todayIso);
  const sortedMedicines = sortMedicinesChronologically(medicines);
  const latestPrescription = prescriptions[0];

  const profileBits = [
    profile.age ? `Age ${profile.age}` : '',
    profile.bloodGroup ? `Blood ${profile.bloodGroup}` : '',
    profile.allergies ? `Allergies: ${profile.allergies}` : 'No allergies recorded',
  ].filter(Boolean);

  return (
    <div className="space-y-8">
      {/* Personal Greeting Header */}
      <section className="bg-white border border-[#E2E8E5] rounded-2xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div>
          <p className="text-sm font-medium text-[#0F766E] mb-1">
            Personal Health Overview
          </p>
          <h1
            data-testid="home-greeting"
            className="text-3xl lg:text-4xl font-semibold text-[#132320] tracking-tight text-balance"
          >
            Hey, {profile.preferredName || 'Friend'}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#4E615D]">
            {profileBits.map((bit) => (
              <span key={bit}>{bit}</span>
            ))}
          </div>
          {profile.conditions && (
            <p className="mt-2 text-sm text-[#4E615D]">
              Ongoing focus: <span className="text-[#132320] font-medium">{profile.conditions}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Camera className="w-4 h-4" />
            Scan Prescription
          </button>
          <button
            type="button"
            onClick={() => onNavigate('preferences')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-[#CBD5E1] text-[#132320] text-sm font-medium hover:bg-[#F1F5F4] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Edit Preferences
          </button>
        </div>
      </section>

      {/* 4-Column Health Summary Strip */}
      <section aria-label="Health summary metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8E5] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4E615D] mb-2">
            <span>Total Medicines</span>
            <Pill className="w-4 h-4 text-[#0F766E]" />
          </div>
          <p className="text-3xl font-semibold text-[#132320] font-mono tabular-nums">
            {progress.total}
          </p>
          <p className="mt-1 text-xs text-[#4E615D] tabular-nums">
            {progress.taken} of {progress.total} taken today ({progress.adherencePercent}%)
          </p>
        </div>

        <div className="bg-white border border-[#E2E8E5] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4E615D] mb-2">
            <span>Saved Diagnoses</span>
            <Activity className="w-4 h-4 text-[#0F766E]" />
          </div>
          <p className="text-3xl font-semibold text-[#132320] font-mono tabular-nums">
            {prescriptions.length}
          </p>
          <p className="mt-1 text-xs text-[#4E615D] truncate">
            {latestPrescription ? latestPrescription.conditionName : 'No prescriptions analyzed yet'}
          </p>
        </div>

        <div className="bg-white border border-[#E2E8E5] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4E615D] mb-2">
            <span>Checkup Reports</span>
            <FileSpreadsheet className="w-4 h-4 text-[#0F766E]" />
          </div>
          <p className="text-3xl font-semibold text-[#132320] font-mono tabular-nums">
            {checkups.length}
          </p>
          <p className="mt-1 text-xs text-[#4E615D]">
            {checkups.length > 0 ? 'Ready for longitudinal analysis' : 'Add checkup history to compare'}
          </p>
        </div>

        <div className="bg-white border border-[#E2E8E5] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4E615D] mb-2">
            <span>Care Team</span>
            <PhoneCall className="w-4 h-4 text-[#0F766E]" />
          </div>
          <p className="text-3xl font-semibold text-[#132320] font-mono tabular-nums">
            {contacts.length}
          </p>
          <p className="mt-1 text-xs text-[#4E615D]">
            {contacts.length > 0 ? 'Direct dial & SOS ready' : 'Add an emergency contact'}
          </p>
        </div>
      </section>

      {/* Main 2-Column Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Today's Medicines Quick Checklist */}
        <section className="lg:col-span-6 bg-white border border-[#E2E8E5] rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2E8E5]">
            <div>
              <h2 className="text-lg font-semibold text-[#132320]">Today&apos;s Medicine Checklist</h2>
              <p className="text-xs text-[#4E615D] mt-0.5 tabular-nums">
                {progress.remaining === 0 && progress.total > 0
                  ? 'All doses completed for today'
                  : `${progress.remaining} dose${progress.remaining === 1 ? '' : 's'} remaining today`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('medicines')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap cursor-pointer"
            >
              Full Schedule
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {sortedMedicines.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#4E615D] mb-4">No medicines added to your daily schedule yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('medicines')}
                className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
              >
                Add First Medicine
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E8E5]">
              {sortedMedicines.slice(0, 5).map((med) => {
                const taken = isMedicineTakenForDate(med, todayIso);
                return (
                  <li key={med.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className={`text-sm font-medium truncate ${taken ? 'line-through text-[#64748B]' : 'text-[#132320]'}`}>
                        {med.name}
                      </p>
                      <p className="text-xs text-[#4E615D] mt-0.5 tabular-nums">
                        {med.dosageQuantity} · {med.timingSlot} ({med.scheduledTime || 'Flexible'}) · {med.mealInstruction || 'Anytime'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleMedicine(med.id)}
                      aria-label={taken ? `Mark ${med.name} as not taken` : `Mark ${med.name} as taken`}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        taken
                          ? 'bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]'
                          : 'bg-[#F8FAFC] text-[#334155] border border-[#CBD5E1] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {taken ? 'Taken' : 'Mark Taken'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Latest Diagnosis & Quick Navigation */}
        <section className="lg:col-span-6 bg-white border border-[#E2E8E5] rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2E8E5]">
            <div>
              <h2 className="text-lg font-semibold text-[#132320]">Latest Prescription Summary</h2>
              <p className="text-xs text-[#4E615D] mt-0.5">
                {latestPrescription
                  ? `${latestPrescription.recordedDate} · ${latestPrescription.title}`
                  : 'Scan a prescription to decode diagnosis and self-care'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap cursor-pointer"
            >
              Open Scanner
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {latestPrescription ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-[#0F766E]">Identified Condition</p>
                <h3 className="text-base font-semibold text-[#132320] mt-0.5">
                  {latestPrescription.conditionName}
                </h3>
                <p className="text-sm text-[#4E615D] leading-relaxed mt-1.5">
                  {latestPrescription.diagnosisSummary}
                </p>
              </div>

              {latestPrescription.selfCareGuidance.length > 0 && (
                <div className="border-t border-[#E2E8E5] pt-4">
                  <p className="text-xs font-semibold text-[#132320] mb-2">
                    Key Steps From Your Side
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#4E615D]">
                    {latestPrescription.selfCareGuidance.slice(0, 3).map((step) => (
                      <li key={step} className="flex items-start gap-2">
                        <span className="text-[#0F766E] font-bold">·</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="py-6 text-center">
              <p className="text-sm text-[#4E615D] mb-4">
                Upload or photograph any prescription to get a clear diagnosis, possible causes, and step-by-step care guidance.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
              >
                Analyze First Prescription
              </button>
            </div>
          )}

          <div className="border-t border-[#E2E8E5] pt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('trends')}
              className="p-3.5 rounded-xl border border-[#E2E8E5] hover:border-[#0F766E]/40 hover:bg-[#F7F9F8] text-left transition-colors cursor-pointer"
            >
              <p className="text-sm font-semibold text-[#132320]">Checkup Trends &amp; PDF</p>
              <p className="text-xs text-[#4E615D] mt-0.5">Compare past reports &amp; export PDF</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('care')}
              className="p-3.5 rounded-xl border border-[#E2E8E5] hover:border-[#B91C1C]/40 hover:bg-[#FEF2F2]/40 text-left transition-colors cursor-pointer"
            >
              <p className="text-sm font-semibold text-[#132320]">Care Team &amp; SOS</p>
              <p className="text-xs text-[#4E615D] mt-0.5">Direct call dialer &amp; emergency alert</p>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
