import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getIndiaNow, isValidIsoDate, parseTimeToMinutes, planJourney } from './planner.ts';
import type {
  AccessibilityPreferences,
  DemoBusStop,
  SlipDetails,
  StructuredRouteRecord,
} from '../types/journey.ts';

const TEST_STOPS: DemoBusStop[] = [
  {
    id: 'stop-a',
    name: 'Stop A (DEMO)',
    marathiName: 'थांबा अ (डेमो)',
    area: 'Area A',
    landmark: 'Gate A',
    marathiLandmark: 'गेट अ',
    lat: 19.8602,
    lng: 75.3114,
    stepFreeAccess: true,
    hasShelter: true,
    wellLitEvening: true,
    walkToStopMinutes: 6,
    walkToVenueMinutes: 5,
    walkMinutesToVenueArea: 5,
    isDemo: true,
  },
  {
    id: 'stop-b',
    name: 'Stop B (DEMO)',
    marathiName: 'थांबा ब (डेमो)',
    area: 'Area B',
    landmark: 'Gate B',
    marathiLandmark: 'गेट ब',
    lat: 19.8886,
    lng: 75.3177,
    stepFreeAccess: true,
    hasShelter: true,
    wellLitEvening: true,
    walkToStopMinutes: 5,
    walkToVenueMinutes: 4,
    walkMinutesToVenueArea: 4,
    isDemo: true,
  },
];

const TEST_ROUTES: StructuredRouteRecord[] = [
  {
    id: 'r-accessible-shortwalk',
    routeCode: 'DEMO-A1',
    name: 'Accessible Short-Walk (DEMO)',
    fromStopId: 'stop-a',
    toStopId: 'stop-b',
    intermediateStopIds: [],
    rideMinutes: 20,
    walkToStopMinutes: 5,
    walkToVenueMinutes: 4,
    fareRs: 15,
    accessible: true,
    low_floor: true,
    wellLitEvening: true,
    nightSafeService: true,
    // Reporting 10:00 -> target arrival 09:40 (580 min)
    // Ride + walkToVenue = 24 min -> latest qualifying departure <= 09:16
    // Qualifying here: 08:00, 08:30, 09:00, 09:15 (09:20 arrives 09:44 > 09:40!)
    departures: ['08:00', '08:30', '09:00', '09:15', '09:20'],
    isDemo: true,
  },
  {
    id: 'r-standard-longwalk',
    routeCode: 'DEMO-B1',
    name: 'Standard Longer-Walk (DEMO)',
    fromStopId: 'stop-a',
    toStopId: 'stop-b',
    intermediateStopIds: [],
    rideMinutes: 15,
    walkToStopMinutes: 12,
    walkToVenueMinutes: 10,
    fareRs: 10,
    accessible: false,
    low_floor: false,
    wellLitEvening: false,
    nightSafeService: false,
    // Ride + walkToVenue = 25 min -> 09:15 arrives 09:40 (exact match!), 09:10 arrives 09:35
    departures: ['08:45', '09:10', '09:15'],
    isDemo: true,
  },
  {
    id: 'r-return',
    routeCode: 'DEMO-RET',
    name: 'Return Accessible (DEMO)',
    fromStopId: 'stop-b',
    toStopId: 'stop-a',
    intermediateStopIds: [],
    rideMinutes: 20,
    walkToStopMinutes: 4,
    walkToVenueMinutes: 5,
    fareRs: 15,
    accessible: true,
    low_floor: true,
    wellLitEvening: true,
    nightSafeService: true,
    departures: ['11:00', '12:15', '13:00', '14:00'],
    isDemo: true,
  },
];

const BASE_PREFS: AccessibilityPreferences = {
  wheelchairStepFree: false,
  lowFloorPreferred: false,
  elderlyPace: false,
  lessWalking: false,
  minimizeTransfers: true,
  prioritySeating: false,
  wellLitStopsOnly: false,
};

function makeSlip(overrides?: Partial<SlipDetails>): SlipDetails {
  return {
    documentType: 'hospital_appointment',
    venue: 'Test Venue (DEMO)',
    address: 'Chhatrapati Sambhajinagar',
    date: '2027-01-15', // future date by default so IST "today" filter does not interfere unless tested
    reportingTime: '10:00',
    departmentOrExam: '',
    specialInstructions: '',
    confidenceNote: '',
    source: 'manual',
    ...overrides,
  };
}

describe('Deterministic Journey Planner (routes.json rules)', () => {
  it('computes target arrival, arrival, leave-home, main (2nd-latest), and backup (latest)', () => {
    const plan = planJourney(
      makeSlip({ reportingTime: '10:00' }),
      'stop-a',
      { ...BASE_PREFS, wheelchairStepFree: true },
      {
        manualDestinationStopId: 'stop-b',
        routes: TEST_ROUTES,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.status, 'two_or_more');
    assert.equal(plan.targetArrivalMin, parseTimeToMinutes('09:40')); // 10:00 - 20 min
    assert.ok(plan.mainOption);
    assert.ok(plan.backupOption);

    // Qualifying departures for DEMO-A1: 08:00, 08:30, 09:00, 09:15 (09:20 excluded!)
    // Backup = latest qualifying (09:15)
    assert.equal(plan.backupOption.departureMin, parseTimeToMinutes('09:15'));
    assert.equal(plan.backupOption.busArrivalMin, parseTimeToMinutes('09:35')); // +20 ride
    assert.equal(plan.backupOption.venueArrivalMin, parseTimeToMinutes('09:39')); // +20 ride +4 walk
    assert.equal(plan.backupOption.leaveHomeMin, parseTimeToMinutes('09:05')); // 09:15 -5 walk -5 buffer

    // Main = second-latest qualifying (09:00)
    assert.equal(plan.mainOption.departureMin, parseTimeToMinutes('09:00'));
    assert.equal(plan.mainOption.busArrivalMin, parseTimeToMinutes('09:20')); // +20 ride
    assert.equal(plan.mainOption.venueArrivalMin, parseTimeToMinutes('09:24')); // +20 ride +4 walk
    assert.equal(plan.mainOption.leaveHomeMin, parseTimeToMinutes('08:50')); // 09:00 -5 walk -5 buffer
    assert.equal(plan.mainOption.totalFareRs, 15);
  });

  it('excludes past departures for today using India timezone (Asia/Kolkata)', () => {
    // 2027-01-15 03:35 UTC === 2027-01-15 09:05 IST (+05:30)
    const nowUtc = new Date('2027-01-15T03:35:00Z');
    const ist = getIndiaNow(nowUtc);
    assert.equal(ist.dateStr, '2027-01-15');
    assert.equal(ist.minutesFromMidnight, parseTimeToMinutes('09:05'));

    // With IST = 09:05, DEMO-A1 departures 08:00, 08:30, 09:00 are PAST.
    // Only 09:15 remains qualifying before target 09:40!
    const plan = planJourney(
      makeSlip({ date: '2027-01-15', reportingTime: '10:00' }),
      'stop-a',
      { ...BASE_PREFS, wheelchairStepFree: true },
      {
        manualDestinationStopId: 'stop-b',
        nowDate: nowUtc,
        routes: TEST_ROUTES,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.status, 'single_qualifying');
    assert.equal(plan.excludedPastCount, 3);
    assert.equal(plan.qualifyingCount, 1);
    assert.equal(plan.mainOption?.departureMin, parseTimeToMinutes('09:15'));
    assert.equal(plan.backupOption, null);
  });

  it('keeps early departures when trip date is in the future (even if IST is late)', () => {
    // 2027-01-15 17:00 UTC === 2027-01-15 22:30 IST
    const lateUtc = new Date('2027-01-15T17:00:00Z');
    const plan = planJourney(
      makeSlip({ date: '2027-01-16', reportingTime: '10:00' }),
      'stop-a',
      { ...BASE_PREFS, wheelchairStepFree: true },
      {
        manualDestinationStopId: 'stop-b',
        nowDate: lateUtc,
        routes: TEST_ROUTES,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.excludedPastCount, 0);
    assert.equal(plan.status, 'two_or_more');
    assert.equal(plan.mainOption?.departureMin, parseTimeToMinutes('09:00'));
    assert.equal(plan.backupOption?.departureMin, parseTimeToMinutes('09:15'));
  });

  it('returns none_qualifying when all today departures have passed in IST', () => {
    // 2027-01-15 03:50 UTC === 2027-01-15 09:20 IST
    const nowUtc = new Date('2027-01-15T03:50:00Z');
    const plan = planJourney(
      makeSlip({ date: '2027-01-15', reportingTime: '10:00' }),
      'stop-a',
      { ...BASE_PREFS, wheelchairStepFree: true },
      {
        manualDestinationStopId: 'stop-b',
        nowDate: nowUtc,
        routes: TEST_ROUTES,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.status, 'none_qualifying');
    assert.equal(plan.mainOption, null);
    assert.equal(plan.backupOption, null);
    assert.ok(plan.emptyReason?.includes('India Standard Time'));
  });

  it('returns none_qualifying when reporting time is too early for any route', () => {
    const plan = planJourney(
      makeSlip({ reportingTime: '06:00' }),
      'stop-a',
      BASE_PREFS,
      {
        manualDestinationStopId: 'stop-b',
        routes: TEST_ROUTES,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.status, 'none_qualifying');
    assert.equal(plan.mainOption, null);
    assert.equal(plan.backupOption, null);
  });

  it('excludes low_floor: false routes when wheelchairStepFree (cannot climb steps) is enabled', () => {
    const onlyNotLowFloor = TEST_ROUTES.filter((r) => r.id === 'r-standard-longwalk');
    const plan = planJourney(
      makeSlip({ reportingTime: '10:00' }),
      'stop-a',
      { ...BASE_PREFS, wheelchairStepFree: true },
      {
        manualDestinationStopId: 'stop-b',
        routes: onlyNotLowFloor,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.status, 'none_qualifying');
    assert.ok(plan.emptyReason?.toLowerCase().includes('not low-floor'));
  });

  it('keeps low_floor: null routes when cannot climb steps is enabled and labels them Accessibility not verified', () => {
    const unverifiedRoute: StructuredRouteRecord[] = [
      {
        id: 'r-null-lowfloor',
        routeCode: 'DEMO-U1',
        name: 'Unverified Route (DEMO)',
        fromStopId: 'stop-a',
        toStopId: 'stop-b',
        intermediateStopIds: [],
        rideMinutes: 20,
        walkToStopMinutes: 5,
        walkToVenueMinutes: 4,
        fareRs: 12,
        accessible: false,
        low_floor: null,
        wellLitEvening: true,
        nightSafeService: true,
        departures: ['08:30', '09:00'],
        isDemo: true,
      },
    ];
    const plan = planJourney(
      makeSlip({ reportingTime: '10:00' }),
      'stop-a',
      { ...BASE_PREFS, wheelchairStepFree: true },
      {
        manualDestinationStopId: 'stop-b',
        routes: unverifiedRoute,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.status, 'two_or_more');
    assert.equal(plan.mainOption?.lowFloorStatus, null);
    assert.equal(plan.mainOption?.accessibilityLabel, 'Accessibility not verified');
    assert.equal(plan.mainOption?.accessibilityMatchesAll, false);
    assert.ok(
      plan.mainOption?.accessibilityNotes.some((n) => n.includes('Accessibility not verified'))
    );
    assert.equal(plan.conductorCard?.accessibilityStatusText, 'Accessibility not verified');
  });

  it('selects shorter total walk route when lessWalking preference is enabled', () => {
    // DEMO-A1 total walk = 9 min (5+4); DEMO-B1 total walk = 22 min (12+10)
    const plan = planJourney(
      makeSlip({ reportingTime: '10:00' }),
      'stop-a',
      { ...BASE_PREFS, lessWalking: true },
      {
        manualDestinationStopId: 'stop-b',
        routes: TEST_ROUTES,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.mainOption?.legs[0].routeCode, 'DEMO-A1');
    assert.equal(plan.backupOption?.legs[0].routeCode, 'DEMO-A1');
  });

  it('computes deterministic return buses from reverse routes.json entries', () => {
    const plan = planJourney(
      makeSlip({ reportingTime: '10:00' }),
      'stop-a',
      BASE_PREFS,
      {
        manualDestinationStopId: 'stop-b',
        durationHours: 2, // estimatedEnd = 12:00; +4m walk = ready at 12:04
        routes: TEST_ROUTES,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.returnMain?.departureMin, parseTimeToMinutes('12:15'));
    assert.equal(plan.returnBackup?.departureMin, parseTimeToMinutes('13:00'));
  });

  it('handles identical start and destination stops cleanly', () => {
    const plan = planJourney(
      makeSlip({ reportingTime: '10:00' }),
      'stop-a',
      BASE_PREFS,
      {
        manualDestinationStopId: 'stop-a',
        routes: TEST_ROUTES,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.status, 'none_qualifying');
    assert.ok(plan.emptyReason?.includes('same'));
  });

  it('generates the exact Marathi conductor card message and English translation', () => {
    const plan = planJourney(
      makeSlip({ reportingTime: '10:00' }),
      'stop-a',
      BASE_PREFS,
      {
        manualDestinationStopId: 'stop-b',
        routes: TEST_ROUTES,
        stops: TEST_STOPS,
      }
    );

    assert.equal(
      plan.conductorCard?.headlineMarathi,
      'कृपया मला थांबा ब येथे उतरायचे आहे. थांबा आल्यावर सांगा. धन्यवाद.'
    );
    assert.equal(
      plan.conductorCard?.englishTranslation,
      'Please, I need to get off at Stop B. Please tell me when the stop arrives. Thank you.'
    );
  });

  it('auto-activates Night Travel Mode when a leg falls between 19:00 and 06:00 and sets lastReturnBus', () => {
    const nightRoutes: StructuredRouteRecord[] = [
      {
        id: 'r-night-fwd',
        routeCode: 'DEMO-N1',
        name: 'Evening Outbound (DEMO)',
        fromStopId: 'stop-a',
        toStopId: 'stop-b',
        intermediateStopIds: [],
        rideMinutes: 25,
        walkToStopMinutes: 5,
        walkToVenueMinutes: 4,
        fareRs: 15,
        accessible: true,
        low_floor: true,
        wellLitEvening: true,
        nightSafeService: true,
        departures: ['18:45', '19:10'],
        isDemo: true,
      },
      {
        id: 'r-night-ret',
        routeCode: 'DEMO-NR',
        name: 'Late Return (DEMO)',
        fromStopId: 'stop-b',
        toStopId: 'stop-a',
        intermediateStopIds: [],
        rideMinutes: 25,
        walkToStopMinutes: 4,
        walkToVenueMinutes: 5,
        fareRs: 15,
        accessible: true,
        low_floor: true,
        wellLitEvening: true,
        nightSafeService: true,
        departures: ['21:00', '22:15'],
        isDemo: true,
      },
    ];

    const plan = planJourney(
      makeSlip({ reportingTime: '20:00' }),
      'stop-a',
      BASE_PREFS,
      {
        manualDestinationStopId: 'stop-b',
        durationHours: 1,
        routes: nightRoutes,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.nightAdvisory.autoActivate, true);
    assert.equal(plan.lastReturnBus?.departureMin, parseTimeToMinutes('22:15'));
    assert.ok(plan.whatsappMessage.includes('Selected Bus (Main Bus): DEMO-N1'));
    assert.ok(plan.whatsappMessage.includes('Boarding Stop: Stop A (DEMO)'));
    assert.ok(plan.whatsappMessage.includes('Expected Arrival Time:'));
    assert.ok(plan.whatsappMessage.includes('Emergency: 112'));
    assert.ok(plan.whatsappMessage.includes('Women Helpline: 181'));
  });

  it('keeps lastReturnBus null and warns in WhatsApp message when no return bus exists', () => {
    const noReturnRoutes: StructuredRouteRecord[] = TEST_ROUTES.filter(
      (r) => r.id !== 'r-return'
    );
    const plan = planJourney(
      makeSlip({ reportingTime: '10:00' }),
      'stop-a',
      BASE_PREFS,
      {
        manualDestinationStopId: 'stop-b',
        durationHours: 2,
        routes: noReturnRoutes,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.nightAdvisory.autoActivate, false);
    assert.equal(plan.lastReturnBus, null);
    assert.ok(plan.whatsappMessage.includes('None listed in DEMO data'));
  });

  it('reports honestly when night-mode walking times are equal across routes', () => {
    const singleNightRoute: StructuredRouteRecord[] = [
      {
        id: 'r-early',
        routeCode: 'DEMO-E1',
        name: 'Early Morning Bus (DEMO)',
        fromStopId: 'stop-a',
        toStopId: 'stop-b',
        intermediateStopIds: [],
        rideMinutes: 20,
        walkToStopMinutes: 6,
        walkToVenueMinutes: 4,
        fareRs: 12,
        accessible: true,
        low_floor: true,
        wellLitEvening: true,
        nightSafeService: true,
        departures: ['05:30', '05:50'],
        isDemo: true,
      },
    ];

    const plan = planJourney(
      makeSlip({ reportingTime: '06:45' }),
      'stop-a',
      BASE_PREFS,
      {
        manualDestinationStopId: 'stop-b',
        routes: singleNightRoute,
        stops: TEST_STOPS,
      }
    );

    assert.equal(plan.nightAdvisory.autoActivate, true);
    assert.ok(plan.nightAdvisory.optimizationNote.includes('same walking time'));
  });

  it('validates real calendar dates with isValidIsoDate', () => {
    assert.equal(isValidIsoDate('2026-12-30'), true);
    assert.equal(isValidIsoDate('2024-02-29'), true);
    assert.equal(isValidIsoDate('2026-02-29'), false);
    assert.equal(isValidIsoDate('2026-02-31'), false);
    assert.equal(isValidIsoDate('2026-04-31'), false);
    assert.equal(isValidIsoDate('2026-13-01'), false);
    assert.equal(isValidIsoDate('2026-00-10'), false);
    assert.equal(isValidIsoDate('30-12-2026'), false);
    assert.equal(isValidIsoDate(''), false);
  });
});
