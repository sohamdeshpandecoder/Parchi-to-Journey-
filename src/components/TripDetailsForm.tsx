import {
  Accessibility,
  ArrowRight,
  CheckCircle2,
  Clock,
  Footprints,
  Lightbulb,
  MapPin,
  Users,
} from 'lucide-react';
import { DEMO_STOPS } from '../data/demoTransport';
import { isValidIsoDate, resolveDestinationStop } from '../lib/planner';
import type {
  AccessibilityPreferences,
  DocumentType,
  SlipDetails,
} from '../types/journey';

interface TripDetailsFormProps {
  slip: SlipDetails;
  onChangeSlip: (next: SlipDetails) => void;
  detailsConfirmed: boolean;
  onToggleConfirmed: (confirmed: boolean) => void;
  startStopId: string;
  onChangeStartStop: (id: string) => void;
  manualDestStopId: string;
  onChangeManualDestStop: (id: string) => void;
  durationHours: number;
  onChangeDurationHours: (hours: number) => void;
  preferences: AccessibilityPreferences;
  onChangePreferences: (next: AccessibilityPreferences) => void;
  onCalculate: () => void;
}

const DOC_TYPES: { id: DocumentType; label: string }[] = [
  { id: 'hospital_appointment', label: 'Hospital Slip' },
  { id: 'exam_hall_ticket', label: 'Exam Hall Ticket' },
  { id: 'other', label: 'Other Visit' },
];

interface PrefItem {
  key: keyof AccessibilityPreferences;
  label: string;
  description: string;
  icon: typeof Accessibility;
}

const PRIMARY_PREFS: PrefItem[] = [
  {
    key: 'wheelchairStepFree',
    label: "I can't climb steps.",
    description:
      'Excludes routes marked not low-floor. Routes with unknown data stay visible and display "Accessibility not verified".',
    icon: Accessibility,
  },
  {
    key: 'lessWalking',
    label: 'I prefer less walking.',
    description:
      'Prioritises routes with shorter total walking time to and from the bus stops.',
    icon: Footprints,
  },
];

const EXTRA_PREFS: PrefItem[] = [
  {
    key: 'prioritySeating',
    label: 'Priority seat note',
    description: 'Adds a polite seating request to the Marathi conductor card.',
    icon: Users,
  },
  {
    key: 'wellLitStopsOnly',
    label: 'Well-lit stops (Night)',
    description: 'Shows only corridors flagged well-lit for evening travel in DEMO data.',
    icon: Lightbulb,
  },
];

function SegmentedSwitchRow({
  item,
  checked,
  onToggle,
  prominent = false,
}: {
  item: PrefItem;
  checked: boolean;
  onToggle: () => void;
  prominent?: boolean;
}) {
  const Icon = item.icon;
  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
        checked
          ? 'border-[#0D7377] bg-[#0D7377]/6 dark:border-teal-400 dark:bg-teal-400/10'
          : prominent
            ? 'border-slate-200 bg-[#F8FAFB] dark:border-slate-700 dark:bg-[#0B1628]'
            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1628]'
      }`}
    >
      <div className="flex items-start gap-3.5">
        <span
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            checked
              ? 'bg-[#0D7377] text-white dark:bg-teal-400 dark:text-[#071120]'
              : 'border border-slate-200 bg-white text-[#0D7377] dark:border-slate-700 dark:bg-[#13233D] dark:text-teal-300'
          }`}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p
            className={`font-bold text-[#0B1F3A] dark:text-white ${
              prominent ? 'text-base sm:text-[17px]' : 'text-[15px]'
            }`}
          >
            {item.label}
          </p>
          <p className="mt-0.5 text-sm leading-snug text-slate-600 dark:text-slate-300">
            {item.description}
          </p>
        </div>
      </div>

      {/* Calm Off | On segmented toggle inspired by senior-friendly UI */}
      <div
        role="switch"
        aria-checked={checked}
        aria-label={item.label}
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
        className="inline-flex min-h-[44px] w-fit shrink-0 cursor-pointer items-center self-end rounded-xl border border-slate-200 bg-white p-1 sm:self-center dark:border-slate-700 dark:bg-[#0F1E35]"
      >
        <span
          className={`inline-flex min-h-[36px] min-w-[52px] items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors ${
            !checked
              ? 'bg-[#0B1F3A] text-white dark:bg-slate-600 dark:text-white'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          Off
        </span>
        <span
          className={`inline-flex min-h-[36px] min-w-[52px] items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors ${
            checked
              ? 'bg-[#0D7377] text-white dark:bg-teal-400 dark:text-[#071120]'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          On
        </span>
      </div>
    </div>
  );
}

export function TripDetailsForm({
  slip,
  onChangeSlip,
  detailsConfirmed,
  onToggleConfirmed,
  startStopId,
  onChangeStartStop,
  manualDestStopId,
  onChangeManualDestStop,
  durationHours,
  onChangeDurationHours,
  preferences,
  onChangePreferences,
  onCalculate,
}: TripDetailsFormProps) {
  const autoMatch = resolveDestinationStop(slip, manualDestStopId || null);

  const togglePref = (key: keyof AccessibilityPreferences) => {
    onChangePreferences({
      ...preferences,
      [key]: !preferences[key],
    });
  };

  const isDateValid = isValidIsoDate(slip.date ?? '');
  const isTimeValid = /^([01]\d|2[0-3]):[0-5]\d$/.test((slip.reportingTime ?? '').trim());
  const hasVenueOrStop = Boolean(slip.venue.trim() || manualDestStopId);
  const hasStartStop = Boolean(startStopId.trim());

  const missingFields: string[] = [];
  if (!hasVenueOrStop) missingFields.push('Venue / Hospital / Exam Centre (or choose a destination bus stop)');
  if (!isDateValid) missingFields.push('Appointment / Exam date');
  if (!isTimeValid) missingFields.push('Reporting time (HH:MM)');
  if (!hasStartStop) missingFields.push('Starting bus stop');

  const hasRequiredFields = missingFields.length === 0;
  const canCalculate = hasRequiredFields && detailsConfirmed;

  return (
    <form
      id="trip-details-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (canCalculate) {
          onCalculate();
        }
      }}
      className="relative z-10 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#0F1E35]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-[#0D7377] dark:text-teal-300">
            Step 2 of 2 · Confirm details
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-[#0B1F3A] dark:text-white sm:text-2xl">
            Check trip details &amp; bus stops
          </h2>
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {slip.source === 'gemini'
            ? 'Extracted from slip · edit any field'
            : slip.source === 'sample_demo'
              ? 'DEMO sample entry · editable'
              : 'Manual entry'}
        </span>
      </div>

      {slip.confidenceNote && (
        <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-200">
          {slip.confidenceNote}
        </p>
      )}

      {/* Document Type Segmented Control */}
      <div className="mt-5">
        <label className="block text-sm font-semibold text-[#0B1F3A] dark:text-slate-100">
          Document type
        </label>
        <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-[#0B1628]">
          {DOC_TYPES.map((type) => {
            const active = slip.documentType === type.id;
            return (
              <button
                key={type.id}
                type="button"
                onClick={() => onChangeSlip({ ...slip, documentType: type.id })}
                className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? 'bg-white text-[#0B1F3A] shadow-sm dark:bg-[#1A2F50] dark:text-white'
                    : 'text-slate-600 hover:text-[#0B1F3A] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {type.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Extracted Editable Fields */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="candidate-name-input"
            className="block text-sm font-semibold text-[#0B1F3A] dark:text-slate-100"
          >
            Name <span className="font-normal text-slate-500 dark:text-slate-400">(optional, if on slip)</span>
          </label>
          <input
            id="candidate-name-input"
            type="text"
            value={slip.candidateName ?? ''}
            onChange={(e) => onChangeSlip({ ...slip, candidateName: e.target.value })}
            placeholder="Not detected — leave blank if unneeded"
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-[#0B1628] dark:text-white dark:placeholder:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor="exam-hospital-input"
            className="block text-sm font-semibold text-[#0B1F3A] dark:text-slate-100"
          >
            Exam / Hospital name <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
          </label>
          <input
            id="exam-hospital-input"
            type="text"
            value={slip.departmentOrExam ?? ''}
            onChange={(e) => onChangeSlip({ ...slip, departmentOrExam: e.target.value })}
            placeholder="e.g., MHT-CET or General Medicine OPD"
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-[#0B1628] dark:text-white dark:placeholder:text-slate-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="venue-input"
            className="block text-sm font-semibold text-[#0B1F3A] dark:text-slate-100"
          >
            Venue / Hospital / Exam Centre
          </label>
          <input
            id="venue-input"
            type="text"
            value={slip.venue}
            onChange={(e) => onChangeSlip({ ...slip, venue: e.target.value })}
            placeholder="e.g., Government Medical College OPD or Exam Hall"
            aria-invalid={!hasVenueOrStop}
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-[#0B1628] dark:text-white dark:placeholder:text-slate-500"
          />
          {!hasVenueOrStop && (
            <p className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
              Enter a venue name or choose a destination bus stop below.
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="address-input"
            className="block text-sm font-semibold text-[#0B1F3A] dark:text-slate-100"
          >
            Address / Area
          </label>
          <input
            id="address-input"
            type="text"
            value={slip.address}
            onChange={(e) => onChangeSlip({ ...slip, address: e.target.value })}
            placeholder="Road, locality, or landmark in Chhatrapati Sambhajinagar"
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-[#0B1628] dark:text-white dark:placeholder:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor="date-input"
            className="block text-sm font-semibold text-[#0B1F3A] dark:text-slate-100"
          >
            Appointment / Exam date
          </label>
          <input
            id="date-input"
            type="date"
            value={slip.date}
            onChange={(e) => onChangeSlip({ ...slip, date: e.target.value })}
            aria-invalid={!isDateValid}
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base tabular-nums text-[#0B1F3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-[#0B1628] dark:text-white"
          />
          {!isDateValid && (
            <p className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
              Please select a valid exam or appointment date.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="time-input"
            className="flex items-center gap-1.5 text-sm font-semibold text-[#0B1F3A] dark:text-slate-100"
          >
            <Clock className="h-4 w-4 text-[#0D7377] dark:text-teal-300" />
            <span>Reporting time</span>
          </label>
          <input
            id="time-input"
            type="time"
            value={slip.reportingTime}
            onChange={(e) => onChangeSlip({ ...slip, reportingTime: e.target.value })}
            aria-invalid={!isTimeValid}
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base tabular-nums text-[#0B1F3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-[#0B1628] dark:text-white"
          />
          {!isTimeValid && (
            <p className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
              Please select a valid reporting time (HH:MM).
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="duration-select"
            className="block text-sm font-semibold text-[#0B1F3A] dark:text-slate-100"
          >
            Expected stay (for return bus)
          </label>
          <select
            id="duration-select"
            value={durationHours}
            onChange={(e) => onChangeDurationHours(Number(e.target.value))}
            className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-[#0B1F3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-[#0B1628] dark:text-white"
          >
            <option value={1}>About 1 hour</option>
            <option value={2}>About 2 hours</option>
            <option value={3}>About 3 hours</option>
            <option value={4}>About 4 hours</option>
            <option value={5}>About 5 hours</option>
          </select>
        </div>
      </div>

      {/* Bus Stop Selectors (DEMO DATA) */}
      <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#0B1F3A] dark:text-white">
            <MapPin className="h-5 w-5 text-[#0D7377] dark:text-teal-300" />
            <span>Select bus stops</span>
          </h3>
          <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
            DEMO DATA stops
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="start-stop-select"
              className="block text-sm font-semibold text-[#0B1F3A] dark:text-slate-100"
            >
              Starting bus stop
            </label>
            <select
              id="start-stop-select"
              value={startStopId}
              onChange={(e) => onChangeStartStop(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-[#0B1F3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-[#0B1628] dark:text-white"
            >
              {DEMO_STOPS.map((stop) => (
                <option key={stop.id} value={stop.id}>
                  {stop.name} — {stop.area}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="dest-stop-select"
              className="block text-sm font-semibold text-[#0B1F3A] dark:text-slate-100"
            >
              Destination bus stop
            </label>
            <select
              id="dest-stop-select"
              value={manualDestStopId}
              onChange={(e) => onChangeManualDestStop(e.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-[#0B1F3A] focus:border-[#0D7377] focus:outline-none dark:border-slate-700 dark:bg-[#0B1628] dark:text-white"
            >
              <option value="">
                Auto-match from slip ({autoMatch.stop.name})
              </option>
              {DEMO_STOPS.map((stop) => (
                <option key={stop.id} value={stop.id}>
                  {stop.name} — {stop.area}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {autoMatch.note}
        </p>
      </div>

      {/* Accessibility Preferences */}
      <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-[#0B1F3A] dark:text-white">
              Accessibility preferences
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Tailor your bus search for easier boarding and shorter walks. Unverified routes are never labelled accessible.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {PRIMARY_PREFS.map((item) => (
            <SegmentedSwitchRow
              key={item.key}
              item={item}
              checked={preferences[item.key]}
              onToggle={() => togglePref(item.key)}
              prominent
            />
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {EXTRA_PREFS.map((item) => (
            <SegmentedSwitchRow
              key={item.key}
              item={item}
              checked={preferences[item.key]}
              onToggle={() => togglePref(item.key)}
            />
          ))}
        </div>
      </div>

      {/* Mandatory Explicit Confirmation Gate */}
      <div className="mt-7 border-t border-slate-200 pt-5 dark:border-slate-800">
        {!hasRequiredFields && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-950 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-100"
          >
            <p className="font-bold">Complete these required fields before calculating:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {missingFields.map((field) => (
                <li key={field}>{field}</li>
              ))}
            </ul>
          </div>
        )}

        <label
          htmlFor="confirm-details-checkbox"
          className={`flex min-h-[60px] w-full cursor-pointer select-none items-start gap-3.5 rounded-xl border-2 p-4 text-left transition-colors ${
            detailsConfirmed
              ? 'border-emerald-600 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-950/35'
              : 'border-amber-300 bg-amber-50/70 hover:bg-amber-50 dark:border-amber-600/60 dark:bg-[#161F31] dark:hover:bg-[#1C2840]'
          }`}
        >
          <input
            id="confirm-details-checkbox"
            type="checkbox"
            checked={detailsConfirmed}
            onChange={(e) => onToggleConfirmed(e.target.checked)}
            className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-emerald-600"
          />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 text-[15px] font-bold text-[#0B1F3A] dark:text-white">
              {detailsConfirmed && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />}
              <span>I have checked and confirmed these details</span>
            </span>
            <span className="mt-0.5 block text-xs leading-snug text-slate-600 dark:text-slate-300">
              Confirm venue, address, date, and reporting time to unlock journey planning. Editing any field resets this confirmation.
            </span>
          </span>
        </label>

        <button
          id="calculate-journey-btn"
          type="submit"
          disabled={!canCalculate}
          className="mt-4 inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-6 py-3.5 text-base font-bold text-white transition-colors hover:bg-[#132B4F] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-emerald-600 dark:text-white dark:hover:bg-emerald-500"
        >
          <span>Calculate Main &amp; Backup Bus</span>
          <ArrowRight className="h-5 w-5 shrink-0" />
        </button>
        <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
          {!hasRequiredFields
            ? 'Fill in the missing required fields above, then confirm.'
            : !detailsConfirmed
              ? 'Check the confirmation box above to enable Calculate Main & Backup Bus.'
              : 'Ready — routes and fares are calculated deterministically using local DEMO DATA.'}
        </p>
      </div>
    </form>
  );
}
