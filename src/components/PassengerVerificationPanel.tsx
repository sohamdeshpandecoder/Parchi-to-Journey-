import {
  CheckCircle2,
  Clock,
  FileText,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import {
  calculateAgeFromDob,
  ELDERLY_DEMO_MIN_AGE,
  type PriorityEvaluation,
} from '../lib/demoRide';
import type {
  CategoryVerificationRecord,
  PassengerVerificationState,
  VerificationStatus,
} from '../types/journey';

interface PassengerVerificationPanelProps {
  verification: PassengerVerificationState;
  onChangeVerification: (next: PassengerVerificationState) => void;
  currentEvaluation: PriorityEvaluation;
}

function statusBadgeClasses(status: VerificationStatus): string {
  switch (status) {
    case 'VERIFIED':
      return 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-600/70 dark:bg-emerald-950/60 dark:text-emerald-200';
    case 'PENDING':
      return 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-600/70 dark:bg-amber-950/50 dark:text-amber-200';
    case 'REJECTED':
      return 'border-red-300 bg-red-50 text-red-900 dark:border-red-600/70 dark:bg-red-950/60 dark:text-red-200';
    default:
      return 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300';
  }
}

function formatDateLabel(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function PassengerVerificationPanel({
  verification,
  onChangeVerification,
  currentEvaluation,
}: PassengerVerificationPanelProps) {
  const [dobInput, setDobInput] = useState(verification.elderly.dob ?? '');
  const [womenAttested, setWomenAttested] = useState(false);
  const [disabilityDocName, setDisabilityDocName] = useState<string | null>(
    verification.disabled.documentName ?? null
  );
  const [panelError, setPanelError] = useState<string | null>(null);

  const previewAge = dobInput ? calculateAgeFromDob(dobInput) : null;

  const updateCategory = (
    key: keyof PassengerVerificationState,
    record: CategoryVerificationRecord
  ) => {
    setPanelError(null);
    onChangeVerification({
      ...verification,
      [key]: record,
    });
  };

  const resetCategory = (key: keyof PassengerVerificationState) => {
    if (key === 'elderly') setDobInput('');
    if (key === 'women') setWomenAttested(false);
    if (key === 'disabled') setDisabilityDocName(null);
    updateCategory(key, {
      status: 'NOT VERIFIED',
      verifiedAt: null,
      method: 'none',
      documentName: null,
      dob: null,
      calculatedAge: null,
      note: 'Reset — treated as General Passenger until verified.',
    });
  };

  const handleVerifyElderly = () => {
    if (!dobInput) {
      setPanelError('Enter a date of birth to verify elderly demo eligibility (60+ years).');
      return;
    }
    const age = calculateAgeFromDob(dobInput);
    if (age === null) {
      setPanelError('Please enter a valid date of birth.');
      return;
    }
    const now = new Date().toISOString();
    if (age >= ELDERLY_DEMO_MIN_AGE) {
      updateCategory('elderly', {
        status: 'VERIFIED',
        verifiedAt: now,
        method: 'simulated_demo',
        dob: dobInput,
        calculatedAge: age,
        note: `SIMULATED DEMO VERIFICATION: Calculated age ${age} meets the ${ELDERLY_DEMO_MIN_AGE}+ demo threshold. Not official ID verification.`,
      });
    } else {
      updateCategory('elderly', {
        status: 'REJECTED',
        verifiedAt: now,
        method: 'simulated_demo',
        dob: dobInput,
        calculatedAge: age,
        note: `Calculated age ${age} is below the ${ELDERLY_DEMO_MIN_AGE}-year demo threshold. Automatically classified as General Passenger.`,
      });
    }
  };

  const handlePendingElderly = () => {
    const age = dobInput ? calculateAgeFromDob(dobInput) : null;
    updateCategory('elderly', {
      status: 'PENDING',
      verifiedAt: new Date().toISOString(),
      method: 'document_pending',
      dob: dobInput || null,
      calculatedAge: age,
      note: 'Pending review — receives NORMAL PRIORITY until verified.',
    });
  };

  const handleDisabilityFileChange = (file: File | null) => {
    if (!file) return;
    // Store metadata ONLY — never upload or store raw medical documents
    setDisabilityDocName(`${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
    setPanelError(null);
  };

  const handleSubmitDisabilityPending = () => {
    if (!disabilityDocName) {
      setPanelError('Attach a supporting document filename or use Simulated Demo Verification.');
      return;
    }
    updateCategory('disabled', {
      status: 'PENDING',
      verifiedAt: new Date().toISOString(),
      method: 'document_pending',
      documentName: disabilityDocName,
      note: 'Document noted locally as PENDING (not uploaded to any server or officially certified). Treated as General Passenger until verified.',
    });
  };

  const handleVerifyDisabilityDemo = () => {
    updateCategory('disabled', {
      status: 'VERIFIED',
      verifiedAt: new Date().toISOString(),
      method: 'simulated_demo',
      documentName: disabilityDocName,
      note: 'SIMULATED DEMO VERIFICATION: Prototype disability/accessibility priority unlocked. Not official disability certification.',
    });
  };

  const handleRejectDisabilityDemo = () => {
    updateCategory('disabled', {
      status: 'REJECTED',
      verifiedAt: new Date().toISOString(),
      method: 'simulated_demo',
      documentName: disabilityDocName,
      note: 'Rejected in demo verification — automatically classified as General Passenger.',
    });
  };

  const handleSubmitWomenPending = () => {
    updateCategory('women', {
      status: 'PENDING',
      verifiedAt: new Date().toISOString(),
      method: 'document_pending',
      note: 'Pending privacy-respecting demo review. Treated as General Passenger until verified.',
    });
  };

  const handleVerifyWomenDemo = () => {
    if (!womenAttested) {
      setPanelError('Please tick the privacy-respecting demo confirmation checkbox for women passenger verification.');
      return;
    }
    updateCategory('women', {
      status: 'VERIFIED',
      verifiedAt: new Date().toISOString(),
      method: 'simulated_demo',
      note: 'SIMULATED DEMO VERIFICATION: Self-confirmed without photos, documents, or facial recognition. Not official identity verification.',
    });
  };

  const handleRejectWomenDemo = () => {
    updateCategory('women', {
      status: 'REJECTED',
      verifiedAt: new Date().toISOString(),
      method: 'simulated_demo',
      note: 'Rejected in demo verification — automatically classified as General Passenger.',
    });
  };

  const verifiedList = (['disabled', 'elderly', 'women'] as const).filter(
    (k) => verification[k].status === 'VERIFIED'
  );
  const pendingOrRejectedList = (['disabled', 'elderly', 'women'] as const).filter(
    (k) => verification[k].status === 'PENDING' || verification[k].status === 'REJECTED'
  );

  const labelFor = (k: 'women' | 'disabled' | 'elderly') =>
    k === 'women' ? 'Women passenger' : k === 'disabled' ? 'Disability / accessibility' : 'Elderly (60+)';

  return (
    <div className="mt-4 rounded-2xl border border-[#0D7377]/35 bg-teal-50/35 p-3.5 sm:p-4 dark:border-teal-500/40 dark:bg-[#0B1628]">
      {/* Header & Simulated Demo Disclaimer */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0B1F3A] dark:text-white">
              <ShieldCheck className="h-4 w-4 text-[#0D7377] dark:text-teal-300" />
              <span>Passenger Verification</span>
            </h3>
            <span className="rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-950 dark:border-amber-500/70 dark:bg-amber-950/60 dark:text-amber-200">
              SIMULATED DEMO VERIFICATION
            </span>
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
            Hackathon prototype only — NOT official government identity or disability certification. Only <strong>VERIFIED</strong> categories unlock special priority; <strong>NOT VERIFIED</strong>, <strong>PENDING</strong>, or <strong>REJECTED</strong> passengers automatically receive <strong>General Passenger (NORMAL PRIORITY)</strong>.
          </p>
        </div>
      </div>

      {/* Live Summary */}
      <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs sm:grid-cols-3 dark:border-slate-700 dark:bg-[#0F1E35]">
        <div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Verified categories
          </p>
          <p className="mt-0.5 font-bold text-emerald-700 dark:text-emerald-300">
            {verifiedList.length > 0 ? verifiedList.map(labelFor).join(', ') : 'None (General Passenger)'}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Pending / Rejected
          </p>
          <p className="mt-0.5 font-semibold text-slate-700 dark:text-slate-200">
            {pendingOrRejectedList.length > 0
              ? pendingOrRejectedList.map((k) => `${labelFor(k)} (${verification[k].status})`).join(', ')
              : 'None'}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Current ride priority
          </p>
          <p className="mt-0.5 font-bold text-[#0B1F3A] dark:text-white">
            {currentEvaluation.priorityLevel} (Score {currentEvaluation.priorityScore})
          </p>
        </div>
        <p className="text-[11px] text-slate-600 sm:col-span-3 dark:text-slate-300">
          <strong>Why this priority:</strong> {currentEvaluation.explanationPrivate}
        </p>
      </div>

      {panelError && (
        <p
          role="alert"
          className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950 dark:border-amber-600/70 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{panelError}</span>
        </p>
      )}

      {/* 3 Category Verification Cards */}
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* 1. Elderly Passenger Verification (60+ DOB auto-calc) */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-[#0F1E35]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h4 className="font-bold text-[#0B1F3A] dark:text-white">Elderly (60+ demo)</h4>
            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeClasses(verification.elderly.status)}`}>
              {verification.elderly.status}
            </span>
          </div>
          <label htmlFor="pv-dob" className="mt-2 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Date of birth (kept private on device)
          </label>
          <input
            id="pv-dob"
            type="date"
            value={dobInput}
            onChange={(e) => setDobInput(e.target.value)}
            className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
          />
          {previewAge !== null && (
            <p className="mt-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              Calculated age: {previewAge} years{' '}
              {previewAge >= ELDERLY_DEMO_MIN_AGE ? '(eligible for demo 60+)' : `(below ${ELDERLY_DEMO_MIN_AGE})`}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handleVerifyElderly}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#0B1F3A] px-2.5 text-[11px] font-bold text-white hover:bg-[#163056] dark:bg-teal-400 dark:text-[#071120]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Verify Passenger</span>
            </button>
            <button
              type="button"
              onClick={handlePendingElderly}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 text-[11px] font-semibold text-amber-900 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <Clock className="h-3 w-3" />
              <span>Pending</span>
            </button>
            <button
              type="button"
              aria-label="Reset elderly verification"
              onClick={() => resetCategory('elderly')}
              className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 px-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
          <p className="mt-2 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
            {verification.elderly.note}
            {verification.elderly.verifiedAt ? ` · ${formatDateLabel(verification.elderly.verifiedAt)}` : ''}
          </p>
        </div>

        {/* 2. Disability / Accessibility Verification */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-[#0F1E35]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h4 className="font-bold text-[#0B1F3A] dark:text-white">Disability / Accessibility</h4>
            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeClasses(verification.disabled.status)}`}>
              {verification.disabled.status}
            </span>
          </div>
          <label
            htmlFor="pv-disability-file"
            className="mt-2 flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-[#0B1628] dark:text-slate-200"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#0D7377] dark:text-teal-300" />
            <span className="truncate">
              {disabilityDocName ?? 'Optional supporting doc (metadata only)'}
            </span>
          </label>
          <input
            id="pv-disability-file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            onChange={(e) => handleDisabilityFileChange(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
          <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
            Raw medical files are never uploaded or stored.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handleVerifyDisabilityDemo}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#0B1F3A] px-2.5 text-[11px] font-bold text-white hover:bg-[#163056] dark:bg-teal-400 dark:text-[#071120]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Demo Verify</span>
            </button>
            <button
              type="button"
              onClick={handleSubmitDisabilityPending}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 text-[11px] font-semibold text-amber-900 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              Pending
            </button>
            <button
              type="button"
              onClick={handleRejectDisabilityDemo}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 text-[11px] font-semibold text-red-800 dark:border-red-700/60 dark:bg-red-950/40 dark:text-red-200"
            >
              <XCircle className="h-3 w-3" />
              <span>Reject</span>
            </button>
            <button
              type="button"
              aria-label="Reset disability verification"
              onClick={() => resetCategory('disabled')}
              className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 px-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
          <p className="mt-2 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
            {verification.disabled.note}
            {verification.disabled.verifiedAt ? ` · ${formatDateLabel(verification.disabled.verifiedAt)}` : ''}
          </p>
        </div>

        {/* 3. Women Passenger Verification (privacy-respecting, zero photo/facial recognition) */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-700 dark:bg-[#0F1E35]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h4 className="font-bold text-[#0B1F3A] dark:text-white">Women Passenger</h4>
            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${statusBadgeClasses(verification.women.status)}`}>
              {verification.women.status}
            </span>
          </div>
          <p className="mt-2 text-[10px] leading-snug text-slate-600 dark:text-slate-300">
            Privacy-respecting demo flow. No photos, ID scans, or facial recognition are used — gender cannot be reliably inferred from documents.
          </p>
          <label className="mt-2 flex cursor-pointer items-start gap-2 text-[11px] font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={womenAttested}
              onChange={(e) => setWomenAttested(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#0D7377]"
            />
            <span>Confirm simulated demo verification (private, local-only)</span>
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handleVerifyWomenDemo}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#0B1F3A] px-2.5 text-[11px] font-bold text-white hover:bg-[#163056] dark:bg-teal-400 dark:text-[#071120]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Verify Passenger</span>
            </button>
            <button
              type="button"
              onClick={handleSubmitWomenPending}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 text-[11px] font-semibold text-amber-900 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              Pending
            </button>
            <button
              type="button"
              onClick={handleRejectWomenDemo}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 text-[11px] font-semibold text-red-800 dark:border-red-700/60 dark:bg-red-950/40 dark:text-red-200"
            >
              <XCircle className="h-3 w-3" />
              <span>Reject</span>
            </button>
            <button
              type="button"
              aria-label="Reset women verification"
              onClick={() => resetCategory('women')}
              className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 px-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
          <p className="mt-2 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
            {verification.women.note}
            {verification.women.verifiedAt ? ` · ${formatDateLabel(verification.women.verifiedAt)}` : ''}
          </p>
        </div>
      </div>
    </div>
  );
}
