import type {
  AssistancePreference,
  CategoryVerificationRecord,
  DemoPriorityLevel,
  DemoRideBooking,
  DemoRideMode,
  DemoRideProvider,
  PassengerCategory,
  PassengerVerificationState,
  SimulatedDriverReview,
  VerificationStatus,
} from '../types/journey';

export const MIN_RECOMMENDED_RATING = 3.5;
export const ELDERLY_DEMO_MIN_AGE = 60;

export type DemoRideSortBy = 'rating' | 'fare' | 'eta';

export interface EvaluatedRideProvider {
  provider: DemoRideProvider;
  averageRating: number;
  reviewCount: number;
  estimatedFareRs: number;
  isLowRated: boolean;
  isCompatible: boolean;
  matchedFacilities: AssistancePreference[];
  unmetFacilities: AssistancePreference[];
  matchesFemalePref: boolean;
  priorityScore: number;
}

export interface PriorityEvaluation {
  effectiveCategory: PassengerCategory;
  verificationStatusUsed: VerificationStatus;
  priorityTier: 1 | 2 | 3 | 4;
  priorityScore: number;
  priorityLevel: DemoPriorityLevel;
  priorityReasonPublic: string; // privacy-safe: never exposes gender or disability terms
  explanationPrivate: string; // shown only inside the passenger's own verification/form panel
}

function emptyVerificationRecord(): CategoryVerificationRecord {
  return {
    status: 'NOT VERIFIED',
    verifiedAt: null,
    method: 'none',
    documentName: null,
    dob: null,
    calculatedAge: null,
    note: 'Not verified yet — treated as General Passenger.',
  };
}

export function createDefaultVerificationState(): PassengerVerificationState {
  return {
    women: emptyVerificationRecord(),
    disabled: emptyVerificationRecord(),
    elderly: emptyVerificationRecord(),
  };
}

export function normalizeVerificationState(raw: unknown): PassengerVerificationState {
  const base = createDefaultVerificationState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<Record<'women' | 'disabled' | 'elderly', Partial<CategoryVerificationRecord>>>;

  for (const key of ['women', 'disabled', 'elderly'] as const) {
    const rec = obj[key];
    if (!rec || typeof rec !== 'object') continue;
    const status: VerificationStatus =
      rec.status === 'PENDING' || rec.status === 'VERIFIED' || rec.status === 'REJECTED'
        ? rec.status
        : 'NOT VERIFIED';
    const method: CategoryVerificationRecord['method'] =
      rec.method === 'simulated_demo' || rec.method === 'document_pending' ? rec.method : 'none';

    // Anti-bypass guard: elderly VERIFIED requires calculatedAge >= ELDERLY_DEMO_MIN_AGE
    let safeStatus: VerificationStatus = status;
    const safeAge =
      typeof rec.calculatedAge === 'number' && Number.isFinite(rec.calculatedAge)
        ? Math.floor(rec.calculatedAge)
        : null;
    if (key === 'elderly' && safeStatus === 'VERIFIED' && (safeAge === null || safeAge < ELDERLY_DEMO_MIN_AGE)) {
      safeStatus = 'REJECTED';
    }
    // Any VERIFIED record must explicitly carry simulated_demo method (no fake government verification)
    if (safeStatus === 'VERIFIED' && method !== 'simulated_demo') {
      safeStatus = 'PENDING';
    }

    base[key] = {
      status: safeStatus,
      verifiedAt: typeof rec.verifiedAt === 'string' ? rec.verifiedAt : null,
      method,
      documentName: typeof rec.documentName === 'string' ? rec.documentName : null,
      dob: typeof rec.dob === 'string' ? rec.dob : null,
      calculatedAge: safeAge,
      note: typeof rec.note === 'string' ? rec.note : base[key].note,
    };
  }
  return base;
}

export function calculateAgeFromDob(dobStr: string, referenceDate: Date = new Date()): number | null {
  const match = dobStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const dobDate = new Date(0);
  dobDate.setFullYear(year, month - 1, day);
  dobDate.setHours(0, 0, 0, 0);
  if (
    dobDate.getFullYear() !== year ||
    dobDate.getMonth() !== month - 1 ||
    dobDate.getDate() !== day
  ) {
    return null;
  }

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  const refDay = referenceDate.getDate();
  const refMidnight = new Date(0);
  refMidnight.setFullYear(refYear, refMonth - 1, refDay);
  refMidnight.setHours(0, 0, 0, 0);

  if (dobDate.getTime() > refMidnight.getTime()) return null;

  let age = refYear - year;
  if (refMonth < month || (refMonth === month && refDay < day)) {
    age -= 1;
  }
  if (age < 0 || age > 130) return null;
  return age;
}

/**
 * Classifies a passenger strictly based on VERIFIED status.
 * Pending, Rejected, or Not Verified categories ALWAYS fall back to 'general'.
 */
export function classifyVerifiedPassenger(
  requestedCategory: PassengerCategory,
  verification?: PassengerVerificationState | null
): {
  effectiveCategory: PassengerCategory;
  verificationStatusUsed: VerificationStatus;
} {
  const v = verification ?? createDefaultVerificationState();
  if (requestedCategory === 'general') {
    return { effectiveCategory: 'general', verificationStatusUsed: 'NOT VERIFIED' };
  }
  const rec = v[requestedCategory];
  if (!rec || rec.status !== 'VERIFIED') {
    return {
      effectiveCategory: 'general',
      verificationStatusUsed: rec?.status ?? 'NOT VERIFIED',
    };
  }
  // Extra guard for elderly age threshold
  if (
    requestedCategory === 'elderly' &&
    (typeof rec.calculatedAge !== 'number' || rec.calculatedAge < ELDERLY_DEMO_MIN_AGE)
  ) {
    return {
      effectiveCategory: 'general',
      verificationStatusUsed: 'REJECTED',
    };
  }
  return {
    effectiveCategory: requestedCategory,
    verificationStatusUsed: 'VERIFIED',
  };
}

export function computeAverageRating(reviews: SimulatedDriverReview[]): number {
  if (reviews.length === 0) return 0;
  const total = reviews.reduce((sum, r) => sum + r.rating, 0);
  return Math.round((total / reviews.length) * 10) / 10;
}

export function estimateProviderFare(provider: DemoRideProvider, distanceKm: number): number {
  const safeKm = Math.max(0.8, Number.isFinite(distanceKm) ? distanceKm : 3.5);
  return Math.round(provider.baseFareRs + safeKm * provider.perKmFareRs);
}

/**
 * Privacy-safe public tags for assistance needs shown in the scheduling queue.
 * Never exposes passenger gender or disability identity publicly.
 */
export function getPublicAssistanceLabel(id: AssistancePreference): string {
  switch (id) {
    case 'wheelchair_accessible':
      return 'Ramp / wheelchair vehicle';
    case 'female_driver':
      return 'Driver preference requested';
    case 'less_walking':
      return 'Doorstep pickup';
    case 'boarding_assistance':
      return 'Boarding support';
    case 'extra_boarding_time':
      return 'Extra boarding time';
    case 'luggage_assistance':
      return 'Luggage help';
  }
}

/**
 * Real priority scoring strictly gated by Passenger Verification status:
 * 1. VERIFIED disability/accessibility assistance (Tier 1, 400+) -> HIGH PRIORITY
 * 2. VERIFIED elderly passenger (Tier 2, 300+ with boarding/mobility assistance, 280 without)
 * 3. VERIFIED women passenger (Tier 3, 200+) -> MEDIUM PRIORITY
 * 4. Unverified / Pending / Rejected / General passenger (Tier 4, 100) -> NORMAL PRIORITY
 *
 * A user NEVER receives special priority merely by selecting a category or checking a box.
 */
export function calculateRequestPriority(
  requestedCategory: PassengerCategory,
  assistance: AssistancePreference[],
  verification?: PassengerVerificationState | null
): PriorityEvaluation {
  const { effectiveCategory, verificationStatusUsed } = classifyVerifiedPassenger(
    requestedCategory,
    verification
  );

  const hasWheelchair = assistance.includes('wheelchair_accessible');
  const hasMobilityOrBoarding = assistance.some((a) =>
    ['wheelchair_accessible', 'boarding_assistance', 'extra_boarding_time', 'less_walking'].includes(a)
  );
  const mobilityBonus =
    (hasWheelchair ? 15 : 0) +
    (assistance.includes('boarding_assistance') ? 8 : 0) +
    (assistance.includes('extra_boarding_time') ? 6 : 0) +
    (assistance.includes('less_walking') ? 4 : 0);

  // Tier 1: VERIFIED disability / accessibility priority
  if (effectiveCategory === 'disabled') {
    const score = hasMobilityOrBoarding ? 400 + mobilityBonus : 390;
    return {
      effectiveCategory,
      verificationStatusUsed,
      priorityTier: 1,
      priorityScore: score,
      priorityLevel: 'HIGH PRIORITY',
      priorityReasonPublic: hasWheelchair
        ? 'Verified priority — accessibility vehicle'
        : hasMobilityOrBoarding
          ? 'Verified priority — mobility assistance'
          : 'Verified priority assistance',
      explanationPrivate:
        'SIMULATED DEMO VERIFICATION confirmed: disability/accessibility priority applied (highest tier).',
    };
  }

  // Tier 2: VERIFIED elderly priority
  if (effectiveCategory === 'elderly') {
    if (hasMobilityOrBoarding) {
      return {
        effectiveCategory,
        verificationStatusUsed,
        priorityTier: 2,
        priorityScore: 300 + mobilityBonus,
        priorityLevel: 'HIGH PRIORITY',
        priorityReasonPublic: 'Verified priority — boarding & extra time',
        explanationPrivate:
          'SIMULATED DEMO VERIFICATION confirmed (age 60+): elderly boarding/mobility priority applied.',
      };
    }
    return {
      effectiveCategory,
      verificationStatusUsed,
      priorityTier: 2,
      priorityScore: 280,
      priorityLevel: 'MEDIUM PRIORITY',
      priorityReasonPublic: 'Verified priority — assisted pickup',
      explanationPrivate:
        'SIMULATED DEMO VERIFICATION confirmed (age 60+): elderly priority applied.',
    };
  }

  // Tier 3: VERIFIED women safety priority (kept privacy-safe in public queue)
  if (effectiveCategory === 'women') {
    return {
      effectiveCategory,
      verificationStatusUsed,
      priorityTier: 3,
      priorityScore: 200 + (assistance.includes('female_driver') ? 10 : 0),
      priorityLevel: 'MEDIUM PRIORITY',
      priorityReasonPublic: assistance.includes('female_driver')
        ? 'Verified priority — driver preference'
        : 'Verified priority — safety routing',
      explanationPrivate:
        'SIMULATED DEMO VERIFICATION confirmed: women safety priority applied (gender kept private in queue).',
    };
  }

  // Tier 4: General passenger (including NOT VERIFIED / PENDING / REJECTED special categories)
  const fallbackReason =
    requestedCategory !== 'general'
      ? `Selected category is ${verificationStatusUsed} — automatically classified as General Passenger (NORMAL PRIORITY).`
      : 'Classified as General Passenger — standard FIFO priority.';

  return {
    effectiveCategory: 'general',
    verificationStatusUsed,
    priorityTier: 4,
    priorityScore: 100,
    priorityLevel: 'NORMAL PRIORITY',
    priorityReasonPublic: 'Standard priority request',
    explanationPrivate: fallbackReason,
  };
}

export function evaluateRideProviders(
  providers: DemoRideProvider[],
  mode: DemoRideMode,
  passengerCategory: PassengerCategory,
  assistance: AssistancePreference[],
  distanceKm: number,
  verification?: PassengerVerificationState | null
): {
  recommended: EvaluatedRideProvider[];
  excludedLowRated: EvaluatedRideProvider[];
} {
  const { effectiveCategory } = classifyVerifiedPassenger(passengerCategory, verification);
  const wantFemale = assistance.includes('female_driver');
  const requiredHardAccessibility = assistance.includes('wheelchair_accessible');
  const needsPriorityAssistance =
    effectiveCategory === 'disabled' ||
    effectiveCategory === 'elderly' ||
    assistance.some((a) =>
      ['wheelchair_accessible', 'boarding_assistance', 'extra_boarding_time'].includes(a)
    );

  const byMode = providers.filter((p) => p.mode === mode);
  const recommended: EvaluatedRideProvider[] = [];
  const excludedLowRated: EvaluatedRideProvider[] = [];

  for (const provider of byMode) {
    const averageRating = computeAverageRating(provider.reviews);
    const reviewCount = provider.reviews.length;
    const estimatedFareRs = estimateProviderFare(provider, distanceKm);
    const isLowRated = averageRating < MIN_RECOMMENDED_RATING;

    const matchedFacilities: AssistancePreference[] = [];
    const unmetFacilities: AssistancePreference[] = [];

    for (const pref of assistance) {
      if (pref === 'female_driver') {
        if (provider.isFemaleDriver) matchedFacilities.push(pref);
        else unmetFacilities.push(pref);
      } else if (provider.capabilities[pref]) {
        matchedFacilities.push(pref);
      } else {
        unmetFacilities.push(pref);
      }
    }

    // Never pretend an inaccessible vehicle satisfies wheelchair requirement
    const isCompatible = requiredHardAccessibility ? provider.capabilities.wheelchair_accessible : true;
    const matchesFemalePref = wantFemale && provider.isFemaleDriver;

    let priorityScore = matchedFacilities.length * 10;
    if (matchesFemalePref) priorityScore += 25;
    if (effectiveCategory === 'women' && provider.isFemaleDriver) priorityScore += 12;
    if (needsPriorityAssistance) {
      if (provider.capabilities.boarding_assistance) priorityScore += 6;
      if (provider.capabilities.extra_boarding_time) priorityScore += 6;
      if (provider.capabilities.less_walking) priorityScore += 4;
    }

    const evaluated: EvaluatedRideProvider = {
      provider,
      averageRating,
      reviewCount,
      estimatedFareRs,
      isLowRated,
      isCompatible,
      matchedFacilities,
      unmetFacilities,
      matchesFemalePref,
      priorityScore,
    };

    if (isLowRated) {
      excludedLowRated.push(evaluated);
    } else {
      recommended.push(evaluated);
    }
  }

  return { recommended, excludedLowRated };
}

export function sortEvaluatedProviders(
  items: EvaluatedRideProvider[],
  sortBy: DemoRideSortBy
): EvaluatedRideProvider[] {
  return [...items].sort((a, b) => {
    if (a.isCompatible !== b.isCompatible) return a.isCompatible ? -1 : 1;
    if (a.matchesFemalePref !== b.matchesFemalePref) return a.matchesFemalePref ? -1 : 1;
    if (a.priorityScore !== b.priorityScore) return b.priorityScore - a.priorityScore;

    if (sortBy === 'rating') {
      if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
      return a.estimatedFareRs - b.estimatedFareRs;
    }
    if (sortBy === 'fare') {
      if (a.estimatedFareRs !== b.estimatedFareRs) return a.estimatedFareRs - b.estimatedFareRs;
      return b.averageRating - a.averageRating;
    }
    if (a.provider.etaMin !== b.provider.etaMin) return a.provider.etaMin - b.provider.etaMin;
    return b.averageRating - a.averageRating;
  });
}

/**
 * Comparator for the central Priority Scheduling Queue:
 * 1. Lower priorityTier first (1: verified disabled -> 2: verified elderly -> 3: verified women -> 4: general)
 * 2. Strict FIFO within the same priorityTier (createdAtMs asc, then requestSeq asc)
 */
export function compareQueuePriorityFifo(a: DemoRideBooking, b: DemoRideBooking): number {
  if (a.priorityTier !== b.priorityTier) return a.priorityTier - b.priorityTier;
  if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
  return a.requestSeq - b.requestSeq;
}

export function generateDemoBookingId(mode: DemoRideMode): string {
  const prefix = mode === 'cab' ? 'CAB' : 'AUTO';
  const ts = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `PTJ-DEMO-${prefix}-${ts}${rand}`;
}

export interface CreateQueueRequestInput {
  mode: DemoRideMode;
  pickupName: string;
  dropName: string;
  distanceKm: number;
  passengerCategory: PassengerCategory;
  assistancePreferences: AssistancePreference[];
  preferredProviderId?: string | null;
  verification?: PassengerVerificationState | null;
  nowMs?: number;
}

export function normalizeLegacyBooking(
  raw: unknown,
  fallbackSeq: number,
  verification?: PassengerVerificationState | null
): DemoRideBooking | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<DemoRideBooking> & { status?: string };
  if (typeof r.id !== 'string' || typeof r.mode !== 'string') return null;
  const mode: DemoRideMode = r.mode === 'auto' ? 'auto' : 'cab';
  const passengerCategory: PassengerCategory =
    r.passengerCategory === 'women' ||
    r.passengerCategory === 'elderly' ||
    r.passengerCategory === 'disabled'
      ? r.passengerCategory
      : 'general';
  const assistancePreferences: AssistancePreference[] = Array.isArray(r.assistancePreferences)
    ? r.assistancePreferences
    : [];
  const evalPrio = calculateRequestPriority(passengerCategory, assistancePreferences, verification);
  const createdAt = typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString();
  const createdAtMs =
    typeof r.createdAtMs === 'number' && Number.isFinite(r.createdAtMs)
      ? r.createdAtMs
      : Date.parse(createdAt) || Date.now();
  const normalizedStatus: DemoRideBooking['status'] =
    r.status === 'CANCELLED'
      ? 'CANCELLED'
      : r.status === 'DEMO ASSIGNED'
        ? 'DEMO ASSIGNED'
        : 'WAITING FOR VEHICLE';

  return {
    id: r.id,
    requestSeq: typeof r.requestSeq === 'number' ? r.requestSeq : fallbackSeq,
    createdAt,
    createdAtMs,
    status: normalizedStatus,
    mode,
    distanceKm: typeof r.distanceKm === 'number' && Number.isFinite(r.distanceKm) ? r.distanceKm : 3.5,
    providerId: typeof r.providerId === 'string' ? r.providerId : null,
    preferredProviderId: typeof r.preferredProviderId === 'string' ? r.preferredProviderId : null,
    driverName: typeof r.driverName === 'string' ? r.driverName : null,
    vehicleLabel: typeof r.vehicleLabel === 'string' ? r.vehicleLabel : null,
    rating: typeof r.rating === 'number' ? r.rating : null,
    reviewCount: typeof r.reviewCount === 'number' ? r.reviewCount : null,
    estimatedFareRs: typeof r.estimatedFareRs === 'number' ? r.estimatedFareRs : null,
    etaMin: typeof r.etaMin === 'number' ? r.etaMin : null,
    pickupName: typeof r.pickupName === 'string' ? r.pickupName : '',
    dropName: typeof r.dropName === 'string' ? r.dropName : '',
    passengerCategory,
    effectiveCategory: evalPrio.effectiveCategory,
    verificationStatusAtBooking: evalPrio.verificationStatusUsed,
    assistancePreferences,
    unmetFacilities: Array.isArray(r.unmetFacilities) ? r.unmetFacilities : [],
    priorityTier: evalPrio.priorityTier,
    priorityScore: evalPrio.priorityScore,
    priorityLevel: evalPrio.priorityLevel,
    priorityReasonPublic: evalPrio.priorityReasonPublic,
    queuePosition: null,
    estimatedWaitMin: null,
    assignmentNote: typeof r.assignmentNote === 'string' ? r.assignmentNote : '',
    isSimulatedDemo: true,
  };
}

export function createDemoRideRequest(
  input: CreateQueueRequestInput,
  existingBookings: DemoRideBooking[]
): DemoRideBooking {
  const maxSeq = existingBookings.reduce((max, b) => Math.max(max, b.requestSeq || 0), 0);
  const nowMs = input.nowMs ?? Date.now();
  const evalPrio = calculateRequestPriority(
    input.passengerCategory,
    input.assistancePreferences,
    input.verification
  );

  return {
    id: generateDemoBookingId(input.mode),
    requestSeq: maxSeq + 1,
    createdAt: new Date(nowMs).toISOString(),
    createdAtMs: nowMs,
    status: 'WAITING FOR VEHICLE',
    mode: input.mode,
    distanceKm: Math.max(0.8, Number.isFinite(input.distanceKm) ? input.distanceKm : 3.5),
    providerId: null,
    preferredProviderId: input.preferredProviderId ?? null,
    driverName: null,
    vehicleLabel: null,
    rating: null,
    reviewCount: null,
    estimatedFareRs: null,
    etaMin: null,
    pickupName: input.pickupName.trim(),
    dropName: input.dropName.trim(),
    passengerCategory: input.passengerCategory,
    effectiveCategory: evalPrio.effectiveCategory,
    verificationStatusAtBooking: evalPrio.verificationStatusUsed,
    assistancePreferences: [...input.assistancePreferences],
    unmetFacilities: [],
    priorityTier: evalPrio.priorityTier,
    priorityScore: evalPrio.priorityScore,
    priorityLevel: evalPrio.priorityLevel,
    priorityReasonPublic: evalPrio.priorityReasonPublic,
    queuePosition: null,
    estimatedWaitMin: null,
    assignmentNote: 'Queued for priority scheduling.',
    isSimulatedDemo: true,
  };
}

/**
 * Central Demo Priority Scheduling Queue processor.
 * - ALWAYS re-validates passenger verification status before computing priorityTier / priorityScore / priorityLevel.
 *   (Tampering with priorityTier, priorityScore, or passengerCategory in localStorage cannot bypass verification!)
 * - Excludes low-rated (< 3.5) providers from assignment.
 * - Assigns available compatible vehicles strictly in priority order (Tier 1 -> 4), FIFO within equal priority.
 * - Strictly enforces wheelchair compatibility (never assigns a non-WAV vehicle).
 * - Prefers female demo drivers whenever a suitable female demo driver is available.
 * - Marks unsatisfied requests as WAITING FOR VEHICLE with explicit WAITING FOR SUITABLE VEHICLE note and estimated wait time.
 * - Reclaims vehicles immediately when a request is cancelled or released.
 */
export function processDemoRideQueue(
  bookings: DemoRideBooking[],
  providers: DemoRideProvider[],
  verification?: PassengerVerificationState | null
): DemoRideBooking[] {
  const providerMap = new Map(providers.map((p) => [p.id, p]));
  const eligibleProviders = providers.filter(
    (p) => computeAverageRating(p.reviews) >= MIN_RECOMMENDED_RATING
  );

  const active = bookings
    .filter((b) => b.status !== 'CANCELLED')
    .map((b) => {
      // Re-validate verification status every single pass (cannot bypass via modified UI/storage fields)
      const p = calculateRequestPriority(b.passengerCategory, b.assistancePreferences, verification);
      return {
        ...b,
        effectiveCategory: p.effectiveCategory,
        verificationStatusAtBooking: p.verificationStatusUsed,
        priorityTier: p.priorityTier,
        priorityScore: p.priorityScore,
        priorityLevel: p.priorityLevel,
        priorityReasonPublic: p.priorityReasonPublic,
      };
    })
    .sort(compareQueuePriorityFifo);

  const cancelled: DemoRideBooking[] = bookings
    .filter((b) => b.status === 'CANCELLED')
    .map((b) => ({
      ...b,
      providerId: null,
      queuePosition: null,
      estimatedWaitMin: null,
      assignmentNote: 'Cancelled — assigned demo vehicle returned to available pool.',
    }))
    .sort((a, b) => b.createdAtMs - a.createdAtMs);

  const busyProviderIds = new Set<string>();
  const busyByModeEta: Record<DemoRideMode, number[]> = { cab: [], auto: [] };
  const waitingWheelchairAhead: Record<DemoRideMode, number> = { cab: 0, auto: 0 };
  const waitingOtherAhead: Record<DemoRideMode, number> = { cab: 0, auto: 0 };

  const processedActive: DemoRideBooking[] = [];

  for (let idx = 0; idx < active.length; idx++) {
    const req = active[idx];
    const queuePosition = idx + 1;
    const requiresWheelchair = req.assistancePreferences.includes('wheelchair_accessible');
    const wantsFemale = req.assistancePreferences.includes('female_driver');

    const modeEligible = eligibleProviders.filter((p) => p.mode === req.mode);
    const compatibleFleet = requiresWheelchair
      ? modeEligible.filter((p) => p.capabilities.wheelchair_accessible)
      : modeEligible;
    const freeCompatible = compatibleFleet.filter((p) => !busyProviderIds.has(p.id));

    let chosen: DemoRideProvider | null = null;
    if (
      req.preferredProviderId &&
      freeCompatible.some((p) => p.id === req.preferredProviderId)
    ) {
      chosen = providerMap.get(req.preferredProviderId) ?? null;
    }

    if (!chosen && req.providerId && freeCompatible.some((p) => p.id === req.providerId)) {
      chosen = providerMap.get(req.providerId) ?? null;
    }

    if (!chosen && freeCompatible.length > 0) {
      const evaluated = freeCompatible.map((provider) => {
        const averageRating = computeAverageRating(provider.reviews);
        const estimatedFareRs = estimateProviderFare(provider, req.distanceKm);
        const matchedFacilities = req.assistancePreferences.filter((pref) =>
          pref === 'female_driver' ? provider.isFemaleDriver : provider.capabilities[pref]
        );
        const unmetFacilities = req.assistancePreferences.filter((pref) =>
          pref === 'female_driver' ? !provider.isFemaleDriver : !provider.capabilities[pref]
        );
        const matchesFemalePref = wantsFemale && provider.isFemaleDriver;
        let score = matchedFacilities.length * 10;
        if (matchesFemalePref) score += 25;
        if (req.effectiveCategory === 'women' && provider.isFemaleDriver) score += 12;
        if (req.priorityTier <= 2) {
          if (provider.capabilities.boarding_assistance) score += 6;
          if (provider.capabilities.extra_boarding_time) score += 6;
        }
        if (!requiresWheelchair && provider.capabilities.wheelchair_accessible) {
          score -= 30;
        }
        if (!wantsFemale && req.effectiveCategory !== 'women' && provider.isFemaleDriver) {
          score -= 15;
        }
        return {
          provider,
          averageRating,
          reviewCount: provider.reviews.length,
          estimatedFareRs,
          isLowRated: false,
          isCompatible: true,
          matchedFacilities,
          unmetFacilities,
          matchesFemalePref,
          priorityScore: score,
        };
      });

      const sorted = sortEvaluatedProviders(evaluated, 'rating');
      chosen = sorted[0]?.provider ?? null;
    }

    if (chosen) {
      busyProviderIds.add(chosen.id);
      busyByModeEta[req.mode].push(chosen.etaMin);
      const avg = computeAverageRating(chosen.reviews);
      const fare = estimateProviderFare(chosen, req.distanceKm);
      const unmet = req.assistancePreferences.filter((pref) =>
        pref === 'female_driver' ? !chosen!.isFemaleDriver : !chosen!.capabilities[pref]
      );

      let note =
        req.effectiveCategory === 'general' && req.passengerCategory !== 'general'
          ? `Assigned as GENERAL PASSENGER (${req.verificationStatusAtBooking}) — SIMULATED DEMO.`
          : 'Assigned by priority queue (SIMULATED DEMO).';
      if (wantsFemale && chosen.isFemaleDriver) {
        note = 'Matched preferred female demo driver (SIMULATED DEMO).';
      } else if (wantsFemale && !chosen.isFemaleDriver) {
        note = 'No female demo driver currently available — assigned highest-rated compatible demo vehicle.';
      } else if (requiresWheelchair) {
        note = 'Matched wheelchair-compatible demo vehicle (SIMULATED DEMO).';
      }

      processedActive.push({
        ...req,
        status: 'DEMO ASSIGNED',
        providerId: chosen.id,
        driverName: chosen.name,
        vehicleLabel: `${chosen.vehicleModel} (${chosen.vehiclePlate})`,
        rating: avg,
        reviewCount: chosen.reviews.length,
        estimatedFareRs: fare,
        etaMin: chosen.etaMin,
        unmetFacilities: unmet,
        queuePosition,
        estimatedWaitMin: chosen.etaMin,
        assignmentNote: note,
      });
    } else {
      const compatibleBusyEtas = compatibleFleet
        .filter((p) => busyProviderIds.has(p.id))
        .map((p) => p.etaMin);
      const baseWait =
        compatibleBusyEtas.length > 0
          ? Math.min(...compatibleBusyEtas)
          : busyByModeEta[req.mode].length > 0
            ? Math.min(...busyByModeEta[req.mode])
            : null;
      const aheadCount = requiresWheelchair
        ? waitingWheelchairAhead[req.mode]++
        : waitingOtherAhead[req.mode]++;
      const estimatedWaitMin =
        compatibleFleet.length === 0 || baseWait === null ? null : baseWait + 6 + aheadCount * 6;

      processedActive.push({
        ...req,
        status: 'WAITING FOR VEHICLE',
        providerId: null,
        driverName: null,
        vehicleLabel: null,
        rating: null,
        reviewCount: null,
        estimatedFareRs: null,
        etaMin: null,
        unmetFacilities: requiresWheelchair ? ['wheelchair_accessible'] : [],
        queuePosition,
        estimatedWaitMin,
        assignmentNote:
          compatibleFleet.length === 0
            ? 'WAITING FOR SUITABLE VEHICLE — no compatible vehicle in demo fleet.'
            : requiresWheelchair
              ? 'WAITING FOR SUITABLE VEHICLE — all wheelchair-compatible demo vehicles are busy. Will auto-assign when one is released.'
              : `WAITING FOR SUITABLE VEHICLE — all eligible demo ${req.mode}s (≥ ${MIN_RECOMMENDED_RATING.toFixed(1)}★) are busy. Will auto-assign in priority order.`,
      });
    }
  }

  return [...processedActive, ...cancelled];
}

export function getBusyProviderIds(bookings: DemoRideBooking[]): Set<string> {
  const set = new Set<string>();
  for (const b of bookings) {
    if (b.status === 'DEMO ASSIGNED' && b.providerId) {
      set.add(b.providerId);
    }
  }
  return set;
}
