import { AlertTriangle, BusFront, Moon, Phone, Share2, Sun } from 'lucide-react';
import { formatMinutesTo12h } from '../lib/planner';
import type { JourneyPlan, PlannedOption } from '../types/journey';

interface NightTravelPanelProps {
  plan: JourneyPlan;
  activeOption: PlannedOption | null;
  whatsappHref: string;
  nightMode: boolean;
  autoActivated: boolean;
  onToggleNightMode: () => void;
}

export function NightTravelPanel({
  plan,
  activeOption,
  whatsappHref,
  nightMode,
  autoActivated,
  onToggleNightMode,
}: NightTravelPanelProps) {
  const lastReturn = plan.lastReturnBus;
  const activeLeg = activeOption?.legs[0] ?? null;

  return (
    <section
      role="region"
      aria-label="Night Travel Mode"
      className={`overflow-hidden rounded-2xl border ${
        nightMode
          ? 'border-teal-400/50 bg-[#0B1628] text-slate-100'
          : 'border-amber-300 bg-amber-50/90 text-amber-950'
      }`}
    >
      {/* Top status bar with Night Mode indicator & manual toggle */}
      <div
        className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 ${
          nightMode
            ? 'border-b border-slate-800 bg-[#081221]'
            : 'border-b border-amber-200 bg-amber-100/70'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              nightMode
                ? 'bg-teal-400 text-[#071120]'
                : 'bg-[#0B1F3A] text-white'
            }`}
          >
            {nightMode ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
          </span>
          <div>
            <p
              className={`text-base font-bold ${
                nightMode ? 'text-white' : 'text-[#0B1F3A]'
              }`}
            >
              {nightMode ? 'Night Travel Mode Active' : 'Night Travel Mode Available'}
            </p>
            <p
              className={`mt-0.5 text-sm ${
                nightMode ? 'text-slate-300' : 'text-amber-950/90'
              }`}
            >
              {autoActivated && plan.nightAdvisory.triggerReason
                ? `Auto-activated: ${plan.nightAdvisory.triggerReason}`
                : nightMode
                  ? 'Manually enabled for calmer low-glare reading and quick helpline access.'
                  : 'All legs are between 06:00 and 19:00. Turn on manually whenever travelling late.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleNightMode}
          aria-pressed={nightMode}
          className={`inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
            nightMode
              ? 'border border-slate-600 bg-[#13233D] text-white hover:bg-[#1B3054]'
              : 'bg-[#0B1F3A] text-white hover:bg-[#132B4F]'
          }`}
        >
          {nightMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          <span>{nightMode ? 'Switch to Day Mode' : 'Turn On Night Mode'}</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="space-y-4 p-5 sm:p-6">
        {/* Highlighted Last Available Return Bus OR Clear Warning */}
        {lastReturn ? (
          <div
            className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
              nightMode
                ? 'border-emerald-400/40 bg-[#102438]'
                : 'border-emerald-300 bg-white'
            }`}
          >
            <div className="flex items-start gap-3">
              <BusFront
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  nightMode ? 'text-emerald-300' : 'text-emerald-700'
                }`}
              />
              <div>
                <p
                  className={`text-xs font-semibold ${
                    nightMode ? 'text-emerald-300' : 'text-emerald-800'
                  }`}
                >
                  Last available return bus from venue (DEMO DATA)
                </p>
                <p
                  className={`mt-0.5 text-lg font-bold tabular-nums ${
                    nightMode ? 'text-white' : 'text-[#0B1F3A]'
                  }`}
                >
                  <span className="font-mono">{lastReturn.legs[0].routeCode}</span>
                  {' · departs '}
                  {formatMinutesTo12h(lastReturn.departureMin)}
                </p>
                <p
                  className={`text-sm tabular-nums ${
                    nightMode ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  Expected drop at {lastReturn.legs[0].toStop.name} by{' '}
                  {formatMinutesTo12h(lastReturn.busArrivalMin)} · ₹{lastReturn.totalFareRs} (DEMO)
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div
            role="alert"
            className={`flex items-start gap-3 rounded-xl border-2 p-4 ${
              nightMode
                ? 'border-amber-400/80 bg-amber-950/50 text-amber-100'
                : 'border-amber-500 bg-amber-100 text-amber-950'
            }`}
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <p className="text-[15px] font-bold">
                Warning: No return bus found in the data
              </p>
              <p className="mt-1 text-sm leading-relaxed">
                No DEMO return bus is listed departing from {plan.destinationStop.name} after your estimated finish time ({formatMinutesTo12h(plan.estimatedEndMin)}). Arrange a family pickup or auto-rickshaw before travelling.
              </p>
            </div>
          </div>
        )}

        {/* Quick Accessible Actions: WhatsApp Share + tel:112 + tel:181 */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl px-4 py-3 text-[15px] font-bold transition-colors ${
              nightMode
                ? 'bg-emerald-400 text-[#071120] hover:bg-emerald-300'
                : 'bg-emerald-700 text-white hover:bg-emerald-600'
            }`}
          >
            <Share2 className="h-5 w-5 shrink-0" />
            <span>Share on WhatsApp</span>
          </a>

          <a
            href="tel:112"
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-3 text-[15px] font-bold text-white transition-colors hover:bg-red-600"
          >
            <Phone className="h-5 w-5 shrink-0" />
            <span>Emergency · 112</span>
          </a>

          <a
            href="tel:181"
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#0D7377] px-4 py-3 text-[15px] font-bold text-white transition-colors hover:bg-[#0B5F63]"
          >
            <Phone className="h-5 w-5 shrink-0" />
            <span>Women Helpline · 181</span>
          </a>
        </div>

        {/* Summary of what WhatsApp share includes + honest optimization note */}
        <div
          className={`space-y-1.5 border-t pt-3.5 text-xs leading-relaxed ${
            nightMode
              ? 'border-slate-800 text-slate-300'
              : 'border-amber-200 text-amber-950/90'
          }`}
        >
          {activeLeg && activeOption && (
            <p>
              <strong className={nightMode ? 'text-white' : 'text-[#0B1F3A]'}>
                WhatsApp share includes:
              </strong>{' '}
              Bus {activeLeg.routeCode}, boarding at {activeLeg.fromStop.name}, expected arrival{' '}
              {formatMinutesTo12h(activeOption.venueArrivalMin)}.
            </p>
          )}
          <p>{plan.nightAdvisory.optimizationNote}</p>
          <p className="font-medium">
            No live GPS tracking or guaranteed safety. All bus times and routes are DEMO DATA — verify schedules directly with the conductor.
          </p>
        </div>
      </div>
    </section>
  );
}
