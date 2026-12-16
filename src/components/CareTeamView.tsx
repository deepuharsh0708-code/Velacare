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
  const [customUrgency, setCustomUrgency] = useState('Experiencing urgent symptoms and need immediate assistance.');
  const [copiedNotice, setCopiedNotice] = useState(false);

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim() || !role.trim()) {
      setFormError('Please enter contact name and role.');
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
    <div className="space-y-8">
      {/* Header */}
      <section className="bg-white border border-[#DCE5E2] border-t-2 border-t-[#C83E4D] rounded-2xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#C83E4D] mb-1">Direct Dialer &amp; Emergency Alerting</p>
          <h1 className="text-2xl font-semibold text-[#132320]">Care Team &amp; Emergency SOS</h1>
          <p className="text-sm text-[#4E615D] mt-1">
            Save your doctor, caregiver, or family numbers to open your phone dialer directly or dispatch a pre-filled SOS emergency message.
          </p>
        </div>

        {contacts[0] && (
          <button
            type="button"
            onClick={() => setSosTarget(contacts[0])}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C83E4D] text-white text-sm font-medium hover:bg-[#A9313F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <AlertOctagon className="w-4 h-4" />
            Quick SOS to {contacts[0].name}
          </button>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Care Contacts */}
        <section className="lg:col-span-7 bg-white border border-[#E2E8E5] rounded-2xl p-6">
          <h2 className="text-base font-semibold text-[#132320] pb-4 border-b border-[#E2E8E5]">
            Saved Numbers ({contacts.length})
          </h2>

          {contacts.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#4E615D]">
              No care team numbers saved yet. Add your doctor or emergency family contact on the right.
            </p>
          ) : (
            <ul className="divide-y divide-[#E2E8E5]">
              {contacts.map((contact) => {
                const telHref = sanitizeTelHref(contact.phone);
                return (
                  <li key={contact.id} className="py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold text-[#132320]">{contact.name}</span>
                        <span className="text-xs text-[#4E615D]">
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
                          className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#115E59] transition-colors whitespace-nowrap"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          Call Dialer
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSosTarget(contact);
                          setCopiedNotice(false);
                        }}
                        aria-label={`Send SOS message to ${contact.name}`}
                        className="min-h-[42px] px-4 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#FEE2E2] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquareWarning className="w-3.5 h-3.5" />
                        Send SOS
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteContact(contact.id)}
                        aria-label={`Delete contact ${contact.name}`}
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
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

        {/* Add Contact Form */}
        <section className="lg:col-span-5 bg-white border border-[#E2E8E5] rounded-2xl p-6">
          <h2 className="text-base font-semibold text-[#132320] pb-4 border-b border-[#E2E8E5]">
            Add Care Team Number
          </h2>

          <form onSubmit={handleAddContact} className="mt-4 space-y-4">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-medium text-[#4E615D] mb-1">
                Person or Doctor Name
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                placeholder="e.g., Dr. Kavita Nair"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <div>
              <label htmlFor="contact-role" className="block text-xs font-medium text-[#4E615D] mb-1">
                Role or Relationship
              </label>
              <input
                id="contact-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                maxLength={80}
                placeholder="e.g., Primary Physician, Mother, Spouse"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <div>
              <label htmlFor="contact-phone" className="block text-xs font-medium text-[#4E615D] mb-1">
                Phone Number
              </label>
              <input
                id="contact-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={32}
                placeholder="e.g., +1 555 234 8910"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="contact-notes" className="block text-xs font-medium text-[#4E615D] mb-1">
                Clinic Hours or Notes (Optional)
              </label>
              <input
                id="contact-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={240}
                placeholder="e.g., Available after 6 PM"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
                className="w-4 h-4 accent-[#0F766E]"
              />
              Mark as primary SOS contact
            </label>

            {formError && (
              <p role="alert" className="text-xs text-[#B91C1C]">{formError}</p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Save Contact Number
            </button>
          </form>
        </section>
      </div>

      {/* SOS Message Composer Modal */}
      {sosTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sos-dialog-title"
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E2E8E5] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E2E8E5]">
              <div>
                <p className="text-xs font-semibold text-[#B91C1C]">Emergency SOS Alert</p>
                <h3 id="sos-dialog-title" className="text-lg font-semibold text-[#132320]">
                  Message to {sosTarget.name} ({sosTarget.phone})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSosTarget(null)}
                aria-label="Close SOS dialog"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#64748B] hover:bg-[#F1F5F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="sos-urgency" className="block text-xs font-medium text-[#4E615D] mb-1">
                Describe what is happening right now:
              </label>
              <input
                id="sos-urgency"
                type="text"
                value={customUrgency}
                onChange={(e) => setCustomUrgency(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-[#4E615D] mb-1">
                Auto-attached health summary &amp; SOS text:
              </p>
              <pre className="p-3.5 rounded-xl bg-[#F7F9F8] border border-[#E2E8E5] text-xs text-[#132320] whitespace-pre-wrap font-mono leading-relaxed">
                {sosMessageBody}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleCopySos}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#132320] hover:bg-[#F1F5F4] cursor-pointer"
              >
                {copiedNotice ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedNotice ? 'Copied SOS Text' : 'Copy SOS Text'}
              </button>

              {sosSmsHref && (
                <a
                  href={sosSmsHref}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#B91C1C] text-white text-xs font-medium hover:bg-[#991B1B]"
                >
                  <MessageSquareWarning className="w-3.5 h-3.5" />
                  Open SMS App to Send
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
