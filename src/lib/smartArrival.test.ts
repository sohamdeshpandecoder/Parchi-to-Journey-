import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_STOPS, LOCAL_PLACES } from '../data/demoTransport.ts';
import type { AccessibilityPreferences, StructuredRouteRecord } from '../types/journey.ts';
import {
  computePunctualityStatus,
  formatCountdownLabel,
  planSmartArrival,
} from './smartArrival.ts';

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

const SAMPLE_ROUTES: StructuredRouteRecord[] = [
  {
    id: 'sa-r1',
    routeCode: 'C-101',
    name: 'Railway to Ghati Express',
    fromStopId: 'demo-railway',
    toStopId: 'demo-gmc',
    intermediateStopIds: [],
    rideMinutes: 18,
    walkToStopMinutes: 4,
    walkToVenueMinutes: 4,
    fareRs: 12,
    accessible: true,
    low_floor: true,
    wellLitEvening: true,
    nightSafeService: true,
    departures: ['09:00', '09:30', '10:00', '10:30'],
    isDemo: true,
  },
];

test('computePunctualityStatus covers ON_TIME, TIGHT, AT_RISK, WILL_BE_LATE, and INSUFFICIENT_DATA', () => {
  // Early arrival (25 min before 10:00 with 20 min buffer)
  assert.equal(computePunctualityStatus(575, 600, 20).status, 'ON_TIME');
  // Tight (12 min before 10:00, short of 20 min buffer)
  assert.equal(computePunctualityStatus(588, 600, 20).status, 'TIGHT');
  // Exactly on time (0 min buffer) => AT_RISK
  assert.equal(computePunctualityStatus(600, 600, 20).status, 'AT_RISK');
  // 3 min early => AT_RISK
  assert.equal(computePunctualityStatus(597, 600, 20).status, 'AT_RISK');
  // 5 min late => WILL_BE_LATE
  assert.equal(computePunctualityStatus(605, 600, 20).status, 'WILL_BE_LATE');
  // Missing / unreliable data => INSUFFICIENT_DATA
  assert.equal(computePunctualityStatus(null, 600, 20).status, 'INSUFFICIENT_DATA');
  assert.equal(computePunctualityStatus(575, 600, 20, { hasReliableData: false }).status, 'INSUFFICIENT_DATA');
});

test('planSmartArrival returns INSUFFICIENT_DATA when required fields are missing or invalid', () => {
  const missingDest = planSmartArrival({
    origin: RAILWAY,
    destination: null,
    requiredDateStr: '2026-12-30',
    requiredArrivalTimeStr: '10:30',
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
  });
  assert.equal(missingDest.overallStatus, 'INSUFFICIENT_DATA');
  assert.equal(missingDest.primary, null);

  const badTime = planSmartArrival({
    origin: RAILWAY,
    destination: GHATI,
    requiredDateStr: '2026-12-30',
    requiredArrivalTimeStr: '99:99',
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
  });
  assert.equal(badTime.overallStatus, 'INSUFFICIENT_DATA');
});

test('planSmartArrival computes complete stage timeline, backup, and honest live flags', () => {
  const plan = planSmartArrival({
    origin: RAILWAY,
    destination: GHATI,
    requiredDateStr: '2026-12-31',
    requiredArrivalTimeStr: '10:30',
    earlyBufferMin: 20,
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    routes: SAMPLE_ROUTES,
    stops: DEMO_STOPS,
    nowDate: new Date('2026-12-30T08:00:00+05:30'),
  });

  assert.equal(plan.liveTrafficConnected, false);
  assert.equal(plan.liveBusTrackingConnected, false);
  assert.equal(plan.requiredArrivalMin, 10 * 60 + 30);
  assert.equal(plan.targetArrivalMin, 10 * 60 + 10);
  assert.ok(plan.primary);
  assert.ok(plan.backup);
  assert.equal(plan.primary.status, 'ON_TIME');
  assert.ok(plan.primary.recommendedLeaveMin !== null);
  assert.ok(plan.primary.latestLeaveMin !== null);
  assert.ok(plan.primary.timeline.some((s) => s.kind === 'leave'));
  assert.ok(plan.primary.timeline.some((s) => s.kind === 'arrive'));
  assert.ok(plan.primary.timeline.some((s) => s.kind === 'buffer'));
});

test('live recalculation updates arrival when user manually changes departure time', () => {
  const earlyPlan = planSmartArrival({
    origin: RAILWAY,
    destination: GHATI,
    requiredDateStr: '2026-12-31',
    requiredArrivalTimeStr: '10:30',
    earlyBufferMin: 20,
    manualDepartureTimeStr: '09:00',
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    rankingMode: 'cheapest',
    routes: SAMPLE_ROUTES,
    stops: DEMO_STOPS,
    nowDate: new Date('2026-12-30T08:00:00+05:30'),
  });

  const latePlan = planSmartArrival({
    origin: RAILWAY,
    destination: GHATI,
    requiredDateStr: '2026-12-31',
    requiredArrivalTimeStr: '10:30',
    earlyBufferMin: 20,
    manualDepartureTimeStr: '10:25',
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    rankingMode: 'fastest',
    routes: SAMPLE_ROUTES,
    stops: DEMO_STOPS,
    nowDate: new Date('2026-12-30T08:00:00+05:30'),
  });

  assert.equal(earlyPlan.primary?.status, 'ON_TIME');
  assert.equal(latePlan.primary?.status, 'WILL_BE_LATE');
  assert.ok((latePlan.primary?.bufferRemainingMin ?? 0) < 0);
});

test('missed bus advances bus departure and recalculates punctuality', () => {
  const initial = planSmartArrival({
    origin: RAILWAY,
    destination: GHATI,
    requiredDateStr: '2026-12-31',
    requiredArrivalTimeStr: '10:00',
    earlyBufferMin: 20,
    preferences: DEFAULT_PREFS,
    tripPreset: 'budget',
    routes: SAMPLE_ROUTES,
    stops: DEMO_STOPS,
    nowDate: new Date('2026-12-30T08:00:00+05:30'),
  });
  const initBus = initial.alternatives.find((a) => a.option.mode === 'bus')!;
  assert.ok(initBus);

  const missed = planSmartArrival({
    origin: RAILWAY,
    destination: GHATI,
    requiredDateStr: '2026-12-31',
    requiredArrivalTimeStr: '10:00',
    earlyBufferMin: 20,
    missedBusCountByRoute: { 'C-101': 1 },
    preferences: DEFAULT_PREFS,
    tripPreset: 'budget',
    routes: SAMPLE_ROUTES,
    stops: DEMO_STOPS,
    nowDate: new Date('2026-12-30T08:00:00+05:30'),
  });
  const nextBus = missed.alternatives.find((a) => a.option.mode === 'bus')!;
  assert.ok(nextBus);
  assert.ok(nextBus.scheduledDepartureMin! > initBus.scheduledDepartureMin!);
});

test('marking a route unavailable removes it and selects the next best alternative', () => {
  const plan = planSmartArrival({
    origin: RAILWAY,
    destination: GHATI,
    requiredDateStr: '2026-12-31',
    requiredArrivalTimeStr: '10:30',
    earlyBufferMin: 20,
    unavailableRouteIds: ['C-101'],
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    routes: SAMPLE_ROUTES,
    stops: DEMO_STOPS,
    nowDate: new Date('2026-12-30T08:00:00+05:30'),
  });

  assert.equal(
    plan.alternatives.some((a) => a.option.routeCodes.includes('C-101')),
    false
  );
  assert.ok(plan.primary);
});

test('already-passed departures for today in IST are excluded and leaveNowAlert triggers properly', () => {
  const plan = planSmartArrival({
    origin: RAILWAY,
    destination: GHATI,
    requiredDateStr: '2026-12-30',
    requiredArrivalTimeStr: '11:00',
    earlyBufferMin: 20,
    preferences: DEFAULT_PREFS,
    tripPreset: 'standard',
    routes: SAMPLE_ROUTES,
    stops: DEMO_STOPS,
    // 10:20 IST => 09:00, 09:30, 10:00 all passed!
    nowDate: new Date('2026-12-30T10:20:00+05:30'),
  });

  assert.equal(plan.excludedPastCount, 3);
  assert.equal(plan.leaveNowAlert, true);
  assert.equal(formatCountdownLabel(0), 'Leave now');
  assert.equal(formatCountdownLabel(12), 'Leave in 12 min');
  assert.equal(formatCountdownLabel(-8), 'Leave time passed 8m ago');
});
