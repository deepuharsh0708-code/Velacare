import React, { useState } from 'react';
import { ArrowRight, Globe, HeartPulse, LogOut, UserCheck } from 'lucide-react';
import type { UserProfile } from '../types/health';
import { VALID_BLOOD_GROUPS } from '../utils/validation';
import { SITE_STRINGS, type AppLanguage } from '../utils/i18n';

interface CreateProfileGateProps {
  appLanguage: AppLanguage;
  onChangeAppLanguage: (lang: AppLanguage) => void;
  initialProfile: UserProfile;
  isDemoMode: boolean;
  onCompleteProfile: (completed: UserProfile) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const CreateProfileGate: React.FC<CreateProfileGateProps> = ({
  appLanguage,
  onChangeAppLanguage,
  initialProfile,
  isDemoMode,
  onCompleteProfile,
  onSignOut,
}) => {
  const t = SITE_STRINGS[appLanguage].onboarding;
  const lt = SITE_STRINGS[appLanguage].langToggle;

  const [firstName, setFirstName] = useState(initialProfile.firstName || '');
  const [surname, setSurname] = useState(initialProfile.surname || '');
  const [age, setAge] = useState(initialProfile.age || '');
  const [dob, setDob] = useState(initialProfile.dob || '');
  const [bloodGroup, setBloodGroup] = useState(initialProfile.bloodGroup || '');
  const [weight, setWeight] = useState(initialProfile.weight || '');
  const [height, setHeight] = useState(initialProfile.height || '');
  const [symptoms, setSymptoms] = useState(initialProfile.symptoms || '');
  const [allergies, setAllergies] = useState(initialProfile.allergies || '');
  const [conditions, setConditions] = useState(initialProfile.conditions || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!firstName.trim() || !surname.trim() || !age.trim() || !dob.trim() || !bloodGroup.trim()) {
      setError(t.requiredError);
      return;
    }

    setSaving(true);
    try {
      await onCompleteProfile({
        ...initialProfile,
        firstName: firstName.trim(),
        surname: surname.trim(),
        preferredName: firstName.trim(),
        age: age.trim(),
        dob: dob.trim(),
        bloodGroup: bloodGroup.trim(),
        weight: weight.trim(),
        height: height.trim(),
        symptoms: symptoms.trim(),
        allergies: allergies.trim(),
        conditions: conditions.trim(),
        profileCompleted: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create your Health ID.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <header className="w-full max-w-4xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <span className="text-2xl font-bold tracking-tight text-[#5EEAD4] font-display">
          VelaCare
        </span>
        <div className="flex items-center gap-2.5">
          <div
            role="group"
            aria-label={lt.label}
            className="liquid-glass-tabs inline-flex items-center gap-1 p-1 rounded-full"
          >
            <Globe className="w-3.5 h-3.5 text-[#5EEAD4] ml-1.5 mr-0.5 hidden sm:block" />
            <button
              type="button"
              onClick={() => onChangeAppLanguage('en')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                appLanguage === 'en' ? 'liquid-glass-tab-active' : 'text-[#CBE7E3]'
              }`}
            >
              {lt.en}
            </button>
            <button
              type="button"
              onClick={() => onChangeAppLanguage('hi')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                appLanguage === 'hi' ? 'liquid-glass-tab-active' : 'text-[#CBE7E3]'
              }`}
            >
              {lt.hi}
            </button>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-card text-xs font-semibold text-[#F0FDFA] hover:bg-white/15 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {isDemoMode ? t.backToLogin : t.signOut}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-6">
        <div className="glass-panel rounded-3xl overflow-hidden">
          <div className="bg-gradient-to-r from-[#0F766E] to-[#4338CA] px-7 py-6 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#CCFBF1] flex items-center gap-1.5">
                <UserCheck className="w-4 h-4" />
                {t.stepBadge}
              </p>
              <h1 className="text-2xl font-bold mt-1">{t.title}</h1>
              <p className="text-sm text-[#E0F2FE] mt-1">{t.subtitle}</p>
            </div>
            <HeartPulse className="w-10 h-10 text-[#99F6E4] shrink-0 hidden sm:block" />
          </div>

          <form onSubmit={handleSubmit} className="p-7 lg:p-8 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-[#F0FDFA] pb-2 border-b border-white/10">
                {t.requiredDetails}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <div>
                  <label htmlFor="id-first-name" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                    {t.firstName} <span className="text-[#FB7185]">*</span>
                  </label>
                  <input
                    id="id-first-name"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    maxLength={60}
                    placeholder="e.g., Aarav"
                    className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="id-surname" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                    {t.surname} <span className="text-[#FB7185]">*</span>
                  </label>
                  <input
                    id="id-surname"
                    type="text"
                    required
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    maxLength={60}
                    placeholder="e.g., Sharma"
                    className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="id-age" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                    {t.age} <span className="text-[#FB7185]">*</span>
                  </label>
                  <input
                    id="id-age"
                    type="text"
                    required
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    maxLength={12}
                    placeholder="e.g., 28"
                    className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="id-dob" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                    {t.dob} <span className="text-[#FB7185]">*</span>
                  </label>
                  <input
                    id="id-dob"
                    type="date"
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="glass-input [color-scheme:dark] w-full px-3.5 py-2.5 rounded-xl text-sm font-mono tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="id-blood" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                    {t.bloodGroup} <span className="text-[#FB7185]">*</span>
                  </label>
                  <select
                    id="id-blood"
                    required
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  >
                    <option value="">{t.selectBloodGroup}</option>
                    {VALID_BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div>
              <h2 className="text-sm font-semibold text-[#F0FDFA] pb-2 border-b border-white/10">
                {t.optionalHeading}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <div>
                  <label htmlFor="id-weight" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                    {t.weight}
                  </label>
                  <input
                    id="id-weight"
                    type="text"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    maxLength={24}
                    placeholder="e.g., 68 kg"
                    className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="id-height" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                    {t.height}
                  </label>
                  <input
                    id="id-height"
                    type="text"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    maxLength={24}
                    placeholder="e.g., 174 cm"
                    className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="id-symptoms" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                    {t.botheringRightNow}
                  </label>
                  <textarea
                    id="id-symptoms"
                    rows={2}
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    maxLength={400}
                    placeholder="e.g., Mild morning headache, sore throat for 2 days"
                    className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="id-allergies" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                    {t.allergies}
                  </label>
                  <input
                    id="id-allergies"
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    maxLength={300}
                    placeholder="e.g., Penicillin, dust"
                    className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="id-conditions" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                    {t.longTermIssues}
                  </label>
                  <input
                    id="id-conditions"
                    type="text"
                    value={conditions}
                    onChange={(e) => setConditions(e.target.value)}
                    maxLength={300}
                    placeholder="e.g., Asthma, seasonal allergies"
                    className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div role="alert" className="p-3.5 rounded-xl bg-[#4C0519]/80 border border-[#FB7185]/35 text-xs text-[#FECDD3]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {saving ? t.savingHealthId : t.finishCta}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
