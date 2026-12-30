import { DEMO_STOPS, DEMO_STRUCTURED_ROUTES } from '../data/demoTransport.ts';
import type {
  AccessibilityPreferences,
  DataSourceBadge,
  DemoBusStop,
  MultimodalOption,
  PlaceLocation,
  PunctualityStatus,
  RankingMode,
  RouteSegment,
  SmartArrivalOption,
  SmartArrivalPlan,
  StructuredRouteRecord,
  TimelineStage,
  TripPresetMode,
} from '../types/journey.ts';
import {
  formatDistanceLabel,
  getNextMissedBusOption,
  haversineMeters,
  planMultimodalJourneys,
  rankMultimodalOptions,
  WALK_SPEED_M_PER_MIN,
  type GeometryResult,
} from './multimodal.ts';
import {
  formatMinutesTo12h,
  getAccessibilityStatusLabel,
  getIndiaNow,
  getStopById,
  isInNightWindow,
  parseTimeToMinutes,
} from './planner.ts';

export const DEFAULT_EARLY_BUFFER_MIN = 20;
export const BOARDING_WAIT_BUFFER_MIN = 5;
export const LEAVE_NOW_ALERT_WINDOW_MIN = 15;
export const MAX_WALK_STOP_METERS = 3000;

export const PUNCTUALITY_LABELS: Record<PunctualityStatus, string> = {
  ON_TIME: 'ON TIME',
  TIGHT: 'TIGHT',
  AT_RISK: 'AT RISK',
  WILL_BE_LATE: 'WILL BE LATE',
  INSUFFICIENT_DATA: 'INSUFFICIENT DATA',
};

export function isValidTimeHHMM(value: string | undefined | null): value is string {
  if (!value || typeof value !== 'string') return false;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

export function isValidDateYYYYMMDD(value: string | undefined | null): value is string {
  if (!value || typeof value !== 'string') return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

export function computePunctualityStatus(
  expectedArrivalMin: number | null,
  requiredArrivalMin: number | null,
  earlyBufferMin: number,
  options?: { hasReliableData?: boolean; isEstimateOnly?: boolean; dataBadge?: DataSourceBadge }
): { status: PunctualityStatus; label: string; reason: string; bufferRemainingMin: number | null } {
  if (
    options?.hasReliableData === false ||
    expectedArrivalMin === null ||
    requiredArrivalMin === null ||
    Number.isNaN(expectedArrivalMin) ||
    Number.isNaN(requiredArrivalMin)
  ) {
    return {
      status: 'INSUFFICIENT_DATA',
      label: PUNCTUALITY_LABELS.INSUFFICIENT_DATA,
      reason: 'Not enough reliable date, time, or route data to calculate punctuality.',
      bufferRemainingMin: null,
    };
  }

  const remaining = Math.round(requiredArrivalMin - expectedArrivalMin);
  const safeBufferTarget = Math.max(earlyBufferMin, 10);
  const sourceCaveat =
    options?.dataBadge === 'DEMO DATA'
      ? ' Based on illustrative DEMO timetable (no live bus feed).'
      : options?.isEstimateOnly
        ? ' Based on estimated travel speed (no live traffic feed).'
        : '';

  if (remaining < 0) {
    const lateBy = Math.abs(remaining);
    return {
      status: 'WILL_BE_LATE',
      label: PUNCTUALITY_LABELS.WILL_BE_LATE,
      reason: `Expected arrival is ${lateBy} min after your required time.${sourceCaveat}`,
      bufferRemainingMin: remaining,
    };
  }

  if (remaining <= 5) {
    return {
      status: 'AT_RISK',
      label: PUNCTUALITY_LABELS.AT_RISK,
      reason:
        remaining === 0
          ? `Expected arrival leaves 0 min margin — any minor delay could make you late.${sourceCaveat}`
          : `Only ${remaining} min margin before your required time — delays could cause late arrival.${sourceCaveat}`,
      bufferRemainingMin: remaining,
    };
  }

  if (remaining < safeBufferTarget) {
    return {
      status: 'TIGHT',
      label: PUNCTUALITY_LABELS.TIGHT,
      reason:
        earlyBufferMin > 10
          ? `Arrives ${remaining} min before required time, below your ${earlyBufferMin}-min early buffer.${sourceCaveat}`
          : `Arrives ${remaining} min before required time — very little extra buffer.${sourceCaveat}`,
      bufferRemainingMin: remaining,
    };
  }

  return {
    status: 'ON_TIME',
    label: PUNCTUALITY_LABELS.ON_TIME,
    reason: `Expected arrival is ${remaining} min before your required time.${sourceCaveat}`,
    bufferRemainingMin: remaining,
  };
}

export function buildTimelineStages(
  opt: MultimodalOption,
  origin: PlaceLocation,
  destination: PlaceLocation,
  timing: {
    recommendedLeaveMin: number;
    reachStopMin: number | null;
    scheduledDepartureMin: number | null;
    expectedWaitMin: number | null;
    expectedArrivalMin: number;
    requiredArrivalMin: number;
    earlyBufferMin: number;
    bufferRemainingMin: number;
  }
): TimelineStage[] {
  const stages: TimelineStage[] = [
    {
      id: `${opt.id}-stage-leave`,
      kind: 'leave',
      label: 'Leave origin',
      detail: `Start from ${origin.name}`,
      startMin: timing.recommendedLeaveMin,
      endMin: timing.recommendedLeaveMin,
      durationMinutes: 0,
      dataBadge: opt.dataBadge,
      locationName: origin.name,
      lat: origin.lat,
      lng: origin.lng,
    },
  ];

  if (opt.mode === 'bus') {
    const walkToSeg = opt.segments.find((s, i) => i === 0 && s.mode === 'walk');
    const busSegs = opt.segments.filter((s) => s.mode === 'bus');
    const walkFromSeg = opt.segments.find((s, i) => i === opt.segments.length - 1 && s.mode === 'walk');

    if (walkToSeg) {
      const endWalk = timing.recommendedLeaveMin + walkToSeg.durationMinutes;
      stages.push({
        id: `${opt.id}-stage-walk-board`,
        kind: 'walk',
        label: `Walk to ${opt.boardingStop?.name ?? 'boarding stop'}`,
        detail: `${formatDistanceLabel(walkToSeg.distanceMeters)} walk`,
        startMin: timing.recommendedLeaveMin,
        endMin: endWalk,
        durationMinutes: walkToSeg.durationMinutes,
        distanceMeters: walkToSeg.distanceMeters,
        dataBadge: 'ESTIMATE',
        locationName: opt.boardingStop?.name ?? walkToSeg.toName,
        lat: opt.boardingStop?.lat,
        lng: opt.boardingStop?.lng,
      });
    }

    if (timing.expectedWaitMin !== null && timing.reachStopMin !== null && timing.scheduledDepartureMin !== null) {
      stages.push({
        id: `${opt.id}-stage-wait`,
        kind: 'wait',
        label: `Wait at ${opt.boardingStop?.name ?? 'stop'}`,
        detail: `Scheduled departure ${formatMinutesTo12h(timing.scheduledDepartureMin)} (${opt.dataBadge})`,
        startMin: timing.reachStopMin,
        endMin: timing.scheduledDepartureMin,
        durationMinutes: timing.expectedWaitMin,
        dataBadge: opt.dataBadge,
        locationName: opt.boardingStop?.name,
        lat: opt.boardingStop?.lat,
        lng: opt.boardingStop?.lng,
      });
    }

    busSegs.forEach((seg, idx) => {
      stages.push({
        id: `${opt.id}-stage-bus-${idx}`,
        kind: 'bus',
        label: seg.routeCode ? `Bus ${seg.routeCode}` : seg.label,
        detail: `${seg.fromName} → ${seg.toName}`,
        startMin: seg.departureMin ?? null,
        endMin: seg.arrivalMin ?? null,
        durationMinutes: seg.durationMinutes,
        distanceMeters: seg.distanceMeters,
        dataBadge: seg.dataBadge,
        locationName: seg.toName,
      });
    });

    if (walkFromSeg) {
      const startWalkFrom = timing.expectedArrivalMin - walkFromSeg.durationMinutes;
      stages.push({
        id: `${opt.id}-stage-walk-dest`,
        kind: 'walk',
        label: `Walk to ${destination.name}`,
        detail: `${formatDistanceLabel(walkFromSeg.distanceMeters)} final walk`,
        startMin: startWalkFrom,
        endMin: timing.expectedArrivalMin,
        durationMinutes: walkFromSeg.durationMinutes,
        distanceMeters: walkFromSeg.distanceMeters,
        dataBadge: 'ESTIMATE',
        locationName: destination.name,
        lat: destination.lat,
        lng: destination.lng,
      });
    }
  } else {
    const seg = opt.segments[0];
    stages.push({
      id: `${opt.id}-stage-${opt.mode}`,
      kind: opt.mode,
      label:
        opt.mode === 'walk'
          ? 'Walk directly'
          : opt.mode === 'auto'
            ? 'Auto-rickshaw ride'
            : 'Taxi / cab ride',
      detail: `${formatDistanceLabel(seg?.distanceMeters ?? opt.walkDistanceMeters)} (${opt.geometrySource === 'osrm' ? 'OSM road route' : 'distance estimate'})`,
      startMin: timing.recommendedLeaveMin,
      endMin: timing.expectedArrivalMin,
      durationMinutes: opt.totalMinutes,
      distanceMeters: seg?.distanceMeters,
      dataBadge: 'ESTIMATE',
      locationName: destination.name,
      lat: destination.lat,
      lng: destination.lng,
    });
  }

  stages.push({
    id: `${opt.id}-stage-arrive`,
    kind: 'arrive',
    label: `Arrive at ${destination.name}`,
    detail: `Required by ${formatMinutesTo12h(timing.requiredArrivalMin)}`,
    startMin: timing.expectedArrivalMin,
    endMin: timing.expectedArrivalMin,
    durationMinutes: 0,
    dataBadge: opt.dataBadge,
    locationName: destination.name,
    lat: destination.lat,
    lng: destination.lng,
  });

  stages.push({
    id: `${opt.id}-stage-buffer`,
    kind: 'buffer',
    label:
      timing.bufferRemainingMin >= 0
        ? `${timing.bufferRemainingMin} min before required time`
        : `${Math.abs(timing.bufferRemainingMin)} min late`,
    detail:
      timing.earlyBufferMin > 0
        ? `Desired early buffer: ${timing.earlyBufferMin} min`
        : 'No extra early buffer set',
    startMin: timing.expectedArrivalMin,
    endMin: timing.requiredArrivalMin,
    durationMinutes: Math.abs(timing.bufferRemainingMin),
    dataBadge: opt.dataBadge,
  });

  return stages;
}

export interface SmartArrivalInput {
  origin: PlaceLocation | null;
  destination: PlaceLocation | null;
  requiredDateStr: string; // YYYY-MM-DD
  requiredArrivalTimeStr: string; // HH:MM
  earlyBufferMin?: number; // default 20
  manualDepartureTimeStr?: string | null; // optional override HH:MM
  unavailableRouteIds?: string[]; // routeCodes or option base IDs marked unavailable
  missedBusCountByRoute?: Record<string, number>;
  preferences: AccessibilityPreferences;
  tripPreset: TripPresetMode;
  rankingMode?: RankingMode;
  walkGeometry?: GeometryResult;
  driveGeometry?: GeometryResult;
  nowDate?: Date;
  routes?: StructuredRouteRecord[];
  stops?: DemoBusStop[];
}

function buildSmartOption(
  opt: MultimodalOption,
  input: {
    origin: PlaceLocation;
    destination: PlaceLocation;
    requiredArrivalMin: number;
    earlyBufferMin: number;
    targetArrivalMin: number;
    manualDepartureOverrideMin: number | null;
    isBackup: boolean;
    missedCount: number;
  }
): SmartArrivalOption {
  const isBus = opt.mode === 'bus';
  const walkToSeg = isBus ? opt.segments.find((s, i) => i === 0 && s.mode === 'walk') : undefined;
  const walkFromSeg = isBus
    ? opt.segments.find((s, i) => i === opt.segments.length - 1 && s.mode === 'walk')
    : undefined;
  const walkToStopMin = walkToSeg?.durationMinutes ?? 0;
  const walkFromStopMin = walkFromSeg?.durationMinutes ?? 0;
  const walkingDurationMin = isBus ? walkToStopMin + walkFromStopMin : opt.mode === 'walk' ? opt.totalMinutes : 0;
  const busRideMin = isBus
    ? opt.segments.filter((s) => s.mode === 'bus').reduce((sum, s) => sum + s.durationMinutes, 0)
    : 0;
  const vehicleDurationMin = isBus ? busRideMin : opt.mode === 'walk' ? 0 : opt.totalMinutes;

  let recommendedLeaveMin: number;
  let latestLeaveMin: number | null;
  let reachStopMin: number | null = null;
  let scheduledDepartureMin: number | null = null;
  let expectedWaitMin: number | null = null;
  let expectedArrivalMin: number;
  let totalDurationMin: number;
  let shiftedSegments: RouteSegment[] = opt.segments;

  if (isBus && opt.departureMin !== null) {
    scheduledDepartureMin = opt.departureMin;
    if (input.manualDepartureOverrideMin !== null) {
      recommendedLeaveMin = input.manualDepartureOverrideMin;
      reachStopMin = recommendedLeaveMin + walkToStopMin;
      expectedWaitMin = Math.max(0, scheduledDepartureMin - reachStopMin);
    } else {
      recommendedLeaveMin = scheduledDepartureMin - walkToStopMin - BOARDING_WAIT_BUFFER_MIN;
      reachStopMin = recommendedLeaveMin + walkToStopMin;
      expectedWaitMin = BOARDING_WAIT_BUFFER_MIN;
    }

    const busFinishMin = opt.arrivalMin - walkFromStopMin;
    expectedArrivalMin = busFinishMin + walkFromStopMin;
    totalDurationMin = Math.max(1, expectedArrivalMin - recommendedLeaveMin);

    const quals = opt.qualifyingDepartures ?? [];
    const latestQual = quals.length > 0 ? Math.max(...quals) : scheduledDepartureMin;
    latestLeaveMin = latestQual - walkToStopMin - BOARDING_WAIT_BUFFER_MIN;
  } else {
    // Walk, auto, or taxi estimate
    if (input.manualDepartureOverrideMin !== null) {
      recommendedLeaveMin = input.manualDepartureOverrideMin;
      expectedArrivalMin = recommendedLeaveMin + opt.totalMinutes;
    } else {
      recommendedLeaveMin = input.targetArrivalMin - opt.totalMinutes;
      expectedArrivalMin = input.targetArrivalMin;
    }
    latestLeaveMin = input.requiredArrivalMin - opt.totalMinutes;
    totalDurationMin = opt.totalMinutes;
    shiftedSegments = opt.segments.map((seg) => ({
      ...seg,
      departureMin: recommendedLeaveMin,
      arrivalMin: expectedArrivalMin,
    }));
  }

  const normalizedOpt: MultimodalOption = {
    ...opt,
    departureMin: isBus ? scheduledDepartureMin : recommendedLeaveMin,
    arrivalMin: expectedArrivalMin,
    latestSafeDepartureMin: latestLeaveMin,
    segments: shiftedSegments,
    isNightLeg: isInNightWindow(recommendedLeaveMin) || isInNightWindow(expectedArrivalMin),
  };

  const punctuality = computePunctualityStatus(
    expectedArrivalMin,
    input.requiredArrivalMin,
    input.earlyBufferMin,
    {
      hasReliableData: true,
      isEstimateOnly: !isBus,
      dataBadge: opt.dataBadge,
    }
  );

  const timeline = buildTimelineStages(normalizedOpt, input.origin, input.destination, {
    recommendedLeaveMin,
    reachStopMin,
    scheduledDepartureMin,
    expectedWaitMin,
    expectedArrivalMin,
    requiredArrivalMin: input.requiredArrivalMin,
    earlyBufferMin: input.earlyBufferMin,
    bufferRemainingMin: punctuality.bufferRemainingMin ?? 0,
  });

  return {
    id: `${opt.id}-sa${input.isBackup ? '-backup' : ''}`,
    baseOptionId: opt.id,
    option: normalizedOpt,
    isBackup: input.isBackup,
    requiredArrivalMin: input.requiredArrivalMin,
    earlyBufferMin: input.earlyBufferMin,
    targetArrivalMin: input.targetArrivalMin,
    recommendedLeaveMin,
    latestLeaveMin,
    reachStopMin,
    scheduledDepartureMin,
    expectedWaitMin,
    vehicleDurationMin,
    walkingDurationMin,
    totalDurationMin,
    expectedArrivalMin,
    bufferRemainingMin: punctuality.bufferRemainingMin,
    status: punctuality.status,
    statusLabel: punctuality.label,
    statusReason: punctuality.reason,
    timeline,
    missedCount: input.missedCount,
    nextDepartureAvailable: Boolean(opt.nextDepartureAvailable),
  };
}

function buildDirectBusCandidates(
  origin: PlaceLocation,
  destination: PlaceLocation,
  stops: DemoBusStop[],
  routes: StructuredRouteRecord[],
  preferences: AccessibilityPreferences,
  isTodayIST: boolean,
  nowMinIST: number,
  targetArrivalMin: number,
  manualDepartureOverrideMin: number | null,
  unavailableSet: Set<string>,
  missedMap: Record<string, number>
): { candidates: MultimodalOption[]; excludedPastCount: number } {
  let excludedPastCount = 0;

  // Find nearest stop to origin and destination within 3 km
  const findNearest = (lat: number, lng: number) => {
    let best = stops[0];
    let bestDist = Infinity;
    for (const s of stops) {
      const d = haversineMeters(lat, lng, s.lat, s.lng);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return { stop: best, dist: bestDist };
  };

  if (stops.length === 0) return { candidates: [], excludedPastCount: 0 };
  const nearOrig = findNearest(origin.lat, origin.lng);
  const nearDest = findNearest(destination.lat, destination.lng);
  if (nearOrig.dist > MAX_WALK_STOP_METERS || nearDest.dist > MAX_WALK_STOP_METERS) {
    return { candidates: [], excludedPastCount: 0 };
  }
  if (nearOrig.stop.id === nearDest.stop.id) {
    return { candidates: [], excludedPastCount: 0 };
  }

  const startStop = nearOrig.stop;
  const endStop = nearDest.stop;
  const walkToStopDist = Math.round(nearOrig.dist * 1.2);
  const walkFromStopDist = Math.round(nearDest.dist * 1.2);
  const walkToStopMin = walkToStopDist < 80 ? 1 : Math.max(1, Math.round(walkToStopDist / WALK_SPEED_M_PER_MIN));
  const walkFromStopMin = walkFromStopDist < 80 ? 1 : Math.max(1, Math.round(walkFromStopDist / WALK_SPEED_M_PER_MIN));

  const candidates: MultimodalOption[] = [];

  for (const route of routes) {
    if (route.fromStopId !== startStop.id || route.toStopId !== endStop.id) continue;
    if (unavailableSet.has(route.routeCode) || unavailableSet.has(route.id)) continue;
    if (preferences.wheelchairStepFree && route.low_floor === false) continue;
    if (preferences.wellLitStopsOnly && !route.wellLitEvening) continue;

    // Gather all non-past departures (we deliberately keep late departures too so WILL_BE_LATE is honestly surfaced!)
    const validDeps: number[] = [];
    for (const depStr of route.departures) {
      if (!isValidTimeHHMM(depStr)) continue;
      const depMin = parseTimeToMinutes(depStr);
      if (isTodayIST && depMin <= nowMinIST) {
        excludedPastCount += 1;
        continue;
      }
      if (manualDepartureOverrideMin !== null && depMin < manualDepartureOverrideMin + walkToStopMin) {
        // User leaves too late to catch this bus
        continue;
      }
      validDeps.push(depMin);
    }

    validDeps.sort((a, b) => a - b);
    if (validDeps.length === 0) continue;

    const missedCount = missedMap[route.routeCode] ?? 0;

    let chosenDep: number;
    if (manualDepartureOverrideMin !== null) {
      // Earliest bus catchable after leaving at manual override time
      const idx = Math.min(missedCount, validDeps.length - 1);
      chosenDep = validDeps[idx];
      if (missedCount >= validDeps.length) continue;
    } else {
      // Prefer departures arriving on or before targetArrivalMin; second-latest as primary if >=2 so user has a backup
      const onTimeDeps = validDeps.filter((d) => d + route.rideMinutes + walkFromStopMin <= targetArrivalMin);
      if (onTimeDeps.length > 0) {
        if (onTimeDeps.length >= 2) {
          const baseIdx = onTimeDeps.length - 2;
          const basePos = validDeps.indexOf(onTimeDeps[baseIdx]);
          if (basePos + missedCount >= validDeps.length) continue;
          chosenDep = validDeps[basePos + missedCount];
        } else {
          const basePos = validDeps.indexOf(onTimeDeps[0]);
          if (basePos + missedCount >= validDeps.length) continue;
          chosenDep = validDeps[basePos + missedCount];
        }
      } else {
        // No departure meets targetArrivalMin — surface the earliest remaining future bus so WILL_BE_LATE / AT_RISK is clear
        if (missedCount >= validDeps.length) continue;
        chosenDep = validDeps[missedCount];
      }
    }

    const busArr = chosenDep + route.rideMinutes;
    const venueArr = busArr + walkFromStopMin;
    const leaveOrigin =
      manualDepartureOverrideMin !== null
        ? manualDepartureOverrideMin
        : chosenDep - walkToStopMin - BOARDING_WAIT_BUFFER_MIN;
    const midCoords = route.intermediateStopIds.map((id) => {
      const st = getStopById(id, stops);
      return [st.lat, st.lng] as [number, number];
    });

    const segments: RouteSegment[] = [
      {
        mode: 'walk',
        label: `Walk to ${startStop.name}`,
        fromName: origin.name,
        toName: startStop.name,
        durationMinutes: walkToStopMin,
        distanceMeters: walkToStopDist,
        departureMin: leaveOrigin,
        arrivalMin: leaveOrigin + walkToStopMin,
        coordinates: [
          [origin.lat, origin.lng],
          [startStop.lat, startStop.lng],
        ],
        dataBadge: 'ESTIMATE',
      },
      {
        mode: 'bus',
        label: route.name,
        routeCode: route.routeCode,
        fromName: startStop.name,
        toName: endStop.name,
        durationMinutes: route.rideMinutes,
        distanceMeters: Math.round(haversineMeters(startStop.lat, startStop.lng, endStop.lat, endStop.lng) * 1.25),
        departureMin: chosenDep,
        arrivalMin: busArr,
        coordinates: [[startStop.lat, startStop.lng], ...midCoords, [endStop.lat, endStop.lng]],
        dataBadge: 'DEMO DATA',
      },
      {
        mode: 'walk',
        label: `Walk to ${destination.name}`,
        fromName: endStop.name,
        toName: destination.name,
        durationMinutes: walkFromStopMin,
        distanceMeters: walkFromStopDist,
        departureMin: busArr,
        arrivalMin: venueArr,
        coordinates: [
          [endStop.lat, endStop.lng],
          [destination.lat, destination.lng],
        ],
        dataBadge: 'ESTIMATE',
      },
    ];

    candidates.push({
      id: `sa-bus-${route.id}-${chosenDep}`,
      mode: 'bus',
      title: `Bus ${route.routeCode}`,
      subtitle: `${startStop.area} → ${endStop.area} · Direct (DEMO)`,
      dataBadge: 'DEMO DATA',
      sourceNote: 'ASCDCL publishes no open GTFS/live API — illustrative DEMO timetable used.',
      totalMinutes: Math.max(1, venueArr - leaveOrigin),
      departureMin: chosenDep,
      arrivalMin: venueArr,
      latestSafeDepartureMin: Math.max(...validDeps) - walkToStopMin - BOARDING_WAIT_BUFFER_MIN,
      fareRs: route.fareRs,
      fareBreakdown: [{ label: `Bus ${route.routeCode} sample ticket (DEMO)`, amountRs: route.fareRs }],
      walkDistanceMeters: walkToStopDist + walkFromStopDist,
      walkMinutes: walkToStopMin + walkFromStopMin,
      waitMinutes: Math.max(0, chosenDep - (leaveOrigin + walkToStopMin)),
      transfers: 0,
      boardingStop: startStop,
      transferStop: null,
      exitStop: endStop,
      routeCodes: [route.routeCode],
      lowFloorStatus: route.low_floor,
      accessibilityLabel: getAccessibilityStatusLabel(route.low_floor),
      isNightLeg: isInNightWindow(leaveOrigin) || isInNightWindow(chosenDep) || isInNightWindow(venueArr),
      geometrySource: 'haversine_estimate',
      segments,
      recommendationReason: 'Scheduled DEMO bus departure matched against your required arrival time.',
      qualifyingDepartures: validDeps,
      nextDepartureAvailable: validDeps.some((d) => d > chosenDep),
    });
  }

  return { candidates, excludedPastCount };
}

export function planSmartArrival(input: SmartArrivalInput): SmartArrivalPlan {
  const earlyBufferMin = Math.max(0, Math.min(90, Math.round(input.earlyBufferMin ?? DEFAULT_EARLY_BUFFER_MIN)));
  const unavailableIds = input.unavailableRouteIds ?? [];
  const unavailableSet = new Set(unavailableIds);
  const missedMap = input.missedBusCountByRoute ?? {};
  const indiaNow = getIndiaNow(input.nowDate);
  const disclosure =
    'No live traffic or live bus GPS API is connected. Bus timings are DEMO DATA; walking, auto, and taxi times are ESTIMATE.';

  // Validate required inputs — never fabricate punctuality when data is missing
  if (
    !input.origin ||
    !input.destination ||
    !isValidDateYYYYMMDD(input.requiredDateStr) ||
    !isValidTimeHHMM(input.requiredArrivalTimeStr)
  ) {
    return {
      requiredDateStr: input.requiredDateStr,
      requiredArrivalTimeStr: input.requiredArrivalTimeStr,
      requiredArrivalMin: null,
      earlyBufferMin,
      targetArrivalMin: null,
      manualDepartureOverrideMin: null,
      primary: null,
      backup: null,
      alternatives: [],
      overallStatus: 'INSUFFICIENT_DATA',
      overallStatusReason:
        'Please select a valid origin, destination, required arrival date, and required arrival time (HH:MM).',
      excludedPastCount: 0,
      unavailableRouteIds: unavailableIds,
      countdownMinutes: null,
      leaveNowAlert: false,
      liveTrafficConnected: false,
      liveBusTrackingConnected: false,
      dataDisclosure: disclosure,
    };
  }

  const requiredArrivalMin = parseTimeToMinutes(input.requiredArrivalTimeStr);
  const targetArrivalMin = Math.max(0, requiredArrivalMin - earlyBufferMin);
  const manualDepartureOverrideMin =
    input.manualDepartureTimeStr && isValidTimeHHMM(input.manualDepartureTimeStr)
      ? parseTimeToMinutes(input.manualDepartureTimeStr)
      : null;

  const isTodayIST = input.requiredDateStr === indiaNow.dateStr;
  const stops = input.stops ?? DEMO_STOPS;
  const routes = input.routes ?? DEMO_STRUCTURED_ROUTES;

  // 1. Gather walk, auto, taxi estimates via existing multimodal engine (no duplicated fare/geometry logic)
  const baseMM = planMultimodalJourneys({
    origin: input.origin,
    destination: input.destination,
    dateStr: input.requiredDateStr,
    timingMode: 'arrive_by',
    targetTime: input.requiredArrivalTimeStr,
    isAppointmentSlip: false,
    preferences: input.preferences,
    tripPreset: input.tripPreset,
    walkGeometry: input.walkGeometry,
    driveGeometry: input.driveGeometry,
    nowDate: input.nowDate,
    routes: [], // direct buses built below with full late/missed/override awareness
    stops,
  });

  const nonBusCandidates = baseMM.options.filter(
    (o) => o.mode !== 'bus' && !unavailableSet.has(o.id) && !unavailableSet.has(o.mode)
  );

  // 2. Gather direct bus candidates (retaining late future buses so WILL_BE_LATE is surfaced honestly)
  const { candidates: busCandidates, excludedPastCount } = buildDirectBusCandidates(
    input.origin,
    input.destination,
    stops,
    routes,
    input.preferences,
    isTodayIST,
    indiaNow.minutesFromMidnight,
    targetArrivalMin,
    manualDepartureOverrideMin,
    unavailableSet,
    missedMap
  );

  const allMultimodal = [...busCandidates, ...nonBusCandidates];

  if (allMultimodal.length === 0) {
    return {
      requiredDateStr: input.requiredDateStr,
      requiredArrivalTimeStr: input.requiredArrivalTimeStr,
      requiredArrivalMin,
      earlyBufferMin,
      targetArrivalMin,
      manualDepartureOverrideMin,
      primary: null,
      backup: null,
      alternatives: [],
      overallStatus: 'INSUFFICIENT_DATA',
      overallStatusReason:
        excludedPastCount > 0
          ? `All ${excludedPastCount} scheduled bus departure(s) for today have passed in IST and no alternative modes remain available.`
          : 'No suitable route options remain available with your current filters and unavailable-route exclusions.',
      excludedPastCount,
      unavailableRouteIds: unavailableIds,
      countdownMinutes: null,
      leaveNowAlert: false,
      liveTrafficConnected: false,
      liveBusTrackingConnected: false,
      dataDisclosure: disclosure,
    };
  }

  // 3. Score each candidate via SmartArrivalOption
  const ranking = input.rankingMode ?? (input.tripPreset === 'budget' ? 'cheapest' : input.tripPreset === 'accessible' ? 'most_accessible' : 'best');
  const orderedMM = rankMultimodalOptions(allMultimodal, ranking, input.tripPreset);

  const statusRank: Record<PunctualityStatus, number> = {
    ON_TIME: 0,
    TIGHT: 1,
    AT_RISK: 2,
    WILL_BE_LATE: 3,
    INSUFFICIENT_DATA: 4,
  };

  const built = orderedMM.map((opt) =>
    buildSmartOption(opt, {
      origin: input.origin!,
      destination: input.destination!,
      requiredArrivalMin,
      earlyBufferMin,
      targetArrivalMin,
      manualDepartureOverrideMin,
      isBackup: false,
      missedCount: opt.routeCodes[0] ? (missedMap[opt.routeCodes[0]] ?? 0) : 0,
    })
  );

  // Strongly prefer options that arrive before the required time, preserving preference ranking within each status tier
  built.sort((a, b) => statusRank[a.status] - statusRank[b.status]);

  const primary = built[0] ?? null;

  // Build backup: if primary is a bus with a next qualifying departure, offer that next bus as backup; otherwise next best distinct option
  let backup: SmartArrivalOption | null = null;
  if (primary && primary.option.mode === 'bus' && primary.nextDepartureAvailable) {
    const nextBusMM = getNextMissedBusOption(primary.option);
    if (nextBusMM) {
      backup = buildSmartOption(nextBusMM, {
        origin: input.origin,
        destination: input.destination,
        requiredArrivalMin,
        earlyBufferMin,
        targetArrivalMin,
        manualDepartureOverrideMin,
        isBackup: true,
        missedCount: primary.missedCount + 1,
      });
    }
  }
  if (!backup && built.length >= 2) {
    backup = { ...built[1], isBackup: true };
  }

  const countdownMinutes =
    isTodayIST && primary && primary.recommendedLeaveMin !== null
      ? primary.recommendedLeaveMin - indiaNow.minutesFromMidnight
      : null;

  const leaveNowAlert =
    countdownMinutes !== null && countdownMinutes <= LEAVE_NOW_ALERT_WINDOW_MIN;

  return {
    requiredDateStr: input.requiredDateStr,
    requiredArrivalTimeStr: input.requiredArrivalTimeStr,
    requiredArrivalMin,
    earlyBufferMin,
    targetArrivalMin,
    manualDepartureOverrideMin,
    primary,
    backup,
    alternatives: built,
    overallStatus: primary ? primary.status : 'INSUFFICIENT_DATA',
    overallStatusReason: primary ? primary.statusReason : 'No qualifying option found.',
    excludedPastCount,
    unavailableRouteIds: unavailableIds,
    countdownMinutes,
    leaveNowAlert,
    liveTrafficConnected: false,
    liveBusTrackingConnected: false,
    dataDisclosure: disclosure,
  };
}

export function formatCountdownLabel(minutes: number): string {
  if (minutes < 0) {
    const past = Math.abs(Math.round(minutes));
    const h = Math.floor(past / 60);
    const m = past % 60;
    return h > 0 ? `Leave time passed ${h}h ${m}m ago` : `Leave time passed ${m}m ago`;
  }
  if (minutes === 0) return 'Leave now';
  const rounded = Math.round(minutes);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h > 0) return `Leave in ${h}h ${m}m`;
  return `Leave in ${m} min`;
}
