import {
  AlertTriangle,
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  ASSISTANCE_OPTIONS,
  DEMO_RIDE_PROVIDERS,
  PASSENGER_CATEGORIES,
  SIMULATED_REVIEWS_DISCLAIMER,
} from '../data/demoRideProviders';
import {
  calculateRequestPriority,
  createDefaultVerificationState,
  createDemoRideRequest,
  evaluateRideProviders,
  getBusyProviderIds,
  getPublicAssistanceLabel,
  MIN_RECOMMENDED_RATING,
  normalizeLegacyBooking,
  normalizeVerificationState,
  processDemoRideQueue,
  sortEvaluatedProviders,
  type DemoRideSortBy,
  type EvaluatedRideProvider,
} from '../lib/demoRide';
import type {
  AssistancePreference,
  DemoBookingStatus,
  DemoPriorityLevel,
  DemoRideBooking,
  DemoRideMode,
  PassengerCategory,
  PassengerVerificationState,
} from '../types/journey';
import { PassengerVerificationPanel } from './PassengerVerificationPanel';

interface DemoRideSectionProps {
  originName: string;
  destinationName: string;
  distanceKm: number;
  initialStepFree?: boolean;
  initialLessWalking?: boolean;
}

const BOOKINGS_STORAGE_KEY = 'ptj_demo_bookings';
const VERIFICATION_STORAGE_KEY = 'ptj_passenger_verification';

function loadVerification(): PassengerVerificationState {
  try {
    const raw = localStorage.getItem(VERIFICATION_STORAGE_KEY);
    if (!raw) return createDefaultVerificationState();
    return normalizeVerificationState(JSON.parse(raw));
  } catch {
    return createDefaultVerificationState();
  }
}

function loadBookings(verification: PassengerVerificationState): DemoRideBooking[] {
  try {
    const raw = localStorage.getItem(BOOKINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized = parsed
      .map((item, idx) => normalizeLegacyBooking(item, idx + 1, verification))
      .filter((b): b is DemoRideBooking => Boolean(b));
    return processDemoRideQueue(normalized, DEMO_RIDE_PROVIDERS, verification);
  } catch {
    return [];
  }
}

function getAssistanceLabel(id: AssistancePreference): string {
  return ASSISTANCE_OPTIONS.find((a) => a.id === id)?.label ?? id;
}

function formatIstTimestamp(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleTimeString();
  }
}

function priorityBadgeStyle(level: DemoPriorityLevel): string {
  if (level === 'HIGH PRIORITY') {
    return 'border-red-300 bg-red-50 text-red-900 dark:border-red-600/70 dark:bg-red-950/60 dark:text-red-200';
  }
  if (level === 'MEDIUM PRIORITY') {
    return 'border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-500/70 dark:bg-teal-950/60 dark:text-teal-200';
  }
  return 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200';
}

function statusBadgeStyle(status: DemoBookingStatus): string {
  if (status === 'DEMO ASSIGNED') {
    return 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-600/70 dark:bg-emerald-950/60 dark:text-emerald-200';
  }
  if (status === 'WAITING FOR VEHICLE') {
    return 'border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-500/70 dark:bg-amber-950/60 dark:text-amber-200';
  }
  return 'border-slate-300 bg-slate-200 text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200';
}

export function DemoRideSection({
  originName,
  destinationName,
  distanceKm,
  initialStepFree = false,
  initialLessWalking = false,
}: DemoRideSectionProps) {
  const [mode, setMode] = useState<DemoRideMode>('cab');
  const [pickup, setPickup] = useState(originName);
  const [drop, setDrop] = useState(destinationName);
  const [passengerCategory, setPassengerCategory] = useState<PassengerCategory>('general');
  const [assistance, setAssistance] = useState<AssistancePreference[]>(() => {
    const init: AssistancePreference[] = [];
    if (initialStepFree) init.push('wheelchair_accessible');
    if (initialLessWalking) init.push('less_walking');
    return init;
  });
  const [sortBy, setSortBy] = useState<DemoRideSortBy>('rating');
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [expandedReviewsId, setExpandedReviewsId] = useState<string | null>(null);
  const [showExcluded, setShowExcluded] = useState<boolean>(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [queueNotice, setQueueNotice] = useState<string | null>(null);
  const [initialRideState] = useState(() => {
    const initialVerification = loadVerification();
    return {
      verification: initialVerification,
      bookings: loadBookings(initialVerification),
    };
  });
  const [verification, setVerification] = useState<PassengerVerificationState>(
    initialRideState.verification
  );
  const [bookings, setBookings] = useState<DemoRideBooking[]>(initialRideState.bookings);

  // Persist verification state locally and re-validate active queue whenever verification changes
  const handleVerificationChange = (next: PassengerVerificationState) => {
    const safeNext = normalizeVerificationState(next);
    setVerification(safeNext);
    try {
      localStorage.setItem(VERIFICATION_STORAGE_KEY, JSON.stringify(safeNext));
    } catch {
      // ignore quota errors
    }
    setBookings((prev) => processDemoRideQueue(prev, DEMO_RIDE_PROVIDERS, safeNext));
  };

  // Sync pickup / drop when user picks a new route in the planner
  useEffect(() => {
    if (originName) setPickup(originName);
  }, [originName]);
  useEffect(() => {
    if (destinationName) setDrop(destinationName);
  }, [destinationName]);

  // Persist priority queue & booking statuses strictly in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookings));
    } catch {
      // ignore storage quota errors
    }
  }, [bookings]);

  const toggleAssistance = (id: AssistancePreference) => {
    setAssistance((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const currentPriorityPreview = useMemo(
    () => calculateRequestPriority(passengerCategory, assistance, verification),
    [passengerCategory, assistance, verification]
  );

  const busyProviderIds = useMemo(() => getBusyProviderIds(bookings), [bookings]);

  const { recommended, excludedLowRated } = useMemo(
    () =>
      evaluateRideProviders(
        DEMO_RIDE_PROVIDERS,
        mode,
        passengerCategory,
        assistance,
        distanceKm,
        verification
      ),
    [mode, passengerCategory, assistance, distanceKm, verification]
  );

  const sortedRecommended = useMemo(
    () => sortEvaluatedProviders(recommended, sortBy),
    [recommended, sortBy]
  );

  const compatibleCount = useMemo(
    () => sortedRecommended.filter((item) => item.isCompatible).length,
    [sortedRecommended]
  );

  const activeQueue = useMemo(
    () => bookings.filter((b) => b.status !== 'CANCELLED'),
    [bookings]
  );
  const cancelledQueue = useMemo(
    () => bookings.filter((b) => b.status === 'CANCELLED'),
    [bookings]
  );
  const assignedCount = useMemo(
    () => activeQueue.filter((b) => b.status === 'DEMO ASSIGNED').length,
    [activeQueue]
  );
  const waitingCount = useMemo(
    () => activeQueue.filter((b) => b.status === 'WAITING FOR VEHICLE').length,
    [activeQueue]
  );

  const enqueueRequest = (preferredProviderId: string | null) => {
    setBookingError(null);
    setQueueNotice(null);
    const cleanPickup = pickup.trim();
    const cleanDrop = drop.trim();
    if (!cleanPickup || !cleanDrop) {
      setBookingError('Please enter both pickup and destination before submitting a demo ride request.');
      return;
    }

    const nowMs = Date.now();
    const assistanceKey = [...assistance].sort().join(',');
    const duplicate = bookings.find(
      (b) =>
        b.status !== 'CANCELLED' &&
        b.mode === mode &&
        b.pickupName.trim().toLowerCase() === cleanPickup.toLowerCase() &&
        b.dropName.trim().toLowerCase() === cleanDrop.toLowerCase() &&
        b.passengerCategory === passengerCategory &&
        [...b.assistancePreferences].sort().join(',') === assistanceKey &&
        (b.preferredProviderId ?? null) === (preferredProviderId ?? null) &&
        nowMs - b.createdAtMs < 2500
    );
    if (duplicate) {
      setBookingError(
        `Identical request (${duplicate.id}) was just submitted. Please wait a moment before submitting another separate request.`
      );
      return;
    }

    const req = createDemoRideRequest(
      {
        mode,
        pickupName: cleanPickup,
        dropName: cleanDrop,
        distanceKm,
        passengerCategory,
        assistancePreferences: assistance,
        preferredProviderId,
        verification,
        nowMs,
      },
      bookings
    );

    const nextQueue = processDemoRideQueue([...bookings, req], DEMO_RIDE_PROVIDERS, verification);
    setBookings(nextQueue);
    const created = nextQueue.find((b) => b.id === req.id);
    if (created) {
      if (created.status === 'DEMO ASSIGNED') {
        setSelectedProviderId(created.providerId);
        setQueueNotice(
          `Request ${created.id} added at Queue #${created.queuePosition} (${created.priorityLevel}) — DEMO ASSIGNED to ${created.driverName}.`
        );
      } else {
        setQueueNotice(
          `Request ${created.id} added at Queue #${created.queuePosition} (${created.priorityLevel}) — WAITING FOR SUITABLE VEHICLE.`
        );
      }
    }
  };

  const handleRequestRideFromProvider = (evaluated: EvaluatedRideProvider) => {
    if (!evaluated.isCompatible) {
      setBookingError(
        `${evaluated.provider.name} does not meet your required wheelchair-accessible vehicle filter. Please pick a compatible vehicle or use auto-assign.`
      );
      return;
    }
    enqueueRequest(evaluated.provider.id);
  };

  const handleCancelBooking = (bookingId: string) => {
    setQueueNotice(null);
    const updated = bookings.map((b) =>
      b.id === bookingId ? { ...b, status: 'CANCELLED' as const, providerId: null } : b
    );
    const reprocessed = processDemoRideQueue(updated, DEMO_RIDE_PROVIDERS, verification);
    setBookings(reprocessed);
    setQueueNotice(`Cancelled ${bookingId}. Assigned demo vehicle released and queue updated automatically.`);
  };

  const handleReleaseAndReprocess = () => {
    const reprocessed = processDemoRideQueue(bookings, DEMO_RIDE_PROVIDERS, verification);
    setBookings(reprocessed);
    setQueueNotice('Priority queue reprocessed using current verified statuses.');
  };

  const handleRemoveBooking = (bookingId: string) => {
    const filtered = bookings.filter((b) => b.id !== bookingId);
    setBookings(processDemoRideQueue(filtered, DEMO_RIDE_PROVIDERS, verification));
  };

  return (
    <section
      id="demo-ride-section"
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#0F1E35]"
    >
      {/* Header & Honest Simulated Data Disclosure */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0B1F3A] dark:text-white sm:text-lg">
              <Car className="h-5 w-5 text-[#0D7377] dark:text-teal-300" />
              <span>Cab &amp; Auto Priority Scheduling (Demo)</span>
            </h2>
            <span className="inline-flex items-center rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-950 dark:border-amber-500/70 dark:bg-amber-950/60 dark:text-amber-200">
              SIMULATED DEMO DATA
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {SIMULATED_REVIEWS_DISCLAIMER}
          </p>
        </div>
      </div>

      {/* Passenger Verification System (gates all special priorities) */}
      <PassengerVerificationPanel
        verification={verification}
        onChangeVerification={handleVerificationChange}
        currentEvaluation={currentPriorityPreview}
      />

      {/* Mode toggle + Pickup & Drop */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Vehicle type
          </span>
          <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-[#0B1628]">
            {(['cab', 'auto'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  setSelectedProviderId(null);
                  setBookingError(null);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-bold capitalize transition-colors ${
                  mode === m
                    ? 'bg-[#0B1F3A] text-white dark:bg-teal-400 dark:text-[#071120]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m === 'cab' ? 'Cab (8 demo)' : 'Auto (8 demo)'}
              </button>
            ))}
          </div>
        </div>
        <div className="sm:col-span-4">
          <label
            htmlFor="demo-pickup"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Pickup
          </label>
          <input
            id="demo-pickup"
            type="text"
            value={pickup}
            onChange={(e) => setPickup(e.target.value)}
            placeholder="Enter pickup location"
            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
          />
        </div>
        <div className="sm:col-span-4">
          <label
            htmlFor="demo-drop"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Destination
          </label>
          <input
            id="demo-drop"
            type="text"
            value={drop}
            onChange={(e) => setDrop(e.target.value)}
            placeholder="Enter destination"
            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
          />
        </div>
      </div>

      {/* Passenger Category (Private, local-only) + Assistance */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-[#0B1628]">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <p className="text-xs font-bold text-[#0B1F3A] dark:text-white">
            Passenger category (private — used only for local priority scoring)
          </p>
          <span
            className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold ${priorityBadgeStyle(currentPriorityPreview.priorityLevel)}`}
          >
            {currentPriorityPreview.priorityLevel} · Score {currentPriorityPreview.priorityScore}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
          {PASSENGER_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={passengerCategory === cat.id}
              onClick={() => setPassengerCategory(cat.id)}
              className={`min-h-[44px] rounded-xl border px-3 py-2 text-left transition-colors ${
                passengerCategory === cat.id
                  ? 'border-[#0D7377] bg-teal-50 text-[#0B1F3A] dark:border-teal-400 dark:bg-teal-950/50 dark:text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F1E35] dark:text-slate-200'
              }`}
            >
              <span className="block text-xs font-bold">{cat.label}</span>
              <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                {cat.id === 'general'
                  ? 'Default priority'
                  : `Status: ${verification[cat.id].status}`}
              </span>
            </button>
          ))}
        </div>

        {/* Assistance Preferences */}
        <p className="mt-3 text-xs font-bold text-[#0B1F3A] dark:text-white">
          Assistance preferences
        </p>
        <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {ASSISTANCE_OPTIONS.map((opt) => (
            <label
              key={opt.id}
              className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-[#0F1E35] dark:text-slate-200"
            >
              <input
                type="checkbox"
                checked={assistance.includes(opt.id)}
                onChange={() => toggleAssistance(opt.id)}
                className="h-4 w-4 shrink-0 accent-[#0D7377]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            Sensitive gender and disability categories are <strong>never</strong> shown in the public scheduling queue. Only priority level and assistance needs appear.
          </p>
          <button
            type="button"
            onClick={() => enqueueRequest(null)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0B1F3A] px-4 text-xs font-bold text-white hover:bg-[#163158] dark:bg-teal-400 dark:text-[#071120] dark:hover:bg-teal-300"
          >
            <Car className="h-4 w-4" />
            <span>Submit to Priority Queue (Auto-Assign)</span>
          </button>
        </div>
      </div>

      {bookingError && (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950 dark:border-amber-600/70 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{bookingError}</span>
        </p>
      )}

      {queueNotice && (
        <p
          role="status"
          className="mt-3 rounded-xl border border-teal-300 bg-teal-50 p-3 text-xs font-semibold text-teal-950 dark:border-teal-600/70 dark:bg-teal-950/40 dark:text-teal-100"
        >
          {queueNotice}
        </p>
      )}

      {/* CENTRAL DEMO PRIORITY SCHEDULING QUEUE */}
      <div className="mt-4 rounded-2xl border-2 border-[#0D7377]/40 bg-slate-50/70 p-3.5 sm:p-4 dark:border-teal-500/40 dark:bg-[#0B1628]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                DEMO PRIORITY SCHEDULING QUEUE
              </h3>
              <span className="rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-950 dark:border-amber-500/60 dark:bg-amber-950/60 dark:text-amber-200">
                SIMULATED DEMO
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
              Ordered by priority (Tier 1 accessibility/mobility → Tier 2 boarding/extra time → Tier 3 safety priority → Tier 4 standard), with FIFO for equal priorities. Active: <strong>{activeQueue.length}</strong> · Assigned: <strong>{assignedCount}</strong> · Waiting: <strong>{waitingCount}</strong> · Cancelled: <strong>{cancelledQueue.length}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={handleReleaseAndReprocess}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-100 dark:border-slate-600 dark:bg-[#0F1E35] dark:text-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reprocess Queue</span>
          </button>
        </div>

        {activeQueue.length === 0 && cancelledQueue.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-[#0F1E35] dark:text-slate-300">
            Queue is empty. Choose a passenger category and assistance options above and click <strong>Submit to Priority Queue</strong>, or click <strong>Request Ride</strong> on any compatible vehicle below.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {activeQueue.map((b) => (
              <article
                key={b.id}
                className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-[#0F1E35]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex h-6 min-w-[28px] items-center justify-center rounded-md bg-[#0B1F3A] px-1.5 font-mono text-xs font-bold text-white dark:bg-teal-400 dark:text-[#071120]">
                        #{b.queuePosition}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#0B1F3A] dark:text-white">
                        {b.id}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${priorityBadgeStyle(b.priorityLevel)}`}
                      >
                        {b.priorityLevel}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeStyle(b.status)}`}
                      >
                        {b.status}
                      </span>
                      <span className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                        {b.mode} · Score {b.priorityScore}
                      </span>
                    </div>

                    <p className="text-slate-700 dark:text-slate-200">
                      <strong>Route:</strong> {b.pickupName} → {b.dropName} ·{' '}
                      <strong>Requested:</strong> {formatIstTimestamp(b.createdAtMs)} IST
                    </p>

                    <p className="text-slate-600 dark:text-slate-300">
                      <strong>Assistance need (private category hidden):</strong>{' '}
                      {b.priorityReasonPublic}
                      {b.assistancePreferences.length > 0
                        ? ` · ${b.assistancePreferences.map(getPublicAssistanceLabel).join(', ')}`
                        : ''}
                    </p>

                    <p className="text-slate-700 dark:text-slate-200">
                      <strong>Estimated wait:</strong>{' '}
                      {b.estimatedWaitMin !== null
                        ? `~${b.estimatedWaitMin} min (simulated)`
                        : 'Pending suitable vehicle availability'}{' '}
                      ·{' '}
                      {b.status === 'DEMO ASSIGNED' ? (
                        <>
                          <strong>Assigned:</strong> {b.driverName} — {b.vehicleLabel} (
                          {b.rating?.toFixed(1)}★ · Est. ₹{b.estimatedFareRs})
                        </>
                      ) : (
                        <span className="font-bold text-amber-800 dark:text-amber-300">
                          WAITING FOR SUITABLE VEHICLE
                        </span>
                      )}
                    </p>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {b.assignmentNote}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCancelBooking(b.id)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 text-xs font-bold text-red-700 hover:bg-red-50 dark:border-red-700 dark:bg-[#0B1628] dark:text-red-300"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Cancel Ride</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}

            {cancelledQueue.length > 0 && (
              <div className="pt-2">
                <p className="mb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Cancelled requests ({cancelledQueue.length})
                </p>
                <div className="space-y-1.5">
                  {cancelledQueue.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white/80 px-3 py-2 text-[11px] opacity-80 dark:border-slate-700 dark:bg-[#0F1E35]/70"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#0B1F3A] dark:text-white">
                          {b.id}
                        </span>{' '}
                        <span
                          className={`ml-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeStyle(b.status)}`}
                        >
                          {b.status}
                        </span>{' '}
                        <span className="ml-1 text-slate-600 dark:text-slate-300">
                          {b.pickupName} → {b.dropName} · {formatIstTimestamp(b.createdAtMs)} IST
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove cancelled request ${b.id}`}
                        onClick={() => handleRemoveBooking(b.id)}
                        className="inline-flex min-h-[30px] min-w-[30px] items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sort & Recommended Providers (>= 3.5★) */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Showing {compatibleCount} compatible{' '}
          {mode === 'cab' ? 'cab' : 'auto'} provider{compatibleCount === 1 ? '' : 's'} rated ≥{' '}
          {MIN_RECOMMENDED_RATING.toFixed(1)}/5 ({excludedLowRated.length} excluded below{' '}
          {MIN_RECOMMENDED_RATING.toFixed(1)})
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'rating', label: 'Highest rating' },
              { id: 'fare', label: 'Cheapest fare' },
              { id: 'eta', label: 'Fastest arrival' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={sortBy === tab.id}
              onClick={() => setSortBy(tab.id)}
              className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                sortBy === tab.id
                  ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white dark:border-teal-400 dark:bg-teal-400 dark:text-[#071120]'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        {sortedRecommended.map((item) => {
          const { provider } = item;
          const isSelected = selectedProviderId === provider.id;
          const isBusy = busyProviderIds.has(provider.id);
          const reviewsOpen = expandedReviewsId === provider.id;
          return (
            <article
              key={provider.id}
              className={`rounded-xl border p-3.5 transition-colors ${
                !item.isCompatible
                  ? 'border-dashed border-slate-300 bg-slate-50/70 opacity-75 dark:border-slate-700 dark:bg-[#0B1628]/60'
                  : isSelected
                    ? 'border-2 border-[#0D7377] bg-teal-50/30 dark:border-teal-400 dark:bg-teal-950/20'
                    : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-[#0B1628]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                      {provider.name}
                    </h3>
                    {provider.isFemaleDriver && (
                      <span className="inline-flex items-center gap-1 rounded border border-teal-300 bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-[#0D7377] dark:border-teal-600 dark:bg-teal-950/60 dark:text-teal-200">
                        <UserCheck className="h-3 w-3" />
                        Female Driver
                      </span>
                    )}
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                        isBusy
                          ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-600/60 dark:bg-amber-950/50 dark:text-amber-200'
                          : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-600/60 dark:bg-emerald-950/50 dark:text-emerald-200'
                      }`}
                    >
                      {isBusy ? 'BUSY (IN QUEUE)' : 'AVAILABLE (DEMO)'}
                    </span>
                    <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-200">
                      SIMULATED
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {provider.vehicleModel} · <span className="font-mono">{provider.vehiclePlate}</span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      {item.averageRating.toFixed(1)}/5 ({item.reviewCount} simulated reviews)
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                      <Clock className="h-3.5 w-3.5" />
                      ETA ~{provider.etaMin} min (demo)
                    </span>
                  </div>

                  {assistance.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      {item.matchedFacilities.map((f) => (
                        <span
                          key={f}
                          className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                        >
                          <ShieldCheck className="h-3 w-3" />
                          {getAssistanceLabel(f)}
                        </span>
                      ))}
                      {item.unmetFacilities.map((f) => (
                        <span
                          key={f}
                          className="rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
                        >
                          Unavailable: {getAssistanceLabel(f)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <div className="text-right">
                    <p className="text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                      ₹{item.estimatedFareRs}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      est. ~{distanceKm.toFixed(1)} km
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!item.isCompatible}
                    onClick={() => handleRequestRideFromProvider(item)}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-400"
                  >
                    {!item.isCompatible
                      ? 'Not Compatible'
                      : isBusy
                        ? 'Queue Request'
                        : 'Request Ride'}
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setExpandedReviewsId(reviewsOpen ? null : provider.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-300"
                >
                  <span>{reviewsOpen ? 'Hide' : 'View'} sample simulated reviews</span>
                  {reviewsOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  Average calculated from reviews above
                </span>
              </div>

              {reviewsOpen && (
                <ul className="mt-2 space-y-1.5 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-[#0F1E35]">
                  {provider.reviews.map((rev) => (
                    <li
                      key={rev.id}
                      className="border-b border-slate-200 pb-1.5 last:border-b-0 last:pb-0 dark:border-slate-700"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0B1F3A] dark:text-white">
                          {rev.reviewerLabel} · {rev.rating}/5
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          {rev.dateLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-700 dark:text-slate-300">{rev.comment}</p>
                    </li>
                  ))}
                  <li className="pt-1 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                    Fictional demo reviews for prototype illustration only — not genuine customer reviews.
                  </li>
                </ul>
              )}
            </article>
          );
        })}
      </div>

      {/* Separate Excluded Low-Rated Providers Section (< 3.5/5) */}
      <div className="mt-4 rounded-xl border border-red-200 bg-red-50/60 p-3 dark:border-red-800/60 dark:bg-red-950/20">
        <button
          type="button"
          onClick={() => setShowExcluded((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-red-900 dark:text-red-200"
        >
          <span>
            Excluded low-rated providers below {MIN_RECOMMENDED_RATING.toFixed(1)}/5 (
            {excludedLowRated.length})
          </span>
          {showExcluded ? (
            <ChevronUp className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" />
          )}
        </button>
        {showExcluded && (
          <div className="mt-2.5 space-y-2">
            <p className="text-[11px] text-red-800 dark:text-red-200">
              Automatically removed from normal recommendations and scheduling pool because their computed average from simulated demo reviews is below {MIN_RECOMMENDED_RATING.toFixed(1)}/5.
            </p>
            {excludedLowRated.map((item) => (
              <div
                key={item.provider.id}
                className="rounded-lg border border-red-200 bg-white p-2.5 text-xs dark:border-red-800/60 dark:bg-[#0F1E35]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[#0B1F3A] dark:text-white">
                    {item.provider.name} · {item.provider.vehicleModel}
                  </p>
                  <span className="font-bold text-red-700 dark:text-red-300">
                    {item.averageRating.toFixed(1)}/5 ({item.reviewCount} simulated reviews)
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                  Est. ₹{item.estimatedFareRs} · ETA ~{item.provider.etaMin} min · Excluded from scheduling (SIMULATED DEMO DATA)
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
