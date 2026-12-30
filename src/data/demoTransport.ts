import placesJson from './places.json' with { type: 'json' };
import routesJson from './routes.json' with { type: 'json' };
import type {
  DemoBusStop,
  EmergencyContact,
  PlaceLocation,
  RoutesDataset,
  SlipDetails,
  StructuredRouteRecord,
  VenueKeywordMapping,
} from '../types/journey';

const dataset = routesJson as RoutesDataset;

/**
 * IMPORTANT: ALL STATIONS, ROUTES, TIMINGS, FARES, AND ACCESSIBILITY FLAGS
 * COME FROM src/data/routes.json AND ARE ILLUSTRATIVE DEMO DATA ONLY.
 */
export const DEMO_DATA_DISCLAIMER = dataset.meta.disclaimer;
export const ROUTES_DATASET_META = {
  city: dataset.meta.city,
  timezone: dataset.meta.timezone,
  dataBadge: dataset.meta.dataBadge ?? 'DEMO DATA',
  source: dataset.meta.source ?? 'Local sample dataset',
  lastUpdated: dataset.meta.lastUpdated ?? '2026-12-29',
  confidence: dataset.meta.confidence ?? 'Illustrative sample data — verify at the stop',
};

export const LOCAL_PLACES: PlaceLocation[] = (placesJson as {
  places: Array<{
    id: string;
    name: string;
    area: string;
    category: PlaceLocation['category'];
    lat: number;
    lng: number;
    nearestStopId?: string;
  }>;
}).places.map((p) => ({
  ...p,
  source: 'local_directory' as const,
}));

export const LOCAL_PLACE_KEYWORDS: Record<string, string[]> = Object.fromEntries(
  (placesJson as { places: Array<{ id: string; keywords: string[] }> }).places.map((p) => [
    p.id,
    p.keywords,
  ])
);

export const DEMO_STOPS: DemoBusStop[] = dataset.stops.map((s) => ({
  ...s,
  walkMinutesToVenueArea: s.walkToVenueMinutes,
}));

export const DEMO_STRUCTURED_ROUTES: StructuredRouteRecord[] = dataset.routes;

export const DEMO_VENUE_MAPPINGS: VenueKeywordMapping[] = [
  {
    venueLabel: 'Osmanpura / Kranti Chowk area (DEMO)',
    keywords: ['osmanpura', 'diagnostic', 'pathology', 'eye clinic'],
    stopId: 'demo-osmanpura',
    walkMinutes: 4,
    note: 'Matched demo clinic keywords to Osmanpura Circle (DEMO).',
  },
  {
    venueLabel: 'Medical College / Ghati Hospital area (DEMO)',
    keywords: ['ghati', 'gmc', 'government medical', 'medical college', 'hospital', 'opd', 'panchakki', 'ward', 'clinic'],
    stopId: 'demo-gmc',
    walkMinutes: 4,
    note: 'Matched demo hospital keywords to Ghati Hospital Gate (DEMO).',
  },
  {
    venueLabel: 'University / Exam Campus area (DEMO)',
    keywords: ['university', 'bamu', 'dr. babasaheb', 'ambedkar', 'marathwada', 'campus', 'exam', 'hall ticket', 'vidyapeeth'],
    stopId: 'demo-bamu',
    walkMinutes: 6,
    note: 'Matched demo exam/university keywords to University Campus Gate (DEMO).',
  },
  {
    venueLabel: 'CIDCO / Town Centre area (DEMO)',
    keywords: ['cidco', 'connaught', 'town centre', 'n-5', 'n5', 'n-1', 'n-2', 'mgm'],
    stopId: 'demo-cidco',
    walkMinutes: 5,
    note: 'Matched demo locality keywords to CIDCO Connaught (DEMO).',
  },
  {
    venueLabel: 'Jalna Road / API Corner area (DEMO)',
    keywords: ['jalna road', 'api corner', 'prozone', 'chikalthana', 'midc chikalthana'],
    stopId: 'demo-prozone',
    walkMinutes: 7,
    note: 'Matched demo east corridor keywords to API Corner (DEMO).',
  },
  {
    venueLabel: 'Garkheda / Stadium area (DEMO)',
    keywords: ['garkheda', 'stadium', 'divisional sports', 'kailash'],
    stopId: 'demo-garkheda',
    walkMinutes: 8,
    note: 'Matched demo Garkheda keywords to Garkheda Parisar (DEMO).',
  },
  {
    venueLabel: 'Waluj / West Industrial area (DEMO)',
    keywords: ['waluj', 'pandharpur', 'bajajnagar'],
    stopId: 'demo-waluj',
    walkMinutes: 8,
    note: 'Matched demo west area keywords to Waluj MIDC Stop (DEMO).',
  },
  {
    venueLabel: 'Railway Station Road area (DEMO)',
    keywords: ['railway', 'station road', 'padampura'],
    stopId: 'demo-railway',
    walkMinutes: 6,
    note: 'Matched demo station keywords to Railway Station Road (DEMO).',
  },
  {
    venueLabel: 'Kranti Chowk / Adalat Road area (DEMO)',
    keywords: ['kranti chowk', 'adalat', 'court', 'samarth nagar', 'nirala'],
    stopId: 'demo-kranti',
    walkMinutes: 5,
    note: 'Matched demo central area keywords to Kranti Chowk (DEMO).',
  },
];

export const EMERGENCY_CONTACTS: EmergencyContact[] = [
  {
    id: 'em-112',
    label: 'National Emergency Helpline',
    marathiLabel: 'राष्ट्रीय आपत्कालीन क्रमांक',
    number: '112',
    description: 'Single India-wide emergency number for police, fire, or medical help.',
    category: 'emergency',
  },
  {
    id: 'em-108',
    label: 'Ambulance & Medical Help',
    marathiLabel: 'रुग्णवाहिका सेवा',
    number: '108',
    description: '24×7 emergency ambulance dispatch across Maharashtra.',
    category: 'medical',
  },
  {
    id: 'em-100',
    label: 'Police Control Room',
    marathiLabel: 'पोलीस नियंत्रण कक्ष',
    number: '100',
    description: 'Direct local police assistance for urgent safety concerns.',
    category: 'emergency',
  },
  {
    id: 'em-1091',
    label: 'Women Helpline',
    marathiLabel: 'महिला हेल्पलाईन',
    number: '1091',
    description: 'Immediate support for women travelling alone or at night.',
    category: 'safety',
  },
  {
    id: 'em-181',
    label: 'Women Safety Support (181)',
    marathiLabel: 'महिला सहाय्य क्रमांक',
    number: '181',
    description: '24×7 toll-free crisis counselling and safety referral.',
    category: 'safety',
  },
  {
    id: 'em-1098',
    label: 'Student / Child Helpline',
    marathiLabel: 'बाल व विद्यार्थी मदत',
    number: '1098',
    description: 'Emergency support for younger students travelling for exams.',
    category: 'safety',
  },
];

export const SAMPLE_DEMO_SLIPS: { id: string; label: string; subtitle: string; details: SlipDetails }[] = [
  {
    id: 'sample-hospital',
    label: 'Sample Hospital Slip (DEMO)',
    subtitle: 'Reporting · 10:30 AM · Ghati area',
    details: {
      documentType: 'hospital_appointment',
      venue: 'Government Medical College Campus (DEMO)',
      address: 'Panchakki Road, Ghati Hospital Gate, Chhatrapati Sambhajinagar',
      date: getTomorrowDateIST(),
      reportingTime: '10:30',
      departmentOrExam: '',
      specialInstructions: '',
      confidenceNote: 'Sample DEMO entry loaded for testing — edit if needed and confirm before planning.',
      source: 'sample_demo',
    },
  },
  {
    id: 'sample-exam',
    label: 'Sample Exam Hall Ticket (DEMO)',
    subtitle: 'Reporting · 09:00 AM · University area',
    details: {
      documentType: 'exam_hall_ticket',
      venue: 'University Exam Hall Block B (DEMO)',
      address: 'University Road, Chhatrapati Sambhajinagar',
      date: getTomorrowDateIST(),
      reportingTime: '09:00',
      departmentOrExam: '',
      specialInstructions: '',
      confidenceNote: 'Sample DEMO entry loaded for testing — edit if needed and confirm before planning.',
      source: 'sample_demo',
    },
  },
  {
    id: 'sample-evening',
    label: 'Sample Evening Visit (DEMO)',
    subtitle: 'Reporting · 07:15 PM · Night mode demo',
    details: {
      documentType: 'hospital_appointment',
      venue: 'Osmanpura Eye Clinic (DEMO)',
      address: 'Osmanpura Circle, Chhatrapati Sambhajinagar',
      date: getTomorrowDateIST(),
      reportingTime: '19:15',
      departmentOrExam: '',
      specialInstructions: '',
      confidenceNote: 'Sample DEMO entry to preview Night Travel Mode and evening bus schedules.',
      source: 'sample_demo',
    },
  },
];

function getTomorrowDateIST(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(tomorrow);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}
