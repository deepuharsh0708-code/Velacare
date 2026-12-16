import React, { useEffect, useState } from 'react';
import { CalendarCheck2, CheckCircle2, KeyRound, LogOut, Save, ShieldCheck } from 'lucide-react';
import type { UserProfile } from '../types/health';
import { VALID_BLOOD_GROUPS } from '../utils/validation';
import { changePasswordApi } from '../lib/passwordAuth';

interface PreferencesViewProps {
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
      setPwdSuccess('Your password has been updated.');
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setPwdSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <section className="glass-panel rounded-3xl p-6 lg:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#102421]">Your Health ID &amp; Settings</h1>
          <p className="text-sm text-[#47605C] mt-1">
            {isDemoMode
              ? 'Demo mode (saved in this browser).'
              : `Signed in as ${profile.email || 'Account Holder'} · Saved privately to your account.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isDemoMode && (
            <button
              type="button"
              onClick={onUpgradeToGoogleSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0D625B] cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              Sign in with Google
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/85 border border-white text-[#102421] text-xs font-semibold hover:bg-white cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            {isDemoMode ? 'Exit Demo' : 'Sign Out'}
          </button>
        </div>
      </section>

      {isGoogleUser && (
        <section className="glass-panel rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#102421]">Google Calendar Medicine Alerts</h2>
            <p className="text-xs text-[#47605C] mt-1">
              {calendarConnected
                ? 'Connected — new medicine reminders can be added directly with 10-minute and 5-minute alerts.'
                : 'Connect your Google Calendar once for this session to add daily medicine alerts.'}
            </p>
            {calendarMsg && <p className="text-xs text-[#0F766E] mt-1">{calendarMsg}</p>}
          </div>
          <button
            type="button"
            onClick={() =>
              void onConnectCalendar()
                .then(() => setCalendarMsg('Google Calendar connected for this session.'))
                .catch((err) => setCalendarMsg(err instanceof Error ? err.message : 'Unable to connect Google Calendar.'))
            }
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              calendarConnected
                ? 'bg-[#ECFDF5] border border-[#BBF7D0] text-[#15803D]'
                : 'bg-[#4338CA] text-white hover:bg-[#3730A3]'
            }`}
          >
            <CalendarCheck2 className="w-4 h-4" />
            {calendarConnected ? 'Calendar Connected' : 'Connect Google Calendar'}
          </button>
        </section>
      )}

      <section className="glass-panel rounded-3xl p-6 lg:p-7">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-first-name" className="block text-xs font-medium text-[#47605C] mb-1">
                First Name
              </label>
              <input
                id="pref-first-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                maxLength={60}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            <div>
              <label htmlFor="pref-surname" className="block text-xs font-medium text-[#47605C] mb-1">
                Last Name / Surname
              </label>
              <input
                id="pref-surname"
                type="text"
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                maxLength={60}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pref-name" className="block text-xs font-medium text-[#47605C] mb-1">
              Name Shown on Home Greeting
            </label>
            <input
              id="pref-name"
              type="text"
              value={preferredName}
              onChange={(e) => setPreferredName(e.target.value)}
              maxLength={80}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pref-age" className="block text-xs font-medium text-[#47605C] mb-1">
                Age
              </label>
              <input
                id="pref-age"
                type="text"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                maxLength={12}
                placeholder="e.g., 34"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421] font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="pref-dob" className="block text-xs font-medium text-[#47605C] mb-1">
                Date of Birth
              </label>
              <input
                id="pref-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421] font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="pref-blood" className="block text-xs font-medium text-[#47605C] mb-1">
                Blood Group
              </label>
              <select
                id="pref-blood"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              >
                <option value="">Select</option>
                {VALID_BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-weight" className="block text-xs font-medium text-[#47605C] mb-1">
                Weight
              </label>
              <input
                id="pref-weight"
                type="text"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                maxLength={24}
                placeholder="e.g., 68 kg"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            <div>
              <label htmlFor="pref-height" className="block text-xs font-medium text-[#47605C] mb-1">
                Height
              </label>
              <input
                id="pref-height"
                type="text"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                maxLength={24}
                placeholder="e.g., 174 cm"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pref-symptoms" className="block text-xs font-medium text-[#47605C] mb-1">
              How You Are Feeling Right Now
            </label>
            <textarea
              id="pref-symptoms"
              rows={2}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              maxLength={400}
              placeholder="e.g., Light cough or tiredness"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
            />
          </div>

          <div>
            <label htmlFor="pref-allergies" className="block text-xs font-medium text-[#47605C] mb-1">
              Medicine or Food Allergies
            </label>
            <input
              id="pref-allergies"
              type="text"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              maxLength={300}
              placeholder="e.g., Penicillin, peanuts"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
            />
          </div>

          <div>
            <label htmlFor="pref-conditions" className="block text-xs font-medium text-[#47605C] mb-1">
              Health Focus or Ongoing Issues
            </label>
            <input
              id="pref-conditions"
              type="text"
              value={conditions}
              onChange={(e) => setConditions(e.target.value)}
              maxLength={300}
              placeholder="e.g., Seasonal cold, mild asthma"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
            />
          </div>

          <div>
            <label htmlFor="pref-sos" className="block text-xs font-medium text-[#47605C] mb-1">
              Default Emergency SOS Note
            </label>
            <textarea
              id="pref-sos"
              rows={2}
              value={sosNote}
              onChange={(e) => setSosNote(e.target.value)}
              maxLength={300}
              placeholder="Extra note sent along with SOS messages."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
            />
          </div>

          {error && <p role="alert" className="text-xs text-[#B91C1C]">{error}</p>}

          {savedOk && (
            <div role="status" className="p-3 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-xs text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Saved! Your Health Home and bot context have been updated.</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D625B] disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </section>

      {isPasswordAccount && !isDemoMode && (
        <section className="glass-panel rounded-3xl p-6 lg:p-7">
          <div className="flex items-center gap-2 pb-4 border-b border-white/75">
            <KeyRound className="w-4 h-4 text-[#0F766E]" />
            <h2 className="text-base font-semibold text-[#102421]">Change Account Password</h2>
          </div>

          <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
            <div>
              <label htmlFor="pref-cur-pwd" className="block text-xs font-medium text-[#47605C] mb-1">
                Current Password
              </label>
              <input
                id="pref-cur-pwd"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-new-pwd" className="block text-xs font-medium text-[#47605C] mb-1">
                  New Password (min 6 characters)
                </label>
                <input
                  id="pref-new-pwd"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
                />
              </div>

              <div>
                <label htmlFor="pref-confirm-pwd" className="block text-xs font-medium text-[#47605C] mb-1">
                  Confirm New Password
                </label>
                <input
                  id="pref-confirm-pwd"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
                />
              </div>
            </div>

            {pwdError && <p role="alert" className="text-xs text-[#B91C1C]">{pwdError}</p>}
            {pwdSuccess && (
              <div role="status" className="p-3 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-xs text-[#15803D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{pwdSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={pwdSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4338CA] text-white text-sm font-semibold hover:bg-[#3730A3] disabled:opacity-50 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {pwdSaving ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </section>
      )}
    </div>
  );
};
