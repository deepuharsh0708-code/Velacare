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

  const greetingName = profile.preferredName || profile.firstName || 'Friend';
  const fullName = [profile.firstName, profile.surname].filter(Boolean).join(' ');

  const profileBits = [
    profile.age ? `Age ${profile.age}` : '',
    profile.dob ? `DOB ${profile.dob}` : '',
    profile.bloodGroup ? `Blood ${profile.bloodGroup}` : '',
    profile.weight ? `Weight ${profile.weight}` : '',
    profile.height ? `Height ${profile.height}` : '',
    profile.allergies ? `Allergies: ${profile.allergies}` : 'No allergies recorded',
  ].filter(Boolean);

  return (
    <div className="space-y-8">
      {/* Personal Greeting Hero Banner */}
      <section className="bg-[#0F4C45] text-white rounded-2xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide uppercase text-[#A7E3D9]">
            Personal Health ID{fullName ? ` · ${fullName}` : ''}
          </p>
          <h1
            data-testid="home-greeting"
            className="text-3xl lg:text-4xl font-semibold text-white tracking-tight text-balance"
          >
            Hey, {greetingName}
          </h1>
          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#D6EEEA]">
            {profileBits.map((bit) => (
              <span key={bit} className="tabular-nums">{bit}</span>
            ))}
          </div>
          {(profile.symptoms || profile.conditions) && (
            <div className="pt-1 text-sm text-[#D6EEEA] space-y-0.5">
              {profile.symptoms && (
                <p>
                  Current symptoms: <span className="text-white font-medium">{profile.symptoms}</span>
                </p>
              )}
              {profile.conditions && (
                <p>
                  Ongoing focus: <span className="text-white font-medium">{profile.conditions}</span>
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0F4C45] text-sm font-semibold hover:bg-[#ECFDF5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Camera className="w-4 h-4" />
            Scan Prescription
          </button>
          <button
            type="button"
            onClick={() => onNavigate('preferences')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 text-white text-sm font-medium hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Edit Preferences
          </button>
        </div>
      </section>

      {/* 4-Column Multi-Accent Health Summary Strip */}
      <section aria-label="Health summary metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('medicines')}
          className="text-left bg-white border border-[#DCE5E2] border-t-2 border-t-[#3B5BDB] rounded-xl p-5 hover:border-[#3B5BDB]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[#334155]">Total Medicines</span>
            <span className="w-8 h-8 rounded-lg bg-[#EEF2FF] text-[#3B5BDB] flex items-center justify-center">
              <Pill className="w-4 h-4" />
            </span>
          </div>
          <p className="text-3xl font-semibold text-[#132320] font-mono tabular-nums">
            {progress.total}
          </p>
          <p className="mt-1 text-xs text-[#4E615D] tabular-nums">
            {progress.taken} of {progress.total} taken today ({progress.adherencePercent}%)
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('scanner')}
          className="text-left bg-white border border-[#DCE5E2] border-t-2 border-t-[#0F766E] rounded-xl p-5 hover:border-[#0F766E]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[#334155]">Saved Diagnoses</span>
            <span className="w-8 h-8 rounded-lg bg-[#E6F4F1] text-[#0F766E] flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </span>
          </div>
          <p className="text-3xl font-semibold text-[#132320] font-mono tabular-nums">
            {prescriptions.length}
          </p>
          <p className="mt-1 text-xs text-[#4E615D] truncate">
            {latestPrescription ? latestPrescription.conditionName : 'No prescriptions analyzed yet'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('trends')}
          className="text-left bg-white border border-[#DCE5E2] border-t-2 border-t-[#C26D18] rounded-xl p-5 hover:border-[#C26D18]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[#334155]">Checkup Reports</span>
            <span className="w-8 h-8 rounded-lg bg-[#FEF3E6] text-[#C26D18] flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </span>
          </div>
          <p className="text-3xl font-semibold text-[#132320] font-mono tabular-nums">
            {checkups.length}
          </p>
          <p className="mt-1 text-xs text-[#4E615D]">
            {checkups.length > 0 ? 'Ready for longitudinal analysis' : 'Add checkup history to compare'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('care')}
          className="text-left bg-white border border-[#DCE5E2] border-t-2 border-t-[#C83E4D] rounded-xl p-5 hover:border-[#C83E4D]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[#334155]">Care Team</span>
            <span className="w-8 h-8 rounded-lg bg-[#FDF0F1] text-[#C83E4D] flex items-center justify-center">
              <PhoneCall className="w-4 h-4" />
            </span>
          </div>
          <p className="text-3xl font-semibold text-[#132320] font-mono tabular-nums">
            {contacts.length}
          </p>
          <p className="mt-1 text-xs text-[#4E615D]">
            {contacts.length > 0 ? 'Direct dial & SOS ready' : 'Add an emergency contact'}
          </p>
        </button>
      </section>

      {/* Main 2-Column Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Today's Medicines Quick Checklist */}
        <section className="lg:col-span-6 bg-white border border-[#DCE5E2] rounded-2xl p-6">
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
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B5BDB] hover:text-[#2F4AC4] whitespace-nowrap cursor-pointer"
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
                className="px-4 py-2 rounded-lg bg-[#3B5BDB] text-white text-sm font-medium hover:bg-[#2F4AC4] cursor-pointer"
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
                          : 'bg-[#F8FAFC] text-[#334155] border border-[#CBD5E1] hover:bg-[#EEF2FF] hover:border-[#C7D2FE]'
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
        <section className="lg:col-span-6 bg-white border border-[#DCE5E2] rounded-2xl p-6 space-y-6">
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
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:text-[#115E59] whitespace-nowrap cursor-pointer"
            >
              Open Scanner
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {latestPrescription ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F1F9F7] border border-[#CBE7E1]">
                <p className="text-xs font-semibold text-[#0F766E]">Identified Condition</p>
                <h3 className="text-base font-semibold text-[#132320] mt-0.5">
                  {latestPrescription.conditionName}
                </h3>
                <p className="text-sm text-[#334155] leading-relaxed mt-1.5">
                  {latestPrescription.diagnosisSummary}
                </p>
              </div>

              {latestPrescription.selfCareGuidance.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#132320] mb-2">
                    Key Steps From Your Side
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#4E615D]">
                    {latestPrescription.selfCareGuidance.slice(0, 3).map((step) => (
                      <li key={step} className="flex items-start gap-2">
                        <span className="text-[#15803D] font-bold">·</span>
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
              className="p-3.5 rounded-xl border border-[#F2DEC5] bg-[#FEF9F3] hover:border-[#C26D18] text-left transition-colors cursor-pointer"
            >
              <p className="text-sm font-semibold text-[#9A4E0B]">Checkup Trends &amp; PDF</p>
              <p className="text-xs text-[#6B5A48] mt-0.5">Compare past reports &amp; export PDF</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('care')}
              className="p-3.5 rounded-xl border border-[#F6CDD1] bg-[#FDF5F6] hover:border-[#C83E4D] text-left transition-colors cursor-pointer"
            >
              <p className="text-sm font-semibold text-[#A9313F]">Care Team &amp; SOS</p>
              <p className="text-xs text-[#6E494D] mt-0.5">Direct call dialer &amp; emergency alert</p>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
