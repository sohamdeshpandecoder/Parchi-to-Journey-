import {
  DEMO_DATA_DISCLAIMER,
  DEMO_STOPS,
  DEMO_STRUCTURED_ROUTES,
  DEMO_VENUE_MAPPINGS,
} from '../data/demoTransport.ts';
import type {
  AccessibilityPreferences,
  DemoBusStop,
  JourneyPlan,
  JourneyStatus,
  LeaveHomeBreakdown,
  MarathiConductorCardData,
  NightAdvisory,
  PlannedLeg,
  PlannedOption,
  SlipDetails,
  StructuredRouteRecord,
} from '../types/journey.ts';

export const TARGET_ARRIVAL_BUFFER_MIN = 20;
export const BOARDING_LEAVE_BUFFER_MIN = 5;
export const EVENING_START_MIN = 19 * 60; // 19:00
export const EARLY_MORNING_END_MIN = 6 * 60; // 06:00
export const INDIA_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns true if a minute-of-day (0..1439, wrapping cleanly) falls inside
 * the Night Travel Mode window: 19:00 (inclusive) through 06:00 (exclusive).
 */
export function isInNightWindow(minutesFromMidnight: number): boolean {
  const normalized = ((Math.round(minutesFromMidnight) % 1440) + 1440) % 1440;
  return normalized >= EVENING_START_MIN || normalized < EARLY_MORNING_END_MIN;
}

export function optionHasNightLeg(option: PlannedOption | null): boolean {
  if (!option) return false;
  return (
    isInNightWindow(option.leaveHomeMin) ||
    isInNightWindow(option.departureMin) ||
    isInNightWindow(option.busArrivalMin) ||
    isInNightWindow(option.venueArrivalMin)
  );
}

export interface IndiaClock {
  dateStr: string; // YYYY-MM-DD in Asia/Kolkata
  minutesFromMidnight: number;
}

export function getIndiaNow(referenceDate: Date = new Date()): IndiaClock {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: INDIA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(referenceDate);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

  return {
    dateStr: `${year}-${month}-${day}`,
    minutesFromMidnight: hour * 60 + minute,
  };
}

export function getStopById(id: string, stops: DemoBusStop[] = DEMO_STOPS): DemoBusStop {
  return stops.find((s) => s.id === id) ?? stops[0];
}

export function isValidIsoDate(dateStr: string): boolean {
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const candidate = new Date(0);
  candidate.setFullYear(year, month - 1, day);
  candidate.setHours(0, 0, 0, 0);
  return (
    candidate.getFullYear() === year &&
    candidate.getMonth() === month - 1 &&
    candidate.getDate() === day
  );
}

export function parseTimeToMinutes(hhmm: string): number {
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return 10 * 60;
  const hours = Math.min(23, Math.max(0, Number(match[1])));
  const minutes = Math.min(59, Math.max(0, Number(match[2])));
  return hours * 60 + minutes;
}

export function formatMinutesTo12h(totalMin: number): string {
  const normalized = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function formatDurationLabel(mins: number): string {
  const rounded = Math.max(0, Math.round(mins));
  if (rounded < 60) return `${rounded} min`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

export function resolveDestinationStop(
  slip: SlipDetails,
  manualDestinationId?: string | null,
  stops: DemoBusStop[] = DEMO_STOPS
): { stop: DemoBusStop; source: 'matched' | 'manual' | 'fallback'; note: string } {
  if (manualDestinationId) {
    const manual = stops.find((s) => s.id === manualDestinationId);
    if (manual) {
      return {
        stop: manual,
        source: 'manual',
        note: `Destination stop selected manually: ${manual.name}.`,
      };
    }
  }

  const haystack = `${slip.venue} ${slip.address}`.toLowerCase();
  for (const mapping of DEMO_VENUE_MAPPINGS) {
    if (mapping.keywords.some((kw) => haystack.includes(kw))) {
      const stop = getStopById(mapping.stopId, stops);
      return {
        stop,
        source: 'matched',
        note: mapping.note,
      };
    }
  }

  const fallbackStop = getStopById('demo-cbs', stops);
  return {
    stop: fallbackStop,
    source: 'fallback',
    note: 'No exact area keyword matched, so Central Bus Stand (DEMO) is pre-selected. You can change it above.',
  };
}

interface CandidateDeparture {
  route: StructuredRouteRecord;
  departureMin: number;
  busArrivalMin: number;
  venueArrivalMin: number;
  leaveHomeMin: number;
  totalWalkMin: number;
}

export function buildLeaveHomeBreakdown(
  option: PlannedOption,
  startStop: DemoBusStop,
  destinationStop: DemoBusStop,
  slip: SlipDetails,
  reportingTimeMin: number,
  targetArrivalMin: number
): LeaveHomeBreakdown[] {
  const arriveStopMin = option.leaveHomeMin + option.walkToStartMin;
  return [
    {
      label: 'Walk to boarding stop',
      minutes: option.walkToStartMin,
      clockTime: formatMinutesTo12h(option.leaveHomeMin),
      detail: `Leave home for ${startStop.name}.`,
    },
    {
      label: 'Boarding buffer',
      minutes: option.waitBufferMin,
      clockTime: formatMinutesTo12h(arriveStopMin),
      detail: 'Fixed 5-minute cushion before bus departure.',
    },
    {
      label: `Bus ride (${option.legs[0].routeCode})`,
      minutes: option.legs[0].travelMinutes,
      clockTime: formatMinutesTo12h(option.departureMin),
      detail: `Arrives at ${destinationStop.name} at ${formatMinutesTo12h(option.busArrivalMin)}.`,
    },
    {
      label: 'Walk to venue',
      minutes: option.walkToVenueMin,
      clockTime: formatMinutesTo12h(option.busArrivalMin),
      detail: `Walk toward ${slip.venue || destinationStop.area}.`,
    },
    {
      label: 'Estimated venue arrival',
      minutes: Math.max(0, targetArrivalMin - option.venueArrivalMin),
      clockTime: formatMinutesTo12h(option.venueArrivalMin),
      detail: `Target arrival is ${formatMinutesTo12h(targetArrivalMin)} (20 min before ${formatMinutesTo12h(reportingTimeMin)}).`,
    },
  ];
}

export function getAccessibilityStatusLabel(lowFloor: boolean | null): string {
  if (lowFloor === true) return 'Low-floor demo bus (DEMO DATA)';
  if (lowFloor === false) return 'Not low-floor · has boarding steps (DEMO DATA)';
  return 'Accessibility not verified';
}

export function getShortAccessibilityTag(lowFloor: boolean | null): string {
  if (lowFloor === true) return 'Low-floor (DEMO)';
  if (lowFloor === false) return 'Has steps (DEMO)';
  return 'Accessibility not verified';
}

export function buildConductorCard(
  activeOption: PlannedOption,
  slip: SlipDetails,
  prefs: AccessibilityPreferences,
  returnMain: PlannedOption | null
): MarathiConductorCardData {
  const firstLeg = activeOption.legs[0];
  const destMr = firstLeg.toStop.marathiName.replace(' (डेमो)', '');
  const destEn = firstLeg.toStop.name.replace(' (DEMO)', '');

  const headlineMarathi = `कृपया मला ${destMr} येथे उतरायचे आहे. थांबा आल्यावर सांगा. धन्यवाद.`;
  const englishTranslation = `Please, I need to get off at ${destEn}. Please tell me when the stop arrives. Thank you.`;

  const accessibilityLineMarathi: string[] = [];
  if (firstLeg.lowFloorStatus === null) {
    accessibilityLineMarathi.push('या मार्गावरील लो-फ्लोर माहिती पडताळलेली नाही (Accessibility not verified).');
  }
  if (prefs.wheelchairStepFree || prefs.lowFloorPreferred) {
    accessibilityLineMarathi.push('मी पायऱ्या चढू शकत नाही, कृपया चढणे-उतरणे सोपे असावे यासाठी सहकार्य करा.');
  }
  if (prefs.elderlyPace || prefs.prioritySeating) {
    accessibilityLineMarathi.push('कृपया बस थांबवताना थोडा वेळ द्या आणि शक्य असल्यास बसण्यास जागा द्या.');
  }

  const returnHintMarathi = returnMain
    ? `परतीची नमुना बस: ${returnMain.legs[0].routeCode} · अंदाजे ${formatMinutesTo12h(returnMain.departureMin)} (डेमो माहिती)`
    : 'परतीच्या बससाठी कृपया स्थानिक डेपोची वेळ तपासा.';

  return {
    headlineMarathi,
    englishTranslation,
    boardingStopMarathi: firstLeg.fromStop.marathiName,
    boardingStopEnglish: firstLeg.fromStop.name,
    destinationStopMarathi: firstLeg.toStop.marathiName,
    destinationStopEnglish: firstLeg.toStop.name,
    venueEnglish: slip.venue || firstLeg.toStop.name,
    routeCode: firstLeg.routeCode,
    fareTextMarathi: `नमुना तिकीट भाडे: अंदाजे ₹${activeOption.totalFareRs} (डेमो माहिती)`,
    spokenSentenceMarathi: headlineMarathi,
    accessibilityLineMarathi,
    lowFloorStatus: firstLeg.lowFloorStatus,
    accessibilityStatusText: getAccessibilityStatusLabel(firstLeg.lowFloorStatus),
    returnHintMarathi,
  };
}

export function buildWhatsAppMessage(
  slip: SlipDetails,
  startStop: DemoBusStop,
  destStop: DemoBusStop,
  activeOption: PlannedOption | null,
  backupOption: PlannedOption | null,
  returnMain: PlannedOption | null,
  label: 'Main Bus' | 'Backup Bus (Missed Main)' = 'Main Bus',
  lastReturnBus: PlannedOption | null = null
): string {
  const lines: string[] = [
    'Parchi-to-Journey — Bus Plan (DEMO DATA)',
    '',
    `Venue: ${slip.venue || destStop.name}`,
    slip.date ? `Date: ${slip.date}` : '',
    `Reporting Time: ${formatMinutesTo12h(parseTimeToMinutes(slip.reportingTime))}`,
    '',
  ];

  if (activeOption) {
    const leg = activeOption.legs[0];
    lines.push(
      `Selected Bus (${label}): ${leg.routeCode}`,
      `Boarding Stop: ${leg.fromStop.name}`,
      `Drop Stop: ${leg.toStop.name}`,
      `Departs: ${formatMinutesTo12h(activeOption.departureMin)}`,
      `Expected Arrival Time: ${formatMinutesTo12h(activeOption.venueArrivalMin)}`,
      `Leave Home By: ${formatMinutesTo12h(activeOption.leaveHomeMin)}`,
      `Sample Fare: Rs ${activeOption.totalFareRs} (DEMO DATA)`
    );
  } else {
    lines.push(
      `Boarding Stop: ${startStop.name}`,
      `Destination Stop: ${destStop.name}`,
      'Selected Bus: None qualifying'
    );
  }

  if (backupOption && label === 'Main Bus') {
    lines.push(
      `Backup Bus: ${backupOption.legs[0].routeCode} at ${formatMinutesTo12h(backupOption.departureMin)}`
    );
  }
  if (returnMain) {
    lines.push(
      `First Return Bus (DEMO): ${returnMain.legs[0].routeCode} at ${formatMinutesTo12h(returnMain.departureMin)}`
    );
  }
  if (lastReturnBus) {
    lines.push(
      `Last Available Return Bus (DEMO): ${lastReturnBus.legs[0].routeCode} at ${formatMinutesTo12h(lastReturnBus.departureMin)}`
    );
  } else {
    lines.push('Return Bus: None listed in DEMO data for this window.');
  }

  lines.push(
    '',
    'Emergency: 112 (National) | Women Helpline: 181 | Ambulance: 108',
    'No live GPS tracking or guaranteed safety.',
    DEMO_DATA_DISCLAIMER
  );

  return lines.filter((l) => l !== undefined).join('\n');
}

function buildAccessibilityNotes(
  route: StructuredRouteRecord,
  prefs: AccessibilityPreferences
): { notes: string[]; matchesAll: boolean; label: string } {
  const notes: string[] = [];
  let matchesAll = true;
  const label = getAccessibilityStatusLabel(route.low_floor);

  if (route.low_floor === null) {
    notes.push('Accessibility not verified — low-floor boarding has not been confirmed for this DEMO route.');
    if (prefs.wheelchairStepFree || prefs.lowFloorPreferred) {
      matchesAll = false;
    }
  } else if (route.low_floor === true) {
    notes.push('Low-floor demo bus (DEMO DATA — always verify boarding step height at the stop).');
  } else {
    notes.push('Not low-floor · has boarding steps (DEMO DATA).');
    if (prefs.wheelchairStepFree || prefs.lowFloorPreferred) {
      matchesAll = false;
    }
  }

  if (prefs.lessWalking) {
    notes.push(`Total walk: ${route.walkToStopMinutes + route.walkToVenueMinutes} min (${route.walkToStopMinutes} min + ${route.walkToVenueMinutes} min).`);
  }
  if (prefs.wellLitStopsOnly) {
    if (route.wellLitEvening) {
      notes.push('Route flagged well-lit for evening travel in DEMO data.');
    } else {
      matchesAll = false;
      notes.push('Evening lighting not guaranteed on this DEMO corridor.');
    }
  }
  if (prefs.prioritySeating) {
    notes.push('Show the Marathi conductor card to politely request a seat.');
  }

  return { notes, matchesAll, label };
}

function toPlannedOption(
  candidate: CandidateDeparture,
  kind: PlannedOption['kind'],
  stops: DemoBusStop[],
  prefs: AccessibilityPreferences,
  reportingTimeMin: number,
  targetArrivalMin: number
): PlannedOption {
  const fromStop = getStopById(candidate.route.fromStopId, stops);
  const toStop = getStopById(candidate.route.toStopId, stops);
  const intermediateStops = candidate.route.intermediateStopIds.map((id) => getStopById(id, stops));

  const leg: PlannedLeg = {
    routeCode: candidate.route.routeCode,
    routeName: candidate.route.name,
    fromStop,
    toStop,
    intermediateStops,
    departureMin: candidate.departureMin,
    arrivalMin: candidate.busArrivalMin,
    travelMinutes: candidate.route.rideMinutes,
    stopCount: intermediateStops.length + 1,
    fareRs: candidate.route.fareRs,
    lowFloorStatus: candidate.route.low_floor,
    wheelchairRamp: candidate.route.accessible,
    nightSafeService: candidate.route.nightSafeService,
    isDemo: true,
  };

  const access = buildAccessibilityNotes(candidate.route, prefs);

  return {
    id: `${kind}-${candidate.route.id}-${candidate.departureMin}`,
    kind,
    legs: [leg],
    transferCount: 0,
    transferWaitMinutes: 0,
    departureMin: candidate.departureMin,
    busArrivalMin: candidate.busArrivalMin,
    venueArrivalMin: candidate.venueArrivalMin,
    totalFareRs: candidate.route.fareRs,
    walkToStartMin: candidate.route.walkToStopMinutes,
    waitBufferMin: BOARDING_LEAVE_BUFFER_MIN,
    walkToVenueMin: candidate.route.walkToVenueMinutes,
    arrivalCushionMin: reportingTimeMin - candidate.venueArrivalMin,
    leaveHomeMin: candidate.leaveHomeMin,
    onTime: candidate.venueArrivalMin <= targetArrivalMin,
    accessibilityNotes: access.notes,
    accessibilityMatchesAll: access.matchesAll,
    lowFloorStatus: candidate.route.low_floor,
    accessibilityLabel: access.label,
    wellLitRoute: candidate.route.wellLitEvening,
    isDemo: true,
  };
}

function buildNightAdvisory(
  mainOption: PlannedOption | null,
  backupOption: PlannedOption | null,
  returnMain: PlannedOption | null,
  returnBackup: PlannedOption | null,
  lastReturnBus: PlannedOption | null,
  reportingTimeMin: number,
  estimatedEndMin: number,
  optimizationNote: string
): NightAdvisory {
  const outboundNight =
    isInNightWindow(reportingTimeMin) ||
    optionHasNightLeg(mainOption) ||
    optionHasNightLeg(backupOption);

  const returnNight =
    isInNightWindow(estimatedEndMin) ||
    optionHasNightLeg(returnMain) ||
    optionHasNightLeg(returnBackup) ||
    (lastReturnBus !== null && isInNightWindow(lastReturnBus.busArrivalMin));

  const autoActivate = outboundNight || returnNight;
  const triggerReason = outboundNight
    ? 'Outbound journey leg falls between 19:00 and 06:00.'
    : returnNight
      ? 'Return journey leg falls between 19:00 and 06:00.'
      : null;

  if (!autoActivate) {
    return {
      isLateJourney: false,
      isReturnAfterDusk: false,
      autoActivate: false,
      triggerReason: null,
      optimizationNote,
      severity: 'normal',
      summary: 'All scheduled legs fall in daytime hours (06:00–19:00). You can still turn on Night Travel Mode manually anytime.',
      tips: [
        'Share your bus number, boarding stop, and expected arrival on WhatsApp before boarding.',
        'Emergency (112) and Women Helpline (181) remain available in one tap.',
      ],
    };
  }

  return {
    isLateJourney: outboundNight,
    isReturnAfterDusk: returnNight,
    autoActivate: true,
    triggerReason,
    optimizationNote,
    severity: outboundNight ? 'late' : 'caution',
    summary: outboundNight
      ? 'Night Travel Mode activated automatically because an outbound leg falls between 19:00 and 06:00.'
      : 'Night Travel Mode activated automatically because a return leg falls between 19:00 and 06:00.',
    tips: [
      'Wait at well-lit sheltered stops where available; confirm timings directly with the conductor.',
      'Share your selected bus number, boarding stop, and expected arrival on WhatsApp.',
      'This app does not provide live tracking or guarantee safety — plan a backup auto or family pickup if needed.',
      'Keep Emergency (112) and Women Helpline (181) within easy reach.',
    ],
  };
}

export interface PlanJourneyOptions {
  manualDestinationStopId?: string | null;
  durationHours?: number;
  nowDate?: Date; // injectable for deterministic timezone unit tests
  routes?: StructuredRouteRecord[]; // injectable for unit tests
  stops?: DemoBusStop[]; // injectable for unit tests
}

export function planJourney(
  slip: SlipDetails,
  startStopId: string,
  prefs: AccessibilityPreferences,
  options?: PlanJourneyOptions
): JourneyPlan {
  const stops = options?.stops ?? DEMO_STOPS;
  const routes = options?.routes ?? DEMO_STRUCTURED_ROUTES;
  const indiaNow = getIndiaNow(options?.nowDate);

  const startStop = getStopById(startStopId, stops);
  const resolved = resolveDestinationStop(slip, options?.manualDestinationStopId, stops);
  const destinationStop = resolved.stop;

  const reportingTimeMin = parseTimeToMinutes(slip.reportingTime || '10:00');
  const targetArrivalMin = reportingTimeMin - TARGET_ARRIVAL_BUFFER_MIN;
  const durationHours =
    options?.durationHours ?? (slip.documentType === 'exam_hall_ticket' ? 3 : 2);
  const estimatedEndMin = reportingTimeMin + durationHours * 60;

  if (startStop.id === destinationStop.id) {
    return {
      status: 'none_qualifying',
      slip,
      startStop,
      destinationStop,
      destinationMatchSource: resolved.source,
      destinationMatchNote: resolved.note,
      reportingTimeMin,
      targetArrivalMin,
      durationHours,
      estimatedEndMin,
      qualifyingCount: 0,
      excludedPastCount: 0,
      mainOption: null,
      backupOption: null,
      returnMain: null,
      returnBackup: null,
      lastReturnBus: null,
      leaveHomeBreakdown: [],
      conductorCard: null,
      nightAdvisory: buildNightAdvisory(
        null,
        null,
        null,
        null,
        null,
        reportingTimeMin,
        estimatedEndMin,
        'No route data available to compare walking or waiting times.'
      ),
      whatsappMessage: buildWhatsAppMessage(slip, startStop, destinationStop, null, null, null, 'Main Bus', null),
      emptyReason:
        'Your starting stop and destination stop are the same. Pick a different starting or destination stop.',
      isDemo: true,
    };
  }

  // 1. Direct structured routes from routes.json
  const corridorRoutes = routes.filter(
    (r) => r.fromStopId === startStop.id && r.toStopId === destinationStop.id
  );

  // 2. Apply tri-state low_floor accessibility filter:
  //    - Exclude ONLY when low_floor === false and user can't climb steps.
  //    - Keep low_floor === null (and display "Accessibility not verified").
  const filteredRoutes = corridorRoutes.filter((r) => {
    if (prefs.wheelchairStepFree && r.low_floor === false) return false;
    if (prefs.wellLitStopsOnly && !r.wellLitEvening) return false;
    return true;
  });

  // 3. Expand discrete departures & calculate exact deterministic times
  const isTodayIST = Boolean(slip.date && slip.date === indiaNow.dateStr);
  let excludedPastCount = 0;

  const allQualifying: CandidateDeparture[] = [];
  for (const route of filteredRoutes) {
    for (const depStr of route.departures) {
      const departureMin = parseTimeToMinutes(depStr);
      const busArrivalMin = departureMin + route.rideMinutes;
      const venueArrivalMin = departureMin + route.rideMinutes + route.walkToVenueMinutes;
      const leaveHomeMin = departureMin - route.walkToStopMinutes - BOARDING_LEAVE_BUFFER_MIN;

      // Must arrive on or before targetArrival = reportingTime - 20 min
      if (venueArrivalMin > targetArrivalMin) continue;

      // Exclude past departures for today's date in India timezone (Asia/Kolkata)
      if (isTodayIST && departureMin <= indiaNow.minutesFromMidnight) {
        excludedPastCount += 1;
        continue;
      }

      allQualifying.push({
        route,
        departureMin,
        busArrivalMin,
        venueArrivalMin,
        leaveHomeMin,
        totalWalkMin: route.walkToStopMinutes + route.walkToVenueMinutes,
      });
    }
  }

  // 4. Optional preference selection:
  //    - Less walking: ONLY filter when supplied route data actually has shorter vs longer walk times.
  //    - Night window (19:00–06:00): also prioritise shorter walking ONLY when route data supports it.
  //      Never invent waiting-time savings (buffer is a fixed 5-min deterministic boarding rule).
  let qualifying = allQualifying;
  let nightOptimizationNote =
    'Wait-time differences are not supplied in DEMO route data (fixed 5-min boarding buffer used).';

  if (qualifying.length > 0) {
    const walkValues = qualifying.map((c) => c.totalWalkMin);
    const minWalk = Math.min(...walkValues);
    const maxWalk = Math.max(...walkValues);
    const hasNightCandidate =
      isInNightWindow(reportingTimeMin) ||
      isInNightWindow(estimatedEndMin) ||
      qualifying.some(
        (c) =>
          isInNightWindow(c.leaveHomeMin) ||
          isInNightWindow(c.departureMin) ||
          isInNightWindow(c.busArrivalMin) ||
          isInNightWindow(c.venueArrivalMin)
      );

    if ((prefs.lessWalking || hasNightCandidate) && minWalk < maxWalk) {
      qualifying = qualifying.filter((c) => c.totalWalkMin === minWalk);
      nightOptimizationNote = `Prioritised shorter total walk time (${minWalk} min vs ${maxWalk} min) from supplied DEMO data. Wait-time data is not supplied.`;
    } else if (hasNightCandidate) {
      nightOptimizationNote =
        'All qualifying DEMO routes share the same walking time; wait-time differences are not supplied in the data.';
    } else if (prefs.lowFloorPreferred && qualifying.some((c) => c.route.low_floor === true)) {
      qualifying = qualifying.filter((c) => c.route.low_floor === true);
    }
  }

  // 5. Sort ascending by departure time so:
  //    Backup bus = latest qualifying departure (index length - 1)
  //    Main bus   = second-latest qualifying departure (index length - 2)
  qualifying.sort((a, b) => a.departureMin - b.departureMin);

  let status: JourneyStatus = 'none_qualifying';
  let mainCandidate: CandidateDeparture | null = null;
  let backupCandidate: CandidateDeparture | null = null;

  if (qualifying.length >= 2) {
    status = 'two_or_more';
    backupCandidate = qualifying[qualifying.length - 1];
    mainCandidate = qualifying[qualifying.length - 2];
  } else if (qualifying.length === 1) {
    status = 'single_qualifying';
    mainCandidate = qualifying[0];
    backupCandidate = null;
  }

  const mainOption = mainCandidate
    ? toPlannedOption(mainCandidate, 'main', stops, prefs, reportingTimeMin, targetArrivalMin)
    : null;
  const backupOption = backupCandidate
    ? toPlannedOption(backupCandidate, 'backup', stops, prefs, reportingTimeMin, targetArrivalMin)
    : null;

  // 6. Compute deterministic return buses from reverse routes in routes.json
  const returnCorridorRoutes = routes
    .filter((r) => r.fromStopId === destinationStop.id && r.toStopId === startStop.id)
    .filter((r) => {
      if (prefs.wheelchairStepFree && r.low_floor === false) return false;
      if (prefs.wellLitStopsOnly && !r.wellLitEvening) return false;
      return true;
    });

  const returnCandidates: CandidateDeparture[] = [];
  for (const route of returnCorridorRoutes) {
    const readyAtStop = estimatedEndMin + route.walkToStopMinutes;
    for (const depStr of route.departures) {
      const departureMin = parseTimeToMinutes(depStr);
      if (departureMin < readyAtStop) continue;
      returnCandidates.push({
        route,
        departureMin,
        busArrivalMin: departureMin + route.rideMinutes,
        venueArrivalMin: departureMin + route.rideMinutes + route.walkToVenueMinutes,
        leaveHomeMin: departureMin - route.walkToStopMinutes - BOARDING_LEAVE_BUFFER_MIN,
        totalWalkMin: route.walkToStopMinutes + route.walkToVenueMinutes,
      });
    }
  }
  returnCandidates.sort((a, b) => a.departureMin - b.departureMin);

  const returnMain = returnCandidates[0]
    ? toPlannedOption(returnCandidates[0], 'return_main', stops, prefs, reportingTimeMin, targetArrivalMin)
    : null;
  const returnBackup = returnCandidates[1]
    ? toPlannedOption(returnCandidates[1], 'return_backup', stops, prefs, reportingTimeMin, targetArrivalMin)
    : null;
  const lastReturnCandidate =
    returnCandidates.length > 0 ? returnCandidates[returnCandidates.length - 1] : null;
  const lastReturnBus = lastReturnCandidate
    ? toPlannedOption(lastReturnCandidate, 'return_backup', stops, prefs, reportingTimeMin, targetArrivalMin)
    : null;

  // Clear explanatory reason when 0 qualifying buses exist
  let emptyReason: string | undefined;
  if (status === 'none_qualifying') {
    if (corridorRoutes.length === 0) {
      emptyReason = `No direct DEMO route is listed in routes.json between ${startStop.name} and ${destinationStop.name}. Try a nearby hub stop such as Railway Station Road (DEMO) or Central Bus Stand (DEMO).`;
    } else if (filteredRoutes.length === 0) {
      emptyReason = `Routes exist between these stops, but routes marked not low-floor (or without evening lighting) were excluded by your preferences in DEMO data. Turn off a preference to view all DEMO departures.`;
    } else if (excludedPastCount > 0) {
      emptyReason = `All ${excludedPastCount} qualifying DEMO departure${excludedPastCount === 1 ? '' : 's'} for today have already passed in India Standard Time (IST). Select a future date or a later reporting time.`;
    } else {
      emptyReason = `No DEMO bus arrives at ${destinationStop.name} by your target arrival of ${formatMinutesTo12h(targetArrivalMin)} (20 minutes before reporting time).`;
    }
  }

  return {
    status,
    slip,
    startStop,
    destinationStop,
    destinationMatchSource: resolved.source,
    destinationMatchNote: resolved.note,
    reportingTimeMin,
    targetArrivalMin,
    durationHours,
    estimatedEndMin,
    qualifyingCount: qualifying.length,
    excludedPastCount,
    mainOption,
    backupOption,
    returnMain,
    returnBackup,
    lastReturnBus,
    leaveHomeBreakdown: mainOption
      ? buildLeaveHomeBreakdown(mainOption, startStop, destinationStop, slip, reportingTimeMin, targetArrivalMin)
      : [],
    conductorCard: mainOption ? buildConductorCard(mainOption, slip, prefs, returnMain) : null,
    nightAdvisory: buildNightAdvisory(
      mainOption,
      backupOption,
      returnMain,
      returnBackup,
      lastReturnBus,
      reportingTimeMin,
      estimatedEndMin,
      nightOptimizationNote
    ),
    whatsappMessage: buildWhatsAppMessage(
      slip,
      startStop,
      destinationStop,
      mainOption,
      backupOption,
      returnMain,
      'Main Bus',
      lastReturnBus
    ),
    emptyReason,
    isDemo: true,
  };
}
