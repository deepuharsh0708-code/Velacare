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
import { SITE_STRINGS, type AppLanguage } from '../utils/i18n';
import { HealthProgressLineChart, HealthStatusPieChart } from './HealthCharts';

interface OverviewViewProps {
  appLanguage: AppLanguage;
  profile: UserProfile;
  prescriptions: PrescriptionRecord[];
  checkups: CheckupReport[];
  medicines: MedicineItem[];
  contacts: CareContact[];
  trendAnalysis: TrendAnalysisResult | null;
  onNavigate: (tab: AppTab) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  appLanguage,
  profile,
  prescriptions,
  checkups,
  medicines,
  contacts,
  trendAnalysis,
  onNavigate,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);

  const t = SITE_STRINGS[appLanguage].home;
  const todayIso = getTodayIsoDate();
  const progress = computeMedicineProgress(medicines, todayIso);
  const latestPrescription = prescriptions[0];

  const greetingName = profile.preferredName || profile.firstName || (appLanguage === 'hi' ? 'दोस्त' : 'Friend');
  const fullName = [profile.firstName, profile.surname].filter(Boolean).join(' ');

  const profileBits = [
    profile.age ? `${t.ageLabel} ${profile.age}` : '',
    profile.dob ? `${t.dobLabel} ${profile.dob}` : '',
    profile.bloodGroup ? `${t.bloodLabel} ${profile.bloodGroup}` : '',
    profile.weight ? `${t.weightLabel} ${profile.weight}` : '',
    profile.height ? `${t.heightLabel} ${profile.height}` : '',
    profile.allergies ? `${t.allergiesPrefix} ${profile.allergies}` : t.noAllergies,
  ].filter(Boolean);

  const pieSlices = buildHealthStatusPieData(checkups, prescriptions, trendAnalysis);
  const progressSeries = buildHealthProgressSeries(checkups, prescriptions);

  return (
    <div className="space-y-6">
      {/* Compact Aurora Dark-Glass Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl glass-panel-teal p-6 lg:p-7">
        {!heroImgError && (
          <img
            src="/src/assets/images/sanctuary_aurora_waves_1797429797608.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
          />
        )}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-wide uppercase text-[#5EEAD4]">
              {t.eyebrow}{fullName ? ` · ${fullName}` : ''}
            </p>
            <h1
              data-testid="home-greeting"
              className="text-3xl lg:text-4xl font-bold text-[#F0FDFA] tracking-tight text-balance"
            >
              {t.hey}, {greetingName}
            </h1>
            <div className="pt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#CBE7E3]">
              {profileBits.map((bit) => (
                <span key={bit} className="tabular-nums font-medium">{bit}</span>
              ))}
            </div>
            {(profile.symptoms || profile.conditions) && (
              <div className="pt-1 text-xs sm:text-sm text-[#CBE7E3] space-y-0.5">
                {profile.symptoms && (
                  <p>
                    {t.feelingPrefix} <span className="font-semibold text-[#F0FDFA]">{profile.symptoms}</span>
                  </p>
                )}
                {profile.conditions && (
                  <p>
                    {t.focusPrefix} <span className="font-semibold text-[#F0FDFA]">{profile.conditions}</span>
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('vcbo')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white text-sm font-semibold shadow-sm hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-4 h-4" />
              {t.askVcBot}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 border border-white/20 text-[#F0FDFA] text-sm font-semibold hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4 text-[#5EEAD4]" />
              {t.medicineExplainer}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('preferences')}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/15 text-[#CBE7E3] text-sm font-medium hover:bg-white/16 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4" />
              {t.editProfile}
            </button>
          </div>
        </div>
      </section>

      {/* Primary Above-the-Fold Charts (Pie + Graphical Progress Line) */}
      <section aria-label="Health charts and checkup trajectory" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <HealthStatusPieChart
          slices={pieSlices}
          title={t.pieTitle}
          subtitle={t.pieSubtitle}
          appLanguage={appLanguage}
        />
        <HealthProgressLineChart
          points={progressSeries}
          title={t.lineTitle}
          subtitle={t.lineSubtitle}
          appLanguage={appLanguage}
        />
      </section>

      {/* Compact Color-Tinted 4-Tile Summary Strip */}
      <section aria-label="Health summary metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('medicines')}
          className="text-left glass-card-indigo rounded-2xl p-4 hover:brightness-110 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#C7D2FE]">{t.medicinesTile}</span>
            <span className="w-7 h-7 rounded-lg bg-[#4F46E5]/35 text-[#A5B4FC] flex items-center justify-center">
              <Pill className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#F0FDFA] font-mono tabular-nums">
            {progress.total}
          </p>
          <p className="mt-0.5 text-[11px] text-[#C7D2FE] tabular-nums">
            {progress.taken}/{progress.total} {t.takenTodaySuffix} ({progress.adherencePercent}%)
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('scanner')}
          className="text-left glass-card-teal rounded-2xl p-4 hover:brightness-110 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#99F6E4]">{t.savedExplanationsTile}</span>
            <span className="w-7 h-7 rounded-lg bg-[#0D9488]/35 text-[#5EEAD4] flex items-center justify-center">
              <Activity className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#F0FDFA] font-mono tabular-nums">
            {prescriptions.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#99F6E4] truncate">
            {latestPrescription ? latestPrescription.conditionName : t.uploadRxHint}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('trends')}
          className="text-left glass-card-amber rounded-2xl p-4 hover:brightness-110 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#FDE68A]">{t.checkupReportsTile}</span>
            <span className="w-7 h-7 rounded-lg bg-[#D97706]/35 text-[#FCD34D] flex items-center justify-center">
              <FileSpreadsheet className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#F0FDFA] font-mono tabular-nums">
            {checkups.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#FDE68A]">
            {checkups.length > 0 ? t.tapCompareHint : t.addPdfPhotoHint}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('care')}
          className="text-left glass-card-rose rounded-2xl p-4 hover:brightness-110 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#FECDD3]">{t.careTeamTile}</span>
            <span className="w-7 h-7 rounded-lg bg-[#E11D48]/35 text-[#FDA4AF] flex items-center justify-center">
              <PhoneCall className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="text-2xl font-bold text-[#F0FDFA] font-mono tabular-nums">
            {contacts.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#FECDD3]">
            {contacts.length > 0 ? t.oneTapSosHint : t.saveContactHint}
          </p>
        </button>
      </section>

      {/* Latest Explained Condition + Clean 3-Card Shortcut Row */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 pb-3.5 border-b border-white/10">
          <div>
            <h2 className="text-lg font-semibold text-[#F0FDFA]">{t.latestRxHeading}</h2>
            <p className="text-xs text-[#9CD3CB] mt-0.5">
              {latestPrescription
                ? `${latestPrescription.recordedDate} · ${latestPrescription.title}`
                : t.latestRxEmptySub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#5EEAD4] hover:text-[#99F6E4] whitespace-nowrap cursor-pointer"
          >
            {t.openExplainer}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {latestPrescription ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 p-4 rounded-xl bg-white/7 border border-white/12">
              <p className="text-xs font-semibold text-[#5EEAD4]">{t.whatItIs}</p>
              <h3 className="text-base font-semibold text-[#F0FDFA] mt-0.5">
                {appLanguage === 'hi' && latestPrescription.hindiTranslation
                  ? latestPrescription.hindiTranslation.conditionName
                  : latestPrescription.conditionName}
              </h3>
              <p className="text-sm text-[#CBE7E3] leading-relaxed mt-1.5">
                {appLanguage === 'hi' && latestPrescription.hindiTranslation
                  ? latestPrescription.hindiTranslation.diagnosisSummary
                  : latestPrescription.diagnosisSummary}
              </p>
            </div>

            <div className="lg:col-span-5 space-y-2.5 p-4 rounded-xl bg-white/5 border border-white/10">
              <p className="text-xs font-semibold text-[#F0FDFA]">{t.simpleSteps}</p>
              <ul className="space-y-1.5 text-sm text-[#CBE7E3]">
                {(appLanguage === 'hi' && latestPrescription.hindiTranslation
                  ? latestPrescription.hindiTranslation.selfCareGuidance
                  : latestPrescription.selfCareGuidance
                )
                  .slice(0, 3)
                  .map((step) => (
                    <li key={step} className="flex items-start gap-2">
                      <span className="text-[#2DD4BF] font-bold">·</span>
                      <span>{step}</span>
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <p className="text-sm text-[#CBE7E3]">{t.emptyRxText}</p>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="px-4 py-2.5 rounded-xl bg-[#0D9488] text-white text-sm font-medium hover:bg-[#14B8A6] cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.explainRxBtn}
            </button>
          </div>
        )}

        <div className="border-t border-white/10 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('vcbo')}
            className="p-3.5 rounded-xl glass-card-teal hover:brightness-110 text-left transition-all cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#5EEAD4]">{t.shortcutChatTitle}</p>
            <p className="text-xs text-[#CBE7E3] mt-0.5">{t.shortcutChatSub}</p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('trends')}
            className="p-3.5 rounded-xl glass-card-amber hover:brightness-110 text-left transition-all cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#FCD34D]">{t.shortcutTrendsTitle}</p>
            <p className="text-xs text-[#FDE68A] mt-0.5">{t.shortcutTrendsSub}</p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('care')}
            className="p-3.5 rounded-xl glass-card-rose hover:brightness-110 text-left transition-all cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#FDA4AF]">{t.shortcutCareTitle}</p>
            <p className="text-xs text-[#FECDD3] mt-0.5">{t.shortcutCareSub}</p>
          </button>
        </div>
      </section>
    </div>
  );
};
