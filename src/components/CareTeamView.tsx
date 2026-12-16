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
import { BLUEPRINT_LIMITS } from '../utils/validation';

interface CareTeamViewProps {
  uid: string;
  profile: UserProfile;
  contacts: CareContact[];
  medicines: MedicineItem[];
  latestPrescription?: PrescriptionRecord;
  onAddContact: (contact: CareContact) => Promise<void>;
  onDeleteContact: (contactId: string) => Promise<void>;
}

export const CareTeamView: React.FC<CareTeamViewProps> = ({
  uid,
  profile,
  contacts,
  medicines,
  latestPrescription,
  onAddContact,
  onDeleteContact,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [isPrimary, setIsPrimary] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const [sosTarget, setSosTarget] = useState<CareContact | null>(null);
  const [customUrgency, setCustomUrgency] = useState('Not feeling well and need help right away.');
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
    <div className="space-y-7">
      <section className="glass-panel rounded-3xl p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#C83E4D] mb-1">One-Tap Call &amp; Emergency Message</p>
          <h1 className="text-2xl lg:text-3xl font-bold text-[#102421]">Care Team &amp; Quick SOS</h1>
          <p className="text-sm text-[#47605C] mt-1">
            Save phone numbers for your doctor, family, or trusted friend so you can call them directly or send a ready-made SOS text anytime.
          </p>
        </div>

        {contacts[0] && (
          <button
            type="button"
            onClick={() => setSosTarget(contacts[0])}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C83E4D] text-white text-sm font-semibold hover:bg-[#A9313F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <AlertOctagon className="w-4 h-4" />
            Quick SOS to {contacts[0].name}
          </button>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 glass-panel rounded-3xl p-6">
          <h2 className="text-base font-semibold text-[#102421] pb-4 border-b border-white/75">
            Saved Care Numbers ({contacts.length})
          </h2>

          {contacts.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#47605C]">
              No phone numbers saved yet. Add your doctor or a family member on the right.
            </p>
          ) : (
            <ul className="divide-y divide-white/75">
              {contacts.map((contact) => {
                const telHref = sanitizeTelHref(contact.phone);
                return (
                  <li key={contact.id} className="py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold text-[#102421]">{contact.name}</span>
                        <span className="text-xs text-[#47605C]">
                          · {contact.role}{contact.isPrimary ? ' · Primary SOS' : ''}
                        </span>
                      </div>
                      <p className="text-sm font-mono text-[#0F766E] tabular-nums">{contact.phone}</p>
                      {contact.notes && (
                        <p className="text-xs text-[#64748B]">{contact.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {telHref && (
                        <a
                          href={telHref}
                          aria-label={`Call ${contact.name}`}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0D625B] transition-colors whitespace-nowrap"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          Call Now
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSosTarget(contact);
                          setCopiedNotice(false);
                        }}
                        aria-label={`Send SOS message to ${contact.name}`}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#FEE2E2] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquareWarning className="w-3.5 h-3.5" />
                        Send SOS
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteContact(contact.id)}
                        aria-label={`Delete contact ${contact.name}`}
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#B91C1C] hover:bg-white/80 transition-colors cursor-pointer"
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
          <h2 className="text-base font-semibold text-[#102421] pb-4 border-b border-white/75">
            Add Care Team Person
          </h2>

          <form onSubmit={handleAddContact} className="mt-4 space-y-4">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-medium text-[#47605C] mb-1">
                Person or Doctor Name
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                placeholder="e.g., Dr. Kavita Nair"
                className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            <div>
              <label htmlFor="contact-role" className="block text-xs font-medium text-[#47605C] mb-1">
                Who They Are (Doctor / Family)
              </label>
              <input
                id="contact-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                maxLength={80}
                placeholder="e.g., Family Doctor, Mother, Spouse"
                className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            <div>
              <label htmlFor="contact-phone" className="block text-xs font-medium text-[#47605C] mb-1">
                Phone Number
              </label>
              <input
                id="contact-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={32}
                placeholder="e.g., +1 555 234 8910"
                className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421] font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="contact-notes" className="block text-xs font-medium text-[#47605C] mb-1">
                Best Time or Note (Optional)
              </label>
              <input
                id="contact-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={240}
                placeholder="e.g., Free after 6 PM"
                className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
                className="w-4 h-4 accent-[#0F766E]"
              />
              Set as main SOS emergency contact
            </label>

            {formError && <p role="alert" className="text-xs text-[#B91C1C]">{formError}</p>}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D625B] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Save Phone Number
            </button>
          </form>
        </section>
      </div>

      {sosTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sos-dialog-title"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="glass-panel rounded-3xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-white/75">
              <div>
                <p className="text-xs font-semibold text-[#B91C1C]">Emergency SOS Message</p>
                <h3 id="sos-dialog-title" className="text-lg font-bold text-[#102421]">
                  Send to {sosTarget.name} ({sosTarget.phone})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSosTarget(null)}
                aria-label="Close SOS dialog"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#47605C] hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="sos-urgency" className="block text-xs font-medium text-[#47605C] mb-1">
                What is happening right now?
              </label>
              <input
                id="sos-urgency"
                type="text"
                value={customUrgency}
                onChange={(e) => setCustomUrgency(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-white/85 border border-white text-sm text-[#102421]"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-[#47605C] mb-1">
                Ready-to-send SOS message with your details:
              </p>
              <pre className="p-3.5 rounded-2xl bg-white/75 border border-white text-xs text-[#102421] whitespace-pre-wrap font-mono leading-relaxed">
                {sosMessageBody}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleCopySos}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/85 border border-white text-xs font-semibold text-[#102421] hover:bg-white cursor-pointer"
              >
                {copiedNotice ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedNotice ? 'Copied Text' : 'Copy Text'}
              </button>

              {sosSmsHref && (
                <a
                  href={sosSmsHref}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B]"
                >
                  <MessageSquareWarning className="w-3.5 h-3.5" />
                  Open SMS App
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
