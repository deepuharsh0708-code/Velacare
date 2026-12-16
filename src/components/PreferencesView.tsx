import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Save, ShieldCheck } from 'lucide-react';
import type { UserProfile } from '../types/health';
import { VALID_BLOOD_GROUPS } from '../utils/validation';

interface PreferencesViewProps {
  profile: UserProfile;
  isDemoMode: boolean;
  onSaveProfile: (updated: UserProfile) => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpgradeToGoogleSignIn: () => Promise<void>;
}

export const PreferencesView: React.FC<PreferencesViewProps> = ({
  profile,
  isDemoMode,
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
      setError('First name and greeting name cannot be empty.');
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

  return (
    <div className="max-w-3xl space-y-6">
      <section className="bg-[#0F4C45] text-white rounded-2xl p-6 lg:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Health ID &amp; Preferences</h1>
          <p className="text-sm text-[#D6EEEA] mt-1">
            {isDemoMode
              ? 'Demo workspace (saved locally in this browser).'
              : `Signed in as ${profile.email || 'Authenticated User'} · Synced to your private cloud account.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isDemoMode && (
            <button
              type="button"
              onClick={onUpgradeToGoogleSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white text-[#0F4C45] text-xs font-semibold hover:bg-[#ECFDF5] cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              Sign in with Google
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 border border-white/25 text-white text-xs font-medium hover:bg-white/20 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            {isDemoMode ? 'Exit Demo' : 'Sign Out'}
          </button>
        </div>
      </section>

      <section className="bg-white border border-[#DCE5E2] rounded-2xl p-6 lg:p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-first-name" className="block text-xs font-medium text-[#4E615D] mb-1">
                First Name
              </label>
              <input
                id="pref-first-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                maxLength={60}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <div>
              <label htmlFor="pref-surname" className="block text-xs font-medium text-[#4E615D] mb-1">
                Surname
              </label>
              <input
                id="pref-surname"
                type="text"
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                maxLength={60}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pref-name" className="block text-xs font-medium text-[#4E615D] mb-1">
              Preferred Name (Shown on Home Greeting)
            </label>
            <input
              id="pref-name"
              type="text"
              value={preferredName}
              onChange={(e) => setPreferredName(e.target.value)}
              maxLength={80}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pref-age" className="block text-xs font-medium text-[#4E615D] mb-1">
                Age
              </label>
              <input
                id="pref-age"
                type="text"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                maxLength={12}
                placeholder="e.g., 34"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="pref-dob" className="block text-xs font-medium text-[#4E615D] mb-1">
                Date of Birth
              </label>
              <input
                id="pref-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="pref-blood" className="block text-xs font-medium text-[#4E615D] mb-1">
                Blood Group
              </label>
              <select
                id="pref-blood"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] bg-white"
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
              <label htmlFor="pref-weight" className="block text-xs font-medium text-[#4E615D] mb-1">
                Weight
              </label>
              <input
                id="pref-weight"
                type="text"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                maxLength={24}
                placeholder="e.g., 68 kg"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <div>
              <label htmlFor="pref-height" className="block text-xs font-medium text-[#4E615D] mb-1">
                Height
              </label>
              <input
                id="pref-height"
                type="text"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                maxLength={24}
                placeholder="e.g., 174 cm"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pref-symptoms" className="block text-xs font-medium text-[#4E615D] mb-1">
              Current Symptoms
            </label>
            <textarea
              id="pref-symptoms"
              rows={2}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              maxLength={400}
              placeholder="e.g., Occasional cough or fatigue"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
            />
          </div>

          <div>
            <label htmlFor="pref-allergies" className="block text-xs font-medium text-[#4E615D] mb-1">
              Known Drug or Food Allergies
            </label>
            <input
              id="pref-allergies"
              type="text"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              maxLength={300}
              placeholder="e.g., Penicillin, Sulfa drugs"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
            />
          </div>

          <div>
            <label htmlFor="pref-conditions" className="block text-xs font-medium text-[#4E615D] mb-1">
              Ongoing Conditions or Health Focus
            </label>
            <input
              id="pref-conditions"
              type="text"
              value={conditions}
              onChange={(e) => setConditions(e.target.value)}
              maxLength={300}
              placeholder="e.g., Seasonal sinusitis, mild asthma"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
            />
          </div>

          <div>
            <label htmlFor="pref-sos" className="block text-xs font-medium text-[#4E615D] mb-1">
              Default Emergency SOS Note
            </label>
            <textarea
              id="pref-sos"
              rows={2}
              value={sosNote}
              onChange={(e) => setSosNote(e.target.value)}
              maxLength={300}
              placeholder="Extra note included whenever you send an SOS message."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#B91C1C]">{error}</p>
          )}

          {savedOk && (
            <div role="status" className="p-3 rounded-lg bg-[#ECFDF5] border border-[#BBF7D0] text-xs text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Preferences saved. Your home greeting and health summary have been updated.</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      </section>
    </div>
  );
};
