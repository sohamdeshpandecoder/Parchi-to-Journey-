import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_RIDE_PROVIDERS } from '../data/demoRideProviders';
import {
  calculateAgeFromDob,
  calculateRequestPriority,
  computeAverageRating,
  createDefaultVerificationState,
  createDemoRideRequest,
  evaluateRideProviders,
  generateDemoBookingId,
  MIN_RECOMMENDED_RATING,
  normalizeLegacyBooking,
  normalizeVerificationState,
  processDemoRideQueue,
  sortEvaluatedProviders,
} from './demoRide';
import type { DemoRideBooking, PassengerVerificationState } from '../types/journey';

function allVerifiedState(): PassengerVerificationState {
  const now = '2026-12-30T08:00:00.000Z';
  return {
    women: { status: 'VERIFIED', verifiedAt: now, method: 'simulated_demo', note: 'Demo verified' },
    disabled: { status: 'VERIFIED', verifiedAt: now, method: 'simulated_demo', note: 'Demo verified' },
    elderly: {
      status: 'VERIFIED',
      verifiedAt: now,
      method: 'simulated_demo',
      dob: '1960-01-01',
      calculatedAge: 66,
      note: 'Demo verified',
    },
  };
}

test('contains exactly 8 simulated cab drivers and 8 simulated auto drivers', () => {
  const cabs = DEMO_RIDE_PROVIDERS.filter((p) => p.mode === 'cab');
  const autos = DEMO_RIDE_PROVIDERS.filter((p) => p.mode === 'auto');
  assert.equal(cabs.length, 8);
  assert.equal(autos.length, 8);
  for (const p of DEMO_RIDE_PROVIDERS) {
    assert.equal(p.isSimulatedDemo, true);
    assert.ok(p.reviews.length >= 3);
    assert.ok(p.reviews.every((r) => r.isSimulated === true));
  }
});

test('computes average ratings from reviews and excludes providers below 3.5/5', () => {
  assert.equal(
    computeAverageRating([
      { id: '1', reviewerLabel: 'A', rating: 2, comment: '', dateLabel: '', isSimulated: true },
      { id: '2', reviewerLabel: 'B', rating: 3, comment: '', dateLabel: '', isSimulated: true },
      { id: '3', reviewerLabel: 'C', rating: 3, comment: '', dateLabel: '', isSimulated: true },
    ]),
    2.7
  );

  for (const mode of ['cab', 'auto'] as const) {
    const { recommended, excludedLowRated } = evaluateRideProviders(
      DEMO_RIDE_PROVIDERS,
      mode,
      'general',
      [],
      4.0
    );
    assert.equal(recommended.length, 6);
    assert.equal(excludedLowRated.length, 2);
    assert.ok(recommended.every((r) => r.averageRating >= MIN_RECOMMENDED_RATING));
    assert.ok(excludedLowRated.every((r) => r.averageRating < MIN_RECOMMENDED_RATING));
  }
});

test('sorts recommended providers by highest rating, cheapest fare, and fastest ETA', () => {
  const { recommended } = evaluateRideProviders(DEMO_RIDE_PROVIDERS, 'cab', 'general', [], 5.0);
  const byRating = sortEvaluatedProviders(recommended, 'rating');
  const byFare = sortEvaluatedProviders(recommended, 'fare');
  const byEta = sortEvaluatedProviders(recommended, 'eta');

  assert.ok(byRating[0].averageRating >= byRating[byRating.length - 1].averageRating);
  assert.ok(byFare[0].estimatedFareRs <= byFare[byFare.length - 1].estimatedFareRs);
  assert.ok(byEta[0].provider.etaMin <= byEta[byEta.length - 1].provider.etaMin);
});

test('calculates age accurately from DOB and enforces 60+ elderly verification threshold', () => {
  const ref = new Date(2026, 11, 30);
  assert.equal(calculateAgeFromDob('1960-01-01', ref), 66);
  assert.equal(calculateAgeFromDob('1966-12-30', ref), 60);
  assert.equal(calculateAgeFromDob('1966-12-31', ref), 59);
  assert.equal(calculateAgeFromDob('2000-06-15', ref), 26);

  // Impossible calendar dates and future DOBs must be rejected
  assert.equal(calculateAgeFromDob('1960-02-31', ref), null);
  assert.equal(calculateAgeFromDob('1965-04-31', ref), null);
  assert.equal(calculateAgeFromDob('1963-02-29', ref), null);
  assert.equal(calculateAgeFromDob('1964-02-29', ref), 62);
  assert.equal(calculateAgeFromDob('2030-01-01', ref), null);
  assert.equal(calculateAgeFromDob('2026-12-31', ref), null);

  // Tampered elderly VERIFIED with age 40 must be downgraded to REJECTED by normalizeVerificationState
  const tampered = normalizeVerificationState({
    elderly: { status: 'VERIFIED', method: 'simulated_demo', calculatedAge: 40 },
    women: { status: 'VERIFIED', method: 'none' }, // missing simulated_demo method -> downgraded to PENDING
    disabled: { status: 'VERIFIED', method: 'none' }, // missing simulated_demo method -> downgraded to PENDING
  });
  assert.equal(tampered.elderly.status, 'REJECTED');
  assert.equal(tampered.women.status, 'PENDING');
  assert.equal(tampered.disabled.status, 'PENDING');
});

test('unverified, pending, and rejected passengers automatically receive general NORMAL PRIORITY', () => {
  const unverified = createDefaultVerificationState();

  const uWoman = calculateRequestPriority('women', ['female_driver'], unverified);
  assert.equal(uWoman.effectiveCategory, 'general');
  assert.equal(uWoman.priorityTier, 4);
  assert.equal(uWoman.priorityLevel, 'NORMAL PRIORITY');

  const uElderly = calculateRequestPriority('elderly', ['boarding_assistance'], unverified);
  assert.equal(uElderly.effectiveCategory, 'general');
  assert.equal(uElderly.priorityTier, 4);
  assert.equal(uElderly.priorityLevel, 'NORMAL PRIORITY');

  // Even checking wheelchair_accessible MUST NOT bypass verification for priority tier
  const uDisabled = calculateRequestPriority('disabled', ['wheelchair_accessible'], unverified);
  assert.equal(uDisabled.effectiveCategory, 'general');
  assert.equal(uDisabled.priorityTier, 4);
  assert.equal(uDisabled.priorityLevel, 'NORMAL PRIORITY');

  const pendingState = createDefaultVerificationState();
  pendingState.disabled.status = 'PENDING';
  pendingState.elderly.status = 'PENDING';
  pendingState.women.status = 'PENDING';
  assert.equal(calculateRequestPriority('disabled', ['wheelchair_accessible'], pendingState).priorityLevel, 'NORMAL PRIORITY');
  assert.equal(calculateRequestPriority('elderly', ['boarding_assistance'], pendingState).priorityLevel, 'NORMAL PRIORITY');
  assert.equal(calculateRequestPriority('women', [], pendingState).priorityLevel, 'NORMAL PRIORITY');

  const rejectedState = createDefaultVerificationState();
  rejectedState.disabled.status = 'REJECTED';
  rejectedState.elderly.status = 'REJECTED';
  rejectedState.women.status = 'REJECTED';
  assert.equal(calculateRequestPriority('disabled', [], rejectedState).priorityLevel, 'NORMAL PRIORITY');
  assert.equal(calculateRequestPriority('elderly', [], rejectedState).priorityLevel, 'NORMAL PRIORITY');
  assert.equal(calculateRequestPriority('women', [], rejectedState).priorityLevel, 'NORMAL PRIORITY');
});

test('enforces verified priority order: disabled mobility > elderly assistance > women > general', () => {
  const verified = allVerifiedState();
  const pWheelchair = calculateRequestPriority('disabled', ['wheelchair_accessible'], verified);
  const pElderly = calculateRequestPriority('elderly', ['boarding_assistance', 'extra_boarding_time'], verified);
  const pWomen = calculateRequestPriority('women', ['female_driver'], verified);
  const pGeneral = calculateRequestPriority('general', [], verified);

  assert.equal(pWheelchair.priorityTier, 1);
  assert.equal(pWheelchair.priorityLevel, 'HIGH PRIORITY');
  assert.equal(pElderly.priorityTier, 2);
  assert.equal(pElderly.priorityLevel, 'HIGH PRIORITY');
  assert.equal(pWomen.priorityTier, 3);
  assert.equal(pWomen.priorityLevel, 'MEDIUM PRIORITY');
  assert.equal(pGeneral.priorityTier, 4);
  assert.equal(pGeneral.priorityLevel, 'NORMAL PRIORITY');

  assert.ok(pWheelchair.priorityScore > pElderly.priorityScore);
  assert.ok(pElderly.priorityScore > pWomen.priorityScore);
  assert.ok(pWomen.priorityScore > pGeneral.priorityScore);

  // Public reason labels must not expose sensitive gender or disability words
  for (const ev of [pWheelchair, pElderly, pWomen, pGeneral]) {
    assert.doesNotMatch(ev.priorityReasonPublic, /\b(women|woman|female|disabled|disability|gender)\b/i);
  }
});

test('prevents bypassing verification by tampering with booking priority fields inside queue processor', () => {
  const unverified = createDefaultVerificationState();
  const rawReq = createDemoRideRequest(
    {
      mode: 'cab',
      pickupName: 'A',
      dropName: 'B',
      distanceKm: 4,
      passengerCategory: 'disabled',
      assistancePreferences: ['wheelchair_accessible'],
      verification: unverified,
      nowMs: 1000,
    },
    []
  );
  // Attempt to tamper with stored priority fields directly
  const tampered: DemoRideBooking = {
    ...rawReq,
    effectiveCategory: 'disabled',
    verificationStatusAtBooking: 'VERIFIED',
    priorityTier: 1,
    priorityScore: 999,
    priorityLevel: 'HIGH PRIORITY',
  };

  const processed = processDemoRideQueue([tampered], DEMO_RIDE_PROVIDERS, unverified);
  assert.equal(processed[0].effectiveCategory, 'general');
  assert.equal(processed[0].priorityTier, 4);
  assert.equal(processed[0].priorityScore, 100);
  assert.equal(processed[0].priorityLevel, 'NORMAL PRIORITY');
  // Vehicle compatibility safety rule is still honoured even at NORMAL PRIORITY
  const assigned = DEMO_RIDE_PROVIDERS.find((p) => p.id === processed[0].providerId);
  assert.equal(assigned?.capabilities.wheelchair_accessible, true);
});

test('processes all 4 verified passenger requests in priority order regardless of arrival time', () => {
  const verified = allVerifiedState();
  let queue: DemoRideBooking[] = [];
  const rGeneral = createDemoRideRequest(
    { mode: 'cab', pickupName: 'A', dropName: 'B', distanceKm: 4, passengerCategory: 'general', assistancePreferences: [], verification: verified, nowMs: 1000 },
    queue
  );
  queue = processDemoRideQueue([...queue, rGeneral], DEMO_RIDE_PROVIDERS, verified);

  const rWoman = createDemoRideRequest(
    { mode: 'cab', pickupName: 'A', dropName: 'B', distanceKm: 4, passengerCategory: 'women', assistancePreferences: ['female_driver'], verification: verified, nowMs: 2000 },
    queue
  );
  queue = processDemoRideQueue([...queue, rWoman], DEMO_RIDE_PROVIDERS, verified);

  const rElderly = createDemoRideRequest(
    { mode: 'cab', pickupName: 'A', dropName: 'B', distanceKm: 4, passengerCategory: 'elderly', assistancePreferences: ['boarding_assistance'], verification: verified, nowMs: 3000 },
    queue
  );
  queue = processDemoRideQueue([...queue, rElderly], DEMO_RIDE_PROVIDERS, verified);

  const rWheelchair = createDemoRideRequest(
    { mode: 'cab', pickupName: 'A', dropName: 'B', distanceKm: 4, passengerCategory: 'disabled', assistancePreferences: ['wheelchair_accessible'], verification: verified, nowMs: 4000 },
    queue
  );
  queue = processDemoRideQueue([...queue, rWheelchair], DEMO_RIDE_PROVIDERS, verified);

  const active = queue.filter((b) => b.status !== 'CANCELLED');
  assert.equal(active[0].id, rWheelchair.id);
  assert.equal(active[1].id, rElderly.id);
  assert.equal(active[2].id, rWoman.id);
  assert.equal(active[3].id, rGeneral.id);

  const assignedWoman = DEMO_RIDE_PROVIDERS.find((p) => p.id === active[2].providerId);
  assert.equal(assignedWoman?.isFemaleDriver, true);

  const assignedWav = DEMO_RIDE_PROVIDERS.find((p) => p.id === active[0].providerId);
  assert.equal(assignedWav?.capabilities.wheelchair_accessible, true);

  for (const b of active) {
    if (b.providerId) {
      const p = DEMO_RIDE_PROVIDERS.find((x) => x.id === b.providerId)!;
      assert.ok(computeAverageRating(p.reviews) >= MIN_RECOMMENDED_RATING);
    }
  }
});

test('uses strict FIFO order for equal priority requests', () => {
  const unverified = createDefaultVerificationState();
  let queue: DemoRideBooking[] = [];
  const first = createDemoRideRequest(
    { mode: 'cab', pickupName: 'Stop 1', dropName: 'Hospital', distanceKm: 3, passengerCategory: 'general', assistancePreferences: [], verification: unverified, nowMs: 1000 },
    queue
  );
  queue = processDemoRideQueue([...queue, first], DEMO_RIDE_PROVIDERS, unverified);

  const second = createDemoRideRequest(
    { mode: 'cab', pickupName: 'Stop 2', dropName: 'Station', distanceKm: 3, passengerCategory: 'general', assistancePreferences: [], verification: unverified, nowMs: 2000 },
    queue
  );
  queue = processDemoRideQueue([...queue, second], DEMO_RIDE_PROVIDERS, unverified);

  const third = createDemoRideRequest(
    { mode: 'cab', pickupName: 'Stop 3', dropName: 'College', distanceKm: 3, passengerCategory: 'general', assistancePreferences: [], verification: unverified, nowMs: 3000 },
    queue
  );
  queue = processDemoRideQueue([...queue, third], DEMO_RIDE_PROVIDERS, unverified);

  const active = queue.filter((b) => b.status !== 'CANCELLED');
  assert.deepEqual(
    active.map((b) => b.id),
    [first.id, second.id, third.id]
  );
});

test('never assigns incompatible vehicles to wheelchair requests and auto-assigns on cancellation', () => {
  const verified = allVerifiedState();
  let queue: DemoRideBooking[] = [];
  const w1 = createDemoRideRequest(
    { mode: 'cab', pickupName: 'A', dropName: 'B', distanceKm: 4, passengerCategory: 'disabled', assistancePreferences: ['wheelchair_accessible'], verification: verified, nowMs: 1000 },
    queue
  );
  queue = processDemoRideQueue([...queue, w1], DEMO_RIDE_PROVIDERS, verified);

  const w2 = createDemoRideRequest(
    { mode: 'cab', pickupName: 'A', dropName: 'B', distanceKm: 4, passengerCategory: 'disabled', assistancePreferences: ['wheelchair_accessible'], verification: verified, nowMs: 2000 },
    queue
  );
  queue = processDemoRideQueue([...queue, w2], DEMO_RIDE_PROVIDERS, verified);

  const w3 = createDemoRideRequest(
    { mode: 'cab', pickupName: 'A', dropName: 'B', distanceKm: 4, passengerCategory: 'disabled', assistancePreferences: ['wheelchair_accessible'], verification: verified, nowMs: 3000 },
    queue
  );
  queue = processDemoRideQueue([...queue, w3], DEMO_RIDE_PROVIDERS, verified);

  const find = (id: string) => queue.find((b) => b.id === id)!;
  assert.equal(find(w1.id).status, 'DEMO ASSIGNED');
  assert.equal(find(w2.id).status, 'DEMO ASSIGNED');
  assert.equal(find(w3.id).status, 'WAITING FOR VEHICLE');
  assert.equal(find(w3.id).providerId, null);
  assert.match(find(w3.id).assignmentNote, /WAITING FOR SUITABLE VEHICLE/);

  const afterCancel = queue.map((b) =>
    b.id === w1.id ? { ...b, status: 'CANCELLED' as const, providerId: null } : b
  );
  queue = processDemoRideQueue(afterCancel, DEMO_RIDE_PROVIDERS, verified);

  assert.equal(find(w1.id).status, 'CANCELLED');
  assert.equal(find(w2.id).queuePosition, 1);
  assert.equal(find(w3.id).queuePosition, 2);
  assert.equal(find(w3.id).status, 'DEMO ASSIGNED');
  const assignedToW3 = DEMO_RIDE_PROVIDERS.find((p) => p.id === find(w3.id).providerId);
  assert.equal(assignedToW3?.capabilities.wheelchair_accessible, true);
});

test('normalizes persisted legacy localStorage booking entries cleanly against verification state', () => {
  const verified = allVerifiedState();
  const unverified = createDefaultVerificationState();
  const legacyRaw = {
    id: 'PTJ-DEMO-CAB-OLD1',
    mode: 'cab',
    status: 'DEMO REQUESTED',
    createdAt: '2026-12-30T08:00:00.000Z',
    pickupName: 'Railway Station',
    dropName: 'Ghati',
    passengerCategory: 'elderly',
    assistancePreferences: ['boarding_assistance'],
  };

  const restoredVerified = normalizeLegacyBooking(legacyRaw, 1, verified)!;
  assert.equal(restoredVerified.priorityTier, 2);

  const restoredUnverified = normalizeLegacyBooking(legacyRaw, 1, unverified)!;
  assert.equal(restoredUnverified.effectiveCategory, 'general');
  assert.equal(restoredUnverified.priorityTier, 4);
});

test('generates unique demo booking IDs with PTJ-DEMO prefix', () => {
  const id1 = generateDemoBookingId('cab');
  const id2 = generateDemoBookingId('auto');
  assert.match(id1, /^PTJ-DEMO-CAB-/);
  assert.match(id2, /^PTJ-DEMO-AUTO-/);
  assert.notEqual(id1, id2);
});
