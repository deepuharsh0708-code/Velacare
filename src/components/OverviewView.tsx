import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  Camera,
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
  TrendAnalysisResult,
  UserProfile,
} from '../types/health';
import {
  buildHealthProgressSeries,
  buildHealthStatusPieData,
  computeMedicineProgress,
  getTodayIsoDate,
} from '../utils/healthLogic';
import { HealthProgressLineChart, HealthStatusPieChart } from './HealthCharts';

interface OverviewViewProps {
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
  contacts: CareContact[];
  trendAnalysis: TrendAnalysisResult | null;
  onNavigate: (tab: AppTab) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  profile,
  prescriptions,
  checkups,
  medicines,
  contacts,
  trendAnalysis,
  onNavigate,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);

  const todayIso = getTodayIsoDate();
  const progress = computeMedicineProgress(medicines, todayIso);
  const latestPrescription = prescriptions[0];

  const greetingName = profile.preferredName || profile.firstName || 'Friend';
  const fullName = [profile.firstName, profile.surname].filter(Boolean).join(' ');

  const profileBits = [
    profile.age ? `Age ${profile.age}` : '',
    profile.dob ? `DOB ${profile.dob}` : '',
    profile.bloodGroup ? `Blood ${profile.bloodGroup}` : '',
    profile.weight ? `Weight ${profile.weight}` : '',
    profile.height ? `Height ${profile.height}` : '',
    profile.allergies ? `Allergies: ${profile.allergies}` : 'No allergies listed',
  ].filter(Boolean);

  const pieSlices = buildHealthStatusPieData(checkups, prescriptions, trendAnalysis);
  const progressSeries = buildHealthProgressSeries(checkups, prescriptions);

  return (
    <div className="space-y-7">
      {/* Compact Frosted Glass Hero Greeting */}
      <section className="relative overflow-hidden rounded-3xl glass-panel p-6 lg:p-7">
        {!heroImgError && (
          <img
            src="/src/assets/images/aurora_glass_backdrop_1797426688262.jpg"
            alt=""
            aria-hidden="true"
            onError={() => setHeroImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none select-none"
          />
        )}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-wide uppercase text-[#0F766E]">
              Your Health Home{fullName ? ` · ${fullName}` : ''}
            </p>
            <h1
              data-testid="home-greeting"
              className="text-3xl lg:text-4xl font-bold text-[#0F2724] tracking-tight text-balance"
            >
              Hey, {greetingName}
            </h1>
            <div className="pt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#314B47]">
              {profileBits.map((bit) => (
                <span key={bit} className="tabular-nums font-medium">{bit}</span>
              ))}
            </div>
            {(profile.symptoms || profile.conditions) && (
              <div className="pt-1 text-xs sm:text-sm text-[#243E3A] space-y-0.5">
                {profile.symptoms && (
                  <p>
                    Right now feeling: <span className="font-semibold text-[#0F2724]">{profile.symptoms}</span>
                  </p>
                )}
                {profile.conditions && (
                  <p>
                    Health focus: <span className="font-semibold text-[#0F2724]">{profile.conditions}</span>
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('vcbo')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#0D9488] text-white text-sm font-semibold shadow-sm hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-4 h-4" />
              Ask VelaCare Bot
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/85 border border-white text-[#0F4C45] text-sm font-semibold hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              Medicine Explainer
            </button>
            <button
              type="button"
              onClick={() => onNavigate('preferences')}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/60 border border-white text-[#243E3A] text-sm font-medium hover:bg-white/90 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Edit Profile
            </button>
          </div>
        </div>
      </section>

      {/* Primary Above-the-Fold Charts (Pie + Graphical Progress Line) */}
      <section aria-label="Health charts and checkup trajectory" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <HealthStatusPieChart
          slices={pieSlices}
          title="Where Your Health Stands"
          subtitle="Healthy readings compared with areas needing a little care"
        />
        <HealthProgressLineChart
          points={progressSeries}
          title="How Your Health Is Moving"
          subtitle="Tracks progress from your earliest checkup up to your latest report"
        />
      </section>

      {/* Compact 4-Tile Summary Strip (Scroll Down) */}
      <section aria-label="Health summary metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('medicines')}
          className="text-left glass-card rounded-2xl p-4 hover:bg-white/85 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#334155]">Medicines</span>
            <span className="w-7 h-7 rounded-lg bg-[#EEF2FF] text-[#4338CA] flex items-center justify-center">
              <Pill className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#102421] font-mono tabular-nums">
            {progress.total}
          </p>
          <p className="mt-0.5 text-[11px] text-[#47605C] tabular-nums">
            {progress.taken} of {progress.total} taken today ({progress.adherencePercent}%)
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('scanner')}
          className="text-left glass-card rounded-2xl p-4 hover:bg-white/85 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#334155]">Saved Explanations</span>
            <span className="w-7 h-7 rounded-lg bg-[#E6F4F1] text-[#0F766E] flex items-center justify-center">
              <Activity className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#102421] font-mono tabular-nums">
            {prescriptions.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#47605C] truncate">
            {latestPrescription ? latestPrescription.conditionName : 'Upload a prescription'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('trends')}
          className="text-left glass-card rounded-2xl p-4 hover:bg-white/85 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#334155]">Checkup Reports</span>
            <span className="w-7 h-7 rounded-lg bg-[#FEF3E6] text-[#B45309] flex items-center justify-center">
              <FileSpreadsheet className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#102421] font-mono tabular-nums">
            {checkups.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#47605C]">
            {checkups.length > 0 ? 'Tap to compare reports' : 'Add PDF or photo report'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('care')}
          className="text-left glass-card rounded-2xl p-4 hover:bg-white/85 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#334155]">Care Team</span>
            <span className="w-7 h-7 rounded-lg bg-[#FDF0F1] text-[#C83E4D] flex items-center justify-center">
              <PhoneCall className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#102421] font-mono tabular-nums">
            {contacts.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#47605C]">
            {contacts.length > 0 ? 'One-tap call & SOS' : 'Save a contact number'}
          </p>
        </button>
      </section>

      {/* Latest Explained Condition + Helpful Quick Shortcuts */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 pb-3.5 border-b border-white/75">
          <div>
            <h2 className="text-lg font-semibold text-[#102421]">Latest Prescription Explained</h2>
            <p className="text-xs text-[#47605C] mt-0.5">
              {latestPrescription
                ? `${latestPrescription.recordedDate} · ${latestPrescription.title}`
                : 'Take a photo of any prescription to understand it in simple words'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:text-[#0B5A54] whitespace-nowrap cursor-pointer"
          >
            Open Medicine Explainer
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {latestPrescription ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 p-4 rounded-xl bg-white/75 border border-white">
              <p className="text-xs font-semibold text-[#0F766E]">What It Is</p>
              <h3 className="text-base font-semibold text-[#102421] mt-0.5">
                {latestPrescription.conditionName}
              </h3>
              <p className="text-sm text-[#2E4642] leading-relaxed mt-1.5">
                {latestPrescription.diagnosisSummary}
              </p>
            </div>

            <div className="lg:col-span-5 space-y-2.5">
              <p className="text-xs font-semibold text-[#102421]">Simple Steps You Can Take</p>
              <ul className="space-y-1.5 text-sm text-[#3B524E]">
                {latestPrescription.selfCareGuidance.slice(0, 3).map((step) => (
                  <li key={step} className="flex items-start gap-2">
                    <span className="text-[#0D9488] font-bold">·</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <p className="text-sm text-[#47605C]">
              Upload or photograph any prescription to read what happened, what caused it, and what to do in simple English or Hindi.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="px-4 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D625B] cursor-pointer whitespace-nowrap shrink-0"
            >
              Explain a Prescription
            </button>
          </div>
        )}

        <div className="border-t border-white/70 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('vcbo')}
            className="p-3.5 rounded-xl bg-white/70 border border-white hover:bg-white text-left transition-colors cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#0F766E]">Chat with VelaCare Bot</p>
            <p className="text-xs text-[#47605C] mt-0.5">Ask anything using your reports</p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('trends')}
            className="p-3.5 rounded-xl bg-white/70 border border-white hover:bg-white text-left transition-colors cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#B45309]">Checkup Trends &amp; PDF</p>
            <p className="text-xs text-[#47605C] mt-0.5">Upload PDF/photos &amp; download report</p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('care')}
            className="p-3.5 rounded-xl bg-white/70 border border-white hover:bg-white text-left transition-colors cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#B91C1C]">Care Team &amp; SOS</p>
            <p className="text-xs text-[#47605C] mt-0.5">One-tap dialer &amp; emergency SMS</p>
          </button>
        </div>
      </section>
    </div>
  );
};
