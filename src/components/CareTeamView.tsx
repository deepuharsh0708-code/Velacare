import React, { useState } from 'react';
import {
  AlertOctagon,
  Check,
  Copy,
  MessageSquareWarning,
  PhoneCall,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CareContact,
  MedicineItem,
  PrescriptionRecord,
  UserProfile,
} from '../types/health';
import {
  buildSosMessage,
  makeSafeId,
  sanitizeSmsHref,
  sanitizeTelHref,
} from '../utils/healthLogic';
import { SITE_STRINGS, type AppLanguage } from '../utils/i18n';
import { BLUEPRINT_LIMITS } from '../utils/validation';

interface CareTeamViewProps {
  uid: string;
  appLanguage: AppLanguage;
  profile: UserProfile;
  contacts: CareContact[];
  medicines: MedicineItem[];
  latestPrescription?: PrescriptionRecord;
  onAddContact: (contact: CareContact) => Promise<void>;
  onDeleteContact: (contactId: string) => Promise<void>;
}

export const CareTeamView: React.FC<CareTeamViewProps> = ({
  uid,
  appLanguage,
  profile,
  contacts,
  medicines,
  latestPrescription,
  onAddContact,
  onDeleteContact,
}) => {
  const t = SITE_STRINGS[appLanguage].care;

  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [isPrimary, setIsPrimary] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const [sosTarget, setSosTarget] = useState<CareContact | null>(null);
  const [customUrgency, setCustomUrgency] = useState(t.defaultUrgency);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim() || !role.trim()) {
      setFormError('Please enter their name and who they are to you.');
      return;
    }
    if (!BLUEPRINT_LIMITS.phonePattern.test(phone.trim())) {
      setFormError('Enter a valid phone number (5–32 digits, +, spaces, or hyphens).');
      return;
    }
    try {
      await onAddContact({
        id: makeSafeId('care'),
        ownerId: uid,
        name: name.trim(),
        role: role.trim(),
        phone: phone.trim(),
        notes: notes.trim(),
        isPrimary,
      });
      setName('');
      setRole('');
      setPhone('');
      setNotes('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save contact.');
    }
  };

  const sosMessageBody = sosTarget
    ? buildSosMessage({
        profile,
        contact: sosTarget,
        latestPrescription,
        medicines,
        customUrgency,
      })
    : '';

  const sosSmsHref = sosTarget ? sanitizeSmsHref(sosTarget.phone, sosMessageBody) : null;

  const handleCopySos = async () => {
    if (!sosMessageBody) return;
    try {
      await navigator.clipboard.writeText(sosMessageBody);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2500);
    } catch {
      setCopiedNotice(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner with Warm Lantern Care Pavilion Artwork */}
      <section className="relative overflow-hidden glass-card-rose rounded-3xl p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {!bannerImgFailed && (
          <img
            src="/src/assets/images/care_pavilion_dusk_1797429802249.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBannerImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none select-none"
          />
        )}
        <div className="relative z-10">
          <p className="text-xs font-semibold text-[#FDA4AF] mb-1">{t.eyebrow}</p>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#F0FDFA]">{t.title}</h1>
          <p className="text-sm text-[#FFE4E6] mt-1 max-w-2xl">{t.subtitle}</p>
        </div>

        {contacts[0] && (
          <button
            type="button"
            onClick={() => {
              setCustomUrgency(t.defaultUrgency);
              setSosTarget(contacts[0]);
            }}
            className="relative z-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#F43F5E] text-white text-sm font-semibold hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
          >
            <AlertOctagon className="w-4 h-4" />
            {t.quickSosPrefix} {contacts[0].name}
          </button>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 glass-panel rounded-3xl p-6">
          <h2 className="text-base font-semibold text-[#F0FDFA] pb-4 border-b border-white/10">
            {t.savedNumbersTitle} ({contacts.length})
          </h2>

          {contacts.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#9CD3CB]">{t.noContactsEmpty}</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {contacts.map((contact) => {
                const telHref = sanitizeTelHref(contact.phone);
                return (
                  <li key={contact.id} className="py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold text-[#F0FDFA]">{contact.name}</span>
                        <span className="text-xs text-[#9CD3CB]">
                          · {contact.role}{contact.isPrimary ? ` · ${t.primarySosTag}` : ''}
                        </span>
                      </div>
                      <p className="text-sm font-mono text-[#5EEAD4] tabular-nums">{contact.phone}</p>
                      {contact.notes && <p className="text-xs text-[#CBE7E3]">{contact.notes}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {telHref && (
                        <a
                          href={telHref}
                          aria-label={`Call ${contact.name}`}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#14B8A6] transition-colors whitespace-nowrap"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          {t.callNow}
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setCustomUrgency(t.defaultUrgency);
                          setSosTarget(contact);
                          setCopiedNotice(false);
                        }}
                        aria-label={`Send SOS message to ${contact.name}`}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#881337]/65 border border-[#FB7185]/40 text-[#FFE4E6] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#9F1239]/80 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquareWarning className="w-3.5 h-3.5" />
                        {t.sendSos}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteContact(contact.id)}
                        aria-label={`Delete contact ${contact.name}`}
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-[#9CD3CB] hover:text-[#FDA4AF] hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 glass-panel rounded-3xl p-6">
          <h2 className="text-base font-semibold text-[#F0FDFA] pb-4 border-b border-white/10">
            {t.addTitle}
          </h2>

          <form onSubmit={handleAddContact} className="mt-4 space-y-4">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.personNameLabel}
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                placeholder="e.g., Dr. Kavita Nair"
                className="glass-input w-full px-3.5 py-2 rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="contact-role" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.roleLabel}
              </label>
              <input
                id="contact-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                maxLength={80}
                placeholder="e.g., Family Doctor, Mother, Spouse"
                className="glass-input w-full px-3.5 py-2 rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="contact-phone" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.phoneLabel}
              </label>
              <input
                id="contact-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={32}
                placeholder="e.g., +1 555 234 8910"
                className="glass-input w-full px-3.5 py-2 rounded-xl text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="contact-notes" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.notesLabel}
              </label>
              <input
                id="contact-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={240}
                placeholder="e.g., Free after 6 PM"
                className="glass-input w-full px-3.5 py-2 rounded-xl text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#CBE7E3] cursor-pointer">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
                className="w-4 h-4 accent-[#2DD4BF]"
              />
              {t.primaryCheckbox}
            </label>

            {formError && <p role="alert" className="text-xs text-[#FDA4AF]">{formError}</p>}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t.savePhoneBtn}
            </button>
          </form>
        </section>
      </div>

      {sosTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sos-dialog-title"
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="glass-panel rounded-3xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-white/10">
              <div>
                <p className="text-xs font-semibold text-[#FDA4AF]">{t.sosDialogEyebrow}</p>
                <h3 id="sos-dialog-title" className="text-lg font-bold text-[#F0FDFA]">
                  {t.sosDialogSendTo} {sosTarget.name} ({sosTarget.phone})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSosTarget(null)}
                aria-label="Close SOS dialog"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#CBE7E3] hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="sos-urgency" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                {t.whatHappeningLabel}
              </label>
              <input
                id="sos-urgency"
                type="text"
                value={customUrgency}
                onChange={(e) => setCustomUrgency(e.target.value)}
                className="glass-input w-full px-3.5 py-2 rounded-xl text-sm"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-[#9CD3CB] mb-1">{t.readySosLabel}</p>
              <pre className="p-3.5 rounded-2xl bg-[#071821]/85 border border-white/15 text-xs text-[#F0FDFA] whitespace-pre-wrap font-mono leading-relaxed">
                {sosMessageBody}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleCopySos}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/12 border border-white/20 text-xs font-semibold text-[#F0FDFA] hover:bg-white/20 cursor-pointer"
              >
                {copiedNotice ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedNotice ? t.copiedText : t.copyText}
              </button>

              {sosSmsHref && (
                <a
                  href={sosSmsHref}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E11D48] text-white text-xs font-semibold hover:bg-[#BE123C]"
                >
                  <MessageSquareWarning className="w-3.5 h-3.5" />
                  {t.openSms}
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
