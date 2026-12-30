import {
  AlertCircle,
  ArrowLeftRight,
  BusFront,
  Check,
  Clock,
  Copy,
  Edit3,
  Footprints,
  Languages,
  RotateCcw,
  Share2,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import { useState } from 'react';
import { NightTravelPanel } from './NightTravelPanel';
import { DEMO_DATA_DISCLAIMER } from '../data/demoTransport';
import {
  buildLeaveHomeBreakdown,
  buildWhatsAppMessage,
  formatDurationLabel,
  formatMinutesTo12h,
  getShortAccessibilityTag,
} from '../lib/planner';
import type { JourneyPlan, PlannedOption } from '../types/journey';

interface JourneyResultViewProps {
  plan: JourneyPlan;
  usingBackup: boolean;
  onToggleUsingBackup: (useBackup: boolean) => void;
  durationHours: number;
  onChangeDurationHours: (hours: number) => void;
  nightMode: boolean;
  onToggleNightMode: () => void;
  onOpenMarathiCard: () => void;
  onEditTrip: () => void;
  onOpenSafety: () => void;
}

function BusComparisonCard({
  option,
  label,
  subtitle,
  isSelected,
  onSelect,
}: {
  option: PlannedOption;
  label: string;
  subtitle: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const leg = option.legs[0];
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-2xl border p-5 text-left transition-colors ${
        isSelected
          ? 'border-[#0D7377] bg-white shadow-sm dark:border-teal-400 dark:bg-[#0F1E35]'
          : 'border-slate-200 bg-slate-50/75 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-[#0B1628] dark:hover:border-slate-600'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p
            className={`text-sm font-bold ${
              isSelected ? 'text-[#0D7377] dark:text-teal-300' : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {label}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <span className="font-mono text-sm font-bold text-[#0B1F3A] dark:text-white">
          {leg.routeCode}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-200 pt-3.5 dark:border-slate-800">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Departs</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-[#0B1F3A] dark:text-white">
            {formatMinutesTo12h(option.departureMin)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Est. arrival</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-[#0B1F3A] dark:text-white">
            {formatMinutesTo12h(option.venueArrivalMin)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Fare (DEMO)</p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
            ₹{option.totalFareRs}
          </p>
        </div>
      </div>

      <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">
        Leave home by{' '}
        <strong className="font-semibold tabular-nums text-[#0B1F3A] dark:text-white">
          {formatMinutesTo12h(option.leaveHomeMin)}
        </strong>
        {' · '}
        <span
          className={
            option.lowFloorStatus === null
              ? 'font-semibold text-amber-800 dark:text-amber-300'
              : ''
          }
        >
          {getShortAccessibilityTag(option.lowFloorStatus)}
        </span>
        {' · '}
        {option.walkToStartMin + option.walkToVenueMin} min walk
      </p>
    </button>
  );
}

export function JourneyResultView({
  plan,
  usingBackup,
  onToggleUsingBackup,
  durationHours,
  onChangeDurationHours,
  nightMode,
  onToggleNightMode,
  onOpenMarathiCard,
  onEditTrip,
  onOpenSafety,
}: JourneyResultViewProps) {
  const [copied, setCopied] = useState(false);

  // Empty / 0 qualifying buses state
  if (plan.status === 'none_qualifying' || !plan.mainOption) {
    const emptyShareHref = `https://wa.me/?text=${encodeURIComponent(plan.whatsappMessage)}`;
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        {(nightMode || plan.nightAdvisory.autoActivate) && (
          <NightTravelPanel
            plan={plan}
            activeOption={null}
            whatsappHref={emptyShareHref}
            nightMode={nightMode}
            autoActivated={plan.nightAdvisory.autoActivate}
            onToggleNightMode={onToggleNightMode}
          />
        )}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1E35]">
          <div className="bg-[#0B1F3A] px-6 py-5 text-white">
            <p className="text-xs font-semibold text-teal-200">
              DEMO DATA · Target arrival {formatMinutesTo12h(plan.targetArrivalMin)}
            </p>
            <h2 className="mt-1 text-2xl font-bold">
              {plan.startStop.name} → {plan.destinationStop.name}
            </h2>
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex items-start gap-3.5">
              <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600 dark:text-amber-300" />
              <div>
                <h3 className="text-xl font-bold text-[#0B1F3A] dark:text-white">
                  No qualifying buses found
                </h3>
                <p className="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  {plan.emptyReason ||
                    'No DEMO bus arrives before your target arrival time (reporting time minus 20 minutes).'}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onEditTrip}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0D7377] px-5 py-3 text-[15px] font-semibold text-white hover:bg-[#0B5F63]"
              >
                <Edit3 className="h-4 w-4" />
                <span>Adjust Stops, Date, or Filters</span>
              </button>
              <button
                type="button"
                onClick={onOpenSafety}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-[15px] font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-600 dark:text-white dark:hover:bg-[#13233D]"
              >
                <span>Safety &amp; Emergency Contacts</span>
              </button>
            </div>
          </div>
        </section>
        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          {DEMO_DATA_DISCLAIMER}
        </p>
      </div>
    );
  }

  const activeOption =
    usingBackup && plan.backupOption ? plan.backupOption : plan.mainOption;
  const activeLeg = activeOption.legs[0];
  const isShowingBackup = usingBackup && Boolean(plan.backupOption);
  const breakdown = buildLeaveHomeBreakdown(
    activeOption,
    plan.startStop,
    plan.destinationStop,
    plan.slip,
    plan.reportingTimeMin,
    plan.targetArrivalMin
  );
  const shareText = buildWhatsAppMessage(
    plan.slip,
    plan.startStop,
    plan.destinationStop,
    activeOption,
    isShowingBackup ? null : plan.backupOption,
    plan.returnMain,
    isShowingBackup ? 'Backup Bus (Missed Main)' : 'Main Bus',
    plan.lastReturnBus
  );
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Night Travel Mode Panel (auto-activated 19:00-06:00 or manually toggled) */}
      {(nightMode || plan.nightAdvisory.autoActivate) && (
        <NightTravelPanel
          plan={plan}
          activeOption={activeOption}
          whatsappHref={whatsappHref}
          nightMode={nightMode}
          autoActivated={plan.nightAdvisory.autoActivate}
          onToggleNightMode={onToggleNightMode}
        />
      )}

      {/* Reference-inspired Navy/Teal Header with Floating White From→To Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1E35]">
        <div className="bg-gradient-to-br from-[#0B1F3A] via-[#0D4F63] to-[#0D7377] p-5 text-white sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-teal-100">
            <span>
              {plan.slip.date ? `${plan.slip.date} · ` : ''}
              Reporting {formatMinutesTo12h(plan.reportingTimeMin)} · Target arrival{' '}
              {formatMinutesTo12h(plan.targetArrivalMin)} (−20 min)
            </span>
            <span className="font-semibold text-amber-200">DEMO DATA</span>
          </div>

          <div className="mt-4 flex flex-col gap-3 rounded-xl bg-white p-4 text-[#0B1F3A] shadow-sm sm:flex-row sm:items-center sm:justify-between dark:bg-[#0B1628] dark:text-white">
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 shrink-0 rounded-full border-[3px] border-[#0D7377]" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    From starting stop
                  </p>
                  <p className="truncate text-[15px] font-bold">{plan.startStop.name}</p>
                </div>
              </div>
              <div className="ml-1.5 h-3 border-l border-dashed border-slate-300 dark:border-slate-600" />
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 shrink-0 rounded-full border-[3px] border-emerald-600" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    To destination venue
                  </p>
                  <p className="truncate text-[15px] font-bold">
                    {plan.slip.venue || plan.destinationStop.name}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onEditTrip}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-[#0B1F3A] hover:bg-slate-100 dark:border-slate-700 dark:bg-[#13233D] dark:text-white"
            >
              <Edit3 className="h-4 w-4" />
              <span>Edit Trip</span>
            </button>
          </div>
        </div>

        {/* Switched-to-Backup Banner */}
        {isShowingBackup && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-5 py-3.5 text-sm text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/35 dark:text-amber-100 sm:px-6"
          >
            <p className="font-semibold">
              Switched to Backup Bus ({activeLeg.routeCode}) — this is the latest qualifying DEMO bus arriving before{' '}
              {formatMinutesTo12h(plan.targetArrivalMin)}.
            </p>
            <button
              type="button"
              onClick={() => onToggleUsingBackup(false)}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap text-xs font-bold underline underline-offset-4"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Return to Main Bus</span>
            </button>
          </div>
        )}

        {/* Single Qualifying Bus Notice */}
        {plan.status === 'single_qualifying' && (
          <div
            role="status"
            className="border-b border-amber-200 bg-amber-50/80 px-5 py-3 text-sm text-amber-950 dark:border-amber-700/50 dark:bg-[#162033] dark:text-amber-100 sm:px-6"
          >
            <strong className="font-semibold">Only 1 qualifying bus:</strong> No later backup DEMO departure arrives before{' '}
            {formatMinutesTo12h(plan.targetArrivalMin)}. Plan to reach the stop early.
          </div>
        )}

        {/* Travel Segment Chips (inspired by reference) */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-5 py-4 sm:px-6 dark:border-slate-800">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-[#0B1628] dark:text-slate-300">
            <Footprints className="h-3.5 w-3.5" />
            Walk {activeOption.walkToStartMin} min
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D7377] px-3 py-1.5 text-xs font-semibold tabular-nums text-white">
            <BusFront className="h-3.5 w-3.5" />
            Ride {activeLeg.travelMinutes} min
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-[#0B1628] dark:text-slate-300">
            <Footprints className="h-3.5 w-3.5" />
            Venue walk {activeOption.walkToVenueMin} min
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-[#0B1628] dark:text-slate-300">
            <Timer className="h-3.5 w-3.5" />
            Buffer {activeOption.waitBufferMin} min
          </span>
        </div>

        {/* Active Journey Split: Stop Timeline (Left) + Leave-Home Hero & Fare (Right) */}
        <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 md:grid-cols-12">
          {/* Vertical Dotted Stop Timeline */}
          <div className="md:col-span-6">
            <p className="text-xs font-semibold text-[#0D7377] dark:text-teal-300">
              {isShowingBackup ? 'Active Backup Bus' : 'Active Main Bus'} ·{' '}
              <span className="font-mono">{activeLeg.routeCode}</span>
            </p>
            <p className="mt-0.5 text-sm font-medium text-slate-600 dark:text-slate-300">
              {activeLeg.routeName}
            </p>

            <ol className="mt-5 space-y-4">
              <li className="flex items-start gap-3.5">
                <div className="mt-1 flex flex-col items-center">
                  <span className="h-3.5 w-3.5 rounded-full bg-[#0D7377]" />
                  <span className="mt-1 h-7 border-l-2 border-dotted border-slate-300 dark:border-slate-600" />
                </div>
                <div>
                  <p className="text-[15px] font-bold text-[#0B1F3A] dark:text-white">
                    {activeLeg.fromStop.name}
                  </p>
                  <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    Departs {formatMinutesTo12h(activeOption.departureMin)} · Walk {activeOption.walkToStartMin} min from home
                  </p>
                </div>
              </li>

              {activeLeg.intermediateStops.map((mid) => (
                <li key={mid.id} className="flex items-start gap-3.5">
                  <div className="mt-1 flex flex-col items-center">
                    <span className="h-3 w-3 rounded-full border-2 border-slate-400 bg-white dark:border-slate-500 dark:bg-[#0F1E35]" />
                    <span className="mt-1 h-6 border-l-2 border-dotted border-slate-300 dark:border-slate-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {mid.area}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Via stop (DEMO)</p>
                  </div>
                </li>
              ))}

              <li className="flex items-start gap-3.5">
                <span className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full bg-emerald-600" />
                <div>
                  <p className="text-[15px] font-bold text-[#0B1F3A] dark:text-white">
                    {activeLeg.toStop.name}
                  </p>
                  <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    Bus arrives {formatMinutesTo12h(activeOption.busArrivalMin)} · Walk {activeOption.walkToVenueMin} min to venue
                  </p>
                </div>
              </li>
            </ol>
          </div>

          {/* Right Highlight Panel: Leave Home + Fare + "I Missed My Bus" */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#F4F7FA] p-5 md:col-span-6 dark:border-slate-700 dark:bg-[#0B1628]">
            <div>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Leave home by
              </p>
              <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums text-[#0B1F3A] dark:text-white">
                {formatMinutesTo12h(activeOption.leaveHomeMin)}
              </p>
              <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                Formula: {formatMinutesTo12h(activeOption.departureMin)} − {activeOption.walkToStartMin}m walk − 5m buffer
              </p>

              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 dark:border-slate-700">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Est. venue arrival</p>
                  <p className="mt-0.5 text-xl font-bold tabular-nums text-[#0B1F3A] dark:text-white">
                    {formatMinutesTo12h(activeOption.venueArrivalMin)}
                  </p>
                  <p className="text-[11px] tabular-nums text-emerald-700 dark:text-emerald-300">
                    {activeOption.arrivalCushionMin} min before reporting
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Sample fare (DEMO)</p>
                  <p className="mt-0.5 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                    ₹{activeOption.totalFareRs}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Total travel {formatDurationLabel(activeOption.venueArrivalMin - activeOption.leaveHomeMin)}
                  </p>
                </div>
              </div>
              {activeOption.lowFloorStatus === null && (
                <p className="mt-3 flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/35 dark:text-amber-100">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>Accessibility not verified</span>
                </p>
              )}
            </div>

            <div className="mt-5 space-y-2.5">
              {/* Working "I Missed My Bus" button */}
              {plan.backupOption && !isShowingBackup && (
                <button
                  type="button"
                  onClick={() => onToggleUsingBackup(true)}
                  className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-[15px] font-bold text-white transition-colors hover:bg-amber-500 active:scale-[0.99]"
                >
                  <AlertCircle className="h-5 w-5 shrink-0" />
                  <span>I Missed My Bus — Switch to Backup</span>
                </button>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenMarathiCard}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500"
                >
                  <Languages className="h-4 w-4 shrink-0" />
                  <span>Marathi Card</span>
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132B4F] dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  <Share2 className="h-4 w-4 shrink-0" />
                  <span>WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex min-h-[48px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-600 dark:bg-[#13233D] dark:text-white"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main vs Backup Selection Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <BusComparisonCard
          option={plan.mainOption}
          label="Main Bus"
          subtitle={
            plan.status === 'two_or_more'
              ? '2nd-latest qualifying departure (safer margin)'
              : 'Only qualifying departure'
          }
          isSelected={!isShowingBackup}
          onSelect={() => onToggleUsingBackup(false)}
        />
        {plan.backupOption ? (
          <BusComparisonCard
            option={plan.backupOption}
            label="Backup Bus"
            subtitle="Latest qualifying departure before target arrival"
            isSelected={isShowingBackup}
            onSelect={() => onToggleUsingBackup(true)}
          />
        ) : (
          <div className="flex flex-col justify-center rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#0B1628]">
            <p className="text-sm font-bold text-[#0B1F3A] dark:text-white">
              No backup bus available
            </p>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Only one DEMO departure reaches {plan.destinationStop.name} by{' '}
              {formatMinutesTo12h(plan.targetArrivalMin)}. Please plan to catch the Main Bus on time.
            </p>
          </div>
        )}
      </div>

      {/* Accessibility notes & excluded past info */}
      {activeOption.accessibilityNotes.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F1E35]">
          <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
            {activeOption.accessibilityNotes.map((note, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <ShieldCheck
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    activeOption.accessibilityMatchesAll
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                />
                <span>{note}</span>
              </li>
            ))}
          </ul>
          {plan.excludedPastCount > 0 && (
            <p className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Excluded {plan.excludedPastCount} earlier departure{plan.excludedPastCount === 1 ? '' : 's'} that already passed today in India Standard Time (IST).
            </p>
          )}
        </section>
      )}

      {/* Detailed Leave-Home Breakdown */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#0F1E35]">
        <h3 className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A] dark:text-white">
          <Clock className="h-5 w-5 text-[#0D7377] dark:text-teal-300" />
          <span>Step-by-step time breakdown</span>
        </h3>
        <ol className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
          {breakdown.map((step, index) => (
            <li
              key={`${step.label}-${index}`}
              className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-baseline gap-4">
                <span className="w-24 shrink-0 font-mono text-sm font-semibold tabular-nums text-[#0D7377] dark:text-teal-300">
                  {step.clockTime}
                </span>
                <div>
                  <p className="text-[15px] font-semibold text-[#0B1F3A] dark:text-white">
                    {step.label}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {step.detail}
                  </p>
                </div>
              </div>
              <span className="ml-28 text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-300 sm:ml-0">
                {step.minutes} min
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Return Bus Information */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#0F1E35]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#0B1F3A] dark:text-white">
              <ArrowLeftRight className="h-5 w-5 text-[#0D7377] dark:text-teal-300" />
              <span>Return bus options (DEMO DATA)</span>
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Assuming you finish around{' '}
              <span className="font-semibold tabular-nums text-[#0B1F3A] dark:text-white">
                {formatMinutesTo12h(plan.estimatedEndMin)}
              </span>{' '}
              and walk back to {plan.destinationStop.name}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label
              htmlFor="return-duration-select"
              className="whitespace-nowrap text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Stay duration:
            </label>
            <select
              id="return-duration-select"
              value={durationHours}
              onChange={(e) => onChangeDurationHours(Number(e.target.value))}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-[#0B1F3A] dark:border-slate-700 dark:bg-[#0B1628] dark:text-white"
            >
              <option value={1}>1 hr</option>
              <option value={2}>2 hr</option>
              <option value={3}>3 hr</option>
              <option value={4}>4 hr</option>
              <option value={5}>5 hr</option>
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {plan.returnMain ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-[#0B1628]">
              <p className="text-xs font-semibold text-[#0D7377] dark:text-teal-300">
                First Return · {plan.returnMain.legs[0].routeCode}
              </p>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-[#0B1F3A] dark:text-white">
                {formatMinutesTo12h(plan.returnMain.departureMin)}{' '}
                <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                  → arrives {formatMinutesTo12h(plan.returnMain.busArrivalMin)}
                </span>
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Sample fare ₹{plan.returnMain.totalFareRs} · {getShortAccessibilityTag(plan.returnMain.lowFloorStatus)}
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100">
              No DEMO return bus departs after {formatMinutesTo12h(plan.estimatedEndMin)}. Please plan a backup auto/cab or family pick-up.
            </div>
          )}

          {plan.returnBackup && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-[#0B1628]">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Next Return · {plan.returnBackup.legs[0].routeCode}
              </p>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-[#0B1F3A] dark:text-white">
                {formatMinutesTo12h(plan.returnBackup.departureMin)}{' '}
                <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                  → arrives {formatMinutesTo12h(plan.returnBackup.busArrivalMin)}
                </span>
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Sample fare ₹{plan.returnBackup.totalFareRs} · {getShortAccessibilityTag(plan.returnBackup.lowFloorStatus)}
              </p>
            </div>
          )}
        </div>
      </section>

      <p className="text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {DEMO_DATA_DISCLAIMER}
      </p>
    </div>
  );
}
