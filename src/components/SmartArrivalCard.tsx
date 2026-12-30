import {
  AlertTriangle,
  Ban,
  Bell,
  BellOff,
  BusFront,
  Car,
  CheckCircle2,
  Clock,
  Footprints,
  Hourglass,
  Info,
  MapPin,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatCountdownLabel } from '../lib/smartArrival';
import { formatMinutesTo12h, getIndiaNow } from '../lib/planner';
import type {
  DataSourceBadge,
  PunctualityStatus,
  SmartArrivalOption,
  SmartArrivalPlan,
  TimelineStage,
} from '../types/journey';

interface SmartArrivalCardProps {
  plan: SmartArrivalPlan;
  activeChoice: 'primary' | 'backup';
  onSelectChoice: (choice: 'primary' | 'backup') => void;
  manualDepartureTime: string;
  onChangeManualDeparture: (value: string) => void;
  onMissedBus: (routeCode: string) => void;
  onMarkRouteUnavailable: (idOrCode: string) => void;
  onRestoreUnavailableRoutes: () => void;
}

const STATUS_STYLE: Record<
  PunctualityStatus,
  { wrap: string; badge: string; icon: typeof CheckCircle2 }
> = {
  ON_TIME: {
    wrap: 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-700/70 dark:bg-emerald-950/30',
    badge: 'bg-emerald-600 text-white',
    icon: CheckCircle2,
  },
  TIGHT: {
    wrap: 'border-amber-300 bg-amber-50/75 dark:border-amber-600/70 dark:bg-amber-950/30',
    badge: 'bg-amber-500 text-[#0B1F3A]',
    icon: Clock,
  },
  AT_RISK: {
    wrap: 'border-orange-300 bg-orange-50/80 dark:border-orange-600/70 dark:bg-orange-950/35',
    badge: 'bg-orange-600 text-white',
    icon: AlertTriangle,
  },
  WILL_BE_LATE: {
    wrap: 'border-red-300 bg-red-50/80 dark:border-red-700/70 dark:bg-red-950/35',
    badge: 'bg-red-600 text-white',
    icon: ShieldAlert,
  },
  INSUFFICIENT_DATA: {
    wrap: 'border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-[#0B1628]',
    badge: 'bg-slate-600 text-white',
    icon: Info,
  },
};

function badgePillClass(badge: DataSourceBadge): string {
  switch (badge) {
    case 'LIVE DATA':
      return 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-600/60 dark:bg-emerald-950/50 dark:text-emerald-200';
    case 'PUBLISHED SCHEDULE':
      return 'border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-600/60 dark:bg-teal-950/50 dark:text-teal-200';
    case 'ESTIMATE':
      return 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200';
    default:
      return 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/50 dark:text-amber-200';
  }
}

function StageIcon({ kind }: { kind: TimelineStage['kind'] }) {
  switch (kind) {
    case 'leave':
      return <Clock className="h-4 w-4 text-[#0B1F3A] dark:text-white" />;
    case 'walk':
      return <Footprints className="h-4 w-4 text-slate-600 dark:text-slate-300" />;
    case 'wait':
      return <Hourglass className="h-4 w-4 text-amber-600 dark:text-amber-300" />;
    case 'bus':
      return <BusFront className="h-4 w-4 text-[#0D7377] dark:text-teal-300" />;
    case 'auto':
    case 'taxi':
      return <Car className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />;
    case 'arrive':
      return <MapPin className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />;
    default:
      return <CheckCircle2 className="h-4 w-4 text-[#0D7377] dark:text-teal-300" />;
  }
}

export function SmartArrivalCard({
  plan,
  activeChoice,
  onSelectChoice,
  manualDepartureTime,
  onChangeManualDeparture,
  onMissedBus,
  onMarkRouteUnavailable,
  onRestoreUnavailableRoutes,
}: SmartArrivalCardProps) {
  const [tick, setTick] = useState(0);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);
  const [reminderScheduled, setReminderScheduled] = useState<boolean>(false);
  const reminderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Refresh live IST countdown every 20 seconds
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 20000);
    return () => clearInterval(id);
  }, []);

  // Clean up pending browser notification timer on unmount
  useEffect(() => {
    return () => {
      if (reminderTimerRef.current) clearTimeout(reminderTimerRef.current);
    };
  }, []);

  const selected: SmartArrivalOption | null =
    activeChoice === 'backup' && plan.backup ? plan.backup : plan.primary;

  const indiaNow = getIndiaNow();
  const isTodayIST = plan.requiredDateStr === indiaNow.dateStr;
  // Recomputed with tick so countdown stays live without recalculating the whole route engine
  const liveCountdownMin =
    tick >= 0 && isTodayIST && selected && selected.recommendedLeaveMin !== null
      ? selected.recommendedLeaveMin - indiaNow.minutesFromMidnight
      : null;
  const liveLeaveNowAlert = liveCountdownMin !== null && liveCountdownMin <= 15;

  const handleSetReminder = async () => {
    if (!selected || selected.recommendedLeaveMin === null) return;
    setReminderNotice(null);

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setReminderNotice('Browser notifications are not supported on this device. Please set a phone alarm.');
      return;
    }

    let perm = Notification.permission;
    if (perm === 'default') {
      try {
        perm = await Notification.requestPermission();
      } catch {
        setReminderNotice('Could not request notification permission. Please check browser settings.');
        return;
      }
    }

    if (perm !== 'granted') {
      setReminderNotice('Notification permission denied. Enable notifications in browser settings to receive leave alerts.');
      setReminderScheduled(false);
      return;
    }

    if (reminderTimerRef.current) {
      clearTimeout(reminderTimerRef.current);
    }

    const remindLeadMin = 10;
    if (liveCountdownMin === null) {
      setReminderNotice(
        `Reminders work for today's date (IST). Recommended leave time on ${plan.requiredDateStr}: ${formatMinutesTo12h(selected.recommendedLeaveMin)}.`
      );
      return;
    }

    const delayMin = Math.max(0, liveCountdownMin - remindLeadMin);
    const delayMs = delayMin * 60 * 1000;

    if (delayMs === 0) {
      try {
        new Notification('Parchi-to-Journey · Time to leave', {
          body: `Leave around ${formatMinutesTo12h(selected.recommendedLeaveMin)} for ${selected.option.title}. Status: ${selected.statusLabel}.`,
        });
        setReminderScheduled(true);
        setReminderNotice('Reminder notification sent now (within 10 min of recommended leave time).');
      } catch {
        setReminderNotice('Could not display notification in this browser context.');
      }
      return;
    }

    reminderTimerRef.current = setTimeout(() => {
      try {
        new Notification('Parchi-to-Journey · Leave in 10 minutes', {
          body: `Recommended leave: ${formatMinutesTo12h(selected.recommendedLeaveMin!)} (${selected.option.title}).`,
        });
      } catch {
        // ignore if blocked later
      }
    }, delayMs);

    setReminderScheduled(true);
    setReminderNotice(
      `Browser reminder set for ${formatMinutesTo12h(selected.recommendedLeaveMin - remindLeadMin)} (10 min before leaving).`
    );
  };

  const handleCancelReminder = () => {
    if (reminderTimerRef.current) clearTimeout(reminderTimerRef.current);
    setReminderScheduled(false);
    setReminderNotice('Leave reminder cancelled.');
  };

  const st = STATUS_STYLE[selected ? selected.status : plan.overallStatus];
  const StatusIcon = st.icon;

  return (
    <section
      aria-label="Smart Arrival and Departure Engine"
      className={`rounded-2xl border p-4 sm:p-6 ${st.wrap}`}
    >
      {/* Header row with Punctuality Status */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#0D7377] dark:text-teal-300">
            Smart Arrival &amp; Departure Engine
          </p>
          <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
            {selected ? selected.statusReason : plan.overallStatusReason}
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold tracking-wide ${st.badge}`}
        >
          <StatusIcon className="h-4 w-4" />
          <span>{selected ? selected.statusLabel : plan.overallStatus.replaceAll('_', ' ')}</span>
        </span>
      </div>

      {/* Prominent Leave-Now Warning Banner */}
      {liveLeaveNowAlert && selected && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400 bg-amber-100/95 px-4 py-3 text-sm font-bold text-[#0B1F3A] dark:border-amber-500 dark:bg-amber-950/70 dark:text-amber-100"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" />
            <span>
              {liveCountdownMin !== null && liveCountdownMin <= 0
                ? 'Leave now — your recommended departure time has arrived or passed.'
                : `Leave soon — only ${liveCountdownMin} min left until your recommended departure.`}
            </span>
          </div>
          {liveCountdownMin !== null && (
            <span className="rounded-md bg-[#0B1F3A] px-2.5 py-1 text-xs font-bold tabular-nums text-white dark:bg-amber-400 dark:text-[#071120]">
              {formatCountdownLabel(liveCountdownMin)}
            </span>
          )}
        </div>
      )}

      {/* Primary vs Backup switcher when both exist */}
      {plan.primary && plan.backup && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={activeChoice === 'primary'}
            onClick={() => onSelectChoice('primary')}
            className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition-colors ${
              activeChoice === 'primary'
                ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white dark:border-teal-400 dark:bg-teal-400 dark:text-[#071120]'
                : 'border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F1E35] dark:text-slate-100'
            }`}
          >
            <div className="text-[11px] font-semibold opacity-80">Primary</div>
            <div className="truncate text-xs font-bold sm:text-sm">
              {plan.primary.option.title} · {plan.primary.statusLabel}
            </div>
          </button>
          <button
            type="button"
            aria-pressed={activeChoice === 'backup'}
            onClick={() => onSelectChoice('backup')}
            className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition-colors ${
              activeChoice === 'backup'
                ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white dark:border-teal-400 dark:bg-teal-400 dark:text-[#071120]'
                : 'border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F1E35] dark:text-slate-100'
            }`}
          >
            <div className="text-[11px] font-semibold opacity-80">Backup</div>
            <div className="truncate text-xs font-bold sm:text-sm">
              {plan.backup.option.title} · {plan.backup.statusLabel}
            </div>
          </button>
        </div>
      )}

      {/* Key 4-Metric Arrival Dashboard */}
      {selected ? (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-white p-4 sm:grid-cols-4 dark:border-slate-700 dark:bg-[#0F1E35]">
            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Required arrival
              </p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#0B1F3A] dark:text-white sm:text-xl">
                {formatMinutesTo12h(selected.requiredArrivalMin)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {plan.requiredDateStr}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-[#0D7377] dark:text-teal-300">
                Recommended leave
              </p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#0D7377] dark:text-teal-300 sm:text-xl">
                {selected.recommendedLeaveMin !== null
                  ? formatMinutesTo12h(selected.recommendedLeaveMin)
                  : '—'}
              </p>
              {selected.latestLeaveMin !== null && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Latest: {formatMinutesTo12h(selected.latestLeaveMin)}
                </p>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Expected arrival
              </p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#0B1F3A] dark:text-white sm:text-xl">
                {selected.expectedArrivalMin !== null
                  ? formatMinutesTo12h(selected.expectedArrivalMin)
                  : '—'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Total: {selected.totalDurationMin} min
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Time buffer
              </p>
              <p
                className={`mt-0.5 text-lg font-bold tabular-nums sm:text-xl ${
                  selected.bufferRemainingMin === null
                    ? 'text-slate-500'
                    : selected.bufferRemainingMin < 0
                      ? 'text-red-600 dark:text-red-400'
                      : selected.bufferRemainingMin <= 5
                        ? 'text-orange-600 dark:text-orange-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {selected.bufferRemainingMin === null
                  ? 'N/A'
                  : selected.bufferRemainingMin >= 0
                    ? `+${selected.bufferRemainingMin} min`
                    : `${selected.bufferRemainingMin} min`}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Goal: {selected.earlyBufferMin} min early
              </p>
            </div>
          </div>

          {/* Live countdown + Quick Live-Recalculation Controls */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {liveCountdownMin !== null && (
              <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold tabular-nums text-[#0B1F3A] dark:border-slate-700 dark:bg-[#0F1E35] dark:text-white">
                <Clock className="h-3.5 w-3.5 text-[#0D7377] dark:text-teal-300" />
                {formatCountdownLabel(liveCountdownMin)}
              </span>
            )}

            {selected.option.mode === 'bus' && selected.option.routeCodes[0] && (
              <button
                type="button"
                onClick={() => onMissedBus(selected.option.routeCodes[0])}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-950 hover:bg-amber-100 dark:border-amber-600/70 dark:bg-amber-950/50 dark:text-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>I Missed My Bus</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onMarkRouteUnavailable(
                  selected.option.routeCodes[0] || selected.option.mode
                )
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F1E35] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Ban className="h-3.5 w-3.5" />
              <span>Route unavailable</span>
            </button>

            {plan.unavailableRouteIds.length > 0 && (
              <button
                type="button"
                onClick={onRestoreUnavailableRoutes}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#0D7377] underline-offset-4 hover:underline dark:text-teal-300"
              >
                Restore {plan.unavailableRouteIds.length} hidden
              </button>
            )}

            {reminderScheduled ? (
              <button
                type="button"
                onClick={handleCancelReminder}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F1E35] dark:text-slate-200"
              >
                <BellOff className="h-3.5 w-3.5" />
                <span>Cancel reminder</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSetReminder()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0D7377] px-3 text-xs font-bold text-white hover:bg-[#0B5F63]"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>Remind me</span>
              </button>
            )}
          </div>

          {reminderNotice && (
            <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              {reminderNotice}
            </p>
          )}

          {/* Departure Time Override for Instant Recalculation */}
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/80 bg-white/85 px-3.5 py-2.5 dark:border-slate-700 dark:bg-[#0F1E35]/80">
            <label
              htmlFor="sa-manual-dep"
              className="text-xs font-semibold text-[#0B1F3A] dark:text-slate-100"
            >
              Test another leave time:
            </label>
            <input
              id="sa-manual-dep"
              type="time"
              value={manualDepartureTime}
              onChange={(e) => onChangeManualDeparture(e.target.value)}
              className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold tabular-nums text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
            />
            {manualDepartureTime && (
              <button
                type="button"
                onClick={() => onChangeManualDeparture('')}
                className="text-xs font-semibold text-[#0D7377] underline-offset-4 hover:underline dark:text-teal-300"
              >
                Reset to recommended
              </button>
            )}
          </div>

          {/* Stage-by-Stage Vertical Timeline */}
          <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-[#0F1E35]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                Stage-by-stage timeline · {selected.option.title}
              </h3>
              <span
                className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold ${badgePillClass(selected.option.dataBadge)}`}
              >
                {selected.option.dataBadge}
              </span>
            </div>

            <ol className="relative space-y-3 border-l-2 border-slate-200 pl-5 dark:border-slate-700">
              {selected.timeline.map((stage) => (
                <li key={stage.id} className="relative">
                  <span className="absolute -left-[31px] flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white dark:border-slate-600 dark:bg-[#0B1628]">
                    <StageIcon kind={stage.kind} />
                  </span>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                        {stage.label}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {stage.detail}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold tabular-nums text-[#0B1F3A] dark:text-white">
                        {stage.startMin !== null ? formatMinutesTo12h(stage.startMin) : '—'}
                      </p>
                      {stage.durationMinutes !== null && stage.durationMinutes > 0 && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {stage.durationMinutes} min
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </>
      ) : (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 dark:border-slate-700 dark:bg-[#0F1E35] dark:text-slate-200">
          <p>{plan.overallStatusReason}</p>
          {plan.unavailableRouteIds.length > 0 && (
            <button
              type="button"
              onClick={onRestoreUnavailableRoutes}
              className="mt-2 text-xs font-semibold text-[#0D7377] underline dark:text-teal-300"
            >
              Restore hidden routes ({plan.unavailableRouteIds.length})
            </button>
          )}
        </div>
      )}

      {/* Honest Data & Non-Guarantee Footer */}
      <p className="mt-3 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
        {plan.dataDisclosure} Arrival status is a planning guide only — it cannot guarantee on-time arrival.
      </p>
    </section>
  );
}
