import {
  AlertTriangle,
  Check,
  Edit3,
  MapPin,
  MessageSquare,
  Moon,
  Phone,
  Plus,
  Share2,
  ShieldAlert,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DEMO_DATA_DISCLAIMER, EMERGENCY_CONTACTS } from '../data/demoTransport';
import { formatMinutesTo12h, getIndiaNow } from '../lib/planner';
import type { JourneyPlan, SavedEmergencyContact } from '../types/journey';

interface SafetyEmergencyViewProps {
  nightMode: boolean;
  onToggleNightMode: () => void;
  contacts: SavedEmergencyContact[];
  onSaveContacts: (contacts: SavedEmergencyContact[]) => void;
  activeDestinationName: string | null;
  plan: JourneyPlan | null;
  autoOpenSosToken?: number;
}

const NIGHT_CHECKLIST = [
  'Stay under well-lit sheltered bus stands after 7:00 PM instead of isolated kerb stops.',
  'Double-check the final return bus time with the conductor before leaving the venue.',
  'Send your journey summary to a trusted contact before boarding.',
  'Keep 112 (National Emergency), 181 (Women Helpline), 108 (Ambulance), and 1091 reachable.',
  'Keep enough small cash or UPI backup ready in case an auto-rickshaw is needed late.',
];

interface ContactPickerNavigator {
  contacts?: {
    select?: (
      properties: string[],
      options?: { multiple?: boolean }
    ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
  };
}

function sanitizeDialPhone(raw: string): string {
  const cleaned = raw.replace(/[^\d+]/g, '');
  return cleaned.replace(/\D/g, '').length >= 7 ? cleaned : '';
}

function sanitizeWhatsAppPhone(raw: string): string {
  const cleaned = raw.replace(/[^\d]/g, '');
  if (cleaned.length < 7) return '';
  // Default Indian country code if user typed a 10-digit mobile number
  if (cleaned.length === 10) return `91${cleaned}`;
  return cleaned;
}

export function SafetyEmergencyView({
  nightMode,
  onToggleNightMode,
  contacts,
  onSaveContacts,
  activeDestinationName,
  plan,
  autoOpenSosToken = 0,
}: SafetyEmergencyViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [contactNotice, setContactNotice] = useState<string | null>(null);

  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [sosLocation, setSosLocation] = useState<{
    lat: number;
    lng: number;
    accuracyMeters?: number;
    capturedAt?: string;
  } | null>(null);
  const [sosLocStatus, setSosLocStatus] = useState<'idle' | 'loading' | 'success' | 'denied' | 'error'>('idle');
  const [sosLocError, setSosLocError] = useState<string | null>(null);
  const [sosAlertConfirmed, setSosAlertConfirmed] = useState(false);
  const [sosShareFeedback, setSosShareFeedback] = useState<string | null>(null);
  const [customNote, setCustomNote] = useState('');

  const contactPickerSupported = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    const nav = navigator as unknown as ContactPickerNavigator;
    return Boolean(nav.contacts && typeof nav.contacts.select === 'function');
  }, []);

  const selectedSosContacts = useMemo(
    () => contacts.filter((c) => c.selectedForSos && sanitizeDialPhone(c.phone)),
    [contacts]
  );

  // Open explicit SOS confirmation modal when requested via voice (never sends automatically)
  useEffect(() => {
    if (autoOpenSosToken > 0) {
      setSosAlertConfirmed(false);
      setSosShareFeedback(null);
      setSosModalOpen(true);
    }
  }, [autoOpenSosToken]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setPhone('');
    setRelation('');
    setFormError(null);
  };

  const handleSaveContact = () => {
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    if (!cleanName) {
      setFormError('Please enter the contact name.');
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 7) {
      setFormError('Please enter a valid phone number (at least 7 digits).');
      return;
    }
    setFormError(null);

    if (editingId) {
      onSaveContacts(
        contacts.map((c) =>
          c.id === editingId
            ? { ...c, name: cleanName, phone: cleanPhone, relation: relation.trim() }
            : c
        )
      );
      setContactNotice('Contact updated on this device.');
    } else {
      const next: SavedEmergencyContact = {
        id: `ec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        phone: cleanPhone,
        relation: relation.trim(),
        selectedForSos: true,
      };
      onSaveContacts([...contacts, next]);
      setContactNotice(`${cleanName} added and selected for SOS.`);
    }
    resetForm();
    setTimeout(() => setContactNotice(null), 2800);
  };

  const handleEditContact = (c: SavedEmergencyContact) => {
    setEditingId(c.id);
    setName(c.name);
    setPhone(c.phone);
    setRelation(c.relation);
    setFormError(null);
  };

  const handleDeleteContact = (id: string) => {
    onSaveContacts(contacts.filter((c) => c.id !== id));
    if (editingId === id) resetForm();
  };

  const handleToggleSelectForSos = (id: string) => {
    onSaveContacts(
      contacts.map((c) => (c.id === id ? { ...c, selectedForSos: !c.selectedForSos } : c))
    );
  };

  const handlePickFromDevice = async () => {
    setFormError(null);
    setContactNotice(null);
    const nav = navigator as unknown as ContactPickerNavigator;
    if (!nav.contacts || typeof nav.contacts.select !== 'function') {
      setFormError('Device contact picker is not supported in this browser. Please add contacts manually below.');
      return;
    }
    try {
      const picked = await nav.contacts.select(['name', 'tel'], { multiple: true });
      if (!picked || picked.length === 0) return;
      const added: SavedEmergencyContact[] = [];
      for (const item of picked) {
        const pickedName = item.name?.[0]?.trim() || 'Emergency Contact';
        const pickedTel = item.tel?.[0]?.trim() || '';
        if (pickedTel.replace(/\D/g, '').length < 7) continue;
        if (contacts.some((c) => sanitizeDialPhone(c.phone) === sanitizeDialPhone(pickedTel))) {
          continue;
        }
        added.push({
          id: `ec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: pickedName,
          phone: pickedTel,
          relation: 'Device contact',
          selectedForSos: true,
        });
      }
      if (added.length > 0) {
        onSaveContacts([...contacts, ...added]);
        setContactNotice(`Added ${added.length} contact${added.length > 1 ? 's' : ''} from your device.`);
      } else {
        setContactNotice('No new valid phone numbers were selected.');
      }
    } catch {
      setFormError('Could not open device contacts. You can add contacts manually below.');
    }
  };

  const handleAttachLocation = () => {
    setSosLocError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setSosLocation(null);
      setSosLocStatus('error');
      setSosLocError(
        'Geolocation is not supported in this browser. You can still share your SOS alert without GPS coordinates.'
      );
      return;
    }
    setSosLocStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const now = getIndiaNow();
        setSosLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
          capturedAt: `${now.dateStr} ${formatMinutesTo12h(now.minutesFromMidnight)} IST`,
        });
        setSosLocStatus('success');
        setSosLocError(null);
      },
      (err) => {
        setSosLocation(null);
        if (err.code === err.PERMISSION_DENIED) {
          setSosLocStatus('denied');
          setSosLocError(
            'Location permission denied. No GPS coordinates were attached. Enable Location in browser site settings and tap Retry, or continue without location and type your landmark below.'
          );
        } else if (err.code === err.TIMEOUT) {
          setSosLocStatus('error');
          setSosLocError(
            'GPS request timed out. Tap Retry in an open area, or send SOS without location and add your landmark below.'
          );
        } else {
          setSosLocStatus('error');
          setSosLocError(
            'GPS location is currently unavailable. Tap Retry, or send SOS without location and add your landmark below.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleConfirmSos = () => {
    setSosAlertConfirmed(true);
    setSosShareFeedback(null);
    // Request a fresh GPS reading immediately when the user confirms SOS
    handleAttachLocation();
  };

  const closeSosModal = () => {
    setSosModalOpen(false);
    setSosAlertConfirmed(false);
    setSosShareFeedback(null);
    setSosLocError(null);
    if (!sosLocation) {
      setSosLocStatus('idle');
    }
  };

  const buildSosMessage = () => {
    const now = getIndiaNow();
    const lines = [
      'SOS ALERT — I need help right now.',
      `Time (IST): ${now.dateStr} ${formatMinutesTo12h(now.minutesFromMidnight)}`,
    ];
    const dest = activeDestinationName || plan?.slip.venue || plan?.destinationStop.name;
    if (dest) {
      lines.push(`Destination: ${dest}`);
    }
    if (sosLocation) {
      lines.push(
        `Current GPS Location: https://maps.google.com/?q=${sosLocation.lat.toFixed(6)},${sosLocation.lng.toFixed(6)}${
          sosLocation.accuracyMeters ? ` (±${sosLocation.accuracyMeters}m)` : ''
        }`
      );
    } else {
      lines.push('Current GPS Location: Not attached (GPS unavailable or permission denied).');
    }
    if (customNote.trim()) {
      lines.push(`Landmark / Note: ${customNote.trim()}`);
    }
    lines.push('Sent from Parchi-to-Journey. Emergency Helpline: 112 | Women Helpline: 181');
    return lines.join('\n');
  };

  const sosMessage = buildSosMessage();
  const smsRecipients = selectedSosContacts
    .map((c) => sanitizeDialPhone(c.phone))
    .filter(Boolean)
    .join(',');
  const smsHref = smsRecipients
    ? `sms:${smsRecipients}?body=${encodeURIComponent(sosMessage)}`
    : `sms:?body=${encodeURIComponent(sosMessage)}`;

  const handleNativeShare = async () => {
    setSosShareFeedback(null);
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      setSosShareFeedback('Native share sheet is not supported in this browser. Use WhatsApp or SMS below.');
      return;
    }
    try {
      await navigator.share({
        title: 'SOS Emergency Alert — Parchi-to-Journey',
        text: sosMessage,
      });
      setSosShareFeedback('Share sheet opened. Confirm you pressed Send inside your chosen app — this app cannot verify delivery.');
    } catch (err: unknown) {
      const errName =
        typeof err === 'object' && err !== null && 'name' in err
          ? String((err as { name: unknown }).name)
          : '';
      if (errName !== 'AbortError') {
        setSosShareFeedback('Could not open device sharing. Please use the WhatsApp or SMS buttons below.');
      }
    }
  };

  const tripShareText = plan
    ? `Checking in — ${plan.whatsappMessage}`
    : `Checking in from Parchi-to-Journey.${activeDestinationName ? ` Heading to ${activeDestinationName}.` : ''} I am travelling in Chhatrapati Sambhajinagar and will message when I reach.`;

  return (
    <div className="space-y-6">
      {/* Prominent SOS Emergency Trigger Banner */}
      <section className="rounded-2xl border-2 border-red-300 bg-red-50/80 p-5 sm:p-6 dark:border-red-700/80 dark:bg-red-950/30">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-red-800 dark:text-red-300">
              Emergency SOS
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-[#0B1F3A] dark:text-white sm:text-2xl">
              Need immediate help?
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-700 dark:text-slate-200">
              Prepares an alert with timestamp, destination, and optional GPS map link for your selected contacts ({selectedSosContacts.length} selected). You will be asked to confirm before opening any messaging app.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <a
              href="tel:112"
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-[15px] font-bold text-white hover:bg-red-600"
            >
              <Phone className="h-5 w-5" />
              <span>Call 112</span>
            </a>
            <button
              type="button"
              onClick={() => {
                setSosAlertConfirmed(false);
                setSosShareFeedback(null);
                setSosModalOpen(true);
              }}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-5 py-3 text-[15px] font-bold text-white hover:bg-[#163056] dark:bg-red-500 dark:text-white"
            >
              <AlertTriangle className="h-5 w-5" />
              <span>Trigger SOS Alert</span>
            </button>
          </div>
        </div>
      </section>

      {/* Personal Emergency Contacts (Add / Edit / Select / Remove / Device Picker) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#0F1E35]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A] dark:text-white">
              <Users className="h-5 w-5 text-[#0D7377] dark:text-teal-300" />
              <span>Emergency contacts ({contacts.length})</span>
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Saved only on this device. Check the box next to each person who should receive your SOS alert.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handlePickFromDevice()}
            disabled={!contactPickerSupported}
            title={
              contactPickerSupported
                ? 'Choose contacts from your phone'
                : 'Device contact picker is only supported on supported mobile browsers (e.g. Android Chrome)'
            }
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#0D7377]/40 bg-teal-50 px-3.5 text-xs font-bold text-[#0D7377] hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-55 dark:border-teal-500/40 dark:bg-teal-950/40 dark:text-teal-200"
          >
            <UserPlus className="h-4 w-4" />
            <span>{contactPickerSupported ? 'Pick from device' : 'Device picker unavailable'}</span>
          </button>
        </div>

        {/* Saved Contacts List */}
        {contacts.length > 0 ? (
          <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
            {contacts.map((c) => {
              const dial = sanitizeDialPhone(c.phone);
              const waPhone = sanitizeWhatsAppPhone(c.phone);
              return (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={c.selectedForSos}
                      onChange={() => handleToggleSelectForSos(c.id)}
                      className="h-5 w-5 shrink-0 accent-red-600"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold text-[#0B1F3A] dark:text-white">
                        {c.name}{' '}
                        {c.relation && (
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            · {c.relation}
                          </span>
                        )}
                      </p>
                      <p className="font-mono text-xs text-slate-600 dark:text-slate-300">
                        {c.phone}
                        {c.selectedForSos ? ' · Selected for SOS' : ''}
                      </p>
                    </div>
                  </label>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {dial && (
                      <a
                        href={`tel:${dial}`}
                        aria-label={`Call ${c.name}`}
                        className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-200 text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:text-emerald-300"
                      >
                        <Phone className="h-4 w-4" />
                      </a>
                    )}
                    {waPhone && (
                      <a
                        href={`https://wa.me/${waPhone}?text=${encodeURIComponent(tripShareText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Share trip on WhatsApp with ${c.name}`}
                        className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                      >
                        <Share2 className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEditContact(c)}
                      aria-label={`Edit ${c.name}`}
                      className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteContact(c.id)}
                      aria-label={`Remove ${c.name}`}
                      className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-300">
            No emergency contacts saved yet. Add a family member or friend below so you can alert them quickly.
          </p>
        )}

        {/* Add / Edit Contact Form */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-[#0B1628]">
          <p className="text-sm font-bold text-[#0B1F3A] dark:text-white">
            {editingId ? 'Edit contact' : 'Add a contact manually'}
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="ec-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Name <span className="text-red-600">*</span>
              </label>
              <input
                id="ec-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Sister / Friend"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0F1E35] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="ec-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Mobile number <span className="text-red-600">*</span>
              </label>
              <input
                id="ec-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0F1E35] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="ec-rel" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Relationship (optional)
              </label>
              <input
                id="ec-rel"
                type="text"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
                placeholder="e.g., Mother, Roommate"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0F1E35] dark:text-white"
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="mt-2 text-xs font-semibold text-red-700 dark:text-red-300">
              {formError}
            </p>
          )}
          {contactNotice && (
            <p role="status" className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Check className="h-3.5 w-3.5" />
              {contactNotice}
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSaveContact}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0B1F3A] px-5 text-sm font-semibold text-white hover:bg-[#132B4F] dark:bg-teal-400 dark:text-[#071120]"
            >
              <Plus className="h-4 w-4" />
              <span>{editingId ? 'Save Changes' : 'Add Contact'}</span>
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 dark:border-slate-600 dark:bg-[#0F1E35] dark:text-slate-200"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Night Travel Mode Control */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#0F1E35]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-[#0D7377] dark:text-teal-300">
                Night Travel Mode
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#0B1F3A] dark:text-white">
                Safer evening travel
              </h2>
            </div>
            <button
              type="button"
              onClick={onToggleNightMode}
              aria-pressed={nightMode}
              className={`inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                nightMode
                  ? 'bg-teal-400 text-[#071120] hover:bg-teal-300'
                  : 'bg-[#0B1F3A] text-white hover:bg-[#132B4F]'
              }`}
            >
              {nightMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span>{nightMode ? 'Day Mode' : 'Night Mode'}</span>
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Activates automatically between 19:00 and 06:00. No live tracking or guaranteed safety is claimed.
          </p>

          <ul className="mt-4 divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {NIGHT_CHECKLIST.map((tip, i) => (
              <li key={i} className="flex items-start gap-3 py-2.5 text-sm text-slate-700 dark:text-slate-200">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#0D7377] dark:text-teal-300" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Official Emergency Helplines */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#0F1E35]">
          <h3 className="text-lg font-bold text-[#0B1F3A] dark:text-white">
            Emergency &amp; public helplines (India)
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Tap any number to open your phone dialer directly.
          </p>

          <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
            {EMERGENCY_CONTACTS.map((contact) => (
              <div
                key={contact.id}
                className="flex items-center justify-between gap-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-[#0B1F3A] dark:text-white">
                    {contact.label}
                  </p>
                  <p className="font-marathi text-sm text-[#0D7377] dark:text-teal-300">
                    {contact.marathiLabel}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {contact.description}
                  </p>
                </div>
                <a
                  href={`tel:${contact.number}`}
                  className="inline-flex min-h-[46px] min-w-[88px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 font-mono text-base font-bold tabular-nums text-white transition-colors hover:bg-emerald-600"
                >
                  <Phone className="h-4 w-4 shrink-0" />
                  <span>{contact.number}</span>
                </a>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Clear DEMO DATA Disclosure */}
      <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-[#0B1628] dark:text-slate-300">
        <p className="font-bold text-[#0B1F3A] dark:text-white">About emergency alerts &amp; transport data</p>
        <p className="mt-1">
          SOS buttons open WhatsApp, SMS, or your device share sheet with the alert pre-filled. You must press Send manually inside that app — Parchi-to-Journey cannot confirm message delivery without a connected messaging provider.
        </p>
        <p className="mt-1">{DEMO_DATA_DISCLAIMER}</p>
      </section>

      {/* SOS Confirmation Modal (prevents accidental activation) */}
      {sosModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071120]/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm SOS Emergency Alert"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-red-400 bg-white p-5 shadow-2xl sm:p-6 dark:border-red-600 dark:bg-[#0F1E35]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-red-700 dark:text-red-300">
                  Confirmation Required
                </p>
                <h2 className="mt-0.5 text-xl font-bold text-[#0B1F3A] dark:text-white">
                  Prepare SOS Alert
                </h2>
              </div>
              <button
                type="button"
                onClick={closeSosModal}
                aria-label="Close SOS confirmation"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {/* Recipients summary */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-[#0B1628]">
                <p className="font-bold text-[#0B1F3A] dark:text-white">
                  Selected recipients ({selectedSosContacts.length})
                </p>
                {selectedSosContacts.length > 0 ? (
                  <p className="mt-1 text-slate-700 dark:text-slate-200">
                    {selectedSosContacts.map((c) => `${c.name} (${c.phone})`).join(', ')}
                  </p>
                ) : (
                  <p className="mt-1 text-amber-800 dark:text-amber-200">
                    No contacts selected yet. WhatsApp / SMS will open so you can pick a recipient manually, or close this dialog and check a contact.
                  </p>
                )}
              </div>

              {/* Live GPS status (real navigator.geolocation only, never fabricated) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-[#0B1628]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MapPin
                      className={`h-4 w-4 shrink-0 ${
                        sosLocStatus === 'success'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : sosLocStatus === 'denied' || sosLocStatus === 'error'
                            ? 'text-amber-600 dark:text-amber-300'
                            : 'text-[#0D7377] dark:text-teal-300'
                      }`}
                    />
                    <span className="font-semibold text-[#0B1F3A] dark:text-white">
                      {sosLocStatus === 'loading'
                        ? 'Fetching fresh GPS coordinates…'
                        : sosLocStatus === 'success' && sosLocation
                          ? `Real GPS attached (${sosLocation.lat.toFixed(5)}, ${sosLocation.lng.toFixed(5)}${sosLocation.accuracyMeters ? ` · ±${sosLocation.accuracyMeters}m` : ''})`
                          : sosLocStatus === 'denied'
                            ? 'Location permission denied (no GPS attached)'
                            : sosLocStatus === 'error'
                              ? 'GPS unavailable (no coordinates attached)'
                              : 'Fresh GPS will be requested on confirmation'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAttachLocation}
                    disabled={sosLocStatus === 'loading'}
                    className="inline-flex min-h-[34px] items-center rounded-lg bg-[#0D7377] px-3 font-bold text-white hover:bg-[#0B5F63] disabled:opacity-60"
                  >
                    {sosLocStatus === 'loading'
                      ? 'Getting GPS…'
                      : sosLocStatus === 'denied' || sosLocStatus === 'error'
                        ? 'Retry GPS'
                        : sosLocation
                          ? 'Refresh GPS'
                          : 'Get GPS Now'}
                  </button>
                </div>
                {sosLocStatus === 'success' && sosLocation && (
                  <p className="mt-1.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                    Captured {sosLocation.capturedAt}.{' '}
                    <a
                      href={`https://maps.google.com/?q=${sosLocation.lat.toFixed(6)},${sosLocation.lng.toFixed(6)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold underline"
                    >
                      Verify on Google Maps
                    </a>
                  </p>
                )}
                {sosLocError && (
                  <p role="alert" className="mt-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-200">
                    {sosLocError}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="sos-note" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Optional landmark / note
                </label>
                <input
                  id="sos-note"
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="e.g., Near Kranti Chowk bus shelter"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
                />
              </div>

              {/* Message Preview */}
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Message preview
                </p>
                <pre className="mt-1 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-100">
                  {sosMessage}
                </pre>
              </div>

              {!sosAlertConfirmed ? (
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleConfirmSos}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-red-700 px-5 text-sm font-bold text-white hover:bg-red-600"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    <span>Yes, confirm SOS &amp; fetch GPS</span>
                  </button>
                  <button
                    type="button"
                    onClick={closeSosModal}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 dark:border-slate-600 dark:bg-[#0B1628] dark:text-slate-200"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5 border-t border-red-200 pt-3 dark:border-red-800">
                  <p className="rounded-lg bg-amber-50 p-2.5 text-xs font-semibold text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
                    Important: Clicking below opens your messaging app with the message pre-filled. You MUST press <strong>Send</strong> manually inside that app. Delivery cannot be verified automatically.
                  </p>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <a
                      href="tel:112"
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-600"
                    >
                      <Phone className="h-4 w-4" />
                      <span>Call 112 Now</span>
                    </a>
                    <a
                      href={smsHref}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-4 text-sm font-bold text-white hover:bg-[#152E54]"
                    >
                      <MessageSquare className="h-4 w-4" />
                      <span>Open SMS App</span>
                    </a>
                  </div>

                  {/* Per-recipient WhatsApp buttons so every selected contact is reachable */}
                  {selectedSosContacts.length > 0 ? (
                    <div className="space-y-1.5">
                      {selectedSosContacts.map((c) => {
                        const wa = sanitizeWhatsAppPhone(c.phone);
                        return (
                          <a
                            key={c.id}
                            href={`https://wa.me/${wa}?text=${encodeURIComponent(sosMessage)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-600"
                          >
                            <Share2 className="h-4 w-4" />
                            <span>Open WhatsApp for {c.name}</span>
                          </a>
                        );
                      })}
                    </div>
                  ) : (
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(sosMessage)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-600"
                    >
                      <Share2 className="h-4 w-4" />
                      <span>Open WhatsApp</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>Native Device Share</span>
                  </button>

                  {sosShareFeedback && (
                    <p role="status" className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      {sosShareFeedback}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
