import React, { useEffect, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Globe, KeyRound, LogOut, Save, ShieldCheck } from 'lucide-react';
import type { UserProfile } from '../types/health';
import { VALID_BLOOD_GROUPS } from '../utils/validation';
import { changePasswordApi } from '../lib/passwordAuth';
import { SITE_STRINGS, type AppLanguage } from '../utils/i18n';

interface PreferencesViewProps {
  appLanguage: AppLanguage;
  onChangeAppLanguage: (lang: AppLanguage) => void;
  profile: UserProfile;
  isDemoMode: boolean;
  isPasswordAccount: boolean;
  isGoogleUser: boolean;
  calendarConnected: boolean;
  onConnectCalendar: () => Promise<string | null>;
  onSaveProfile: (updated: UserProfile) => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpgradeToGoogleSignIn: () => Promise<void>;
}

export const PreferencesView: React.FC<PreferencesViewProps> = ({
  appLanguage,
  onChangeAppLanguage,
  profile,
  isDemoMode,
  isPasswordAccount,
  isGoogleUser,
  calendarConnected,
  onConnectCalendar,
  onSaveProfile,
  onSignOut,
  onUpgradeToGoogleSignIn,
}) => {
  const t = SITE_STRINGS[appLanguage].preferences;

  const [firstName, setFirstName] = useState(profile.firstName || profile.preferredName || '');
  const [surname, setSurname] = useState(profile.surname || '');
  const [preferredName, setPreferredName] = useState(profile.preferredName || profile.firstName || '');
  const [age, setAge] = useState(profile.age || '');
  const [dob, setDob] = useState(profile.dob || '');
  const [weight, setWeight] = useState(profile.weight || '');
  const [height, setHeight] = useState(profile.height || '');
  const [bloodGroup, setBloodGroup] = useState(profile.bloodGroup || '');
  const [symptoms, setSymptoms] = useState(profile.symptoms || '');
  const [allergies, setAllergies] = useState(profile.allergies || '');
  const [conditions, setConditions] = useState(profile.conditions || '');
  const [sosNote, setSosNote] = useState(profile.sosNote || '');

  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [calendarMsg, setCalendarMsg] = useState<string | null>(null);

  useEffect(() => {
    setFirstName(profile.firstName || profile.preferredName || '');
    setSurname(profile.surname || '');
    setPreferredName(profile.preferredName || profile.firstName || '');
    setAge(profile.age || '');
    setDob(profile.dob || '');
    setWeight(profile.weight || '');
    setHeight(profile.height || '');
    setBloodGroup(profile.bloodGroup || '');
    setSymptoms(profile.symptoms || '');
    setAllergies(profile.allergies || '');
    setConditions(profile.conditions || '');
    setSosNote(profile.sosNote || '');
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedOk(false);
    if (!firstName.trim() || !preferredName.trim()) {
      setError('First name and display name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      await onSaveProfile({
        ...profile,
        firstName: firstName.trim(),
        surname: surname.trim(),
        preferredName: preferredName.trim(),
        age: age.trim(),
        dob: dob.trim(),
        weight: weight.trim(),
        height: height.trim(),
        bloodGroup: bloodGroup.trim(),
        symptoms: symptoms.trim(),
        allergies: allergies.trim(),
        conditions: conditions.trim(),
        sosNote: sosNote.trim(),
        profileCompleted: true,
      });
      setSavedOk(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New passwords do not match.');
      return;
    }
    setPwdSaving(true);
    try {
      await changePasswordApi(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdSuccess(t.pwdUpdated);
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setPwdSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <section className="glass-panel-teal rounded-3xl p-6 lg:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F0FDFA]">{t.title}</h1>
          <p className="text-sm text-[#CBE7E3] mt-1">
            {isDemoMode
              ? t.demoSubtitle
              : `${t.accountSubtitlePrefix} ${profile.email || 'Account Holder'} · ${t.accountSubtitleSuffix}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isDemoMode && (
            <button
              type="button"
              onClick={onUpgradeToGoogleSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-semibold hover:bg-[#14B8A6] cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              {t.signInGoogle}
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/12 border border-white/20 text-[#F0FDFA] text-xs font-semibold hover:bg-white/20 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            {isDemoMode ? t.exitDemo : t.signOut}
          </button>
        </div>
      </section>

      {/* Website Language Switcher Card */}
      <section className="glass-card-indigo rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <Globe className="w-5 h-5 text-[#A5B4FC] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-[#F0FDFA]">{t.languageSectionTitle}</h2>
            <p className="text-xs text-[#E0E7FF] mt-0.5">{t.languageSectionSub}</p>
          </div>
        </div>
        <div className="inline-flex items-center p-1 rounded-xl bg-white/10 border border-white/15 shrink-0">
          <button
            type="button"
            onClick={() => onChangeAppLanguage('en')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              appLanguage === 'en' ? 'bg-[#0D9488] text-white' : 'text-[#E0E7FF] hover:bg-white/10'
            }`}
          >
            {t.englishOption}
          </button>
          <button
            type="button"
            onClick={() => onChangeAppLanguage('hi')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              appLanguage === 'hi' ? 'bg-[#0D9488] text-white' : 'text-[#E0E7FF] hover:bg-white/10'
            }`}
          >
            {t.hindiOption}
          </button>
        </div>
      </section>

      {isGoogleUser && (
        <section className="glass-panel rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#F0FDFA]">{t.calTitle}</h2>
            <p className="text-xs text-[#9CD3CB] mt-1">
              {calendarConnected ? t.calConnectedSub : t.calDisconnectedSub}
            </p>
            {calendarMsg && <p className="text-xs text-[#5EEAD4] mt-1">{calendarMsg}</p>}
          </div>
          <button
            type="button"
            onClick={() =>
              void onConnectCalendar()
                .then(() => setCalendarMsg('Google Calendar connected for this session.'))
                .catch((err) => setCalendarMsg(err instanceof Error ? err.message : 'Unable to connect Google Calendar.'))
            }
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 border ${
              calendarConnected
                ? 'bg-[#064E3B]/75 border-[#34D399]/40 text-[#A7F3D0]'
                : 'bg-[#4F46E5] border-[#818CF8]/40 text-white hover:bg-[#6366F1]'
            }`}
          >
            <CalendarCheck2 className="w-4 h-4" />
            {calendarConnected ? t.calConnectedBtn : t.calConnectBtn}
          </button>
        </section>
      )}

      <section className="glass-panel rounded-3xl p-6 lg:p-7">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-first-name" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.firstName}
              </label>
              <input
                id="pref-first-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                maxLength={60}
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="pref-surname" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.surname}
              </label>
              <input
                id="pref-surname"
                type="text"
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                maxLength={60}
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pref-name" className="block text-xs font-medium text-[#CBE7E3] mb-1">
              {t.preferredName}
            </label>
            <input
              id="pref-name"
              type="text"
              value={preferredName}
              onChange={(e) => setPreferredName(e.target.value)}
              maxLength={80}
              className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pref-age" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.age}
              </label>
              <input
                id="pref-age"
                type="text"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                maxLength={12}
                placeholder="e.g., 34"
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="pref-dob" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.dob}
              </label>
              <input
                id="pref-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="glass-input [color-scheme:dark] w-full px-3.5 py-2.5 rounded-xl text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="pref-blood" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.bloodGroup}
              </label>
              <select
                id="pref-blood"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              >
                <option value="">{t.selectOption}</option>
                {VALID_BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-weight" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.weight}
              </label>
              <input
                id="pref-weight"
                type="text"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                maxLength={24}
                placeholder="e.g., 68 kg"
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="pref-height" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.height}
              </label>
              <input
                id="pref-height"
                type="text"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                maxLength={24}
                placeholder="e.g., 174 cm"
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pref-symptoms" className="block text-xs font-medium text-[#CBE7E3] mb-1">
              {t.feelingNow}
            </label>
            <textarea
              id="pref-symptoms"
              rows={2}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              maxLength={400}
              placeholder="e.g., Light cough or tiredness"
              className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-allergies" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.allergies}
              </label>
              <input
                id="pref-allergies"
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                maxLength={300}
                placeholder="e.g., Penicillin, peanuts"
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="pref-conditions" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.healthFocus}
              </label>
              <input
                id="pref-conditions"
                type="text"
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                maxLength={300}
                placeholder="e.g., Seasonal cold, mild asthma"
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pref-sos" className="block text-xs font-medium text-[#CBE7E3] mb-1">
              {t.sosNote}
            </label>
            <textarea
              id="pref-sos"
              rows={2}
              value={sosNote}
              onChange={(e) => setSosNote(e.target.value)}
              maxLength={300}
              placeholder="Extra note sent along with SOS messages."
              className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
          </div>

          {error && <p role="alert" className="text-xs text-[#FDA4AF]">{error}</p>}

          {savedOk && (
            <div role="status" className="p-3 rounded-xl bg-[#064E3B]/75 border border-[#34D399]/35 text-xs text-[#A7F3D0] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{t.savedNotice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? t.saving : t.saveChanges}
          </button>
        </form>
      </section>

      {isPasswordAccount && !isDemoMode && (
        <section className="glass-panel rounded-3xl p-6 lg:p-7">
          <div className="flex items-center gap-2 pb-4 border-b border-white/10">
            <KeyRound className="w-4 h-4 text-[#5EEAD4]" />
            <h2 className="text-base font-semibold text-[#F0FDFA]">{t.changePwdTitle}</h2>
          </div>

          <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
            <div>
              <label htmlFor="pref-cur-pwd" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.curPwd}
              </label>
              <input
                id="pref-cur-pwd"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-new-pwd" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                  {t.newPwd}
                </label>
                <input
                  id="pref-new-pwd"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>

              <div>
                <label htmlFor="pref-confirm-pwd" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                  {t.confirmPwd}
                </label>
                <input
                  id="pref-confirm-pwd"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>
            </div>

            {pwdError && <p role="alert" className="text-xs text-[#FDA4AF]">{pwdError}</p>}
            {pwdSuccess && (
              <div role="status" className="p-3 rounded-xl bg-[#064E3B]/75 border border-[#34D399]/35 text-xs text-[#A7F3D0] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{pwdSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={pwdSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4F46E5] text-white text-sm font-semibold hover:bg-[#6366F1] disabled:opacity-50 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {pwdSaving ? t.updatingPwd : t.updatePwdBtn}
            </button>
          </form>
        </section>
      )}
    </div>
  );
};
