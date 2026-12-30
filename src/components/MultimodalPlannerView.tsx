import {
  AlertCircle,
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  BusFront,
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  Languages,
  Moon,
  Phone,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LOCAL_PLACES, ROUTES_DATASET_META } from '../data/demoTransport';
import { INSTRUCTION_COPY } from '../lib/i18n';
import {
  fetchStreetGeometry,
  formatDistanceLabel,
  getNextMissedBusOption,
  planMultimodalJourneys,
  rankMultimodalOptions,
  type GeometryResult,
  type MultimodalPlanResult,
} from '../lib/multimodal';
import { formatMinutesTo12h, getIndiaNow } from '../lib/planner';
import { DEFAULT_EARLY_BUFFER_MIN, planSmartArrival } from '../lib/smartArrival';
import type {
  AccessibilityPreferences,
  ActiveJourneyVoiceSnapshot,
  DataSourceBadge,
  Language,
  MarathiConductorCardData,
  MultimodalOption,
  PlaceLocation,
  RankingMode,
  SavedJourney,
  TransportMode,
  TripPresetMode,
  VoiceAppliedJourneyRequest,
  VoiceIntentCommand,
  VoiceJourneyOptionSummary,
} from '../types/journey';
import { DemoRideSection } from './DemoRideSection';
import { JourneyMap } from './JourneyMap';
import { LocationSearchInput } from './LocationSearchInput';
import { SmartArrivalCard } from './SmartArrivalCard';

interface MultimodalPlannerViewProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  preferences: AccessibilityPreferences;
  onChangePreferences: (prefs: AccessibilityPreferences) => void;
  nightMode: boolean;
  onToggleNightMode: () => void;
  onAutoActivateNight: () => void;
  savedJourneys: SavedJourney[];
  onSaveJourney: (journey: SavedJourney) => void;
  onDeleteSavedJourney: (id: string) => void;
  onOpenSlipUpload: () => void;
  onOpenMarathiCardForBus: (card: MarathiConductorCardData) => void;
  voiceRequest?: VoiceAppliedJourneyRequest | null;
  voiceCommand?: { id: number; command: VoiceIntentCommand } | null;
  onVoiceSnapshotChange?: (snapshot: ActiveJourneyVoiceSnapshot | null) => void;
}

const RANKING_TABS: Array<{ id: RankingMode; label: string }> = [
  { id: 'best', label: 'Best' },
  { id: 'fastest', label: 'Fastest' },
  { id: 'cheapest', label: 'Cheapest' },
  { id: 'least_walking', label: 'Least Walking' },
  { id: 'most_accessible', label: 'Most Accessible' },
];

const PRESET_OPTIONS: Array<{ id: TripPresetMode; label: string; desc: string }> = [
  { id: 'standard', label: 'Standard', desc: 'Balanced' },
  { id: 'budget', label: 'Budget', desc: 'Lowest fare' },
  { id: 'exam', label: 'Exam / Appt', desc: 'Arrive early' },
  { id: 'accessible', label: 'Accessible', desc: 'Less walking' },
];

const QUICK_PLACE_IDS = [
  'place-railway',
  'place-cbs',
  'place-gmc',
  'place-bamu',
  'place-cidco',
  'place-maqbara',
];

function badgeStyles(badge: DataSourceBadge): string {
  switch (badge) {
    case 'LIVE DATA':
      return 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-600/70 dark:bg-emerald-950/50 dark:text-emerald-200';
    case 'PUBLISHED SCHEDULE':
      return 'border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-600/70 dark:bg-teal-950/50 dark:text-teal-200';
    case 'ESTIMATE':
      return 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200';
    default:
      return 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-600/70 dark:bg-amber-950/50 dark:text-amber-200';
  }
}

function ModeIcon({ mode, className }: { mode: TransportMode; className?: string }) {
  if (mode === 'bus') return <BusFront className={className} />;
  if (mode === 'walk') return <Footprints className={className} />;
  return <Car className={className} />;
}

function buildConductorCardFromBus(
  opt: MultimodalOption,
  destinationName: string,
  language: Language
): MarathiConductorCardData {
  const exit = opt.exitStop;
  const board = opt.boardingStop;
  const stopMarathi = exit?.marathiName ?? destinationName;
  const stopEnglish = exit?.name ?? destinationName;
  const headlineMarathi = `कृपया मला ${stopMarathi} येथे उतरायचे आहे. थांबा आल्यावर सांगा. धन्यवाद.`;
  const englishTranslation = `Please, I need to get off at ${stopEnglish}. Please tell me when the stop arrives. Thank you.`;
  const extraLines: string[] = [];
  if (opt.lowFloorStatus === true) {
    extraLines.push('ही लो-फ्लोर बस आहे (DEMO माहिती). कृपया चढण्यासाठी मदत करा.');
  }
  if (language === 'hi') {
    extraLines.push(`हिंदी संदर्भ: कृपया मुझे ${stopEnglish} पर उतरना है।`);
  }
  return {
    headlineMarathi,
    englishTranslation,
    boardingStopMarathi: board?.marathiName ?? 'सुरुवातीचा थांबा',
    boardingStopEnglish: board?.name ?? 'Starting stop',
    destinationStopMarathi: stopMarathi,
    destinationStopEnglish: stopEnglish,
    venueEnglish: destinationName,
    routeCode: opt.routeCodes.join(' → ') || 'City Bus (DEMO)',
    fareTextMarathi: `अंदाजे तिकीट भाडे: ₹${opt.fareRs} (DEMO DATA)`,
    spokenSentenceMarathi: headlineMarathi,
    accessibilityLineMarathi: extraLines,
    lowFloorStatus: opt.lowFloorStatus,
    accessibilityStatusText: opt.accessibilityLabel,
    returnHintMarathi: 'परतीच्या बससाठी थांब्यावरील वेळापत्रक तपासा किंवा नकाशा प्लॅनर वापरा.',
  };
}

function buildMultimodalWhatsAppText(
  opt: MultimodalOption,
  origin: PlaceLocation,
  destination: PlaceLocation
): string {
  const lines = [
    `Parchi-to-Journey (${opt.dataBadge})`,
    `From: ${origin.name}`,
    `To: ${destination.name}`,
    `Mode: ${opt.title}${opt.routeCodes.length > 0 ? ` [${opt.routeCodes.join(' → ')}]` : ''}`,
  ];
  if (opt.boardingStop) lines.push(`Boarding Stop: ${opt.boardingStop.name}`);
  if (opt.departureMin !== null) lines.push(`Departure: ${formatMinutesTo12h(opt.departureMin)}`);
  lines.push(`Expected Arrival: ${formatMinutesTo12h(opt.arrivalMin)} (~${opt.totalMinutes} min)`);
  lines.push(`Estimated Fare: ₹${opt.fareRs}`);
  if (opt.isNightLeg) {
    lines.push('Night Travel Mode active (19:00–06:00). No live GPS tracking.');
  }
  lines.push('Emergency: 112 | Women Helpline: 181');
  return lines.join('\n');
}

export function MultimodalPlannerView({
  language,
  onChangeLanguage,
  preferences,
  onChangePreferences,
  nightMode,
  onToggleNightMode,
  onAutoActivateNight,
  savedJourneys,
  onSaveJourney,
  onDeleteSavedJourney,
  onOpenSlipUpload,
  onOpenMarathiCardForBus,
  voiceRequest,
  voiceCommand,
  onVoiceSnapshotChange,
}: MultimodalPlannerViewProps) {
  const t = INSTRUCTION_COPY[language];
  const indiaNow = getIndiaNow();

  const defaultOrigin = LOCAL_PLACES.find((p) => p.id === 'place-railway') ?? LOCAL_PLACES[0] ?? null;
  const defaultDest = LOCAL_PLACES.find((p) => p.id === 'place-gmc') ?? LOCAL_PLACES[1] ?? null;

  const [origin, setOrigin] = useState<PlaceLocation | null>(defaultOrigin);
  const [destination, setDestination] = useState<PlaceLocation | null>(defaultDest);
  const [timingMode, setTimingMode] = useState<'leave_now' | 'arrive_by'>('arrive_by');
  const [dateStr, setDateStr] = useState<string>(indiaNow.dateStr);
  const [targetTime, setTargetTime] = useState<string>('10:30');
  const [earlyBufferMin, setEarlyBufferMin] = useState<number>(DEFAULT_EARLY_BUFFER_MIN);
  const [manualDepartureTime, setManualDepartureTime] = useState<string>('');
  const [missedCountByRoute, setMissedCountByRoute] = useState<Record<string, number>>({});
  const [unavailableRouteIds, setUnavailableRouteIds] = useState<string[]>([]);
  const [smartChoice, setSmartChoice] = useState<'primary' | 'backup'>('primary');
  const [isAppointmentSlip, setIsAppointmentSlip] = useState<boolean>(true);
  const [tripPreset, setTripPreset] = useState<TripPresetMode>('standard');
  const [rankingMode, setRankingMode] = useState<RankingMode>('best');

  const [loadingRoutes, setLoadingRoutes] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [geometries, setGeometries] = useState<{
    walk?: GeometryResult;
    drive?: GeometryResult;
    key: string;
  }>({ key: '' });

  const [planResult, setPlanResult] = useState<MultimodalPlanResult | null>(null);
  const [missedOverrides, setMissedOverrides] = useState<Record<string, MultimodalOption>>({});
  const [missedNotice, setMissedNotice] = useState<string | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [expandedFareId, setExpandedFareId] = useState<string | null>(null);
  const [savedToastId, setSavedToastId] = useState<string | null>(null);
  const [showSavedPanel, setShowSavedPanel] = useState<boolean>(false);

  const lastAutoNightKey = useRef<string>('');
  const lastVoiceReqId = useRef<number>(0);
  const lastVoiceCmdId = useRef<number>(0);
  const preferredVoiceModeRef = useRef<VoiceAppliedJourneyRequest['preferredMode']>('any');

  const quickPlaces = useMemo(
    () =>
      QUICK_PLACE_IDS.map((id) => LOCAL_PLACES.find((p) => p.id === id)).filter(
        (p): p is PlaceLocation => Boolean(p)
      ),
    []
  );

  const calculateJourneys = useCallback(
    async (
      orig: PlaceLocation,
      dest: PlaceLocation,
      opts?: { forceRefetch?: boolean }
    ) => {
      setRouteError(null);
      setMissedNotice(null);

      const pairKey = `${orig.lat.toFixed(4)},${orig.lng.toFixed(4)}|${dest.lat.toFixed(4)},${dest.lng.toFixed(4)}`;
      if (pairKey === `${orig.lat.toFixed(4)},${orig.lng.toFixed(4)}|${orig.lat.toFixed(4)},${orig.lng.toFixed(4)}` && orig.id === dest.id) {
        setRouteError('Origin and destination are the same place. Choose two different locations.');
        setPlanResult(null);
        return;
      }

      let walkGeom = geometries.walk;
      let driveGeom = geometries.drive;

      if (opts?.forceRefetch || geometries.key !== pairKey || !walkGeom || !driveGeom) {
        setLoadingRoutes(true);
        try {
          const [w, d] = await Promise.all([
            fetchStreetGeometry('foot', orig.lat, orig.lng, dest.lat, dest.lng),
            fetchStreetGeometry('driving', orig.lat, orig.lng, dest.lat, dest.lng),
          ]);
          walkGeom = w;
          driveGeom = d;
          setGeometries({ walk: w, drive: d, key: pairKey });
        } catch {
          // fetchStreetGeometry already falls back gracefully, so this shouldn't fire
        } finally {
          setLoadingRoutes(false);
        }
      }

      const result = planMultimodalJourneys({
        origin: orig,
        destination: dest,
        dateStr,
        timingMode,
        targetTime: timingMode === 'arrive_by' ? targetTime : undefined,
        isAppointmentSlip: timingMode === 'arrive_by' && isAppointmentSlip,
        preferences,
        tripPreset,
        walkGeometry: walkGeom,
        driveGeometry: driveGeom,
      });

      setPlanResult(result);
      setMissedOverrides({});
      const nightKey = `${pairKey}-${timingMode}-${targetTime}`;
      if (result.hasNightOption && lastAutoNightKey.current !== nightKey) {
        lastAutoNightKey.current = nightKey;
        onAutoActivateNight();
      }
    },
    [dateStr, geometries, isAppointmentSlip, onAutoActivateNight, preferences, targetTime, timingMode, tripPreset]
  );

  // Auto-calculate whenever origin, destination, or planning parameters change
  useEffect(() => {
    if (!origin || !destination) {
      setPlanResult(null);
      return;
    }
    void calculateJourneys(origin, destination);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    origin?.id,
    origin?.lat,
    origin?.lng,
    destination?.id,
    destination?.lat,
    destination?.lng,
    dateStr,
    timingMode,
    targetTime,
    isAppointmentSlip,
    tripPreset,
    preferences.wheelchairStepFree,
    preferences.lessWalking,
    preferences.wellLitStopsOnly,
  ]);

  const rankedOptions = useMemo(() => {
    if (!planResult) return [];
    const withMissed = planResult.options.map((opt) => missedOverrides[opt.id] ?? opt);
    return rankMultimodalOptions(withMissed, rankingMode, tripPreset);
  }, [planResult, missedOverrides, rankingMode, tripPreset]);

  useEffect(() => {
    if (rankedOptions.length === 0) {
      setSelectedOptionId(null);
      return;
    }
    if (!selectedOptionId || !rankedOptions.some((o) => o.id === selectedOptionId)) {
      setSelectedOptionId(rankedOptions[0].id);
    }
  }, [rankedOptions, selectedOptionId]);

  const handleReverse = () => {
    const prevO = origin;
    const prevD = destination;
    setOrigin(prevD);
    setDestination(prevO);
  };

  const handleSearchClick = () => {
    if (!origin || !destination) {
      setRouteError('Please select both an origin and a destination from the search suggestions.');
      return;
    }
    void calculateJourneys(origin, destination, { forceRefetch: true });
  };

  const handleMissedBus = (baseId: string, currentOpt: MultimodalOption) => {
    setMissedNotice(null);
    const next = getNextMissedBusOption(currentOpt);
    if (!next) {
      setMissedNotice(
        `No later qualifying DEMO departure remains for ${currentOpt.title} with your current timing. Consider Auto-Rickshaw or Taxi estimates below.`
      );
      return;
    }
    setMissedOverrides((prev) => ({ ...prev, [baseId]: next }));
    setSelectedOptionId(next.id);
    setMissedNotice(
      `Updated ${currentOpt.title} to the next qualifying DEMO departure at ${formatMinutesTo12h(next.departureMin!)}.`
    );
  };

  const handleSave = (opt: MultimodalOption) => {
    if (!origin || !destination) return;
    const item: SavedJourney = {
      id: `sj-${Date.now()}`,
      savedAt: new Date().toISOString(),
      origin,
      destination,
      arrivalTime: timingMode === 'arrive_by' ? targetTime : undefined,
      mode: opt.mode,
      title: opt.title,
      fareRs: opt.fareRs,
      totalMinutes: opt.totalMinutes,
      dataBadge: opt.dataBadge,
    };
    onSaveJourney(item);
    setSavedToastId(opt.id);
    setTimeout(() => setSavedToastId(null), 2200);
  };

  const handleApplyPreset = (preset: TripPresetMode) => {
    setTripPreset(preset);
    if (preset === 'budget') {
      setRankingMode('cheapest');
    } else if (preset === 'exam') {
      setTimingMode('arrive_by');
      setIsAppointmentSlip(true);
      setRankingMode('best');
    } else if (preset === 'accessible') {
      setRankingMode('most_accessible');
      onChangePreferences({
        ...preferences,
        wheelchairStepFree: true,
        lessWalking: true,
        lowFloorPreferred: false,
      });
    } else {
      setRankingMode('best');
    }
  };

  const handleLoadSaved = (saved: SavedJourney) => {
    setOrigin(saved.origin);
    setDestination(saved.destination);
    if (saved.arrivalTime) {
      setTimingMode('arrive_by');
      setTargetTime(saved.arrivalTime);
    } else {
      setTimingMode('leave_now');
    }
    setShowSavedPanel(false);
  };

  const smartArrivalPlan = useMemo(() => {
    if (timingMode !== 'arrive_by') return null;
    return planSmartArrival({
      origin,
      destination,
      requiredDateStr: dateStr,
      requiredArrivalTimeStr: targetTime,
      earlyBufferMin: isAppointmentSlip ? earlyBufferMin : 0,
      manualDepartureTimeStr: manualDepartureTime || null,
      unavailableRouteIds,
      missedBusCountByRoute: missedCountByRoute,
      preferences,
      tripPreset,
      rankingMode,
      walkGeometry: geometries.walk,
      driveGeometry: geometries.drive,
    });
  }, [
    timingMode,
    origin,
    destination,
    dateStr,
    targetTime,
    isAppointmentSlip,
    earlyBufferMin,
    manualDepartureTime,
    unavailableRouteIds,
    missedCountByRoute,
    preferences,
    tripPreset,
    rankingMode,
    geometries.walk,
    geometries.drive,
  ]);

  const activeSmartOption = smartArrivalPlan
    ? smartChoice === 'backup' && smartArrivalPlan.backup
      ? smartArrivalPlan.backup
      : smartArrivalPlan.primary
    : null;

  const mapOptions = useMemo(() => {
    if (smartArrivalPlan && smartArrivalPlan.alternatives.length > 0) {
      return smartArrivalPlan.alternatives.map((a) => a.option);
    }
    return rankedOptions;
  }, [smartArrivalPlan, rankedOptions]);

  const selectedOption = rankedOptions.find((o) => o.id === selectedOptionId) ?? rankedOptions[0] ?? null;

  // Apply confirmed voice journey requests directly to the REAL planner state
  useEffect(() => {
    if (!voiceRequest || voiceRequest.id === lastVoiceReqId.current) return;
    lastVoiceReqId.current = voiceRequest.id;

    const nextDest = LOCAL_PLACES.find((p) => p.id === voiceRequest.destinationId) ?? null;
    if (nextDest) {
      setDestination(nextDest);
    }
    if (voiceRequest.originId) {
      const nextOrig = LOCAL_PLACES.find((p) => p.id === voiceRequest.originId) ?? null;
      if (nextOrig) setOrigin(nextOrig);
    }
    if (voiceRequest.arrivalTime) {
      setTimingMode('arrive_by');
      setTargetTime(voiceRequest.arrivalTime);
      setIsAppointmentSlip(true);
    } else {
      setTimingMode('leave_now');
    }
    if (voiceRequest.arrivalDate) {
      setDateStr(voiceRequest.arrivalDate);
    }
    if (voiceRequest.stepFree || voiceRequest.lessWalking || voiceRequest.wellLitOnly) {
      onChangePreferences({
        ...preferences,
        wheelchairStepFree: voiceRequest.stepFree || preferences.wheelchairStepFree,
        lessWalking: voiceRequest.lessWalking || preferences.lessWalking,
        wellLitStopsOnly: voiceRequest.wellLitOnly || preferences.wellLitStopsOnly,
        lowFloorPreferred: voiceRequest.stepFree ? false : preferences.lowFloorPreferred,
      });
    }
    if (voiceRequest.stepFree) {
      setRankingMode('most_accessible');
      setTripPreset('accessible');
    } else if (voiceRequest.lessWalking) {
      setRankingMode('least_walking');
    } else if (voiceRequest.preferredMode === 'bus') {
      setRankingMode('cheapest');
      setTripPreset('budget');
    } else {
      setRankingMode('best');
    }
    preferredVoiceModeRef.current = voiceRequest.preferredMode;
    setSmartChoice('primary');
    setMissedOverrides({});
    setMissedCountByRoute({});
  }, [voiceRequest, onChangePreferences, preferences]);

  // Honour preferred mode from confirmed voice input when new options arrive
  useEffect(() => {
    const mode = preferredVoiceModeRef.current;
    if (mode === 'any' || rankedOptions.length === 0) return;
    const match = rankedOptions.find((o) => o.mode === mode);
    if (match) {
      setSelectedOptionId(match.id);
    }
    preferredVoiceModeRef.current = 'any';
  }, [rankedOptions]);

  // Execute voice commands directly on the REAL planner state
  useEffect(() => {
    if (!voiceCommand || voiceCommand.id === lastVoiceCmdId.current) return;
    lastVoiceCmdId.current = voiceCommand.id;

    if (voiceCommand.command === 'show_backup') {
      if (smartArrivalPlan?.backup) {
        setSmartChoice('backup');
        setSelectedOptionId(smartArrivalPlan.backup.option.id);
      } else if (rankedOptions.length > 1) {
        setSelectedOptionId(rankedOptions[1].id);
      }
      return;
    }

    if (voiceCommand.command === 'missed_bus') {
      const target =
        activeSmartOption?.option.mode === 'bus'
          ? activeSmartOption.option
          : rankedOptions.find((o) => o.mode === 'bus') ?? null;
      if (target) {
        const routeCode = target.routeCodes[0];
        if (timingMode === 'arrive_by' && routeCode) {
          setMissedCountByRoute((prev) => ({
            ...prev,
            [routeCode]: (prev[routeCode] ?? 0) + 1,
          }));
          setSmartChoice('primary');
        } else {
          const baseId =
            planResult?.options.find(
              (base) => target.id === base.id || target.id.startsWith(`${base.id}-missed-`)
            )?.id ?? target.id;
          handleMissedBus(baseId, target);
        }
      }
      return;
    }

    if (voiceCommand.command === 'less_walking') {
      onChangePreferences({
        ...preferences,
        lessWalking: true,
      });
      setRankingMode('least_walking');
      setTripPreset('accessible');
      setSmartChoice('primary');
      return;
    }

    if (voiceCommand.command === 'switch_mode_auto') {
      const autoOpt = rankedOptions.find((o) => o.mode === 'auto');
      if (autoOpt) {
        setSelectedOptionId(autoOpt.id);
        setExpandedFareId(autoOpt.id);
      }
      setRankingMode('cheapest');
      setTripPreset('budget');
      preferredVoiceModeRef.current = 'auto';
      return;
    }

    if (voiceCommand.command === 'switch_mode_taxi') {
      const taxiOpt = rankedOptions.find((o) => o.mode === 'taxi');
      if (taxiOpt) {
        setSelectedOptionId(taxiOpt.id);
        setExpandedFareId(taxiOpt.id);
      }
      preferredVoiceModeRef.current = 'taxi';
      return;
    }

    if (voiceCommand.command === 'switch_mode_bus') {
      const busOpt = rankedOptions.find((o) => o.mode === 'bus');
      if (busOpt) {
        setSelectedOptionId(busOpt.id);
        setExpandedFareId(busOpt.id);
      }
      setRankingMode('best');
      preferredVoiceModeRef.current = 'bus';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceCommand]);

  // Publish live journey snapshot to Voice Assistant for accurate TTS readout
  useEffect(() => {
    if (!onVoiceSnapshotChange) return;
    if (!origin || !destination) {
      onVoiceSnapshotChange(null);
      return;
    }

    const toSummary = (
      opt: MultimodalOption,
      recommendedLeaveMin: number | null,
      expectedArrivalMin: number | null
    ): VoiceJourneyOptionSummary => ({
      mode: opt.mode,
      title: opt.title,
      routeCodes: opt.routeCodes,
      boardingStopName: opt.boardingStop?.name ?? null,
      exitStopName: opt.exitStop?.name ?? null,
      departureMin: opt.departureMin,
      recommendedLeaveMin,
      expectedArrivalMin: expectedArrivalMin ?? opt.arrivalMin,
      fareRs: opt.fareRs,
      totalMinutes: opt.totalMinutes,
      walkMinutes: opt.walkMinutes,
      dataBadge: opt.dataBadge,
    });

    let primarySum: VoiceJourneyOptionSummary | null = null;
    let backupSum: VoiceJourneyOptionSummary | null = null;
    let activeKind: 'primary' | 'backup' = 'primary';

    if (smartArrivalPlan && smartArrivalPlan.primary) {
      primarySum = toSummary(
        smartArrivalPlan.primary.option,
        smartArrivalPlan.primary.recommendedLeaveMin,
        smartArrivalPlan.primary.expectedArrivalMin
      );
      if (smartArrivalPlan.backup) {
        backupSum = toSummary(
          smartArrivalPlan.backup.option,
          smartArrivalPlan.backup.recommendedLeaveMin,
          smartArrivalPlan.backup.expectedArrivalMin
        );
      }
      activeKind = smartChoice === 'backup' && backupSum ? 'backup' : 'primary';
    } else if (rankedOptions.length > 0) {
      const p = selectedOption ?? rankedOptions[0];
      const b = rankedOptions.find((o) => o.id !== p.id) ?? null;
      primarySum = toSummary(p, p.departureMin, p.arrivalMin);
      backupSum = b ? toSummary(b, b.departureMin, b.arrivalMin) : null;
      activeKind = 'primary';
    }

    if (!primarySum) {
      onVoiceSnapshotChange(null);
      return;
    }

    onVoiceSnapshotChange({
      originName: origin.name,
      destinationName: destination.name,
      activeKind,
      primary: primarySum,
      backup: backupSum,
      sourceTab: 'explore',
      updatedAt: Date.now(),
    });
  }, [
    onVoiceSnapshotChange,
    origin,
    destination,
    smartArrivalPlan,
    smartChoice,
    rankedOptions,
    selectedOption,
  ]);

  return (
    <div className="space-y-5">
      {/* Compact Header & Instruction Language Switcher */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            className={`text-2xl font-bold tracking-tight text-[#0B1F3A] dark:text-white sm:text-3xl ${
              language !== 'en' ? 'font-marathi' : ''
            }`}
          >
            {t.plannerTitle}
          </h1>
          <p
            className={`mt-1 max-w-2xl text-[15px] text-slate-600 dark:text-slate-300 ${
              language !== 'en' ? 'font-marathi' : ''
            }`}
          >
            {t.plannerSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Instruction language"
            className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-[#0F1E35]"
          >
            {(
              [
                { id: 'en', label: 'EN' },
                { id: 'mr', label: 'मराठी' },
                { id: 'hi', label: 'हिंदी' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={language === item.id}
                onClick={() => onChangeLanguage(item.id)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                  item.id !== 'en' ? 'font-marathi' : ''
                } ${
                  language === item.id
                    ? 'bg-[#0B1F3A] text-white dark:bg-teal-400 dark:text-[#071120]'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowSavedPanel((v) => !v)}
            className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F1E35] dark:text-white dark:hover:bg-slate-800"
          >
            <Bookmark className="h-4 w-4 text-[#0D7377] dark:text-teal-300" />
            <span>Saved ({savedJourneys.length})</span>
          </button>

          <button
            type="button"
            onClick={onOpenSlipUpload}
            className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-[#0D7377]/35 bg-teal-50/70 px-3.5 text-sm font-semibold text-[#0D7377] hover:bg-teal-100/70 dark:border-teal-500/40 dark:bg-teal-950/40 dark:text-teal-200"
          >
            <Upload className="h-4 w-4" />
            <span>Upload Slip</span>
          </button>
        </div>
      </section>

      {/* Collapsible Saved Journeys (localStorage only, no login) */}
      {showSavedPanel && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#0F1E35]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
              Saved journeys on this device
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">Stored locally · No login</span>
          </div>
          {savedJourneys.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              No saved journeys yet. Pick any route option below and click Save.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {savedJourneys.map((sj) => (
                <li key={sj.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => handleLoadSaved(sj)}
                    className="min-w-0 flex-1 text-left hover:text-[#0D7377] dark:hover:text-teal-300"
                  >
                    <p className="truncate text-sm font-semibold text-[#0B1F3A] dark:text-white">
                      {sj.origin.name} → {sj.destination.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {sj.title} · ~{sj.totalMinutes} min · ₹{sj.fareRs} · {sj.dataBadge}
                      {sj.arrivalTime ? ` · Arrive by ${sj.arrivalTime}` : ''}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label="Delete saved journey"
                    onClick={() => onDeleteSavedJourney(sj.id)}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Main Split Map + Results Layout */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left Column: Controls & Ranked Route Cards */}
        <div className="space-y-4 lg:col-span-5">
          {/* Origin / Destination & Timing Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#0F1E35]">
            <div className="space-y-3">
              <LocationSearchInput
                label={t.originLabel}
                placeholder="Search station, stop, hospital, area…"
                value={origin}
                onSelect={setOrigin}
                showGpsButton
                gpsLabel={t.useGps}
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleReverse}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>{t.reverse}</span>
                </button>
              </div>

              <LocationSearchInput
                label={t.destLabel}
                placeholder="Search college, hospital, exam centre…"
                value={destination}
                onSelect={setDestination}
              />

              {/* Quick Popular Destination Chips */}
              <div className="pt-1">
                <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Popular destinations
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {quickPlaces.map((place) => (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => setDestination(place)}
                      className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        destination?.id === place.id
                          ? 'border-[#0D7377] bg-teal-50 text-[#0D7377] dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-200'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-300'
                      }`}
                    >
                      {place.area}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Smart Arrival Planning */}
            <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-[#0B1628]">
                <button
                  type="button"
                  onClick={() => setTimingMode('leave_now')}
                  className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
                    timingMode === 'leave_now'
                      ? 'bg-white text-[#0B1F3A] shadow-sm dark:bg-[#162946] dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.leaveNow}
                </button>
                <button
                  type="button"
                  onClick={() => setTimingMode('arrive_by')}
                  className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
                    timingMode === 'arrive_by'
                      ? 'bg-white text-[#0B1F3A] shadow-sm dark:bg-[#162946] dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.arriveBy}
                </button>
              </div>

              {timingMode === 'arrive_by' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="mm-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                        Required date (IST)
                      </label>
                      <input
                        id="mm-date"
                        type="date"
                        value={dateStr}
                        onChange={(e) => setDateStr(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="mm-time" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                        Required arrival
                      </label>
                      <input
                        id="mm-time"
                        type="time"
                        value={targetTime}
                        onChange={(e) => setTargetTime(e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold tabular-nums text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={isAppointmentSlip}
                        onChange={(e) => setIsAppointmentSlip(e.target.checked)}
                        className="h-4 w-4 accent-[#0D7377]"
                      />
                      <span>Early-arrival buffer</span>
                    </label>
                    {isAppointmentSlip && (
                      <div className="flex items-center gap-1.5">
                        <input
                          id="mm-buffer"
                          aria-label="Early-arrival buffer in minutes"
                          type="number"
                          min={0}
                          max={90}
                          step={5}
                          value={earlyBufferMin}
                          onChange={(e) =>
                            setEarlyBufferMin(Math.max(0, Math.min(90, Number(e.target.value) || 0)))
                          }
                          className="h-9 w-16 rounded-lg border border-slate-300 bg-white px-2 text-center text-xs font-bold tabular-nums text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
                        />
                        <span className="text-xs text-slate-600 dark:text-slate-300">min</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Trip Presets */}
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                {PRESET_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={tripPreset === p.id}
                    onClick={() => handleApplyPreset(p.id)}
                    className={`min-h-[44px] rounded-xl border px-2 py-1.5 text-center transition-colors ${
                      tripPreset === p.id
                        ? 'border-[#0D7377] bg-[#0D7377] text-white dark:border-teal-400 dark:bg-teal-500 dark:text-[#071120]'
                        : 'border-slate-200 bg-white text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight">{p.label}</div>
                    <div
                      className={`text-[10px] leading-tight ${
                        tripPreset === p.id ? 'text-white/85 dark:text-[#071120]/80' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {p.desc}
                    </div>
                  </button>
                ))}
              </div>

              {/* Accessibility quick filter */}
              <label className="flex min-h-[42px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 dark:border-slate-700 dark:bg-[#0B1628]">
                <span className="text-sm font-semibold text-[#0B1F3A] dark:text-slate-100">
                  I can&apos;t climb steps.
                </span>
                <input
                  type="checkbox"
                  checked={preferences.wheelchairStepFree}
                  onChange={(e) =>
                    onChangePreferences({
                      ...preferences,
                      wheelchairStepFree: e.target.checked,
                      lowFloorPreferred: false,
                    })
                  }
                  className="h-5 w-5 accent-[#0D7377]"
                />
              </label>

              <button
                type="button"
                onClick={handleSearchClick}
                disabled={loadingRoutes}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-emerald-600 px-5 text-[15px] font-bold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
              >
                {loadingRoutes ? 'Finding routes…' : t.findRoutes}
              </button>
            </div>
          </section>

          {/* Error state */}
          {routeError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-100"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{routeError}</span>
            </div>
          )}

          {/* Night Travel Mode Auto-Banner (19:00 - 06:00) */}
          {planResult?.hasNightOption && (
            <section className="rounded-2xl border border-teal-500/40 bg-[#0B1F3A] p-4 text-white dark:bg-[#0E2440]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Moon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                  <div>
                    <p className="text-sm font-bold">Night Travel Mode (19:00–06:00)</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-200">
                      A leg falls between 7:00 PM and 6:00 AM. Share your trip before boarding. No live GPS tracking or guaranteed safety.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleNightMode}
                  className="shrink-0 rounded-lg border border-white/25 px-2.5 py-1 text-xs font-semibold hover:bg-white/10"
                >
                  {nightMode ? 'Day view' : 'Dark view'}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href="tel:112"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call 112
                </a>
                <a
                  href="tel:181"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/30 px-3.5 text-xs font-bold text-white hover:bg-white/10"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Women Helpline 181
                </a>
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Sticky Interactive Map + Smart Arrival Card + Results Comparison */}
        <div className="space-y-4 lg:col-span-7">
          {smartArrivalPlan && (
            <SmartArrivalCard
              plan={smartArrivalPlan}
              activeChoice={smartChoice}
              onSelectChoice={(choice) => {
                setSmartChoice(choice);
                const target = choice === 'backup' && smartArrivalPlan.backup ? smartArrivalPlan.backup : smartArrivalPlan.primary;
                if (target) setSelectedOptionId(target.option.id);
              }}
              manualDepartureTime={manualDepartureTime}
              onChangeManualDeparture={setManualDepartureTime}
              onMissedBus={(routeCode) => {
                setMissedCountByRoute((prev) => ({
                  ...prev,
                  [routeCode]: (prev[routeCode] ?? 0) + 1,
                }));
                setSmartChoice('primary');
              }}
              onMarkRouteUnavailable={(idOrCode) => {
                setUnavailableRouteIds((prev) =>
                  prev.includes(idOrCode) ? prev : [...prev, idOrCode]
                );
                setSmartChoice('primary');
              }}
              onRestoreUnavailableRoutes={() => {
                setUnavailableRouteIds([]);
                setMissedCountByRoute({});
                setManualDepartureTime('');
              }}
            />
          )}

          <JourneyMap
            origin={origin}
            destination={destination}
            options={mapOptions}
            selectedOptionId={activeSmartOption ? activeSmartOption.option.id : selectedOptionId}
            onSelectOption={setSelectedOptionId}
            timingSummary={
              activeSmartOption
                ? {
                    recommendedLeaveMin: activeSmartOption.recommendedLeaveMin,
                    expectedArrivalMin: activeSmartOption.expectedArrivalMin,
                    waitMinutes: activeSmartOption.expectedWaitMin,
                  }
                : null
            }
            loading={loadingRoutes}
            nightMode={nightMode}
          />

          {/* Ranking Selector Tabs */}
          {rankedOptions.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t.rankingTitle}
                </p>
                {planResult?.targetArrivalMin !== null && planResult?.targetArrivalMin !== undefined && (
                  <p className="text-xs font-semibold text-[#0D7377] dark:text-teal-300">
                    Target arrival: {formatMinutesTo12h(planResult.targetArrivalMin)}
                    {isAppointmentSlip ? ' (20 min early)' : ''}
                  </p>
                )}
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {RANKING_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={rankingMode === tab.id}
                    onClick={() => setRankingMode(tab.id)}
                    className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border px-3.5 text-xs font-bold transition-colors ${
                      rankingMode === tab.id
                        ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white dark:border-teal-400 dark:bg-teal-400 dark:text-[#071120]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F1E35] dark:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bus unavailable explanation when applicable */}
          {planResult?.busUnavailableReason && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/35 dark:text-amber-100">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{planResult.busUnavailableReason}</span>
            </div>
          )}

          {/* Missed bus feedback */}
          {missedNotice && (
            <div className="flex items-start gap-2.5 rounded-xl border border-teal-300 bg-teal-50 p-3.5 text-xs font-medium text-teal-950 dark:border-teal-600/60 dark:bg-teal-950/40 dark:text-teal-100">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{missedNotice}</span>
            </div>
          )}

          {/* Loading Skeletons */}
          {loadingRoutes && (
            <div className="space-y-3" aria-label="Loading journey options">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F1E35]"
                >
                  <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="mt-3 h-3 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
                  <div className="mt-4 h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800" />
                </div>
              ))}
            </div>
          )}

          {/* Empty state when origin or destination missing */}
          {!loadingRoutes && (!origin || !destination) && (
            <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-7 text-center dark:border-slate-700 dark:bg-[#0F1E35]">
              <p className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Select origin and destination to compare routes
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">
                Search any Chhatrapati Sambhajinagar place, use your device GPS, or upload an exam hall ticket / hospital slip.
              </p>
            </section>
          )}

          {/* Ranked Multimodal Option Cards */}
          {!loadingRoutes && rankedOptions.length > 0 && (
            <div className="space-y-3">
              {rankedOptions.map((opt, idx) => {
                const isSelected = selectedOption?.id === opt.id;
                const isTop = idx === 0;
                const baseId = planResult?.options.find((base) =>
                  opt.id === base.id || opt.id.startsWith(`${base.id}-missed-`)
                )?.id ?? opt.id;
                const fareOpen = expandedFareId === opt.id;
                const whatsAppText =
                  origin && destination ? buildMultimodalWhatsAppText(opt, origin, destination) : '';

                return (
                  <article
                    key={opt.id}
                    className={`rounded-2xl border bg-white p-4 transition-colors sm:p-5 dark:bg-[#0F1E35] ${
                      isSelected
                        ? 'border-2 border-[#0D7377] shadow-sm dark:border-teal-400'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedOptionId(opt.id)}
                      className="w-full text-left"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              opt.mode === 'bus'
                                ? 'bg-[#0D7377] text-white'
                                : opt.mode === 'walk'
                                  ? 'bg-slate-200 text-[#0B1F3A] dark:bg-slate-700 dark:text-white'
                                  : 'bg-emerald-600 text-white'
                            }`}
                          >
                            <ModeIcon mode={opt.mode} className="h-5 w-5" />
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                                {opt.title}
                              </h3>
                              <span
                                className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${badgeStyles(opt.dataBadge)}`}
                              >
                                {opt.dataBadge}
                              </span>
                              {isTop && (
                                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                  Recommended
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                              {opt.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="text-lg font-bold tabular-nums text-[#0B1F3A] dark:text-white">
                            {opt.totalMinutes} min
                          </p>
                          <p className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                            {opt.fareRs === 0
                              ? 'Free'
                              : opt.mode === 'auto' || opt.mode === 'taxi'
                                ? `₹${Math.max(15, Math.round(opt.fareRs * 0.9))}–₹${Math.round(opt.fareRs * 1.15)}`
                                : `₹${opt.fareRs}`}
                          </p>
                        </div>
                      </div>

                      {/* Key metrics row */}
                      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-700 sm:grid-cols-4 dark:border-slate-800 dark:text-slate-200">
                        <div>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                            {opt.mode === 'bus' ? 'Departure' : 'Leave'}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {opt.departureMin !== null ? formatMinutesTo12h(opt.departureMin) : 'Flexible'}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">Arrival</span>
                          <span className="font-semibold tabular-nums">
                            {formatMinutesTo12h(opt.arrivalMin)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">Walking</span>
                          <span className="font-semibold">
                            {opt.walkDistanceMeters === 0
                              ? 'Minimal'
                              : `${formatDistanceLabel(opt.walkDistanceMeters)} (${opt.walkMinutes} min)`}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                            {opt.mode === 'bus' ? 'Transfers / Wait' : 'Transfers'}
                          </span>
                          <span className="font-semibold">
                            {opt.transfers}
                            {opt.waitMinutes !== null ? ` · ~${opt.waitMinutes} min wait` : ''}
                          </span>
                        </div>
                      </div>

                      {opt.latestSafeDepartureMin !== null && timingMode === 'arrive_by' && (
                        <p className="mt-2 text-xs font-semibold text-[#0D7377] dark:text-teal-300">
                          Latest safe departure: {formatMinutesTo12h(opt.latestSafeDepartureMin)}
                        </p>
                      )}

                      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        <span className="font-semibold text-[#0B1F3A] dark:text-white">Why: </span>
                        {opt.recommendationReason}
                      </p>

                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        Accessibility: {opt.accessibilityLabel}
                      </p>
                    </button>

                    {/* Expandable Fare Breakdown + Route Actions */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setExpandedFareId(fareOpen ? null : opt.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <span>Fare details</span>
                        {fareOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>

                      {opt.mode === 'bus' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleMissedBus(baseId, opt)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-100"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Missed My Bus</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (!destination) return;
                              onOpenMarathiCardForBus(
                                buildConductorCardFromBus(opt, destination.name, language)
                              );
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#0D7377]/40 bg-teal-50 px-2.5 text-xs font-semibold text-[#0D7377] hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-950/40 dark:text-teal-200"
                          >
                            <Languages className="h-3.5 w-3.5" />
                            <span>Marathi Card</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => handleSave(opt)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {savedToastId === opt.id ? (
                          <>
                            <BookmarkCheck className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Saved</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="h-3.5 w-3.5" />
                            <span>Save</span>
                          </>
                        )}
                      </button>

                      {whatsAppText && (
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(whatsAppText)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </div>

                    {fareOpen && (
                      <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs dark:bg-[#0B1628]">
                        <p className="font-semibold text-[#0B1F3A] dark:text-white">
                          Fare & source breakdown ({opt.dataBadge})
                        </p>
                        <ul className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-300">
                          {opt.fareBreakdown.map((item, idx2) => (
                            <li key={idx2} className="flex justify-between gap-4">
                              <span>{item.label}</span>
                              <span className="font-semibold tabular-nums">₹{item.amountRs}</span>
                            </li>
                          ))}
                        </ul>
                        {opt.boardingStop && opt.exitStop ? (
                          <p className="mt-2 border-t border-slate-200 pt-2 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                            Stops: Board at <strong>{opt.boardingStop.name}</strong>
                            {opt.transferStop ? (
                              <>
                                {' '}
                                → Transfer at <strong>{opt.transferStop.name}</strong>
                              </>
                            ) : null}{' '}
                            → Exit at <strong>{opt.exitStop.name}</strong>
                          </p>
                        ) : (
                          origin &&
                          destination && (
                            <p className="mt-2 border-t border-slate-200 pt-2 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                              Pickup: <strong>{origin.name}</strong> → Drop: <strong>{destination.name}</strong>
                            </p>
                          )
                        )}
                        {(opt.mode === 'auto' || opt.mode === 'taxi') && (
                          <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-slate-700 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-slate-200">
                            <p className="font-bold text-[#0B1F3A] dark:text-white">
                              Simulated demo driver reviews available below.
                            </p>
                            <p className="mt-0.5 leading-snug">
                              No live auto/cab provider is connected. Scroll to <strong>Cab &amp; Auto Drivers &amp; Inclusive Demo Ride</strong> below to compare fictional demo drivers (SIMULATED DEMO DATA — not genuine customer reviews).
                            </p>
                          </div>
                        )}
                        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {opt.sourceNote}
                        </p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Simulated Cab/Auto Driver Reviews & Inclusive Demo Ride Request */}
          <DemoRideSection
            originName={origin?.name ?? ''}
            destinationName={destination?.name ?? ''}
            distanceKm={
              geometries.drive?.distanceMeters
                ? geometries.drive.distanceMeters / 1000
                : 3.5
            }
            initialStepFree={preferences.wheelchairStepFree}
            initialLessWalking={preferences.lessWalking}
          />

          {/* Honest Bus Data Layer Provenance Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-[#0F1E35] dark:text-slate-300">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-[#0B1F3A] dark:text-white">
                City Bus Data Provenance
              </p>
              <span
                className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold ${badgeStyles(ROUTES_DATASET_META.dataBadge)}`}
              >
                {ROUTES_DATASET_META.dataBadge}
              </span>
            </div>
            <p className="mt-1.5">
              <strong>Source:</strong> {ROUTES_DATASET_META.source}
            </p>
            <p className="mt-0.5">
              <strong>Last updated:</strong> {ROUTES_DATASET_META.lastUpdated} ·{' '}
              <strong>Confidence:</strong> {ROUTES_DATASET_META.confidence}
            </p>
            <p className="mt-1 text-slate-500 dark:text-slate-400">
              {t.noLiveTracking} Auto/taxi fares and walking times are labelled <strong>ESTIMATE</strong>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
