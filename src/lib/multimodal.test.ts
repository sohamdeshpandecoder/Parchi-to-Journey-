import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_STOPS, LOCAL_PLACES } from '../data/demoTransport.ts';
import type { AccessibilityPreferences, PlaceLocation, StructuredRouteRecord } from '../types/journey.ts';
import {
  estimateAutoFare,
  estimateTaxiFare,
  getNextMissedBusOption,
  haversineMeters,
  isNightSurchargeHour,
  planMultimodalJourneys,
  rankMultimodalOptions,
  searchLocalPlaces,
} from './multimodal.ts';

const DEFAULT_PREFS: AccessibilityPreferences = {
  wheelchairStepFree: false,
  lowFloorPreferred: false,
  elderlyPace: true,
  lessWalking: false,
  minimizeTransfers: true,
  prioritySeating: true,
  wellLitStopsOnly: false,
};

const RAILWAY = LOCAL_PLACES.find((p) => p.id === 'place-railway')!;
const GHATI = LOCAL_PLACES.find((p) => p.id === 'place-gmc')!;
const BAMU = LOCAL_PLACES.find((p) => p.id === 'place-bamu')!;

test('haversineMeters calculates realistic Chhatrapati Sambhajinagar distance', () => {
  const d = haversineMeters(RAILWAY.lat, RAILWAY.lng, GHATI.lat, GHATI.lng);
  assert.ok(d > 1000 && d < 6000, `Expected 1km..6km between Railway and Ghati, got ${d}m`);
});

test('auto and taxi fare estimates apply +25% night surcharge between 22:00 and 05:00', () => {
  assert.equal(isNightSurchargeHour(14 * 60), false);
  assert.equal(isNightSurchargeHour(22 * 60), true);
  assert.equal(isNightSurchargeHour(4 * 60 + 30), true);
  assert.equal(isNightSurchargeHour(5 * 60), false);

  const dayAuto = estimateAutoFare(4500, 10 * 60);
  const nightAuto = estimateAutoFare(4500, 23 * 60);
  assert.ok(nightAuto.fareRs > dayAuto.fareRs);
  assert.equal(nightAuto.breakdown.some((b) => b.label.includes('Night charge')), true);

  const dayTaxi = estimateTaxiFare(4500, 10 * 60);
  const nightTaxi = estimateTaxiFare(4500, 23 * 60);
  assert.ok(dayTaxi.fareRs > dayAuto.fareRs);
  assert.ok(nightTaxi.fareRs > dayTaxi.fareRs);
});

test('searchLocalPlaces matches keywords, area, and name', () => {
  const ghatiMatches = searchLocalPlaces('ghati');
  assert.ok(ghatiMatches.some((p) => p.id === 'place-gmc'));
  const none = searchLocalPlaces('zzznonexistentplace999');
  assert.equal(none.length, 0);
});

test('planMultimodalJourneys returns walk, auto, taxi, and bus with honest badges', () => {
  const result = planMultimodalJourneys({
    origin: RAILWAY,
    destination: GHATI,
    dateStr: '2026-12-30',
    timingMode: 'arrive_by',
    targetTime: '10:30',
    isAppointmentSlip: true,
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    nowDate: new Date('2026-12-29T10:00:00+05:30'),
  });

  // Appointment slip subtracts 20 minutes from 10:30 -> 10:10 (610 min)
  assert.equal(result.targetArrivalMin, 10 * 60 + 10);

  const modes = new Set(result.options.map((o) => o.mode));
  assert.ok(modes.has('walk'));
  assert.ok(modes.has('auto'));
  assert.ok(modes.has('taxi'));

  for (const opt of result.options) {
    if (opt.mode === 'bus') {
      assert.equal(opt.dataBadge, 'DEMO DATA');
    } else {
      assert.equal(opt.dataBadge, 'ESTIMATE');
    }
  }
});

test('ranking modes order options deterministically', () => {
  const base = planMultimodalJourneys({
    origin: RAILWAY,
    destination: GHATI,
    dateStr: '2026-12-30',
    timingMode: 'arrive_by',
    targetTime: '10:30',
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    nowDate: new Date('2026-12-29T10:00:00+05:30'),
  });

  const fastest = rankMultimodalOptions(base.options, 'fastest');
  assert.ok(fastest[0].totalMinutes <= fastest[fastest.length - 1].totalMinutes);

  const cheapest = rankMultimodalOptions(base.options, 'cheapest');
  assert.equal(cheapest[0].fareRs, 0); // walking is free

  const leastWalk = rankMultimodalOptions(base.options, 'least_walking');
  assert.equal(leastWalk[0].walkDistanceMeters, 0);

  const accessible = rankMultimodalOptions(base.options, 'most_accessible', 'accessible');
  assert.ok(accessible.length >= 3);
  assert.ok(accessible[0].recommendationReason.length > 0);

  const budget = rankMultimodalOptions(base.options, 'best', 'budget');
  assert.ok(budget[0].recommendationReason.toLowerCase().includes('budget'));
});

test('accessibility filter excludes low_floor:false and keeps low_floor:null with honest disclosure', () => {
  const stops = DEMO_STOPS;
  const routes: StructuredRouteRecord[] = [
    {
      id: 'r-no-low',
      routeCode: 'T-NO',
      name: 'Non Low Floor Route',
      fromStopId: 'demo-railway',
      toStopId: 'demo-gmc',
      intermediateStopIds: [],
      rideMinutes: 15,
      walkToStopMinutes: 4,
      walkToVenueMinutes: 4,
      fareRs: 10,
      accessible: false,
      low_floor: false,
      wellLitEvening: true,
      nightSafeService: false,
      departures: ['09:00', '09:30'],
      isDemo: true,
    },
    {
      id: 'r-unknown',
      routeCode: 'T-UNK',
      name: 'Unverified Route',
      fromStopId: 'demo-railway',
      toStopId: 'demo-gmc',
      intermediateStopIds: [],
      rideMinutes: 18,
      walkToStopMinutes: 4,
      walkToVenueMinutes: 4,
      fareRs: 12,
      accessible: false,
      low_floor: null,
      wellLitEvening: true,
      nightSafeService: false,
      departures: ['09:10', '09:40'],
      isDemo: true,
    },
  ];

  const res = planMultimodalJourneys({
    origin: RAILWAY,
    destination: GHATI,
    dateStr: '2026-12-30',
    timingMode: 'arrive_by',
    targetTime: '10:30',
    preferences: { ...DEFAULT_PREFS, wheelchairStepFree: true },
    tripPreset: 'accessible',
    routes,
    stops,
    nowDate: new Date('2026-12-29T10:00:00+05:30'),
  });

  const busOpts = res.options.filter((o) => o.mode === 'bus');
  assert.equal(busOpts.length, 1);
  assert.equal(busOpts[0].routeCodes[0], 'T-UNK');
  assert.equal(busOpts[0].lowFloorStatus, null);
  assert.equal(busOpts[0].accessibilityLabel, 'Accessibility not verified');
});

test('same-day IST past departures are excluded', () => {
  const routes: StructuredRouteRecord[] = [
    {
      id: 'r-past',
      routeCode: 'T-PAST',
      name: 'Morning Only Route',
      fromStopId: 'demo-railway',
      toStopId: 'demo-gmc',
      intermediateStopIds: [],
      rideMinutes: 15,
      walkToStopMinutes: 4,
      walkToVenueMinutes: 4,
      fareRs: 10,
      accessible: true,
      low_floor: true,
      wellLitEvening: true,
      nightSafeService: false,
      departures: ['08:00', '08:30'],
      isDemo: true,
    },
  ];

  // Current IST time: 2026-12-30 12:00 IST
  const res = planMultimodalJourneys({
    origin: RAILWAY,
    destination: GHATI,
    dateStr: '2026-12-30',
    timingMode: 'leave_now',
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    routes,
    nowDate: new Date('2026-12-30T12:00:00+05:30'),
  });

  assert.equal(res.options.filter((o) => o.mode === 'bus').length, 0);
  assert.equal(res.excludedPastCount, 2);
  assert.ok(res.busUnavailableReason?.includes('IST'));
});

test('getNextMissedBusOption advances to next qualifying departure then returns null', () => {
  const routes: StructuredRouteRecord[] = [
    {
      id: 'r-multi',
      routeCode: 'T-MULTI',
      name: 'Multi Departure Route',
      fromStopId: 'demo-railway',
      toStopId: 'demo-gmc',
      intermediateStopIds: [],
      rideMinutes: 15,
      walkToStopMinutes: 4,
      walkToVenueMinutes: 4,
      fareRs: 10,
      accessible: true,
      low_floor: true,
      wellLitEvening: true,
      nightSafeService: false,
      departures: ['09:00', '09:20', '09:40'],
      isDemo: true,
    },
  ];

  const res = planMultimodalJourneys({
    origin: RAILWAY,
    destination: GHATI,
    dateStr: '2026-12-30',
    timingMode: 'arrive_by',
    targetTime: '10:30',
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    routes,
    nowDate: new Date('2026-12-29T10:00:00+05:30'),
  });

  const bus = res.options.find((o) => o.mode === 'bus')!;
  assert.ok(bus);
  // With 3 qualifying departures (09:00, 09:20, 09:40), recommended is 2nd-latest (09:20)
  assert.equal(bus.departureMin, 9 * 60 + 20);

  const next = getNextMissedBusOption(bus);
  assert.ok(next);
  assert.equal(next.departureMin, 9 * 60 + 40);

  const afterLast = getNextMissedBusOption(next);
  assert.equal(afterLast, null);
});

test('1-transfer hub route connects when no direct bus exists', () => {
  const routes: StructuredRouteRecord[] = [
    {
      id: 'r-leg1',
      routeCode: 'L1',
      name: 'Railway to Kranti',
      fromStopId: 'demo-railway',
      toStopId: 'demo-kranti',
      intermediateStopIds: [],
      rideMinutes: 12,
      walkToStopMinutes: 4,
      walkToVenueMinutes: 4,
      fareRs: 10,
      accessible: true,
      low_floor: true,
      wellLitEvening: true,
      nightSafeService: true,
      departures: ['08:30'],
      isDemo: true,
    },
    {
      id: 'r-leg2',
      routeCode: 'L2',
      name: 'Kranti to BAMU',
      fromStopId: 'demo-kranti',
      toStopId: 'demo-bamu',
      intermediateStopIds: [],
      rideMinutes: 18,
      walkToStopMinutes: 4,
      walkToVenueMinutes: 4,
      fareRs: 15,
      accessible: true,
      low_floor: null,
      wellLitEvening: true,
      nightSafeService: false,
      departures: ['08:50'],
      isDemo: true,
    },
  ];

  const res = planMultimodalJourneys({
    origin: RAILWAY,
    destination: BAMU,
    dateStr: '2026-12-30',
    timingMode: 'arrive_by',
    targetTime: '10:00',
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    routes,
    nowDate: new Date('2026-12-29T10:00:00+05:30'),
  });

  const xfer = res.options.find((o) => o.mode === 'bus');
  assert.ok(xfer);
  assert.equal(xfer.transfers, 1);
  assert.equal(xfer.fareRs, 25);
  assert.deepEqual(xfer.routeCodes, ['L1', 'L2']);
  // true combined with null => null (unverified)
  assert.equal(xfer.lowFloorStatus, null);
});

test('far-away location outside 3 km reports honest busUnavailableReason', () => {
  const farPlace: PlaceLocation = {
    id: 'far-out',
    name: 'Outskirts Test Point',
    area: 'Outskirts',
    category: 'address',
    lat: 19.99,
    lng: 75.55,
    source: 'nominatim',
  };

  const res = planMultimodalJourneys({
    origin: RAILWAY,
    destination: farPlace,
    dateStr: '2026-12-30',
    timingMode: 'leave_now',
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    nowDate: new Date('2026-12-29T10:00:00+05:30'),
  });

  assert.equal(res.options.filter((o) => o.mode === 'bus').length, 0);
  assert.ok(res.busUnavailableReason?.includes('3 km'));
});
