import { BusFront, Languages, Map, Moon, ShieldAlert, Sun, Upload } from 'lucide-react';
import type { ActiveTab } from '../types/journey';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  nightMode: boolean;
  onToggleNightMode: () => void;
  hasJourney: boolean;
}

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof Upload }[] = [
  { id: 'explore', label: 'Map Planner', shortLabel: 'Map', icon: Map },
  { id: 'plan', label: 'Slip Upload', shortLabel: 'Slip', icon: Upload },
  { id: 'journey', label: 'Journey', shortLabel: 'Journey', icon: BusFront },
  { id: 'marathi', label: 'Marathi Card', shortLabel: 'Marathi', icon: Languages },
  { id: 'safety', label: 'Safety', shortLabel: 'Safety', icon: ShieldAlert },
];

export function Header({
  activeTab,
  onSelectTab,
  nightMode,
  onToggleNightMode,
  hasJourney,
}: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#0B1628]/95">
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-4 px-4 md:h-16 md:gap-8 md:px-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="whitespace-nowrap shrink-0 text-left text-lg font-bold tracking-tight text-[#0B1F3A] transition-colors hover:text-[#0D7377] dark:text-white dark:hover:text-teal-300"
          >
            Parchi-to-Journey
          </button>

          {/* Zone 2: Desktop concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-[15px] font-medium transition-colors ${
                    isActive
                      ? 'border-[#0D7377] text-[#0B1F3A] dark:border-teal-400 dark:text-white'
                      : 'border-transparent text-slate-600 hover:text-[#0B1F3A] dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action toggle + Night Mode indicator */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleNightMode}
              aria-pressed={nightMode}
              aria-label={nightMode ? 'Night Mode active — switch to Day Mode' : 'Turn on Night Travel Mode'}
              className={`inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                nightMode
                  ? 'bg-teal-400 text-[#071120] hover:bg-teal-300'
                  : 'bg-[#0B1F3A] text-white hover:bg-[#132B4F]'
              }`}
            >
              {nightMode ? <Moon className="h-4 w-4 shrink-0" /> : <Sun className="h-4 w-4 shrink-0" />}
              <span>{nightMode ? 'Night Mode On' : 'Night Mode'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar — compact height to respect 15% sticky viewport cap */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md dark:border-slate-800 dark:bg-[#0B1628]/95 md:hidden"
      >
        <div className="mx-auto grid h-[60px] max-w-lg grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const needsPlan = (item.id === 'journey' || item.id === 'marathi') && !hasJourney;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'text-[#0D7377] dark:text-teal-300'
                    : needsPlan
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 1.9} />
                <span className={`whitespace-nowrap text-[11px] leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
