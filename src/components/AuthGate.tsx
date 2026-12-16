import React, { useState } from 'react';
import { ArrowRight, FileText, HeartHandshake, Pill, ShieldCheck } from 'lucide-react';

interface AuthGateProps {
  onGoogleSignIn: () => Promise<void>;
  onEnterDemo: (preferredName?: string) => void;
  authLoading: boolean;
  authError: string | null;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  onGoogleSignIn,
  onEnterDemo,
  authLoading,
  authError,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [customName, setCustomName] = useState('');

  return (
    <div className="min-h-screen bg-[#F7F9F8] flex flex-col justify-between">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="text-xl font-bold tracking-tight text-[#132320] whitespace-nowrap shrink-0 font-display">
          VelaCare
        </span>
        <span className="text-xs text-[#4E615D] whitespace-nowrap shrink-0">
          Personal Prescription &amp; Care Companion
        </span>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 bg-white border border-[#E2E8E5] rounded-2xl p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <p className="text-sm font-medium text-[#0F766E] mb-3">
              Private Health Workspace
            </p>
            <h1 className="text-3xl lg:text-4xl font-semibold text-[#132320] tracking-tight leading-tight text-balance mb-4">
              Understand every prescription and track your recovery in one calm space.
            </h1>
            <p className="text-base text-[#4E615D] leading-relaxed mb-8">
              Scan prescriptions via camera or gallery, compare checkup trends over time, tick off daily medicines, and keep emergency contacts one tap away.
            </p>

            <div className="space-y-4 border-t border-[#E2E8E5] pt-6 mb-8">
              <div className="flex items-start gap-3">
                <FileText className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#132320]">Instant Prescription Breakdown</p>
                  <p className="text-sm text-[#4E615D]">Exact problem, likely causes, symptom questions, and medical plus self-care steps.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Pill className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#132320]">Daily Dose Schedule &amp; Checkup PDF</p>
                  <p className="text-sm text-[#4E615D]">Written timings with taken markers, multi-visit high/low marker comparisons, and PDF export.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <HeartHandshake className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#132320]">Care Team Dialer &amp; SOS Alert</p>
                  <p className="text-sm text-[#4E615D]">Direct call links and pre-filled emergency messages with your allergies and medicines.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="welcome-name-input" className="block text-xs font-medium text-[#4E615D] mb-1.5">
                What name should appear on your home greeting? (Optional for demo)
              </label>
              <input
                id="welcome-name-input"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g., Maya, Aarav, Elena"
                maxLength={80}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
            </div>

            {authError && (
              <div role="alert" className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                {authError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={authLoading}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" />
                {authLoading ? 'Signing in...' : 'Sign in with Google'}
              </button>
              <button
                type="button"
                onClick={() => onEnterDemo(customName.trim() || undefined)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-white border border-[#CBD5E1] text-[#132320] text-sm font-medium hover:bg-[#F1F5F4] transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore Demo Workspace
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#E2E8E5] bg-[#E8EFECEB] min-h-[340px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/welcome_care_calm_1797387264004.jpg"
              alt="Calm Scandinavian clinic lounge with morning sunlight and herbal tea"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#E6F1EE] to-[#F7F9F8]">
              <HeartHandshake className="w-12 h-12 text-[#0F766E] mb-4" />
              <p className="text-lg font-medium text-[#132320]">Calm, organized health records</p>
              <p className="text-sm text-[#4E615D] mt-1">Sign in to sync your prescriptions, medicines, and contacts across devices.</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/75 via-black/35 to-transparent">
            <p className="text-white text-sm font-medium">
              Your diagnoses, checkup comparisons, daily doses, and emergency contacts stay private to your account.
            </p>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-4 text-xs text-[#4E615D] flex flex-wrap items-center justify-between gap-2">
        <span>VelaCare Personal Health Companion</span>
        <span>Educational &amp; organizational aid — confirm medical decisions with your clinician.</span>
      </footer>
    </div>
  );
};
