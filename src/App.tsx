import { BusFront } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { JourneyResultView } from './components/JourneyResultView';
import { LandingPage } from './components/LandingPage';
import { MarathiConductorCard } from './components/MarathiConductorCard';
import { MultimodalPlannerView } from './components/MultimodalPlannerView';
import { SafetyEmergencyView } from './components/SafetyEmergencyView';
import { SlipUploadPanel } from './components/SlipUploadPanel';
import { TripDetailsForm } from './components/TripDetailsForm';
import { VoiceAssistantDrawer } from './components/VoiceAssistantDrawer';
import { DEMO_DATA_DISCLAIMER } from './data/demoTransport';
import { buildConductorCard, buildWhatsAppMessage, getIndiaNow, getStopById, isValidIsoDate, planJourney } from './lib/planner';
import type {
  AccessibilityPreferences,
  ActiveJourneyVoiceSnapshot,
  ActiveTab,
  DocumentType,
  JourneyPlan,
  Language,
  MarathiConductorCardData,
  SavedEmergencyContact,
  SavedJourney,
  SlipDetails,
  TrustedContact,
  VoiceAppliedJourneyRequest,
  VoiceIntentCommand,
} from './types/journey';

const HERO_IMAGE_PATH = '/src/assets/images/sambhajinagar_transit_hero_1798611661786.jpg';

const DEFAULT_PREFS: AccessibilityPreferences = {
  wheelchairStepFree: false,
  lowFloorPreferred: false,
  elderlyPace: true,
  lessWalking: false,
  minimizeTransfers: true,
  prioritySeating: true,
  wellLitStopsOnly: false,
};

function getTodayDateString(): string {
  return getIndiaNow().dateStr;
}

const EMPTY_SLIP: SlipDetails = {
  documentType: 'hospital_appointment',
  venue: '',
  address: '',
  date: getTodayDateString(),
  reportingTime: '10:00',
  departmentOrExam: '',
  specialInstructions: '',
  confidenceNote: '',
  source: 'manual',
};

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [language, setLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('ptj_lang');
      if (saved === 'mr' || saved === 'hi' || saved === 'en') return saved;
      return 'en';
    } catch {
      return 'en';
    }
  });
  const [nightMode, setNightMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ptj_night_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [geminiAvailable, setGeminiAvailable] = useState<boolean | null>(null);

  const [slip, setSlip] = useState<SlipDetails>(EMPTY_SLIP);
  const [detailsConfirmed, setDetailsConfirmed] = useState<boolean>(false);
  const [startStopId, setStartStopId] = useState<string>(() => {
    try {
      return localStorage.getItem('ptj_start_stop') || 'demo-railway';
    } catch {
      return 'demo-railway';
    }
  });
  const [manualDestStopId, setManualDestStopId] = useState<string>('');
  const [durationHours, setDurationHours] = useState<number>(2);
  const [preferences, setPreferences] = useState<AccessibilityPreferences>(() =>
    loadStoredJson<AccessibilityPreferences>('ptj_prefs', DEFAULT_PREFS)
  );
  const [emergencyContacts, setEmergencyContacts] = useState<SavedEmergencyContact[]>(() => {
    try {
      const saved = localStorage.getItem('ptj_emergency_contacts');
      if (saved) {
        const parsed = JSON.parse(saved) as unknown;
        if (Array.isArray(parsed)) return parsed as SavedEmergencyContact[];
      }
      // Seamlessly migrate legacy single trusted contact if present
      const legacyRaw = localStorage.getItem('ptj_trusted_contact');
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as Partial<TrustedContact>;
        if (legacy.phone && legacy.phone.trim().length >= 7) {
          return [
            {
              id: 'ec-migrated-1',
              name: legacy.name?.trim() || 'Trusted Contact',
              phone: legacy.phone.trim(),
              relation: legacy.relation?.trim() || '',
              selectedForSos: true,
            },
          ];
        }
      }
      return [];
    } catch {
      return [];
    }
  });
  const [autoOpenSosToken, setAutoOpenSosToken] = useState<number>(0);
  const [journeyPlan, setJourneyPlan] = useState<JourneyPlan | null>(null);
  const [usingBackup, setUsingBackup] = useState<boolean>(false);
  const [customConductorCard, setCustomConductorCard] = useState<MarathiConductorCardData | null>(null);
  const [voiceRequest, setVoiceRequest] = useState<VoiceAppliedJourneyRequest | null>(null);
  const [voiceCommand, setVoiceCommand] = useState<{ id: number; command: VoiceIntentCommand } | null>(null);
  const [exploreVoiceSnapshot, setExploreVoiceSnapshot] = useState<ActiveJourneyVoiceSnapshot | null>(null);
  const [savedJourneys, setSavedJourneys] = useState<SavedJourney[]>(() => {
    try {
      const raw = localStorage.getItem('ptj_saved_journeys');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as SavedJourney[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('ptj_lang', language);
    } catch {
      // ignore storage errors
    }
  }, [language]);

  useEffect(() => {
    const root = document.documentElement;
    if (nightMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('ptj_night_mode', String(nightMode));
    } catch {
      // ignore storage errors
    }
  }, [nightMode]);

  useEffect(() => {
    try {
      localStorage.setItem('ptj_prefs', JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem('ptj_start_stop', startStopId);
    } catch {
      // ignore
    }
  }, [startStopId]);

  useEffect(() => {
    try {
      localStorage.setItem('ptj_emergency_contacts', JSON.stringify(emergencyContacts));
    } catch {
      // ignore
    }
  }, [emergencyContacts]);

  useEffect(() => {
    try {
      localStorage.setItem('ptj_saved_journeys', JSON.stringify(savedJourneys));
    } catch {
      // ignore
    }
  }, [savedJourneys]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { geminiConfigured?: boolean } | null) => {
        if (!cancelled && data && typeof data.geminiConfigured === 'boolean') {
          setGeminiAvailable(data.geminiConfigured);
        }
      })
      .catch(() => {
        if (!cancelled) setGeminiAvailable(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const scrollToForm = () => {
    setTimeout(() => {
      document.getElementById('trip-details-form')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  const handleSlipExtracted = (details: SlipDetails) => {
    setSlip(details);
    setDetailsConfirmed(false);
    setManualDestStopId('');
    setDurationHours(details.documentType === 'exam_hall_ticket' ? 3 : 2);
    scrollToForm();
  };

  const handleSlipEdited = (next: SlipDetails) => {
    setSlip(next);
    setDetailsConfirmed(false);
  };

  const handleCalculate = () => {
    const validDate = isValidIsoDate(slip.date ?? '');
    const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test((slip.reportingTime ?? '').trim());
    const hasDestination = Boolean(slip.venue.trim() || manualDestStopId);
    if (!detailsConfirmed || !validDate || !validTime || !hasDestination || !startStopId.trim()) {
      return;
    }
    const nextPlan = planJourney(slip, startStopId, preferences, {
      manualDestinationStopId: manualDestStopId || null,
      durationHours,
    });
    if (nextPlan.nightAdvisory.autoActivate) {
      setNightMode(true);
    }
    setUsingBackup(false);
    setCustomConductorCard(null);
    setJourneyPlan(nextPlan);
    setActiveTab('journey');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDurationChange = (nextHours: number) => {
    setDurationHours(nextHours);
    if (journeyPlan) {
      const nextPlan = planJourney(slip, startStopId, preferences, {
        manualDestinationStopId: manualDestStopId || null,
        durationHours: nextHours,
      });
      if (nextPlan.nightAdvisory.autoActivate) {
        setNightMode(true);
      }
      setJourneyPlan(nextPlan);
    }
  };

  const applyPacePreset = (pace?: 'elderly' | 'standard' | 'step_free') => {
    if (!pace) return preferences;
    const nextPrefs: AccessibilityPreferences =
      pace === 'elderly'
        ? { ...preferences, elderlyPace: true, lessWalking: true, prioritySeating: true }
        : pace === 'step_free'
          ? { ...preferences, wheelchairStepFree: true, lowFloorPreferred: false, lessWalking: true }
          : { ...preferences, wheelchairStepFree: false, lowFloorPreferred: false, elderlyPace: false, lessWalking: false };
    setPreferences(nextPrefs);
    return nextPrefs;
  };

  const handleOpenPlanner = (preset?: { docType?: DocumentType; pace?: 'elderly' | 'standard' | 'step_free' }) => {
    if (preset?.docType) {
      setSlip((prev) => ({ ...prev, documentType: preset.docType! }));
      setDetailsConfirmed(false);
      setDurationHours(preset.docType === 'exam_hall_ticket' ? 3 : 2);
    }
    if (preset?.pace) {
      applyPacePreset(preset.pace);
    }
    setActiveTab('plan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickCalculate = (pace: 'elderly' | 'standard' | 'step_free') => {
    applyPacePreset(pace);
    const destStop = manualDestStopId ? getStopById(manualDestStopId) : null;
    if (destStop) {
      setSlip((prev) => ({
        ...prev,
        venue: prev.venue.trim() || destStop.name,
        address: prev.address.trim() || destStop.area,
        source: prev.source === 'gemini' ? 'gemini' : 'manual',
      }));
    }
    // Never bypass explicit user confirmation before planning
    setDetailsConfirmed(false);
    setActiveTab('plan');
    scrollToForm();
  };

  // Build a live voice readout snapshot from whichever REAL planner is active
  const activeVoiceSnapshot: ActiveJourneyVoiceSnapshot | null =
    activeTab === 'journey' && journeyPlan && journeyPlan.mainOption
      ? {
          originName: journeyPlan.startStop.name,
          destinationName: journeyPlan.slip.venue || journeyPlan.destinationStop.name,
          activeKind: usingBackup && journeyPlan.backupOption ? 'backup' : 'primary',
          primary: {
            mode: 'bus',
            title: journeyPlan.mainOption.legs.map((l) => l.routeCode).join(' → '),
            routeCodes: journeyPlan.mainOption.legs.map((l) => l.routeCode),
            boardingStopName: journeyPlan.startStop.name,
            exitStopName: journeyPlan.destinationStop.name,
            departureMin: journeyPlan.mainOption.departureMin,
            recommendedLeaveMin: journeyPlan.mainOption.leaveHomeMin,
            expectedArrivalMin: journeyPlan.mainOption.venueArrivalMin,
            fareRs: journeyPlan.mainOption.totalFareRs,
            totalMinutes: Math.max(
              0,
              journeyPlan.mainOption.venueArrivalMin - journeyPlan.mainOption.leaveHomeMin
            ),
            walkMinutes:
              journeyPlan.mainOption.walkToStartMin + journeyPlan.mainOption.walkToVenueMin,
            dataBadge: 'DEMO DATA',
          },
          backup: journeyPlan.backupOption
            ? {
                mode: 'bus',
                title: journeyPlan.backupOption.legs.map((l) => l.routeCode).join(' → '),
                routeCodes: journeyPlan.backupOption.legs.map((l) => l.routeCode),
                boardingStopName: journeyPlan.startStop.name,
                exitStopName: journeyPlan.destinationStop.name,
                departureMin: journeyPlan.backupOption.departureMin,
                recommendedLeaveMin: journeyPlan.backupOption.leaveHomeMin,
                expectedArrivalMin: journeyPlan.backupOption.venueArrivalMin,
                fareRs: journeyPlan.backupOption.totalFareRs,
                totalMinutes: Math.max(
                  0,
                  journeyPlan.backupOption.venueArrivalMin - journeyPlan.backupOption.leaveHomeMin
                ),
                walkMinutes:
                  journeyPlan.backupOption.walkToStartMin + journeyPlan.backupOption.walkToVenueMin,
                dataBadge: 'DEMO DATA',
              }
            : null,
          sourceTab: 'journey',
          updatedAt:
            journeyPlan.mainOption.departureMin +
            (usingBackup ? 10000 : 0) +
            (journeyPlan.backupOption?.departureMin ?? 0) * 2,
        }
      : exploreVoiceSnapshot;

  const handleConfirmVoiceJourney = (req: VoiceAppliedJourneyRequest) => {
    setVoiceRequest(req);
    setActiveTab('explore');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExecuteVoiceCommand = (cmd: VoiceIntentCommand) => {
    if (cmd === 'show_emergency_contacts') {
      setActiveTab('safety');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (cmd === 'open_sos_confirm') {
      setActiveTab('safety');
      setAutoOpenSosToken((t) => t + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (activeTab === 'journey' && journeyPlan) {
      if (cmd === 'show_backup' || cmd === 'missed_bus') {
        if (journeyPlan.backupOption) {
          setUsingBackup(true);
        }
        return;
      }
      if (cmd === 'less_walking') {
        const nextPrefs = { ...preferences, lessWalking: true };
        setPreferences(nextPrefs);
        const replanned = planJourney(slip, startStopId, nextPrefs, {
          manualDestinationStopId: manualDestStopId || null,
          durationHours,
        });
        setJourneyPlan(replanned);
        setUsingBackup(false);
        return;
      }
    }

    if (activeTab !== 'explore') {
      setActiveTab('explore');
    }
    setVoiceCommand({ id: Date.now(), command: cmd });
  };

  return (
    <>
      {activeTab === 'home' ? (
        <LandingPage
          language={language}
          onChangeLanguage={setLanguage}
          nightMode={nightMode}
          onToggleNightMode={() => setNightMode((prev) => !prev)}
          startStopId={startStopId}
          onChangeStartStop={setStartStopId}
          destStopId={manualDestStopId}
          onChangeDestStop={setManualDestStopId}
          reportingTime={slip.reportingTime}
          onChangeReportingTime={(time) => {
            setSlip((prev) => ({ ...prev, reportingTime: time }));
            setDetailsConfirmed(false);
          }}
          documentType={slip.documentType}
          onChangeDocumentType={(docType) => {
            setSlip((prev) => ({ ...prev, documentType: docType }));
            setDurationHours(docType === 'exam_hall_ticket' ? 3 : 2);
          }}
          onOpenPlanner={handleOpenPlanner}
          onQuickCalculate={handleQuickCalculate}
          onNavigateTab={(tab) => {
            setActiveTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      ) : (
        <div className="min-h-screen bg-[#F4F7FA] text-[#0B1F3A] dark:bg-[#071120] dark:text-[#EEF3F8]">
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        nightMode={nightMode}
        onToggleNightMode={() => setNightMode((prev) => !prev)}
        hasJourney={journeyPlan !== null}
      />

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-5 md:px-6 md:pb-16 md:pt-8">
        {activeTab === 'explore' && (
          <MultimodalPlannerView
            language={language}
            onChangeLanguage={setLanguage}
            preferences={preferences}
            onChangePreferences={setPreferences}
            nightMode={nightMode}
            onToggleNightMode={() => setNightMode((prev) => !prev)}
            onAutoActivateNight={() => setNightMode(true)}
            savedJourneys={savedJourneys}
            onSaveJourney={(item) =>
              setSavedJourneys((prev) => [item, ...prev].slice(0, 20))
            }
            onDeleteSavedJourney={(id) =>
              setSavedJourneys((prev) => prev.filter((item) => item.id !== id))
            }
            onOpenSlipUpload={() => {
              setActiveTab('plan');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenMarathiCardForBus={(card) => {
              setCustomConductorCard(card);
              setActiveTab('marathi');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            voiceRequest={voiceRequest}
            voiceCommand={voiceCommand}
            onVoiceSnapshotChange={setExploreVoiceSnapshot}
          />
        )}

        {activeTab === 'plan' && (
          <div className="space-y-6">
            {/* Editorial Hero Section */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1E35]">
              <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
                <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-6">
                  <p className="text-sm font-semibold text-[#0D7377] dark:text-teal-300">
                    Chhatrapati Sambhajinagar · DEMO DATA Planner
                  </p>
                  <h1 className="mt-2 text-3xl font-bold leading-tight tracking-tight text-[#0B1F3A] text-balance dark:text-white sm:text-4xl">
                    Turn your slip into a calm bus journey
                  </h1>
                  <p className="mt-3 max-w-lg text-base leading-relaxed text-slate-600 dark:text-slate-300">
                    Upload an exam hall ticket or hospital appointment slip. Confirm the extracted time, choose your starting stop, and get your main bus, backup bus, leave-home time, and Marathi conductor card.
                  </p>
                  <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                    All sample bus routes, timings, fares, and stop flags are labelled DEMO DATA.
                  </p>
                </div>

                <div className="relative min-h-[210px] bg-[#0B1F3A] lg:col-span-6 lg:min-h-[280px]">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMAGE_PATH}
                      alt="Clean modern city bus arriving at a sunlit shaded bus shelter in Maharashtra"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0B1F3A] via-[#0D7377] to-[#047857] p-8 text-center text-white">
                      <BusFront className="h-12 w-12 opacity-90" />
                      <p className="mt-3 text-lg font-semibold">Accessible Public Transit</p>
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/45 via-transparent to-transparent" />
                </div>
              </div>
            </section>

            {/* Generous airy Step 1 Upload -> Step 2 Confirm & Plan */}
            <div className="mx-auto max-w-4xl space-y-6">
              <SlipUploadPanel
                onExtracted={handleSlipExtracted}
                onLoadSample={handleSlipExtracted}
                onSkipToManual={scrollToForm}
                geminiAvailable={geminiAvailable}
              />
              <TripDetailsForm
                slip={slip}
                onChangeSlip={handleSlipEdited}
                detailsConfirmed={detailsConfirmed}
                onToggleConfirmed={setDetailsConfirmed}
                startStopId={startStopId}
                onChangeStartStop={setStartStopId}
                manualDestStopId={manualDestStopId}
                onChangeManualDestStop={setManualDestStopId}
                durationHours={durationHours}
                onChangeDurationHours={handleDurationChange}
                preferences={preferences}
                onChangePreferences={setPreferences}
                onCalculate={handleCalculate}
              />
            </div>
          </div>
        )}

        {activeTab === 'journey' &&
          (journeyPlan ? (
            <JourneyResultView
              plan={journeyPlan}
              usingBackup={usingBackup}
              onToggleUsingBackup={setUsingBackup}
              durationHours={durationHours}
              onChangeDurationHours={handleDurationChange}
              nightMode={nightMode}
              onToggleNightMode={() => setNightMode((prev) => !prev)}
              onOpenMarathiCard={() => {
                setActiveTab('marathi');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onEditTrip={() => {
                setActiveTab('plan');
                scrollToForm();
              }}
              onOpenSafety={() => {
                setActiveTab('safety');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : (
            <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#0F1E35]">
              <h2 className="text-xl font-bold text-[#0B1F3A] dark:text-white">
                No journey calculated yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-[15px] text-slate-600 dark:text-slate-300">
                Upload a slip, pick a sample DEMO entry, or enter your destination details manually to see main and backup bus options.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('plan')}
                className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#0D7377] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#0B5F63]"
              >
                Go to Trip Planner
              </button>
            </section>
          ))}

        {activeTab === 'marathi' && (
          <MarathiConductorCard
            overrideCard={customConductorCard}
            plan={
              journeyPlan
                ? {
                    ...journeyPlan,
                    conductorCard:
                      usingBackup && journeyPlan.backupOption
                        ? buildConductorCard(
                            journeyPlan.backupOption,
                            journeyPlan.slip,
                            preferences,
                            journeyPlan.returnMain
                          )
                        : journeyPlan.conductorCard,
                  }
                : null
            }
            onGoToPlan={() => setActiveTab('explore')}
          />
        )}

        {activeTab === 'safety' && (
          <SafetyEmergencyView
            nightMode={nightMode}
            onToggleNightMode={() => setNightMode((prev) => !prev)}
            contacts={emergencyContacts}
            onSaveContacts={setEmergencyContacts}
            activeDestinationName={
              exploreVoiceSnapshot?.destinationName ||
              journeyPlan?.slip.venue ||
              journeyPlan?.destinationStop.name ||
              null
            }
            autoOpenSosToken={autoOpenSosToken}
            plan={
              journeyPlan && usingBackup && journeyPlan.backupOption
                ? {
                    ...journeyPlan,
                    whatsappMessage: buildWhatsAppMessage(
                      journeyPlan.slip,
                      journeyPlan.startStop,
                      journeyPlan.destinationStop,
                      journeyPlan.backupOption,
                      null,
                      journeyPlan.returnMain,
                      'Backup Bus (Missed Main)',
                      journeyPlan.lastReturnBus
                    ),
                  }
                : journeyPlan
            }
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-[#0B1628] dark:text-slate-400 md:px-6">
        <div className="mx-auto max-w-6xl space-y-1">
          <p className="font-semibold text-slate-700 dark:text-slate-200">
            Parchi-to-Journey · Chhatrapati Sambhajinagar
          </p>
          <p>{DEMO_DATA_DISCLAIMER}</p>
        </div>
      </footer>

        </div>
      )}

      <VoiceAssistantDrawer
        language={language}
        onChangeLanguage={setLanguage}
        activeSnapshot={activeVoiceSnapshot}
        onConfirmJourney={handleConfirmVoiceJourney}
        onExecuteCommand={handleExecuteVoiceCommand}
        emergencyContactsCount={emergencyContacts.length}
        geminiAvailable={geminiAvailable}
      />
    </>
  );
}
