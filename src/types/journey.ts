export type DocumentType = 'exam_hall_ticket' | 'hospital_appointment' | 'other';

export interface SlipDetails {
  documentType: DocumentType;
  candidateName?: string;
  venue: string;
  address: string;
  date: string; // YYYY-MM-DD
  reportingTime: string; // HH:MM 24-hour
  departmentOrExam: string;
  specialInstructions: string;
  confidenceNote: string;
  source: 'gemini' | 'manual' | 'sample_demo';
}

export interface AccessibilityPreferences {
  wheelchairStepFree: boolean;
  lowFloorPreferred: boolean;
  elderlyPace: boolean;
  lessWalking: boolean;
  minimizeTransfers: boolean;
  prioritySeating: boolean;
  wellLitStopsOnly: boolean;
}

export type DataSourceBadge = 'LIVE DATA' | 'PUBLISHED SCHEDULE' | 'ESTIMATE' | 'DEMO DATA';

export interface DemoBusStop {
  id: string;
  name: string;
  marathiName: string;
  area: string;
  landmark: string;
  marathiLandmark: string;
  lat: number;
  lng: number;
  stepFreeAccess: boolean; // DEMO flag
  hasShelter: boolean; // DEMO flag
  wellLitEvening: boolean; // DEMO flag
  walkToStopMinutes: number; // DEMO default walk time to stop
  walkToVenueMinutes: number; // DEMO default walk time from stop to nearby venue
  walkMinutesToVenueArea: number; // alias kept for compatibility
  isDemo: true;
}

export interface StructuredRouteRecord {
  id: string;
  routeCode: string;
  name: string;
  fromStopId: string;
  toStopId: string;
  intermediateStopIds: string[];
  rideMinutes: number;
  walkToStopMinutes: number;
  walkToVenueMinutes: number;
  fareRs: number;
  accessible: boolean;
  low_floor: boolean | null;
  wellLitEvening: boolean;
  nightSafeService: boolean;
  departures: string[]; // discrete HH:MM strings in Asia/Kolkata
  isDemo: true;
}

export interface RoutesDataset {
  meta: {
    isDemo: true;
    city: string;
    timezone: string;
    dataBadge?: DataSourceBadge;
    source?: string;
    lastUpdated?: string;
    confidence?: string;
    disclaimer: string;
  };
  stops: Array<{
    id: string;
    name: string;
    marathiName: string;
    area: string;
    landmark: string;
    marathiLandmark: string;
    lat: number;
    lng: number;
    stepFreeAccess: boolean;
    hasShelter: boolean;
    wellLitEvening: boolean;
    walkToStopMinutes: number;
    walkToVenueMinutes: number;
    isDemo: true;
  }>;
  routes: StructuredRouteRecord[];
}

export interface VenueKeywordMapping {
  venueLabel: string;
  keywords: string[];
  stopId: string;
  walkMinutes: number;
  note: string;
}

export interface EmergencyContact {
  id: string;
  label: string;
  marathiLabel: string;
  number: string;
  description: string;
  category: 'emergency' | 'medical' | 'safety';
}

export interface TrustedContact {
  name: string;
  phone: string;
  relation: string;
}

export interface SavedEmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
  selectedForSos: boolean;
}

export interface PlannedLeg {
  routeCode: string;
  routeName: string;
  fromStop: DemoBusStop;
  toStop: DemoBusStop;
  intermediateStops: DemoBusStop[];
  departureMin: number;
  arrivalMin: number; // bus stop arrival = departure + rideMinutes
  travelMinutes: number; // rideMinutes
  stopCount: number;
  fareRs: number;
  lowFloorStatus: boolean | null;
  wheelchairRamp: boolean;
  nightSafeService: boolean;
  isDemo: true;
}

export interface PlannedOption {
  id: string;
  kind: 'main' | 'backup' | 'return_main' | 'return_backup';
  legs: PlannedLeg[];
  transferCount: number;
  transferWaitMinutes: number;
  departureMin: number;
  busArrivalMin: number; // departure + rideMinutes
  venueArrivalMin: number; // departure + rideMinutes + walkToVenueMin
  totalFareRs: number;
  walkToStartMin: number;
  waitBufferMin: number; // fixed 5-min deterministic boarding buffer
  walkToVenueMin: number;
  arrivalCushionMin: number; // reportingTimeMin - venueArrivalMin
  leaveHomeMin: number; // departure - walkToStartMin - 5
  onTime: boolean; // venueArrivalMin <= targetArrivalMin
  accessibilityNotes: string[];
  accessibilityMatchesAll: boolean;
  lowFloorStatus: boolean | null;
  accessibilityLabel: string;
  wellLitRoute: boolean;
  isDemo: true;
}

export interface LeaveHomeBreakdown {
  label: string;
  minutes: number;
  clockTime: string;
  detail: string;
}

export interface MarathiConductorCardData {
  headlineMarathi: string;
  englishTranslation: string;
  boardingStopMarathi: string;
  boardingStopEnglish: string;
  destinationStopMarathi: string;
  destinationStopEnglish: string;
  venueEnglish: string;
  routeCode: string;
  transferNoteMarathi?: string;
  fareTextMarathi: string;
  spokenSentenceMarathi: string;
  accessibilityLineMarathi: string[];
  lowFloorStatus: boolean | null;
  accessibilityStatusText: string;
  returnHintMarathi: string;
}

export interface NightAdvisory {
  isLateJourney: boolean;
  isReturnAfterDusk: boolean;
  autoActivate: boolean;
  triggerReason: string | null;
  optimizationNote: string;
  severity: 'normal' | 'caution' | 'late';
  summary: string;
  tips: string[];
}

export type JourneyStatus = 'two_or_more' | 'single_qualifying' | 'none_qualifying';

export interface JourneyPlan {
  status: JourneyStatus;
  slip: SlipDetails;
  startStop: DemoBusStop;
  destinationStop: DemoBusStop;
  destinationMatchSource: 'matched' | 'manual' | 'fallback';
  destinationMatchNote: string;
  reportingTimeMin: number;
  targetArrivalMin: number; // reportingTimeMin - 20
  durationHours: number;
  estimatedEndMin: number;
  qualifyingCount: number;
  excludedPastCount: number;
  mainOption: PlannedOption | null;
  backupOption: PlannedOption | null;
  returnMain: PlannedOption | null;
  returnBackup: PlannedOption | null;
  lastReturnBus: PlannedOption | null;
  leaveHomeBreakdown: LeaveHomeBreakdown[];
  conductorCard: MarathiConductorCardData | null;
  nightAdvisory: NightAdvisory;
  whatsappMessage: string;
  emptyReason?: string;
  isDemo: true;
}

export type ActiveTab = 'home' | 'explore' | 'plan' | 'journey' | 'marathi' | 'safety';

export type Language = 'en' | 'mr' | 'hi';

export interface PlaceLocation {
  id: string;
  name: string;
  area: string;
  category: 'transit' | 'hospital' | 'college' | 'landmark' | 'address' | 'gps';
  lat: number;
  lng: number;
  nearestStopId?: string;
  source: 'local_directory' | 'nominatim' | 'geolocation';
}

export type TransportMode = 'bus' | 'walk' | 'auto' | 'taxi';

export type RankingMode = 'best' | 'fastest' | 'cheapest' | 'least_walking' | 'most_accessible';

export type TripPresetMode = 'standard' | 'budget' | 'exam' | 'accessible';

export interface RouteSegment {
  mode: TransportMode;
  label: string;
  routeCode?: string;
  fromName: string;
  toName: string;
  durationMinutes: number;
  distanceMeters: number;
  departureMin?: number;
  arrivalMin?: number;
  coordinates: Array<[number, number]>; // [lat, lng]
  dataBadge: DataSourceBadge;
}

export interface FareItem {
  label: string;
  amountRs: number;
}

export interface MultimodalOption {
  id: string;
  mode: TransportMode;
  title: string;
  subtitle: string;
  dataBadge: DataSourceBadge;
  sourceNote: string;
  totalMinutes: number;
  departureMin: number | null;
  arrivalMin: number;
  latestSafeDepartureMin: number | null;
  fareRs: number;
  fareBreakdown: FareItem[];
  walkDistanceMeters: number;
  walkMinutes: number;
  waitMinutes: number | null;
  transfers: number;
  boardingStop: DemoBusStop | null;
  transferStop: DemoBusStop | null;
  exitStop: DemoBusStop | null;
  routeCodes: string[];
  lowFloorStatus: boolean | null;
  accessibilityLabel: string;
  isNightLeg: boolean;
  geometrySource: 'osrm' | 'haversine_estimate';
  segments: RouteSegment[];
  recommendationReason: string;
  qualifyingDepartures?: number[]; // minutes from midnight for "Missed My Bus" next-departure recalculation
  nextDepartureAvailable?: boolean;
}

export interface SavedJourney {
  id: string;
  savedAt: string;
  origin: PlaceLocation;
  destination: PlaceLocation;
  arrivalTime?: string; // HH:MM if specified
  mode: TransportMode;
  title: string;
  fareRs: number;
  totalMinutes: number;
  dataBadge: DataSourceBadge;
}

export type PunctualityStatus =
  | 'ON_TIME'
  | 'TIGHT'
  | 'AT_RISK'
  | 'WILL_BE_LATE'
  | 'INSUFFICIENT_DATA';

export interface TimelineStage {
  id: string;
  kind: 'leave' | 'walk' | 'wait' | 'bus' | 'auto' | 'taxi' | 'arrive' | 'buffer';
  label: string;
  detail: string;
  startMin: number | null;
  endMin: number | null;
  durationMinutes: number | null;
  distanceMeters?: number;
  dataBadge: DataSourceBadge;
  locationName?: string;
  lat?: number;
  lng?: number;
}

export interface SmartArrivalOption {
  id: string;
  baseOptionId: string;
  option: MultimodalOption;
  isBackup: boolean;
  requiredArrivalMin: number;
  earlyBufferMin: number;
  targetArrivalMin: number;
  recommendedLeaveMin: number | null;
  latestLeaveMin: number | null;
  reachStopMin: number | null;
  scheduledDepartureMin: number | null;
  expectedWaitMin: number | null;
  vehicleDurationMin: number;
  walkingDurationMin: number;
  totalDurationMin: number;
  expectedArrivalMin: number | null;
  bufferRemainingMin: number | null;
  status: PunctualityStatus;
  statusLabel: string;
  statusReason: string;
  timeline: TimelineStage[];
  missedCount: number;
  nextDepartureAvailable: boolean;
}

export interface SmartArrivalPlan {
  requiredDateStr: string;
  requiredArrivalTimeStr: string;
  requiredArrivalMin: number | null;
  earlyBufferMin: number;
  targetArrivalMin: number | null;
  manualDepartureOverrideMin: number | null;
  primary: SmartArrivalOption | null;
  backup: SmartArrivalOption | null;
  alternatives: SmartArrivalOption[];
  overallStatus: PunctualityStatus;
  overallStatusReason: string;
  excludedPastCount: number;
  unavailableRouteIds: string[];
  countdownMinutes: number | null; // minutes until recommendedLeaveMin when date is today IST
  leaveNowAlert: boolean;
  liveTrafficConnected: false;
  liveBusTrackingConnected: false;
  dataDisclosure: string;
}

export type VoiceIntentCommand =
  | 'plan_journey'
  | 'show_backup'
  | 'missed_bus'
  | 'repeat_instructions'
  | 'less_walking'
  | 'show_emergency_contacts'
  | 'open_sos_confirm'
  | 'switch_mode_auto'
  | 'switch_mode_taxi'
  | 'switch_mode_bus'
  | 'unknown';

export type VoicePreferredMode = 'bus' | 'auto' | 'taxi' | 'walk' | 'any';

export interface VoiceParsedRequest {
  rawText: string;
  language: Language;
  command: VoiceIntentCommand;
  originText: string | null;
  destinationText: string | null;
  matchedOriginId: string | null;
  matchedDestinationId: string | null;
  arrivalTime: string | null; // 24-hour HH:MM
  arrivalDate: string | null; // YYYY-MM-DD
  preferredMode: VoicePreferredMode;
  accessibility: {
    stepFree: boolean;
    lessWalking: boolean;
    wellLitOnly: boolean;
  };
  confidenceNote: string;
  parserSource: 'gemini' | 'local_rules';
  needsConfirmation: boolean;
}

export interface VoiceAppliedJourneyRequest {
  id: number;
  originId: string | null;
  destinationId: string;
  arrivalTime: string | null;
  arrivalDate: string | null;
  preferredMode: VoicePreferredMode;
  stepFree: boolean;
  lessWalking: boolean;
  wellLitOnly: boolean;
  language: Language;
  autoSpeak: boolean;
}

export interface VoiceJourneyOptionSummary {
  mode: TransportMode;
  title: string;
  routeCodes: string[];
  boardingStopName: string | null;
  exitStopName: string | null;
  departureMin: number | null;
  recommendedLeaveMin: number | null;
  expectedArrivalMin: number | null;
  fareRs: number;
  totalMinutes: number;
  walkMinutes: number;
  dataBadge: DataSourceBadge;
}

export interface ActiveJourneyVoiceSnapshot {
  originName: string;
  destinationName: string;
  activeKind: 'primary' | 'backup';
  primary: VoiceJourneyOptionSummary | null;
  backup: VoiceJourneyOptionSummary | null;
  sourceTab: 'explore' | 'journey';
  updatedAt: number;
}

export interface SimulatedDriverReview {
  id: string;
  reviewerLabel: string;
  rating: number; // 1–5
  comment: string;
  dateLabel: string;
  isSimulated: true;
}

export type DemoRideMode = 'cab' | 'auto';

export type PassengerCategory = 'women' | 'elderly' | 'disabled' | 'general';

export type AssistancePreference =
  | 'wheelchair_accessible'
  | 'female_driver'
  | 'less_walking'
  | 'boarding_assistance'
  | 'extra_boarding_time'
  | 'luggage_assistance';

export interface DemoRideProvider {
  id: string;
  mode: DemoRideMode;
  name: string;
  isFemaleDriver: boolean;
  vehicleModel: string;
  vehiclePlate: string;
  etaMin: number;
  baseFareRs: number;
  perKmFareRs: number;
  reviews: SimulatedDriverReview[];
  capabilities: {
    wheelchair_accessible: boolean;
    less_walking: boolean;
    boarding_assistance: boolean;
    extra_boarding_time: boolean;
    luggage_assistance: boolean;
  };
  isSimulatedDemo: true;
}

export type VerificationStatus = 'NOT VERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface CategoryVerificationRecord {
  status: VerificationStatus;
  verifiedAt: string | null; // ISO timestamp when status was set
  method: 'none' | 'simulated_demo' | 'document_pending';
  documentName?: string | null; // local metadata only; raw file is never stored or uploaded
  dob?: string | null; // YYYY-MM-DD for elderly age calculation (private local-only)
  calculatedAge?: number | null;
  note: string;
}

export interface PassengerVerificationState {
  women: CategoryVerificationRecord;
  disabled: CategoryVerificationRecord;
  elderly: CategoryVerificationRecord;
}

export type DemoPriorityLevel = 'HIGH PRIORITY' | 'MEDIUM PRIORITY' | 'NORMAL PRIORITY';

export type DemoBookingStatus = 'WAITING FOR VEHICLE' | 'DEMO ASSIGNED' | 'CANCELLED';

export interface DemoRideBooking {
  id: string;
  requestSeq: number; // strictly increasing FIFO counter
  createdAt: string;
  createdAtMs: number;
  status: DemoBookingStatus;
  mode: DemoRideMode;
  distanceKm: number;
  // Assigned provider fields (null when WAITING FOR VEHICLE)
  providerId: string | null;
  preferredProviderId: string | null;
  driverName: string | null;
  vehicleLabel: string | null;
  rating: number | null;
  reviewCount: number | null;
  estimatedFareRs: number | null;
  etaMin: number | null;
  pickupName: string;
  dropName: string;
  // Private local-only preference used strictly for computing priority & matching; NEVER rendered in public queue
  passengerCategory: PassengerCategory;
  effectiveCategory: PassengerCategory; // validated against verification state (falls back to 'general')
  verificationStatusAtBooking: VerificationStatus;
  assistancePreferences: AssistancePreference[];
  unmetFacilities: AssistancePreference[];
  // Central priority scheduler outputs
  priorityTier: 1 | 2 | 3 | 4;
  priorityScore: number;
  priorityLevel: DemoPriorityLevel;
  priorityReasonPublic: string; // privacy-safe label (no gender or disability terms)
  queuePosition: number | null; // 1-indexed among active requests, null when CANCELLED
  estimatedWaitMin: number | null;
  assignmentNote: string;
  isSimulatedDemo: true;
}

