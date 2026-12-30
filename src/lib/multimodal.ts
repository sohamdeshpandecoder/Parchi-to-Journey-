import { DEMO_STOPS, DEMO_STRUCTURED_ROUTES, LOCAL_PLACES, LOCAL_PLACE_KEYWORDS } from '../data/demoTransport.ts';
import type {
  AccessibilityPreferences,
  DemoBusStop,
  FareItem,
  MultimodalOption,
  PlaceLocation,
  RankingMode,
  RouteSegment,
  StructuredRouteRecord,
  TripPresetMode,
} from '../types/journey.ts';
import {
  formatMinutesTo12h,
  getAccessibilityStatusLabel,
  getIndiaNow,
  getStopById,
  isInNightWindow,
  parseTimeToMinutes,
} from './planner.ts';

export const WALK_SPEED_M_PER_MIN = 72; // ~4.3 km/h accessible urban walk pace
export const AUTO_AVG_KMH = 22;
export const TAXI_AVG_KMH = 26;
export const MAX_WALK_TO_STOP_METERS = 3000;
export const MIN_TRANSFER_WAIT_MIN = 5;
export const TARGET_EARLY_MARGIN_MIN = 20;

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function formatDistanceLabel(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function isNightSurchargeHour(minutesFromMidnight: number): boolean {
  const norm = ((Math.round(minutesFromMidnight) % 1440) + 1440) % 1440;
  return norm >= 22 * 60 || norm < 5 * 60; // standard 22:00 - 05:00 regional surcharge window
}

export function estimateAutoFare(
  distanceMeters: number,
  referenceTimeMin: number
): { fareRs: number; breakdown: FareItem[] } {
  const km = Math.max(0.1, distanceMeters / 1000);
  const baseFare = 25; // first 1.5 km indicative reference
  const extraKm = Math.max(0, km - 1.5);
  const extraCharge = Math.round(extraKm * 17);
  const subtotal = baseFare + extraCharge;
  const breakdown: FareItem[] = [{ label: 'Base fare (first 1.5 km est.)', amountRs: baseFare }];
  if (extraCharge > 0) {
    breakdown.push({
      label: `Distance (${extraKm.toFixed(1)} km × ₹17 est.)`,
      amountRs: extraCharge,
    });
  }
  let total = subtotal;
  if (isNightSurchargeHour(referenceTimeMin)) {
    const nightExtra = Math.round(subtotal * 0.25);
    breakdown.push({ label: 'Night charge (22:00–05:00, +25% est.)', amountRs: nightExtra });
    total += nightExtra;
  }
  return { fareRs: total, breakdown };
}

export function estimateTaxiFare(
  distanceMeters: number,
  referenceTimeMin: number
): { fareRs: number; breakdown: FareItem[] } {
  const km = Math.max(0.1, distanceMeters / 1000);
  const baseFare = 50; // first 1.5 km indicative reference
  const extraKm = Math.max(0, km - 1.5);
  const extraCharge = Math.round(extraKm * 22);
  const subtotal = baseFare + extraCharge;
  const breakdown: FareItem[] = [{ label: 'Base fare (first 1.5 km est.)', amountRs: baseFare }];
  if (extraCharge > 0) {
    breakdown.push({
      label: `Distance (${extraKm.toFixed(1)} km × ₹22 est.)`,
      amountRs: extraCharge,
    });
  }
  let total = subtotal;
  if (isNightSurchargeHour(referenceTimeMin)) {
    const nightExtra = Math.round(subtotal * 0.25);
    breakdown.push({ label: 'Night charge (22:00–05:00, +25% est.)', amountRs: nightExtra });
    total += nightExtra;
  }
  return { fareRs: total, breakdown };
}

export function searchLocalPlaces(query: string): PlaceLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) return LOCAL_PLACES.slice(0, 8);
  return LOCAL_PLACES.filter((place) => {
    const kws = LOCAL_PLACE_KEYWORDS[place.id] ?? [];
    return (
      place.name.toLowerCase().includes(q) ||
      place.area.toLowerCase().includes(q) ||
      kws.some((kw) => kw.includes(q))
    );
  });
}

export function findNearestStop(
  lat: number,
  lng: number,
  stops: DemoBusStop[] = DEMO_STOPS
): { stop: DemoBusStop; distanceMeters: number } {
  let best = stops[0];
  let bestDist = Infinity;
  for (const s of stops) {
    const d = haversineMeters(lat, lng, s.lat, s.lng);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return { stop: best, distanceMeters: bestDist };
}

export interface GeometryResult {
  distanceMeters: number;
  durationSeconds: number;
  coordinates: Array<[number, number]>;
  source: 'osrm' | 'haversine_estimate';
}

export async function fetchStreetGeometry(
  mode: 'foot' | 'driving',
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<GeometryResult> {
  try {
    const params = new URLSearchParams({
      mode,
      fromLat: String(fromLat),
      fromLng: String(fromLng),
      toLat: String(toLat),
      toLng: String(toLng),
    });
    const res = await fetch(`/api/route?${params.toString()}`, {
      signal: AbortSignal.timeout(6500),
    });
    if (res.ok) {
      const data = (await res.json()) as GeometryResult;
      if (data.distanceMeters > 0 && Array.isArray(data.coordinates) && data.coordinates.length >= 2) {
        return data;
      }
    }
  } catch {
    // Graceful fallback below
  }

  const straight = haversineMeters(fromLat, fromLng, toLat, toLng);
  const detour = mode === 'foot' ? 1.22 : 1.32;
  const dist = Math.max(50, Math.round(straight * detour));
  const speedMps = mode === 'foot' ? WALK_SPEED_M_PER_MIN / 60 : (AUTO_AVG_KMH * 1000) / 3600;
  return {
    distanceMeters: dist,
    durationSeconds: Math.max(60, Math.round(dist / speedMps)),
    coordinates: [
      [fromLat, fromLng],
      [toLat, toLng],
    ],
    source: 'haversine_estimate',
  };
}

export interface PlanMultimodalInput {
  origin: PlaceLocation;
  destination: PlaceLocation;
  dateStr: string; // YYYY-MM-DD
  timingMode: 'leave_now' | 'arrive_by';
  targetTime?: string; // HH:MM when timingMode === 'arrive_by'
  isAppointmentSlip?: boolean; // when true, targets reporting - 20 min
  preferences: AccessibilityPreferences;
  tripPreset: TripPresetMode;
  walkGeometry?: GeometryResult;
  driveGeometry?: GeometryResult;
  nowDate?: Date;
  routes?: StructuredRouteRecord[];
  stops?: DemoBusStop[];
}

export interface MultimodalPlanResult {
  options: MultimodalOption[];
  busUnavailableReason: string | null;
  targetArrivalMin: number | null;
  departureRefMin: number;
  excludedPastCount: number;
  hasNightOption: boolean;
}

function buildFallbackGeometry(
  mode: 'foot' | 'driving',
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): GeometryResult {
  const straight = haversineMeters(fromLat, fromLng, toLat, toLng);
  const detour = mode === 'foot' ? 1.22 : 1.32;
  const dist = Math.max(50, Math.round(straight * detour));
  const speedMps = mode === 'foot' ? WALK_SPEED_M_PER_MIN / 60 : (AUTO_AVG_KMH * 1000) / 3600;
  return {
    distanceMeters: dist,
    durationSeconds: Math.max(60, Math.round(dist / speedMps)),
    coordinates: [
      [fromLat, fromLng],
      [toLat, toLng],
    ],
    source: 'haversine_estimate',
  };
}

function combineLowFloor(a: boolean | null, b: boolean | null): boolean | null {
  if (a === false || b === false) return false;
  if (a === true && b === true) return true;
  return null;
}

export function planMultimodalJourneys(input: PlanMultimodalInput): MultimodalPlanResult {
  const stops = input.stops ?? DEMO_STOPS;
  const routes = input.routes ?? DEMO_STRUCTURED_ROUTES;
  const indiaNow = getIndiaNow(input.nowDate);
  const isTodayIST = input.dateStr === indiaNow.dateStr;

  const baseTargetMin =
    input.timingMode === 'arrive_by' && input.targetTime
      ? parseTimeToMinutes(input.targetTime) - (input.isAppointmentSlip ? TARGET_EARLY_MARGIN_MIN : 0)
      : null;

  const departureRefMin =
    baseTargetMin !== null
      ? Math.max(0, baseTargetMin - 35)
      : isTodayIST
        ? indiaNow.minutesFromMidnight
        : parseTimeToMinutes('09:00');

  const walkGeom =
    input.walkGeometry ??
    buildFallbackGeometry('foot', input.origin.lat, input.origin.lng, input.destination.lat, input.destination.lng);
  const driveGeom =
    input.driveGeometry ??
    buildFallbackGeometry('driving', input.origin.lat, input.origin.lng, input.destination.lat, input.destination.lng);

  const options: MultimodalOption[] = [];

  // 1. Direct WALKING option (ESTIMATE)
  const walkMinutes = Math.max(1, Math.round(walkGeom.distanceMeters / WALK_SPEED_M_PER_MIN));
  const walkDep = baseTargetMin !== null ? baseTargetMin - walkMinutes : departureRefMin;
  const walkArr = walkDep + walkMinutes;
  options.push({
    id: 'opt-walk',
    mode: 'walk',
    title: 'Walk',
    subtitle: `${formatDistanceLabel(walkGeom.distanceMeters)} · ${walkGeom.source === 'osrm' ? 'OSM street route' : 'Distance estimate'}`,
    dataBadge: 'ESTIMATE',
    sourceNote:
      walkGeom.source === 'osrm'
        ? 'Walking path from OpenStreetMap (OSRM). Pace assumed ~4.3 km/h.'
        : 'Straight-line estimate with urban detour factor (routing service unavailable).',
    totalMinutes: walkMinutes,
    departureMin: walkDep,
    arrivalMin: walkArr,
    latestSafeDepartureMin: baseTargetMin !== null ? baseTargetMin - walkMinutes : null,
    fareRs: 0,
    fareBreakdown: [{ label: 'Walking', amountRs: 0 }],
    walkDistanceMeters: walkGeom.distanceMeters,
    walkMinutes,
    waitMinutes: null,
    transfers: 0,
    boardingStop: null,
    transferStop: null,
    exitStop: null,
    routeCodes: [],
    lowFloorStatus: null,
    accessibilityLabel: 'Step-free path not verified (footpath conditions vary)',
    isNightLeg: isInNightWindow(walkDep) || isInNightWindow(walkArr),
    geometrySource: walkGeom.source,
    segments: [
      {
        mode: 'walk',
        label: 'Walk directly',
        fromName: input.origin.name,
        toName: input.destination.name,
        durationMinutes: walkMinutes,
        distanceMeters: walkGeom.distanceMeters,
        departureMin: walkDep,
        arrivalMin: walkArr,
        coordinates: walkGeom.coordinates,
        dataBadge: 'ESTIMATE',
      },
    ],
    recommendationReason:
      walkGeom.distanceMeters <= 1500
        ? 'Free and practical for a short walk.'
        : 'Zero cost, though a long walk for most commuters.',
  });

  // 2. AUTO-RICKSHAW estimate (ESTIMATE)
  const autoMinutes = Math.max(
    4,
    driveGeom.source === 'osrm'
      ? Math.round((driveGeom.durationSeconds / 60) * 1.12)
      : Math.round((driveGeom.distanceMeters / 1000 / AUTO_AVG_KMH) * 60)
  );
  const autoDep = baseTargetMin !== null ? baseTargetMin - autoMinutes : departureRefMin;
  const autoArr = autoDep + autoMinutes;
  const autoFare = estimateAutoFare(driveGeom.distanceMeters, autoDep);
  options.push({
    id: 'opt-auto',
    mode: 'auto',
    title: 'Auto-Rickshaw',
    subtitle: `${formatDistanceLabel(driveGeom.distanceMeters)} · Indicative meter estimate`,
    dataBadge: 'ESTIMATE',
    sourceNote:
      'Indicative regional fare formula (not a live meter, app quote, or guaranteed availability). No live traffic.',
    totalMinutes: autoMinutes,
    departureMin: autoDep,
    arrivalMin: autoArr,
    latestSafeDepartureMin: baseTargetMin !== null ? baseTargetMin - autoMinutes : null,
    fareRs: autoFare.fareRs,
    fareBreakdown: autoFare.breakdown,
    walkDistanceMeters: 0,
    walkMinutes: 0,
    waitMinutes: null,
    transfers: 0,
    boardingStop: null,
    transferStop: null,
    exitStop: null,
    routeCodes: [],
    lowFloorStatus: null,
    accessibilityLabel: 'Minimal walking; boarding ease depends on vehicle',
    isNightLeg: isInNightWindow(autoDep) || isInNightWindow(autoArr),
    geometrySource: driveGeom.source,
    segments: [
      {
        mode: 'auto',
        label: 'Auto-rickshaw road estimate',
        fromName: input.origin.name,
        toName: input.destination.name,
        durationMinutes: autoMinutes,
        distanceMeters: driveGeom.distanceMeters,
        departureMin: autoDep,
        arrivalMin: autoArr,
        coordinates: driveGeom.coordinates,
        dataBadge: 'ESTIMATE',
      },
    ],
    recommendationReason: 'Direct door-to-door trip with zero walking and no transfers.',
  });

  // 3. TAXI / CAB estimate (ESTIMATE)
  const taxiMinutes = Math.max(
    4,
    driveGeom.source === 'osrm'
      ? Math.round(driveGeom.durationSeconds / 60)
      : Math.round((driveGeom.distanceMeters / 1000 / TAXI_AVG_KMH) * 60)
  );
  const taxiDep = baseTargetMin !== null ? baseTargetMin - taxiMinutes : departureRefMin;
  const taxiArr = taxiDep + taxiMinutes;
  const taxiFare = estimateTaxiFare(driveGeom.distanceMeters, taxiDep);
  options.push({
    id: 'opt-taxi',
    mode: 'taxi',
    title: 'Taxi / Cab',
    subtitle: `${formatDistanceLabel(driveGeom.distanceMeters)} · Indicative estimate`,
    dataBadge: 'ESTIMATE',
    sourceNote:
      'Indicative regional cab fare formula (not a live ride-hailing quote or confirmed availability). No live traffic.',
    totalMinutes: taxiMinutes,
    departureMin: taxiDep,
    arrivalMin: taxiArr,
    latestSafeDepartureMin: baseTargetMin !== null ? baseTargetMin - taxiMinutes : null,
    fareRs: taxiFare.fareRs,
    fareBreakdown: taxiFare.breakdown,
    walkDistanceMeters: 0,
    walkMinutes: 0,
    waitMinutes: null,
    transfers: 0,
    boardingStop: null,
    transferStop: null,
    exitStop: null,
    routeCodes: [],
    lowFloorStatus: null,
    accessibilityLabel: 'Door-to-door with minimal walking (verify vehicle access)',
    isNightLeg: isInNightWindow(taxiDep) || isInNightWindow(taxiArr),
    geometrySource: driveGeom.source,
    segments: [
      {
        mode: 'taxi',
        label: 'Taxi / cab road estimate',
        fromName: input.origin.name,
        toName: input.destination.name,
        durationMinutes: taxiMinutes,
        distanceMeters: driveGeom.distanceMeters,
        departureMin: taxiDep,
        arrivalMin: taxiArr,
        coordinates: driveGeom.coordinates,
        dataBadge: 'ESTIMATE',
      },
    ],
    recommendationReason: 'Comfortable direct ride, typically higher cost than bus or auto.',
  });

  // 4. MIXED WALK + CITY BUS + WALK (Direct & 1-transfer from routes.json — DEMO DATA)
  const originNearest = findNearestStop(input.origin.lat, input.origin.lng, stops);
  const destNearest = findNearestStop(input.destination.lat, input.destination.lng, stops);
  let busUnavailableReason: string | null = null;
  let excludedPastCount = 0;

  if (
    originNearest.distanceMeters > MAX_WALK_TO_STOP_METERS ||
    destNearest.distanceMeters > MAX_WALK_TO_STOP_METERS
  ) {
    busUnavailableReason =
      'No mapped DEMO bus stop lies within 3 km of your selected origin or destination.';
  } else if (originNearest.stop.id === destNearest.stop.id) {
    busUnavailableReason =
      'Origin and destination share the same nearest bus stop — walking or a short auto is recommended.';
  } else {
    const startStop = originNearest.stop;
    const endStop = destNearest.stop;
    const walkToStopDist = Math.round(originNearest.distanceMeters * 1.2);
    const walkFromStopDist = Math.round(destNearest.distanceMeters * 1.2);
    const walkToStopMin = walkToStopDist < 80 ? 1 : Math.max(1, Math.round(walkToStopDist / WALK_SPEED_M_PER_MIN));
    const walkFromStopMin = walkFromStopDist < 80 ? 1 : Math.max(1, Math.round(walkFromStopDist / WALK_SPEED_M_PER_MIN));
    const totalWalkDist = walkToStopDist + walkFromStopDist;
    const totalWalkMin = walkToStopMin + walkFromStopMin;

    const passesAccess = (r: StructuredRouteRecord) => {
      if (input.preferences.wheelchairStepFree && r.low_floor === false) return false;
      if (input.preferences.wellLitStopsOnly && !r.wellLitEvening) return false;
      return true;
    };

    const directCorridor = routes.filter((r) => r.fromStopId === startStop.id && r.toStopId === endStop.id);
    const directFiltered = directCorridor.filter(passesAccess);

    let addedDirect = 0;
    for (const route of directFiltered) {
      const qualifyingDeps: number[] = [];
      for (const depStr of route.departures) {
        const depMin = parseTimeToMinutes(depStr);
        const venueArr = depMin + route.rideMinutes + walkFromStopMin;
        const leaveOrigin = depMin - walkToStopMin - 5;

        if (isTodayIST && depMin <= indiaNow.minutesFromMidnight) {
          excludedPastCount += 1;
          continue;
        }
        if (baseTargetMin !== null && venueArr > baseTargetMin) {
          continue;
        }
        if (baseTargetMin === null && leaveOrigin < departureRefMin - 5) {
          continue;
        }
        qualifyingDeps.push(depMin);
      }

      qualifyingDeps.sort((a, b) => a - b);
      if (qualifyingDeps.length === 0) continue;

      // For arrive-by: recommended = 2nd-latest if >=2 (backup margin), latest = latestSafeDeparture
      // For leave-now: recommended = earliest upcoming departure
      let chosenDep: number;
      let latestSafeDep: number | null = null;
      let waitMinutes = 5;

      if (baseTargetMin !== null) {
        chosenDep =
          qualifyingDeps.length >= 2
            ? qualifyingDeps[qualifyingDeps.length - 2]
            : qualifyingDeps[0];
        latestSafeDep = qualifyingDeps[qualifyingDeps.length - 1] - walkToStopMin - 5;
        waitMinutes = 5;
      } else {
        chosenDep = qualifyingDeps[0];
        waitMinutes = Math.max(0, chosenDep - (departureRefMin + walkToStopMin));
      }

      const busArr = chosenDep + route.rideMinutes;
      const venueArr = busArr + walkFromStopMin;
      const leaveOrigin = chosenDep - walkToStopMin - 5;
      const midCoords = route.intermediateStopIds.map((id) => {
        const st = getStopById(id, stops);
        return [st.lat, st.lng] as [number, number];
      });

      const segments: RouteSegment[] = [];
      if (walkToStopDist >= 40) {
        segments.push({
          mode: 'walk',
          label: `Walk to ${startStop.name}`,
          fromName: input.origin.name,
          toName: startStop.name,
          durationMinutes: walkToStopMin,
          distanceMeters: walkToStopDist,
          departureMin: leaveOrigin,
          arrivalMin: chosenDep - 5,
          coordinates: [
            [input.origin.lat, input.origin.lng],
            [startStop.lat, startStop.lng],
          ],
          dataBadge: 'ESTIMATE',
        });
      }
      segments.push({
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
      });
      if (walkFromStopDist >= 40) {
        segments.push({
          mode: 'walk',
          label: `Walk to ${input.destination.name}`,
          fromName: endStop.name,
          toName: input.destination.name,
          durationMinutes: walkFromStopMin,
          distanceMeters: walkFromStopDist,
          departureMin: busArr,
          arrivalMin: venueArr,
          coordinates: [
            [endStop.lat, endStop.lng],
            [input.destination.lat, input.destination.lng],
          ],
          dataBadge: 'ESTIMATE',
        });
      }

      const accessLabel = getAccessibilityStatusLabel(route.low_floor);
      options.push({
        id: `opt-bus-${route.id}-${chosenDep}`,
        mode: 'bus',
        title: `Bus ${route.routeCode}`,
        subtitle: `${startStop.area} → ${endStop.area} · Direct (DEMO)`,
        dataBadge: 'DEMO DATA',
        sourceNote: 'ASCDCL publishes no open GTFS/live API — illustrative DEMO timetable used.',
        totalMinutes: Math.max(1, venueArr - leaveOrigin),
        departureMin: chosenDep,
        arrivalMin: venueArr,
        latestSafeDepartureMin: latestSafeDep,
        fareRs: route.fareRs,
        fareBreakdown: [{ label: `Bus ${route.routeCode} sample ticket (DEMO)`, amountRs: route.fareRs }],
        walkDistanceMeters: totalWalkDist,
        walkMinutes: totalWalkMin,
        waitMinutes,
        transfers: 0,
        boardingStop: startStop,
        transferStop: null,
        exitStop: endStop,
        routeCodes: [route.routeCode],
        lowFloorStatus: route.low_floor,
        accessibilityLabel: accessLabel,
        isNightLeg: isInNightWindow(leaveOrigin) || isInNightWindow(chosenDep) || isInNightWindow(venueArr),
        geometrySource: 'haversine_estimate',
        segments,
        recommendationReason:
          qualifyingDeps.length >= 2
            ? `Direct bus with a backup departure available (${route.routeCode}).`
            : `Direct bus matching your timing (only 1 qualifying DEMO departure).`,
        qualifyingDepartures: qualifyingDeps,
        nextDepartureAvailable: qualifyingDeps.some((d) => d > chosenDep),
      });
      addedDirect += 1;
    }

    // Try 1-transfer hub connection ONLY if no direct bus qualified
    if (addedDirect === 0) {
      const firstLegs = routes.filter((r) => r.fromStopId === startStop.id && passesAccess(r));
      const secondLegs = routes.filter((r) => r.toStopId === endStop.id && passesAccess(r));
      let bestTransfer: MultimodalOption | null = null;

      for (const leg1 of firstLegs) {
        const leg2 = secondLegs.find((r) => r.fromStopId === leg1.toStopId);
        if (!leg2) continue;
        const hub = getStopById(leg1.toStopId, stops);

        for (const dep1Str of leg1.departures) {
          const dep1 = parseTimeToMinutes(dep1Str);
          if (isTodayIST && dep1 <= indiaNow.minutesFromMidnight) continue;
          const leaveOrigin = dep1 - walkToStopMin - 5;
          if (baseTargetMin === null && leaveOrigin < departureRefMin - 5) continue;

          const arr1 = dep1 + leg1.rideMinutes;
          const match2 = leg2.departures
            .map(parseTimeToMinutes)
            .sort((a, b) => a - b)
            .find((dep2) => dep2 >= arr1 + MIN_TRANSFER_WAIT_MIN);

          if (match2 === undefined) continue;
          const arr2 = match2 + leg2.rideMinutes;
          const venueArr = arr2 + walkFromStopMin;
          if (baseTargetMin !== null && venueArr > baseTargetMin) continue;

          const totalMin = venueArr - leaveOrigin;
          if (bestTransfer && bestTransfer.totalMinutes <= totalMin) continue;

          const waitAtHub = match2 - arr1;
          const combinedLowFloor = combineLowFloor(leg1.low_floor, leg2.low_floor);
          const segs: RouteSegment[] = [
            {
              mode: 'walk',
              label: `Walk to ${startStop.name}`,
              fromName: input.origin.name,
              toName: startStop.name,
              durationMinutes: walkToStopMin,
              distanceMeters: walkToStopDist,
              departureMin: leaveOrigin,
              arrivalMin: dep1 - 5,
              coordinates: [
                [input.origin.lat, input.origin.lng],
                [startStop.lat, startStop.lng],
              ],
              dataBadge: 'ESTIMATE',
            },
            {
              mode: 'bus',
              label: leg1.name,
              routeCode: leg1.routeCode,
              fromName: startStop.name,
              toName: hub.name,
              durationMinutes: leg1.rideMinutes,
              distanceMeters: Math.round(haversineMeters(startStop.lat, startStop.lng, hub.lat, hub.lng) * 1.25),
              departureMin: dep1,
              arrivalMin: arr1,
              coordinates: [
                [startStop.lat, startStop.lng],
                [hub.lat, hub.lng],
              ],
              dataBadge: 'DEMO DATA',
            },
            {
              mode: 'bus',
              label: leg2.name,
              routeCode: leg2.routeCode,
              fromName: hub.name,
              toName: endStop.name,
              durationMinutes: leg2.rideMinutes,
              distanceMeters: Math.round(haversineMeters(hub.lat, hub.lng, endStop.lat, endStop.lng) * 1.25),
              departureMin: match2,
              arrivalMin: arr2,
              coordinates: [
                [hub.lat, hub.lng],
                [endStop.lat, endStop.lng],
              ],
              dataBadge: 'DEMO DATA',
            },
            {
              mode: 'walk',
              label: `Walk to ${input.destination.name}`,
              fromName: endStop.name,
              toName: input.destination.name,
              durationMinutes: walkFromStopMin,
              distanceMeters: walkFromStopDist,
              departureMin: arr2,
              arrivalMin: venueArr,
              coordinates: [
                [endStop.lat, endStop.lng],
                [input.destination.lat, input.destination.lng],
              ],
              dataBadge: 'ESTIMATE',
            },
          ];

          bestTransfer = {
            id: `opt-bus-xfer-${leg1.id}-${leg2.id}-${dep1}`,
            mode: 'bus',
            title: `Bus ${leg1.routeCode} → ${leg2.routeCode}`,
            subtitle: `1 transfer at ${hub.area} (DEMO)`,
            dataBadge: 'DEMO DATA',
            sourceNote: 'No direct route found; combined via hub stop using DEMO timetable data.',
            totalMinutes: totalMin,
            departureMin: dep1,
            arrivalMin: venueArr,
            latestSafeDepartureMin: leaveOrigin,
            fareRs: leg1.fareRs + leg2.fareRs,
            fareBreakdown: [
              { label: `Bus ${leg1.routeCode} (DEMO)`, amountRs: leg1.fareRs },
              { label: `Bus ${leg2.routeCode} (DEMO)`, amountRs: leg2.fareRs },
            ],
            walkDistanceMeters: totalWalkDist,
            walkMinutes: totalWalkMin,
            waitMinutes: waitAtHub + 5,
            transfers: 1,
            boardingStop: startStop,
            transferStop: hub,
            exitStop: endStop,
            routeCodes: [leg1.routeCode, leg2.routeCode],
            lowFloorStatus: combinedLowFloor,
            accessibilityLabel: getAccessibilityStatusLabel(combinedLowFloor),
            isNightLeg: isInNightWindow(leaveOrigin) || isInNightWindow(dep1) || isInNightWindow(venueArr),
            geometrySource: 'haversine_estimate',
            segments: segs,
            recommendationReason: `Connects via ${hub.name} with ~${waitAtHub} min transfer wait.`,
            qualifyingDepartures: [dep1],
            nextDepartureAvailable: false,
          };
        }
      }

      if (bestTransfer) {
        options.push(bestTransfer);
      } else if (directCorridor.length > 0 && directFiltered.length === 0) {
        busUnavailableReason =
          'Bus routes exist between these stops, but routes marked not low-floor or without evening lighting were excluded by your accessibility preferences.';
      } else if (excludedPastCount > 0) {
        busUnavailableReason =
          `All ${excludedPastCount} qualifying DEMO bus departure(s) for today have passed in India Standard Time (IST).`;
      } else {
        busUnavailableReason =
          'No matching DEMO bus departure fits your selected stops and timing. Showing walk, auto, and taxi estimates instead.';
      }
    }
  }

  const hasNightOption =
    (baseTargetMin !== null && isInNightWindow(baseTargetMin)) ||
    options.some((o) => o.mode === 'bus' && o.isNightLeg) ||
    isInNightWindow(departureRefMin);

  return {
    options,
    busUnavailableReason,
    targetArrivalMin: baseTargetMin,
    departureRefMin,
    excludedPastCount,
    hasNightOption,
  };
}

export function rankMultimodalOptions(
  options: MultimodalOption[],
  ranking: RankingMode,
  preset: TripPresetMode = 'standard'
): MultimodalOption[] {
  const copy = [...options];

  const accessScore = (o: MultimodalOption): number => {
    if (o.mode === 'bus') {
      if (o.lowFloorStatus === true) return 0;
      if (o.lowFloorStatus === null) return 1.5;
      return 3;
    }
    if (o.mode === 'auto' || o.mode === 'taxi') return 1;
    return 2.5;
  };

  if (ranking === 'fastest') {
    return copy
      .sort((a, b) => a.totalMinutes - b.totalMinutes || a.fareRs - b.fareRs)
      .map((o, i) =>
        i === 0 ? { ...o, recommendationReason: `Fastest option at ~${o.totalMinutes} min.` } : o
      );
  }

  if (ranking === 'cheapest') {
    return copy
      .sort((a, b) => a.fareRs - b.fareRs || a.totalMinutes - b.totalMinutes)
      .map((o, i) =>
        i === 0
          ? {
              ...o,
              recommendationReason:
                o.fareRs === 0 ? 'Cheapest option (₹0 walking).' : `Lowest estimated fare at ₹${o.fareRs}.`,
            }
          : o
      );
  }

  if (ranking === 'least_walking') {
    return copy
      .sort((a, b) => a.walkDistanceMeters - b.walkDistanceMeters || a.totalMinutes - b.totalMinutes)
      .map((o, i) =>
        i === 0
          ? {
              ...o,
              recommendationReason:
                o.walkDistanceMeters === 0
                  ? 'Minimal walking — door-to-door ride.'
                  : `Shortest walk (${formatDistanceLabel(o.walkDistanceMeters)}).`,
            }
          : o
      );
  }

  if (ranking === 'most_accessible') {
    return copy
      .sort((a, b) => accessScore(a) - accessScore(b) || a.walkDistanceMeters - b.walkDistanceMeters)
      .map((o, i) =>
        i === 0
          ? {
              ...o,
              recommendationReason:
                o.mode === 'bus' && o.lowFloorStatus === true
                  ? 'Top accessible match — low-floor DEMO bus.'
                  : `Lowest boarding/walking barrier (${o.accessibilityLabel}).`,
            }
          : o
      );
  }

  // 'best' overall weighted score adapted to trip preset
  const maxMin = Math.max(1, ...copy.map((o) => o.totalMinutes));
  const maxFare = Math.max(1, ...copy.map((o) => o.fareRs));
  const maxWalk = Math.max(1, ...copy.map((o) => o.walkDistanceMeters));

  const wTime = preset === 'exam' ? 0.52 : preset === 'budget' ? 0.2 : 0.38;
  const wCost = preset === 'budget' ? 0.55 : preset === 'exam' ? 0.16 : 0.3;
  const wWalk = preset === 'accessible' ? 0.42 : 0.2;
  const wAcc = preset === 'accessible' ? 0.35 : 0.12;

  const score = (o: MultimodalOption) =>
    wTime * (o.totalMinutes / maxMin) +
    wCost * (o.fareRs / maxFare) +
    wWalk * (o.walkDistanceMeters / maxWalk) +
    wAcc * (accessScore(o) / 3) +
    o.transfers * 0.12;

  return copy
    .sort((a, b) => score(a) - score(b))
    .map((o, i) => {
      if (i !== 0) return o;
      const reason =
        preset === 'budget'
          ? `Best budget balance: ₹${o.fareRs} and ~${o.totalMinutes} min.`
          : preset === 'exam'
            ? `Recommended for arriving early (~${o.totalMinutes} min).`
            : preset === 'accessible'
              ? `Best balance of lower walking (${formatDistanceLabel(o.walkDistanceMeters)}) and access status.`
              : `Best overall balance of time (~${o.totalMinutes} min), cost (₹${o.fareRs}), and walking.`;
      return { ...o, recommendationReason: reason };
    });
}

export function getNextMissedBusOption(
  option: MultimodalOption
): MultimodalOption | null {
  if (
    option.mode !== 'bus' ||
    option.departureMin === null ||
    !option.qualifyingDepartures ||
    option.qualifyingDepartures.length === 0
  ) {
    return null;
  }

  const nextDep = option.qualifyingDepartures.find((d) => d > option.departureMin!);
  if (nextDep === undefined) return null;

  const shift = nextDep - option.departureMin;
  const newArr = option.arrivalMin + shift;
  return {
    ...option,
    id: `${option.id}-missed-${nextDep}`,
    departureMin: nextDep,
    arrivalMin: newArr,
    isNightLeg: option.isNightLeg || isInNightWindow(nextDep) || isInNightWindow(newArr),
    segments: option.segments.map((seg) => ({
      ...seg,
      departureMin: seg.departureMin !== undefined ? seg.departureMin + shift : undefined,
      arrivalMin: seg.arrivalMin !== undefined ? seg.arrivalMin + shift : undefined,
    })),
    recommendationReason: `Recalculated after missed bus — next DEMO departure at ${formatMinutesTo12h(nextDep)}.`,
    nextDepartureAvailable: option.qualifyingDepartures.some((d) => d > nextDep),
  };
}
