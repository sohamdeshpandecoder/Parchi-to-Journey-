import {
  Accessibility,
  ArrowRight,
  BusFront,
  Clock,
  FileUp,
  Languages,
  Moon,
  Route,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useState } from 'react';
import { DEMO_DATA_DISCLAIMER, DEMO_STOPS } from '../data/demoTransport';
import type {
  ActiveTab,
  DocumentType,
  Language,
} from '../types/journey';

const HERO_IMAGE_PATH = '/src/assets/images/sambhajinagar_transit_hero_1798611661786.jpg';

type PacePreset = 'elderly' | 'standard' | 'step_free';

interface LandingPageProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  nightMode: boolean;
  onToggleNightMode: () => void;
  startStopId: string;
  onChangeStartStop: (id: string) => void;
  destStopId: string;
  onChangeDestStop: (id: string) => void;
  reportingTime: string;
  onChangeReportingTime: (time: string) => void;
  documentType: DocumentType;
  onChangeDocumentType: (docType: DocumentType) => void;
  onOpenPlanner: (preset?: { docType?: DocumentType; pace?: PacePreset }) => void;
  onQuickCalculate: (pace: PacePreset) => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

const COPY = {
  en: {
    navHow: 'How It Works',
    navFeatures: 'Features',
    navPlanner: 'Planner',
    navSafety: 'Safety',
    heroLine1: 'Your destination is on the paper.',
    heroLine2Prefix: 'Your journey is ',
    heroLine2Accent: 'on us.',
    heroSub:
      'Upload an exam hall ticket or hospital appointment slip. Parchi-to-Journey extracts the venue and reporting time, then builds a calm bus plan with leave-home time, backup options, and a Marathi conductor card.',
    heroCta: 'Plan My Journey',
    heroSecondary: 'How it works',
    tabHospital: 'HOSPITAL SLIP',
    tabExam: 'EXAM TICKET',
    dockFrom: 'Starting Stop',
    dockTo: 'Destination Stop',
    dockTime: 'Reporting Time',
    dockPace: 'Travel Pace',
    dockAutoUpload: 'Match from uploaded slip',
    dockCta: 'Plan My Journey',
    dockQuickCta: 'Find Buses',
    paceElderly: 'Elderly-friendly',
    paceStandard: 'Standard pace',
    paceStepFree: 'Step-free focus',
    howKicker: 'Document to journey',
    howTitle: 'Three simple steps from paper slip to bus stop',
    howLead:
      'Built for students, patients, and senior passengers travelling across Chhatrapati Sambhajinagar without stress or confusing route tables.',
    step1Title: 'Upload or enter your slip',
    step1Desc:
      'Take a photo or upload a JPG, JPEG, PNG, WEBP, or PDF file of your exam hall ticket or hospital appointment slip. Venue, address, date, and reporting time are pulled into an editable form — or type details manually anytime.',
    step2Title: 'Confirm stop and comfort needs',
    step2Desc:
      'Verify every extracted field, pick your starting bus stop, and switch on "I can\'t climb steps." or "I prefer less walking." — unverified routes are clearly labelled "Accessibility not verified".',
    step3Title: 'Board with a backup & Marathi card',
    step3Desc:
      'Get your exact leave-home time, main and backup buses, sample fare, return bus timing, and a large Marathi conductor card ready to show or read aloud.',
    featKicker: 'Designed for real journeys',
    featTitle: 'Built for comfort, backup plans, and safer evenings',
    featAccessTitle: 'Accessibility-first route planning',
    featAccessDesc:
      'Filter out routes marked not low-floor, prioritise shorter total walking times when supported by route data, and see honest "Accessibility not verified" notices whenever a bus has not been verified. Large Marathi text keeps the card easy to read outdoors.',
    featAccessAction: 'Open Marathi Card Preview',
    featBackupTitle: 'Main, backup & return buses',
    featBackupDesc:
      'Never rely on a single departure. Each plan calculates your primary bus, an alternative backup departure, and return bus timings based on how long your exam or clinic visit lasts.',
    featBackupAction: 'Try the Planner',
    featNightTitle: 'Night Travel Mode & safety',
    featNightDesc:
      'Any leg between 7:00 PM and 6:00 AM? Night Travel Mode activates automatically with a calm dark display, last available return bus (or warning if none), WhatsApp trip sharing, and direct 112 and 181 call buttons. No live tracking is claimed.',
    featNightActionOn: 'Switch to Day Mode',
    featNightActionOff: 'Preview Night Mode',
    featSafetyLink: 'Emergency contacts',
    ctaBandTitle: 'Ready to turn your next slip into a clear bus plan?',
    ctaBandSub:
      'Start with a JPG/PNG/WEBP photo, PDF document, manual entry, or a sample DEMO slip. No account required.',
    ctaBandBtn: 'Plan My Journey',
    footerBrand: 'Parchi-to-Journey',
    footerTag: 'Accessible public transport planner · Chhatrapati Sambhajinagar',
    footerHome: 'Home',
    footerPlanner: 'Planner',
    footerMarathi: 'Marathi Card',
    footerSafety: 'Safety',
    illuSlipLabel: 'Slip / Parchi',
    illuStopLabel: 'Start Stop',
    illuBusLabel: 'Main + Backup',
    illuCardLabel: 'Marathi Card',
  },
  mr: {
    navHow: 'कसे काम करते',
    navFeatures: 'वैशिष्ट्ये',
    navPlanner: 'प्रवास प्लॅनर',
    navSafety: 'सुरक्षा',
    heroLine1: 'तुमचे ठिकाण कागदावर आहे.',
    heroLine2Prefix: 'तुमच्या प्रवासाची जबाबदारी ',
    heroLine2Accent: 'आमची.',
    heroSub:
      'परीक्षेचे हॉल तिकीट किंवा रुग्णालयाची अपॉइंटमेंट चिठ्ठी अपलोड करा. Parchi-to-Journey ठिकाण व रिपोर्टिंग वेळ वाचून घरून निघण्याची वेळ, पर्यायी बस आणि मराठी वाहक कार्ड तयार करते.',
    heroCta: 'माझा प्रवास ठरवा',
    heroSecondary: 'कसे काम करते',
    tabHospital: 'रुग्णालय चिठ्ठी',
    tabExam: 'हॉल तिकीट',
    dockFrom: 'सुरुवातीचा थांबा',
    dockTo: 'पोहोचायचा थांबा',
    dockTime: 'रिपोर्टिंग वेळ',
    dockPace: 'प्रवास गती',
    dockAutoUpload: 'अपलोड केलेल्या चिठ्ठीवरून निवडा',
    dockCta: 'माझा प्रवास ठरवा',
    dockQuickCta: 'बस शोधा',
    paceElderly: 'ज्येष्ठ नागरिक अनुकूल',
    paceStandard: 'सामान्य गती',
    paceStepFree: 'पायरीमुक्त प्राधान्य',
    howKicker: 'कागदावरून प्रवासाकडे',
    howTitle: 'चिठ्ठीपासून बस थांब्यापर्यंत तीन सोप्या पायऱ्या',
    howLead:
      'छत्रपती संभाजीनगरमधील विद्यार्थी, रुग्ण आणि ज्येष्ठ नागरिकांसाठी तणावमुक्त आणि सहज समजण्याजोगा प्रवास नियोजक.',
    step1Title: 'चिठ्ठी अपलोड करा किंवा माहिती भरा',
    step1Desc:
      'तुमच्या हॉल तिकीटाचा किंवा दवाखान्याच्या स्लिपचा JPG, JPEG, PNG, WEBP फोटो किंवा PDF अपलोड करा. ठिकाण, पत्ता, तारीख आणि वेळ तपासून बदलता येते — किंवा स्वतः माहिती भरता येते.',
    step2Title: 'थांबा आणि सोयीची प्राधान्ये निवडा',
    step2Desc:
      'तपशील तपासून सुरुवातीचा बस थांबा निवडा. "मी पायऱ्या चढू शकत नाही" किंवा "कमी चालणे पसंत" निवडा — पडताळणी नसलेल्या मार्गांवर स्पष्टपणे "Accessibility not verified" दाखवले जाते.',
    step3Title: 'पर्यायी बस आणि मराठी कार्डसह निघा',
    step3Desc:
      'घरून निघण्याची अचूक वेळ, मुख्य व बॅकअप बस, नमुना भाडे, परतीची बस आणि वाहकाला दाखवण्यासाठी मोठे मराठी कार्ड मिळवा.',
    featKicker: 'खऱ्या प्रवासासाठी तयार',
    featTitle: 'सुलभता, बॅकअप बस आणि सुरक्षित रात्रीच्या प्रवासासाठी',
    featAccessTitle: 'ज्येष्ठ व सुलभ प्रवासास प्राधान्य',
    featAccessDesc:
      'लो-फ्लोर नसलेले मार्ग वगळले जातात, कमी चालण्याचा पर्याय उपलब्ध असल्यास प्राधान्य दिले जाते आणि खात्री नसलेल्या मार्गांवर स्पष्ट सूचना दिसते. मोठे मराठी कार्ड बाहेरच्या उन्हातही वाचता येते.',
    featAccessAction: 'मराठी कार्ड पहा',
    featBackupTitle: 'मुख्य, बॅकअप आणि परतीच्या बस',
    featBackupDesc:
      'एकाच बसवर अवलंबून राहू नका. प्रत्येक प्लॅनमध्ये मुख्य बससोबत पर्यायी बॅकअप बस आणि कामाच्या वेळेनुसार परतीची बस दाखवली जाते.',
    featBackupAction: 'प्लॅनर वापरा',
    featNightTitle: 'नाईट ट्रॅव्हल मोड आणि सुरक्षा',
    featNightDesc:
      'प्रवासाचा कोणताही भाग संध्याकाळी ७ ते सकाळी ६ दरम्यान असल्यास नाईट मोड आपोआप चालू होतो. शेवटची परतीची बस, WhatsApp शेअर आणि 112 व 181 हेल्पलाईन एका क्लिकवर मिळते.',
    featNightActionOn: 'डे मोड चालू करा',
    featNightActionOff: 'नाईट मोड पहा',
    featSafetyLink: 'आपत्कालीन क्रमांक',
    ctaBandTitle: 'तुमच्या पुढील प्रवासाचे नियोजन सुरू करायचे का?',
    ctaBandSub:
      'JPG/PNG/WEBP फोटो, PDF, स्वतः माहिती भरून किंवा नमुना DEMO स्लिपने लगेच सुरू करा.',
    ctaBandBtn: 'माझा प्रवास ठरवा',
    footerBrand: 'Parchi-to-Journey',
    footerTag: 'सुलभ सार्वजनिक वाहतूक नियोजक · छत्रपती संभाजीनगर',
    footerHome: 'मुख्य पान',
    footerPlanner: 'प्लॅनर',
    footerMarathi: 'मराठी कार्ड',
    footerSafety: 'सुरक्षा',
    illuSlipLabel: 'चिठ्ठी / स्लिप',
    illuStopLabel: 'सुरुवातीचा थांबा',
    illuBusLabel: 'मुख्य + बॅकअप',
    illuCardLabel: 'मराठी कार्ड',
  },
} as const;

function TransitBrandMark() {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0B1F3A] shadow-sm">
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M5 14V7.5C5 5.567 6.567 4 8.5 4h7C17.433 4 19 5.567 19 7.5V14c0 1.657-1.343 3-3 3H8c-1.657 0-3-1.343-3-3Z"
          stroke="#0B1F3A"
          strokeWidth="1.9"
        />
        <path d="M5 10.5h14" stroke="#0D7377" strokeWidth="1.8" />
        <path d="M8.5 14h.01M15.5 14h.01" stroke="#059669" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M8 17l-1.5 3M16 17l1.5 3" stroke="#0B1F3A" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function DocumentToJourneyIllustration({
  slipLabel,
  stopLabel,
  busLabel,
  cardLabel,
}: {
  slipLabel: string;
  stopLabel: string;
  busLabel: string;
  cardLabel: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-[#0F1E35]">
      <svg
        viewBox="0 0 760 190"
        className="h-auto w-full"
        role="img"
        aria-label="Illustration showing a paper appointment slip converting into a city bus route and a Marathi conductor card"
      >
        <defs>
          <linearGradient id="routeArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0D7377" />
            <stop offset="55%" stopColor="#14919B" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>

        {/* Ground guide track */}
        <line
          x1="90"
          y1="142"
          x2="670"
          y2="142"
          className="stroke-slate-200 dark:stroke-slate-700"
          strokeWidth="2"
        />

        {/* Smooth connecting transit line */}
        <path
          d="M 135 94 C 210 94, 210 66, 290 66 C 370 66, 370 94, 455 94 C 525 94, 545 78, 610 78"
          fill="none"
          stroke="url(#routeArcGrad)"
          strokeWidth="3.5"
          strokeDasharray="7 6"
          strokeLinecap="round"
        />

        {/* Stop nodes */}
        <circle cx="290" cy="66" r="6" fill="#0D7377" />
        <circle cx="290" cy="66" r="11" fill="#0D7377" fillOpacity="0.16" />

        {/* Node 1: Paper Slip (Parchi) */}
        <g transform="translate(46, 38)">
          <rect
            x="0"
            y="0"
            width="86"
            height="104"
            rx="12"
            className="fill-[#F8FAFC] stroke-slate-300 dark:fill-[#0B1628] dark:stroke-slate-600"
            strokeWidth="2"
          />
          <rect x="14" y="16" width="38" height="8" rx="4" fill="#0D7377" />
          <rect x="14" y="34" width="58" height="6" rx="3" className="fill-slate-300 dark:fill-slate-600" />
          <rect x="14" y="48" width="46" height="6" rx="3" className="fill-slate-300 dark:fill-slate-600" />
          <rect x="14" y="66" width="58" height="20" rx="6" fill="#059669" fillOpacity="0.14" />
          <rect x="22" y="73" width="30" height="6" rx="3" fill="#059669" />
          <text
            x="43"
            y="128"
            textAnchor="middle"
            className="fill-[#0B1F3A] text-[13px] font-semibold dark:fill-slate-200"
          >
            {slipLabel}
          </text>
        </g>

        {/* Node 2: Start Stop Sign */}
        <g transform="translate(247, 78)">
          <rect x="40" y="0" width="6" height="64" rx="3" fill="#0B1F3A" className="dark:fill-slate-400" />
          <rect x="20" y="6" width="46" height="26" rx="7" fill="#0D7377" />
          <rect x="29" y="16" width="28" height="6" rx="3" fill="#FFFFFF" />
          <text
            x="43"
            y="88"
            textAnchor="middle"
            className="fill-[#0B1F3A] text-[13px] font-semibold dark:fill-slate-200"
          >
            {stopLabel}
          </text>
        </g>

        {/* Node 3: Stylized City Bus */}
        <g transform="translate(362, 54)">
          <rect x="0" y="8" width="142" height="68" rx="14" fill="#0B1F3A" className="dark:fill-[#153158]" />
          {/* Teal accent stripe */}
          <rect x="0" y="50" width="142" height="9" fill="#0D7377" />
          {/* Emerald trim */}
          <rect x="0" y="60" width="142" height="4" fill="#34D399" />
          {/* Windows */}
          <rect x="12" y="20" width="28" height="22" rx="4" fill="#E6F4F4" />
          <rect x="46" y="20" width="28" height="22" rx="4" fill="#E6F4F4" />
          <rect x="80" y="20" width="28" height="22" rx="4" fill="#E6F4F4" />
          <rect x="114" y="20" width="20" height="32" rx="4" fill="#C9ECEA" />
          {/* Headlight */}
          <rect x="134" y="64" width="6" height="6" rx="2" fill="#FCD34D" />
          {/* Wheels */}
          <circle cx="32" cy="78" r="11" fill="#071120" stroke="#E2E8F0" strokeWidth="3" />
          <circle cx="108" cy="78" r="11" fill="#071120" stroke="#E2E8F0" strokeWidth="3" />
          <text
            x="71"
            y="112"
            textAnchor="middle"
            className="fill-[#0B1F3A] text-[13px] font-semibold dark:fill-slate-200"
          >
            {busLabel}
          </text>
        </g>

        {/* Node 4: Marathi Conductor Card */}
        <g transform="translate(598, 42)">
          <rect
            x="0"
            y="0"
            width="112"
            height="92"
            rx="12"
            className="fill-[#ECFDF5] stroke-[#059669] dark:fill-[#0B2A26] dark:stroke-emerald-400"
            strokeWidth="2"
          />
          <rect x="14" y="16" width="44" height="7" rx="3.5" fill="#059669" />
          <text
            x="14"
            y="49"
            className="fill-[#0B1F3A] text-[18px] font-bold dark:fill-white"
            style={{ fontFamily: 'var(--font-devanagari)' }}
          >
            मराठी कार्ड
          </text>
          <rect x="14" y="62" width="76" height="6" rx="3" fill="#0D7377" fillOpacity="0.4" />
          <rect x="14" y="74" width="54" height="6" rx="3" fill="#0D7377" fillOpacity="0.28" />
          <text
            x="56"
            y="124"
            textAnchor="middle"
            className="fill-[#0B1F3A] text-[13px] font-semibold dark:fill-slate-200"
          >
            {cardLabel}
          </text>
        </g>
      </svg>
    </div>
  );
}

export function LandingPage({
  language,
  onChangeLanguage,
  nightMode,
  onToggleNightMode,
  startStopId,
  onChangeStartStop,
  destStopId,
  onChangeDestStop,
  reportingTime,
  onChangeReportingTime,
  documentType,
  onChangeDocumentType,
  onOpenPlanner,
  onQuickCalculate,
  onNavigateTab,
}: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [pace, setPace] = useState<PacePreset>('elderly');
  const t = language === 'mr' ? COPY.mr : COPY.en;

  const handleDockAction = () => {
    if (destStopId) {
      onQuickCalculate(pace);
    } else {
      onOpenPlanner({ docType: documentType, pace });
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B1F3A] dark:bg-[#071120] dark:text-[#EEF3F8]">
      {/* Full-bleed atmospheric Hero with floating Navbar + bottom Quick-Start Dock */}
      <section className="relative overflow-hidden bg-[#07162B] text-white">
        {/* Background photography */}
        <div className="absolute inset-0">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="Clean city bus arriving at a sunlit shaded bus shelter in Maharashtra"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover object-[72%_45%]"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#07162B] via-[#0B3B48] to-[#065F46]" />
          )}
          {/* Measured gradient scrims matching the warm sunset + crisp left legibility of reference */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#061529]/92 via-[#061529]/68 to-[#061529]/24" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#061529]/72 via-transparent to-[#061529]/68" />
        </div>

        {/* Floating Top Navbar */}
        <header className="relative z-20 mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 px-4 md:gap-8 md:px-6">
          {/* Zone 1: Logo emblem + single-line brand wordmark */}
          <a
            href="#top"
            className="flex shrink-0 items-center gap-3 whitespace-nowrap text-lg font-bold tracking-tight text-white"
          >
            <TransitBrandMark />
            <span>Parchi-to-Journey</span>
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-7 text-[15px] font-medium text-white/90 md:flex"
          >
            <a
              href="#how-it-works"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-emerald-300"
            >
              {t.navHow}
            </a>
            <a
              href="#features"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-emerald-300"
            >
              {t.navFeatures}
            </a>
            <button
              type="button"
              onClick={() => onOpenPlanner()}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-emerald-300"
            >
              {t.navPlanner}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('safety')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-emerald-300"
            >
              {t.navSafety}
            </button>
          </nav>

          {/* Zone 3: Language Selector (English / मराठी) */}
          <div
            role="group"
            aria-label="Select language"
            className="flex shrink-0 items-center gap-1 rounded-lg bg-[#061529]/45 px-2.5 py-1.5 text-sm font-semibold backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              aria-pressed={language === 'en'}
              className={`min-h-[44px] whitespace-nowrap rounded-md px-2.5 transition-colors ${
                language === 'en'
                  ? 'text-emerald-300'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              English
            </button>
            <span className="text-white/40" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              onClick={() => onChangeLanguage('mr')}
              aria-pressed={language === 'mr'}
              className={`font-marathi min-h-[44px] whitespace-nowrap rounded-md px-2.5 transition-colors ${
                language === 'mr'
                  ? 'text-emerald-300'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              मराठी
            </button>
          </div>
        </header>

        {/* Hero Main Content */}
        <div
          id="top"
          className="relative z-10 mx-auto max-w-6xl px-4 pb-10 pt-10 md:px-6 md:pb-14 md:pt-16 lg:pt-20"
        >
          <div className={`max-w-2xl ${language === 'mr' ? 'font-marathi' : ''}`}>
            <h1 className="text-[clamp(2.25rem,4.6vw,3.65rem)] font-bold leading-[1.1] tracking-tight text-white text-balance">
              {t.heroLine1}
              <br />
              {t.heroLine2Prefix}
              <span className="text-emerald-400">{t.heroLine2Accent}</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-100/92 sm:text-lg">
              {t.heroSub}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onOpenPlanner({ docType: documentType, pace })}
                className="inline-flex min-h-[54px] items-center justify-center gap-2.5 whitespace-nowrap rounded-xl bg-emerald-600 px-7 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-950/30 transition-colors hover:bg-emerald-500 active:scale-[0.99]"
              >
                <span>{t.heroCta}</span>
                <ArrowRight className="h-5 w-5 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('explore')}
                className="inline-flex min-h-[54px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/35 bg-white/10 px-6 py-3.5 text-base font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <Route className="h-5 w-5 shrink-0" />
                <span>{language === 'mr' ? 'नकाशा प्लॅनर' : 'Map Planner'}</span>
              </button>
              <a
                href="#how-it-works"
                className="inline-flex min-h-[50px] items-center justify-center whitespace-nowrap px-3 py-2 text-[15px] font-semibold text-white/90 underline underline-offset-4 transition-colors hover:text-emerald-300"
              >
                {t.heroSecondary}
              </a>
            </div>
          </div>

          {/* Floating White Quick-Planner Dock Bar (inspired by reference image) */}
          <div className="mt-12 md:mt-16">
            {/* Attached Document Type Tabs */}
            <div className="inline-flex rounded-t-2xl bg-slate-200/90 p-0.5 backdrop-blur-sm dark:bg-[#0B1628]/90">
              <button
                type="button"
                onClick={() => onChangeDocumentType('hospital_appointment')}
                className={`min-h-[44px] whitespace-nowrap rounded-tl-[14px] rounded-tr-lg px-5 py-2.5 text-xs font-bold tracking-wide transition-colors sm:text-sm ${
                  documentType === 'hospital_appointment'
                    ? 'bg-white text-[#0B1F3A] dark:bg-[#132540] dark:text-white'
                    : 'text-slate-700 hover:text-[#0B1F3A] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {t.tabHospital}
              </button>
              <button
                type="button"
                onClick={() => onChangeDocumentType('exam_hall_ticket')}
                className={`min-h-[44px] whitespace-nowrap rounded-tr-[14px] rounded-tl-lg px-5 py-2.5 text-xs font-bold tracking-wide transition-colors sm:text-sm ${
                  documentType === 'exam_hall_ticket'
                    ? 'bg-white text-[#0B1F3A] dark:bg-[#132540] dark:text-white'
                    : 'text-slate-700 hover:text-[#0B1F3A] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {t.tabExam}
              </button>
            </div>

            {/* Horizontal Segmented Bar */}
            <div className="grid grid-cols-1 overflow-hidden rounded-b-2xl rounded-tr-2xl bg-white text-[#0B1F3A] shadow-xl shadow-slate-950/25 sm:grid-cols-2 lg:grid-cols-12 dark:bg-[#132540] dark:text-white">
              <div className="border-b border-slate-200 px-4 py-3.5 sm:border-r lg:col-span-3 lg:border-b-0 dark:border-slate-700">
                <label
                  htmlFor="landing-start-stop"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  {t.dockFrom}
                </label>
                <select
                  id="landing-start-stop"
                  value={startStopId}
                  onChange={(e) => onChangeStartStop(e.target.value)}
                  className="mt-1 w-full bg-transparent text-[15px] font-bold text-[#0B1F3A] focus:outline-none dark:text-white"
                >
                  {DEMO_STOPS.map((stop) => (
                    <option
                      key={stop.id}
                      value={stop.id}
                      className="text-[#0B1F3A]"
                    >
                      {stop.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-b border-slate-200 px-4 py-3.5 lg:col-span-3 lg:border-b-0 lg:border-r dark:border-slate-700">
                <label
                  htmlFor="landing-dest-stop"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  {t.dockTo}
                </label>
                <select
                  id="landing-dest-stop"
                  value={destStopId}
                  onChange={(e) => onChangeDestStop(e.target.value)}
                  className="mt-1 w-full bg-transparent text-[15px] font-bold text-[#0B1F3A] focus:outline-none dark:text-white"
                >
                  <option value="" className="text-[#0B1F3A]">
                    {t.dockAutoUpload}
                  </option>
                  {DEMO_STOPS.map((stop) => (
                    <option
                      key={stop.id}
                      value={stop.id}
                      className="text-[#0B1F3A]"
                    >
                      {stop.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-b border-slate-200 px-4 py-3.5 sm:border-b-0 sm:border-r lg:col-span-2 dark:border-slate-700">
                <label
                  htmlFor="landing-time"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  {t.dockTime}
                </label>
                <input
                  id="landing-time"
                  type="time"
                  value={reportingTime}
                  onChange={(e) => onChangeReportingTime(e.target.value)}
                  className="mt-1 w-full bg-transparent text-[15px] font-bold tabular-nums text-[#0B1F3A] focus:outline-none dark:text-white"
                />
              </div>

              <div className="border-b border-slate-200 px-4 py-3.5 sm:border-b-0 lg:col-span-2 dark:border-slate-700">
                <label
                  htmlFor="landing-pace"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  {t.dockPace}
                </label>
                <select
                  id="landing-pace"
                  value={pace}
                  onChange={(e) => setPace(e.target.value as PacePreset)}
                  className="mt-1 w-full bg-transparent text-[15px] font-bold text-[#0B1F3A] focus:outline-none dark:text-white"
                >
                  <option value="elderly" className="text-[#0B1F3A]">
                    {t.paceElderly}
                  </option>
                  <option value="standard" className="text-[#0B1F3A]">
                    {t.paceStandard}
                  </option>
                  <option value="step_free" className="text-[#0B1F3A]">
                    {t.paceStepFree}
                  </option>
                </select>
              </div>

              <div className="flex items-stretch p-2.5 sm:col-span-2 lg:col-span-2">
                <button
                  type="button"
                  onClick={handleDockAction}
                  className="inline-flex min-h-[52px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-emerald-600 px-5 py-3 text-[15px] font-bold text-white transition-colors hover:bg-emerald-500 active:scale-[0.99]"
                >
                  {destStopId ? t.dockQuickCta : t.dockCta}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three-step How It Works + Tasteful Public Transport Illustration */}
      <section
        id="how-it-works"
        className={`mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-22 ${
          language === 'mr' ? 'font-marathi' : ''
        }`}
      >
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#0D7377] dark:text-teal-300">
            {t.howKicker}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0B1F3A] text-balance dark:text-white sm:text-4xl">
            {t.howTitle}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {t.howLead}
          </p>
        </div>

        <div className="mt-9">
          <DocumentToJourneyIllustration
            slipLabel={t.illuSlipLabel}
            stopLabel={t.illuStopLabel}
            busLabel={t.illuBusLabel}
            cardLabel={t.illuCardLabel}
          />
        </div>

        <div className="mt-10 grid grid-cols-1 divide-y divide-slate-200 border-t border-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-slate-800 dark:border-slate-800">
          {[
            { num: '01', icon: FileUp, title: t.step1Title, desc: t.step1Desc },
            { num: '02', icon: Clock, title: t.step2Title, desc: t.step2Desc },
            { num: '03', icon: BusFront, title: t.step3Title, desc: t.step3Desc },
          ].map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className={`py-7 md:py-8 ${
                  idx === 0 ? 'md:pr-8' : idx === 1 ? 'md:px-8' : 'md:pl-8'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-[#0D7377] dark:text-teal-300">
                    {step.num}
                  </span>
                  <Icon className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-[#0B1F3A] dark:text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {step.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Asymmetric Feature Highlight: Accessibility, Backup Buses & Night Travel Mode */}
      <section
        id="features"
        className={`border-y border-slate-200 bg-white py-16 md:py-22 dark:border-slate-800 dark:bg-[#0B1628] ${
          language === 'mr' ? 'font-marathi' : ''
        }`}
      >
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#0D7377] dark:text-teal-300">
              {t.featKicker}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0B1F3A] text-balance dark:text-white sm:text-4xl">
              {t.featTitle}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Lead Feature Card: Accessibility */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#F4F7FA] p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-[#0F1E35]">
              <div>
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0D7377] text-white">
                  <Accessibility className="h-6 w-6" />
                </div>
                <h3 className="mt-5 text-2xl font-bold tracking-tight text-[#0B1F3A] dark:text-white">
                  {t.featAccessTitle}
                </h3>
                <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  {t.featAccessDesc}
                </p>

                <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-[#0B1628]">
                  <p className="text-xs font-semibold text-[#0D7377] dark:text-teal-300">
                    Sample Marathi conductor card · DEMO
                  </p>
                  <p className="font-marathi mt-2 text-xl font-bold leading-snug text-[#0B1F3A] dark:text-white">
                    कृपया मला घाटी रुग्णालय गेट येथे उतरायचे आहे. थांबा आल्यावर सांगा. धन्यवाद.
                  </p>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Please, I need to get off at Ghati Hospital Gate. Please tell me when the stop arrives. Thank you.
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onNavigateTab('marathi')}
                  className="inline-flex min-h-[46px] items-center gap-2 text-[15px] font-semibold text-[#0D7377] underline-offset-4 hover:underline dark:text-teal-300"
                >
                  <Languages className="h-5 w-5" />
                  <span>{t.featAccessAction}</span>
                </button>
              </div>
            </div>

            {/* Stacked Right Column: Backup Buses & Night Travel Mode */}
            <div className="flex flex-col gap-6 lg:col-span-5">
              <div className="flex flex-1 flex-col justify-between rounded-2xl border border-slate-200 bg-[#F4F7FA] p-6 dark:border-slate-800 dark:bg-[#0F1E35]">
                <div>
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B1F3A] text-white dark:bg-teal-500/20 dark:text-teal-300">
                    <Route className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-xl font-bold text-[#0B1F3A] dark:text-white">
                    {t.featBackupTitle}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {t.featBackupDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPlanner()}
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold text-[#0B1F3A] underline-offset-4 hover:underline dark:text-teal-300"
                >
                  <span>{t.featBackupAction}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-1 flex-col justify-between rounded-2xl border border-slate-200 bg-[#0B1F3A] p-6 text-white dark:border-teal-500/40 dark:bg-[#0D213B]">
                <div>
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-emerald-300">
                    {nightMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                  </div>
                  <h3 className="mt-4 text-xl font-bold text-white">
                    {t.featNightTitle}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-200">
                    {t.featNightDesc}
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onToggleNightMode}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
                  >
                    {nightMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    <span>{nightMode ? t.featNightActionOn : t.featNightActionOff}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('safety')}
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-slate-200 underline-offset-4 hover:text-emerald-300 hover:underline"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{t.featSafetyLink}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final Conversion Band */}
      <section
        className={`mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-18 ${
          language === 'mr' ? 'font-marathi' : ''
        }`}
      >
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-7 sm:p-10 md:flex-row md:items-center dark:border-slate-800 dark:bg-[#0F1E35]">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#0B1F3A] text-balance dark:text-white sm:text-3xl">
              {t.ctaBandTitle}
            </h2>
            <p className="mt-2 text-base text-slate-600 dark:text-slate-300">
              {t.ctaBandSub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenPlanner()}
            className="inline-flex min-h-[54px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-7 py-3.5 text-base font-bold text-white transition-colors hover:bg-emerald-500"
          >
            <span>{t.ctaBandBtn}</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </section>

      {/* Quiet Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1628]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between md:px-6">
          <div className="space-y-1.5">
            <p className="text-base font-bold text-[#0B1F3A] dark:text-white">
              {t.footerBrand}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t.footerTag}
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a href="#top" className="hover:text-[#0B1F3A] dark:hover:text-white">
              {t.footerHome}
            </a>
            <button
              type="button"
              onClick={() => onOpenPlanner()}
              className="hover:text-[#0B1F3A] dark:hover:text-white"
            >
              {t.footerPlanner}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('marathi')}
              className="hover:text-[#0B1F3A] dark:hover:text-white"
            >
              {t.footerMarathi}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('safety')}
              className="hover:text-[#0B1F3A] dark:hover:text-white"
            >
              {t.footerSafety}
            </button>
          </nav>
        </div>
        <div className="border-t border-slate-200/80 px-4 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {DEMO_DATA_DISCLAIMER}
        </div>
      </footer>
    </div>
  );
}
