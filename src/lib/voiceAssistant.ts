import { formatMinutesTo12h } from './planner';
import type {
  Language,
  PlaceLocation,
  VoiceIntentCommand,
  VoiceJourneyOptionSummary,
  VoiceParsedRequest,
  VoicePreferredMode,
} from '../types/journey';

export type MicErrorKind =
  | 'permission_denied'
  | 'no_device'
  | 'device_busy'
  | 'insecure_context'
  | 'unsupported_browser'
  | 'no_speech'
  | 'network'
  | 'unknown';

export function classifyMicrophoneError(errorNameOrCode: string): {
  kind: MicErrorKind;
  denied: boolean;
  insecure: boolean;
  message: string;
} {
  const code = (errorNameOrCode || '').trim();
  if (code === 'NotAllowedError' || code === 'PermissionDeniedError' || code === 'not-allowed' || code === 'service-not-allowed') {
    return {
      kind: 'permission_denied',
      denied: true,
      insecure: false,
      message:
        'Microphone access was blocked or denied. To enable it: click the lock or site-settings icon in your browser address bar, set Microphone to "Allow", reload if prompted, then tap Retry.',
    };
  }
  if (code === 'SecurityError') {
    return {
      kind: 'insecure_context',
      denied: false,
      insecure: true,
      message:
        'Microphone access requires a secure connection (HTTPS or localhost). Open this app over HTTPS or localhost, or type your request below.',
    };
  }
  if (code === 'NotFoundError' || code === 'DevicesNotFoundError' || code === 'audio-capture') {
    return {
      kind: 'no_device',
      denied: false,
      insecure: false,
      message: 'No microphone was found on this device. Connect a microphone or type your request below.',
    };
  }
  if (code === 'NotReadableError' || code === 'TrackStartError') {
    return {
      kind: 'device_busy',
      denied: false,
      insecure: false,
      message: 'Your microphone appears to be in use by another app or tab. Close it and tap Retry.',
    };
  }
  if (code === 'no-speech') {
    return {
      kind: 'no_speech',
      denied: false,
      insecure: false,
      message: 'No speech was detected. Tap Retry and speak clearly into your microphone.',
    };
  }
  if (code === 'network') {
    return {
      kind: 'network',
      denied: false,
      insecure: false,
      message: 'Speech recognition lost connection. Check your internet and tap Retry, or type below.',
    };
  }
  return {
    kind: 'unknown',
    denied: false,
    insecure: false,
    message: 'Could not start the microphone right now. Tap Retry or type your request below.',
  };
}

export const VOICE_LOCALE_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

export const VOICE_EXAMPLE_UTTERANCES: Array<{ lang: Language; text: string }> = [
  { lang: 'en', text: 'I want to go to Government Medical College.' },
  { lang: 'hi', text: 'मुझे रेलवे स्टेशन जाना है।' },
  { lang: 'mr', text: 'मला बसने कॉलेजला जायचे आहे.' },
  { lang: 'en', text: 'I need to reach my exam centre by 9 AM.' },
];

export const VOICE_UI_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    tapToSpeak: string;
    listening: string;
    stopListening: string;
    processing: string;
    speaking: string;
    stopSpeaking: string;
    textFallbackPlaceholder: string;
    submitText: string;
    confirmHeading: string;
    confirmSubtitle: string;
    confirmBtn: string;
    cancelBtn: string;
    readAloudBtn: string;
    repeatBtn: string;
    noJourneyYet: string;
    originLabel: string;
    destLabel: string;
    arrivalTimeLabel: string;
    modeLabel: string;
    stepFreeLabel: string;
    lessWalkLabel: string;
    wellLitLabel: string;
    pickDestinationWarning: string;
    privacyHint: string;
  }
> = {
  en: {
    title: 'Voice Assistant',
    subtitle: 'Speak or type in English, Hindi, or Marathi.',
    tapToSpeak: 'Tap to speak',
    listening: 'Listening… tap Stop when done',
    stopListening: 'Stop listening',
    processing: 'Understanding your request…',
    speaking: 'Speaking recommendation…',
    stopSpeaking: 'Stop speaking',
    textFallbackPlaceholder: 'Type a request, e.g. "I want to go to Government Medical College"',
    submitText: 'Understand',
    confirmHeading: 'Confirm interpreted details',
    confirmSubtitle: 'Check or adjust these fields before planning your journey.',
    confirmBtn: 'Confirm & Plan Journey',
    cancelBtn: 'Cancel',
    readAloudBtn: 'Read journey aloud',
    repeatBtn: 'Repeat',
    noJourneyYet: 'Plan a journey first to hear vehicle, stop, fare, and backup details aloud.',
    originLabel: 'From (leave blank to keep current)',
    destLabel: 'Destination',
    arrivalTimeLabel: 'Required arrival time (optional)',
    modeLabel: 'Preferred mode',
    stepFreeLabel: "I can't climb steps (low-floor only)",
    lessWalkLabel: 'Prefer less walking',
    wellLitLabel: 'Well-lit / night-safe stops',
    pickDestinationWarning: 'Please choose an exact destination from the list before planning.',
    privacyHint: 'Mic only starts when you tap the button. Audio is handled by your browser; no voice recordings are saved.',
  },
  hi: {
    title: 'वॉइस असिस्टेंट',
    subtitle: 'हिंदी, मराठी या अंग्रेजी में बोलें या लिखें।',
    tapToSpeak: 'बोलने के लिए दबाएं',
    listening: 'सुन रहा है… पूरा होने पर रोकें दबाएं',
    stopListening: 'सुनना बंद करें',
    processing: 'आपका अनुरोध समझ रहे हैं…',
    speaking: 'यात्रा सुझाव बोल रहे हैं…',
    stopSpeaking: 'बोलना बंद करें',
    textFallbackPlaceholder: 'लिखें, जैसे "मुझे रेलवे स्टेशन जाना है।"',
    submitText: 'समझें',
    confirmHeading: 'समझी गई जानकारी की पुष्टि करें',
    confirmSubtitle: 'यात्रा खोजने से पहले इन विवरणों की जाँच करें या बदलें।',
    confirmBtn: 'पुष्टि करें और रास्ता खोजें',
    cancelBtn: 'रद्द करें',
    readAloudBtn: 'यात्रा जानकारी सुनें',
    repeatBtn: 'दोहराएं',
    noJourneyYet: 'वाहन, स्टॉप, किराया और बैकअप सुनने के लिए पहले यात्रा खोजें।',
    originLabel: 'कहाँ से (खाली छोड़ने पर वर्तमान स्थान)',
    destLabel: 'गंतव्य स्थान',
    arrivalTimeLabel: 'पहुँचने का समय (वैकल्पिक)',
    modeLabel: 'पसंदीदा वाहन',
    stepFreeLabel: 'मैं सीढ़ियाँ नहीं चढ़ सकता/सकती',
    lessWalkLabel: 'कम पैदल चलने वाला रास्ता',
    wellLitLabel: 'अच्छी रोशनी वाले स्टॉप',
    pickDestinationWarning: 'कृपया योजना बनाने से पहले सूची से सही गंतव्य चुनें।',
    privacyHint: 'माइक केवल आपके दबाने पर ही चालू होता है। कोई आवाज़ रिकॉर्डिंग सेव नहीं होती।',
  },
  mr: {
    title: 'व्हॉइस असिस्टंट',
    subtitle: 'मराठी, हिंदी किंवा इंग्रजीत बोला किंवा लिहा.',
    tapToSpeak: 'बोलण्यासाठी दाबा',
    listening: 'ऐकत आहे… बोलून झाल्यावर थांबा दाबा',
    stopListening: 'ऐकणे थांबवा',
    processing: 'तुमची विनंती समजून घेत आहे…',
    speaking: 'प्रवासाचा सल्ला सांगत आहे…',
    stopSpeaking: 'बोलणे थांबवा',
    textFallbackPlaceholder: 'लिहा, उदा. "मला बसने कॉलेजला जायचे आहे."',
    submitText: 'समजून घ्या',
    confirmHeading: 'समजलेल्या तपशीलांची खात्री करा',
    confirmSubtitle: 'प्रवास ठरवण्यापूर्वी हे तपशील तपासा किंवा बदला.',
    confirmBtn: 'खात्री करा आणि प्रवास ठरवा',
    cancelBtn: 'रद्द करा',
    readAloudBtn: 'प्रवास माहिती ऐका',
    repeatBtn: 'पुन्हा सांगा',
    noJourneyYet: 'वाहन, थांबा, भाडे आणि बॅकअप ऐकण्यासाठी आधी प्रवास ठरवा.',
    originLabel: 'कुठून (सध्याचे स्थान ठेवण्यासाठी रिकामे ठेवा)',
    destLabel: 'जाण्याचे ठिकाण',
    arrivalTimeLabel: 'पोहोचण्याची वेळ (पर्यायी)',
    modeLabel: 'पसंतीचे वाहन',
    stepFreeLabel: 'मी पायऱ्या चढू शकत नाही',
    lessWalkLabel: 'कमी चालण्याचा मार्ग',
    wellLitLabel: 'उजेडातील सुरक्षित थांबे',
    pickDestinationWarning: 'कृपया प्रवास ठरवण्यापूर्वी यादीतून अचूक ठिकाण निवडा.',
    privacyHint: 'तुम्ही बटण दाबल्यावरच माइक सुरू होतो. कोणतेही रेकॉर्डिंग जतन केले जात नाही.',
  },
};

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export function normalizeDigits(input: string): string {
  return input.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

export function detectSpokenLanguage(text: string, fallback: Language): Language {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  if (!hasDevanagari) {
    return fallback === 'hi' || fallback === 'mr' ? 'en' : fallback;
  }
  const marathiMarkers =
    /मला|जायचे|जायचं|आहे|बसने|रिक्षाने|टॅक्सीने|थांबा|दाखवा|पुन्हा|परत|कमी|पायऱ्या|चुकली|पर्याय|पोहोचायचे|सकाळी|संध्याकाळी|वाजता|केंद्रावर|कॉलेजला|रेल्वे|रुग्णालय|घाटीला/;
  const hindiMarkers =
    /मुझे|जाना|है|चाहिए|दिखाओ|दिखाइए|दोबारा|फिर से|कम|सीढ़ियाँ|छूट गई|वैकल्पिक|बैकअप|पहुँचना|पहुंचना|बजे|सुबह|शाम|रेलवे|अस्पताल|स्टॉप|रूट/;
  const mrScore = (text.match(new RegExp(marathiMarkers.source, 'g')) ?? []).length;
  const hiScore = (text.match(new RegExp(hindiMarkers.source, 'g')) ?? []).length;
  if (mrScore > hiScore) return 'mr';
  if (hiScore > mrScore) return 'hi';
  return fallback === 'mr' ? 'mr' : 'hi';
}

export function matchLocalCommand(text: string): VoiceIntentCommand | null {
  const lower = text.toLowerCase().trim();
  if (!lower) return null;

  // Explicit SOS confirmation (NEVER sends automatically)
  if (
    /\b(sos|emergency alert|trigger sos|send sos|help alert)\b/i.test(lower) ||
    /एसओएस|आपातकालीन अलर्ट|मदद अलर्ट|आपत्कालीन अलर्ट/.test(lower)
  ) {
    return 'open_sos_confirm';
  }

  // Emergency contacts
  if (
    /\b(emergency contacts?|saved contacts?|helplines?|safety contacts?|trusted contacts?)\b/i.test(lower) ||
    /आपातकालीन नंबर|आपातकालीन संपर्क|आपत्कालीन संपर्क|हेल्पलाइन|सुरक्षा संपर्क/.test(lower)
  ) {
    return 'show_emergency_contacts';
  }

  // Repeat / read journey instructions
  if (
    /\b(repeat|say that again|read again|speak again|read aloud|read my journey|journey instructions|read instructions)\b/i.test(lower) ||
    /दोबारा|फिर से बता|फिर से बोल|पुनः|वापस बोल|निर्देश पढ़ो|निर्देश बताओ/.test(lower) ||
    /पुन्हा सांगा|परत सांगा|पुन्हा वाचा|माहिती वाच/.test(lower)
  ) {
    return 'repeat_instructions';
  }

  // Missed bus
  if (
    /\b(missed my bus|missed the bus|bus left|missed bus|bus gone)\b/i.test(lower) ||
    /बस छूट|मेरी बस छूट|बस निकल गई|बस मिस/.test(lower) ||
    /बस चुकली|माझी बस चुकली|बस निघून गेली/.test(lower)
  ) {
    return 'missed_bus';
  }

  // Show backup route
  if (
    /\b(backup|back up|alternative route|alternate route|second option|next option|other route)\b/i.test(lower) &&
    !/\b(to|from)\s+[a-z]{3,}/i.test(lower)
  ) {
    return 'show_backup';
  }
  if (/बैकअप|दूसरा रास्ता|वैकल्पिक रास्ता|बॅकअप|पर्यायी मार्ग|दुसरा मार्ग/.test(lower)) {
    return 'show_backup';
  }

  // Direct mode switches when no specific destination is mentioned
  const mentionsDestinationKeyword =
    /railway|station|medical|hospital|ghati|college|university|bamu|exam|cidco|waluj|prozone|airport|cbs|maqbara|kranti|रेलवे|रेल्वे|रुग्णालय|अस्पताल|कॉलेज|परीक्षा|स्टेशन|घाटी/.test(
      lower
    );

  if (
    !mentionsDestinationKeyword &&
    (/\b(cheapest auto|find.*auto|show.*auto|auto rickshaw|rickshaw option)\b/i.test(lower) ||
      /सस्ता ऑटो|ऑटो दिखाओ|रिक्षा दाखवा|ऑटो दाखवा/.test(lower))
  ) {
    return 'switch_mode_auto';
  }

  if (
    !mentionsDestinationKeyword &&
    (/\b(show.*cab|find.*cab|show.*taxi|find.*taxi|cab option|taxi option)\b/i.test(lower) ||
      /टैक्सी दिखाओ|कैब दिखाओ|टॅक्सी दाखवा|कॅब दाखवा/.test(lower))
  ) {
    return 'switch_mode_taxi';
  }

  if (
    !mentionsDestinationKeyword &&
    (/\b(show.*bus|bus options|find.*bus|take a bus)\b/i.test(lower) ||
      /बस विकल्प|बस दिखाओ|बस पर्याय|बस दाखवा/.test(lower))
  ) {
    return 'switch_mode_bus';
  }

  // Less walking (pure filter command, not a brand new destination request)
  if (
    !mentionsDestinationKeyword &&
    (/\b(less walking|less walk|minimal walk|short walk|shorter walk|avoid walking|walk less)\b/i.test(lower) ||
      /कम चल|पैदल कम|कमी चाल|कमी चालणे/.test(lower))
  ) {
    return 'less_walking';
  }

  return null;
}

const MULTILINGUAL_PLACE_ALIASES: Array<{ placeId: string; patterns: RegExp[]; note?: string }> = [
  {
    placeId: 'place-gmc',
    patterns: [
      /government medical/i,
      /\bgmc\b|\bgmch\b/i,
      /\bghati\b/i,
      /medical college/i,
      /सरकारी मेडिकल|घाटी|मेडिकल कॉलेज|शासकीय वैद्यकीय|रुग्णालय|अस्पताल/,
    ],
  },
  {
    placeId: 'place-railway',
    patterns: [
      /railway\s*station|train\s*station|\brailway\b|\bstation\b/i,
      /रेलवे\s*स्टेशन|रेल्वे\s*स्थानक|रेल्वे\s*स्टेशन|स्टेशन|ट्रेन/,
    ],
  },
  {
    placeId: 'place-cbs',
    patterns: [
      /\bcbs\b|central bus stand|bus stand|bus depot/i,
      /बस\s*स्टैंड|बस\s*स्टँड|सेंट्रल बस|बसस्थानक/,
    ],
  },
  {
    placeId: 'place-bamu',
    patterns: [
      /\bbamu\b|marathwada university|university|vidyapeeth/i,
      /युनिव्हर्सिटी|यूनिवर्सिटी|विद्यापीठ|मराठवाडा विद्यापीठ/,
    ],
  },
  {
    placeId: 'place-geca',
    patterns: [
      /\bgeca\b|engineering college|government college|college/i,
      /कॉलेज|अभियांत्रिकी|इंजीनियरिंग/,
    ],
    note: 'Matched to Government College of Engineering. Confirm or pick another college if needed.',
  },
  {
    placeId: 'place-mgm',
    patterns: [/\bmgm\b/i, /एमजीएम/],
  },
  {
    placeId: 'place-kranti',
    patterns: [/kranti\s*chowk|\bkranti\b/i, /क्रांती\s*चौक|क्रांति\s*चौक/],
  },
  {
    placeId: 'place-osmanpura',
    patterns: [/osmanpura/i, /उस्मानपुरा/],
  },
  {
    placeId: 'place-cidco',
    patterns: [/\bcidco\b|connaught|town centre/i, /सिडको|कनॉट/],
  },
  {
    placeId: 'place-prozone',
    patterns: [/prozone|api corner/i, /प्रोझोन|प्रोजोन/],
  },
  {
    placeId: 'place-garkheda',
    patterns: [/garkheda|stadium/i, /गारखेडा|स्टेडियम/],
  },
  {
    placeId: 'place-waluj',
    patterns: [/waluj|\bmidc\b/i, /वाळूज|वालुज|एमआयडीसी/],
  },
  {
    placeId: 'place-maqbara',
    patterns: [/maqbara|bibi ka maqbara/i, /मकबरा|बीबी का मकबरा/],
  },
  {
    placeId: 'place-airport',
    patterns: [/airport|chikalthana/i, /एअरपोर्ट|एयरपोर्ट|विमानतळ|चिकलठाणा/],
  },
  {
    placeId: 'place-shahgunj',
    patterns: [/shahgunj/i, /शहागंज|शाहगंज/],
  },
  {
    placeId: 'place-nirala',
    patterns: [/nirala/i, /निराळा बाजार|निराला बाजार/],
  },
];

export function resolvePlaceMatch(
  text: string,
  places: PlaceLocation[]
): { place: PlaceLocation | null; note: string | null } {
  const cleaned = text.trim();
  if (!cleaned) return { place: null, note: null };

  for (const alias of MULTILINGUAL_PLACE_ALIASES) {
    if (alias.patterns.some((re) => re.test(cleaned))) {
      const found = places.find((p) => p.id === alias.placeId) ?? null;
      if (found) return { place: found, note: alias.note ?? null };
    }
  }

  // Direct substring match against place name or area
  const lower = cleaned.toLowerCase();
  const byName = places.find(
    (p) => lower.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(lower)
  );
  if (byName) return { place: byName, note: null };

  return { place: null, note: null };
}

export function extractTimeFromText(text: string): string | null {
  const norm = normalizeDigits(text).toLowerCase();

  // Handle "9 AM", "9:30 pm", "08:15 am", "9 o'clock"
  const ampm = norm.match(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)\b/);
  if (ampm) {
    let hours = Number(ampm[1]);
    const mins = ampm[2] ? Number(ampm[2]) : 0;
    const isPm = ampm[3].startsWith('p');
    if (isPm && hours < 12) hours += 12;
    if (!isPm && hours === 12) hours = 0;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  // Handle 24-hour HH:MM
  const hhmm = norm.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (hhmm) {
    return `${hhmm[1].padStart(2, '0')}:${hhmm[2]}`;
  }

  // Handle Hindi/Marathi time expressions like "सकाळी 9 वाजता", "9 बजे", "शाम 7 बजे"
  const localTime = norm.match(/(सकाळी|सुबह|दुपारी|दोपहर|संध्याकाळी|शाम|रात्री|रात)?\s*(1[0-2]|0?[1-9]|1\d|2[0-3])(?::([0-5]\d))?\s*(बजे|वाजता)/);
  if (localTime) {
    const period = localTime[1] ?? '';
    let hours = Number(localTime[2]);
    const mins = localTime[3] ? Number(localTime[3]) : 0;
    if (/दुपारी|दोपहर|संध्याकाळी|शाम|रात्री|रात/.test(period) && hours >= 1 && hours < 12) {
      hours += 12;
    }
    if (/सकाळी|सुबह/.test(period) && hours === 12) {
      hours = 0;
    }
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  return null;
}

export function extractPreferredMode(text: string): VoicePreferredMode {
  const lower = text.toLowerCase();
  if (/\b(bus|city bus)\b/i.test(lower) || /बसने|बस से|बस/.test(lower)) return 'bus';
  if (/\b(auto|rickshaw|auto-rickshaw)\b/i.test(lower) || /रिक्षाने|ऑटो से|रिक्षा|ऑटो/.test(lower)) return 'auto';
  if (/\b(taxi|cab)\b/i.test(lower) || /टॅक्सी|टैक्सी|कॅब|कैब/.test(lower)) return 'taxi';
  if (/\b(by walk|on foot|walk only)\b/i.test(lower) || /चालत|पैदल/.test(lower)) return 'walk';
  return 'any';
}

export function buildLocalVoiceInterpretation(
  rawText: string,
  preferredLang: Language,
  places: PlaceLocation[]
): VoiceParsedRequest {
  const text = rawText.trim();
  const language = detectSpokenLanguage(text, preferredLang);
  const directCommand = matchLocalCommand(text);

  if (directCommand) {
    return {
      rawText: text,
      language,
      command: directCommand,
      originText: null,
      destinationText: null,
      matchedOriginId: null,
      matchedDestinationId: null,
      arrivalTime: null,
      arrivalDate: null,
      preferredMode: 'any',
      accessibility: {
        stepFree: false,
        lessWalking: directCommand === 'less_walking',
        wellLitOnly: false,
      },
      confidenceNote: 'Matched as a direct voice command.',
      parserSource: 'local_rules',
      needsConfirmation: false,
    };
  }

  const arrivalTime = extractTimeFromText(text);
  const preferredMode = extractPreferredMode(text);
  const lower = text.toLowerCase();
  const stepFree =
    /wheelchair|can't climb|cannot climb|step-free|low floor|low-floor|पायऱ्या|सीढ़ियाँ|व्हीलचेअर|व्हीलचेयर/.test(
      lower
    );
  const lessWalking =
    /less walk|minimal walk|short walk|elderly|senior|कम चल|कमी चाल|ज्येष्ठ|बुजुर्ग/.test(lower);
  const wellLitOnly = /well-lit|well lit|night safe|safe stop|उजेड|रोशनी|सुरक्षित/.test(lower);

  let originText: string | null = null;
  let destinationText: string | null = null;

  // English "from X to Y"
  const fromTo = text.match(/\bfrom\s+([^,]+?)\s+to\s+([^.,!?]+?)(?:\s+by\s+|\s+at\s+|\s+before\s+|$)/i);
  if (fromTo) {
    originText = fromTo[1].trim();
    destinationText = fromTo[2].trim();
  } else {
    const toOnly = text.match(/\b(?:to|reach|go to|visit)\s+([^.,!?]+?)(?:\s+by\s+|\s+at\s+|\s+before\s+|$)/i);
    if (toOnly) {
      destinationText = toOnly[1].replace(/^my\s+/i, '').trim();
    }
  }

  // Handle "exam centre" ambiguity honestly
  const isExamCentre = /exam\s*cent(?:re|er)|परीक्षा\s*केंद्र/i.test(text);
  let matchedOrig = originText ? resolvePlaceMatch(originText, places) : { place: null, note: null };
  let matchedDest = destinationText ? resolvePlaceMatch(destinationText, places) : { place: null, note: null };

  if (!matchedDest.place) {
    // Fallback: scan whole sentence for a known place
    const wholeMatch = resolvePlaceMatch(text, places);
    if (wholeMatch.place && wholeMatch.place.id !== matchedOrig.place?.id) {
      matchedDest = wholeMatch;
      if (!destinationText) destinationText = wholeMatch.place.name;
    }
  }

  let confidenceNote = 'Parsed offline. Please verify all details before planning.';
  if (isExamCentre && !matchedDest.place) {
    destinationText = destinationText || 'Exam centre';
    confidenceNote =
      'Multiple exam centres exist in Chhatrapati Sambhajinagar. Please choose your exact exam venue below.';
  } else if (matchedDest.note) {
    confidenceNote = matchedDest.note;
  } else if (!matchedDest.place && !arrivalTime) {
    confidenceNote = 'Could not clearly identify the destination. Please pick one below.';
  }

  const isJourneyIntent =
    Boolean(matchedDest.place || destinationText || arrivalTime || isExamCentre) ||
    /go to|reach|travel|जायचे|जाना/.test(lower);

  return {
    rawText: text,
    language,
    command: isJourneyIntent ? 'plan_journey' : 'unknown',
    originText,
    destinationText,
    matchedOriginId: matchedOrig.place?.id ?? null,
    matchedDestinationId: matchedDest.place?.id ?? null,
    arrivalTime,
    arrivalDate: null,
    preferredMode,
    accessibility: {
      stepFree,
      lessWalking,
      wellLitOnly,
    },
    confidenceNote,
    parserSource: 'local_rules',
    needsConfirmation: isJourneyIntent,
  };
}

function formatModeSpoken(mode: VoiceJourneyOptionSummary['mode'], routeCodes: string[], lang: Language): string {
  const codeText = routeCodes.length > 0 ? routeCodes.join(' then ') : '';
  if (lang === 'hi') {
    if (mode === 'bus') return codeText ? `बस नंबर ${codeText}` : 'सिटी बस';
    if (mode === 'auto') return 'ऑटो रिक्शा';
    if (mode === 'taxi') return 'टैक्सी या कैब';
    return 'पैदल रास्ता';
  }
  if (lang === 'mr') {
    if (mode === 'bus') return codeText ? `बस क्रमांक ${codeText}` : 'सिटी बस';
    if (mode === 'auto') return 'ऑटो रिक्षा';
    if (mode === 'taxi') return 'टॅक्सी किंवा कॅब';
    return 'चालत जाण्याचा मार्ग';
  }
  if (mode === 'bus') return codeText ? `Bus ${codeText}` : 'City bus';
  if (mode === 'auto') return 'Auto-rickshaw';
  if (mode === 'taxi') return 'Taxi or cab';
  return 'Walking route';
}

export function buildSpokenRecommendation(
  primary: VoiceJourneyOptionSummary,
  backup: VoiceJourneyOptionSummary | null,
  originName: string,
  destName: string,
  lang: Language,
  isViewingBackup = false
): string {
  const vehicle = formatModeSpoken(primary.mode, primary.routeCodes, lang);
  const depText = primary.departureMin !== null ? formatMinutesTo12h(primary.departureMin) : null;
  const leaveText =
    primary.recommendedLeaveMin !== null ? formatMinutesTo12h(primary.recommendedLeaveMin) : null;
  const arrText =
    primary.expectedArrivalMin !== null ? formatMinutesTo12h(primary.expectedArrivalMin) : null;

  if (lang === 'hi') {
    const parts: string[] = [
      isViewingBackup
        ? `बैकअप विकल्प: ${originName} से ${destName} के लिए ${vehicle}।`
        : `${originName} से ${destName} के लिए अनुशंसित विकल्प: ${vehicle}।`,
    ];
    if (primary.boardingStopName) parts.push(`बोर्डिंग स्टॉप: ${primary.boardingStopName}।`);
    if (leaveText) parts.push(`घर से निकलने का समय: ${leaveText}।`);
    if (depText) parts.push(`प्रस्थान समय: ${depText}।`);
    if (arrText) parts.push(`अनुमानित आगमन: ${arrText}।`);
    parts.push(primary.fareRs === 0 ? 'किराया: निःशुल्क।' : `अनुमानित किराया: ${primary.fareRs} रुपये।`);
    if (backup && !isViewingBackup) {
      const backupVeh = formatModeSpoken(backup.mode, backup.routeCodes, 'hi');
      const bDep = backup.departureMin !== null ? ` प्रस्थान ${formatMinutesTo12h(backup.departureMin)}` : '';
      const bArr =
        backup.expectedArrivalMin !== null ? ` आगमन ${formatMinutesTo12h(backup.expectedArrivalMin)}` : '';
      parts.push(`बैकअप विकल्प: ${backupVeh},${bDep},${bArr}, अनुमानित किराया ${backup.fareRs} रुपये।`);
    }
    return parts.join(' ');
  }

  if (lang === 'mr') {
    const parts: string[] = [
      isViewingBackup
        ? `बॅकअप पर्याय: ${originName} ते ${destName} साठी ${vehicle}.`
        : `${originName} ते ${destName} साठी शिफारस केलेला पर्याय: ${vehicle}.`,
    ];
    if (primary.boardingStopName) parts.push(`बस थांबा: ${primary.boardingStopName}.`);
    if (leaveText) parts.push(`घरून निघण्याची वेळ: ${leaveText}.`);
    if (depText) parts.push(`सुटण्याची वेळ: ${depText}.`);
    if (arrText) parts.push(`पोहोचण्याची अंदाजे वेळ: ${arrText}.`);
    parts.push(primary.fareRs === 0 ? 'भाडे: मोफत.' : `अंदाजे भाडे: ${primary.fareRs} रुपये.`);
    if (backup && !isViewingBackup) {
      const backupVeh = formatModeSpoken(backup.mode, backup.routeCodes, 'mr');
      const bDep = backup.departureMin !== null ? ` सुटण्याची वेळ ${formatMinutesTo12h(backup.departureMin)}` : '';
      const bArr =
        backup.expectedArrivalMin !== null ? ` पोहोचण्याची वेळ ${formatMinutesTo12h(backup.expectedArrivalMin)}` : '';
      parts.push(`बॅकअप पर्याय: ${backupVeh},${bDep},${bArr}, अंदाजे भाडे ${backup.fareRs} रुपये.`);
    }
    return parts.join(' ');
  }

  const parts: string[] = [
    isViewingBackup
      ? `Backup route from ${originName} to ${destName}: ${vehicle}.`
      : `Recommended route from ${originName} to ${destName}: ${vehicle}.`,
  ];
  if (primary.boardingStopName) parts.push(`Boarding stop: ${primary.boardingStopName}.`);
  if (leaveText) parts.push(`Leave home at ${leaveText}.`);
  if (depText) parts.push(`Departure at ${depText}.`);
  if (arrText) parts.push(`Expected arrival at ${arrText}.`);
  parts.push(primary.fareRs === 0 ? 'Fare: Free.' : `Estimated fare: ${primary.fareRs} rupees.`);
  if (backup && !isViewingBackup) {
    const backupVeh = formatModeSpoken(backup.mode, backup.routeCodes, 'en');
    const bDep = backup.departureMin !== null ? `departing ${formatMinutesTo12h(backup.departureMin)}` : '';
    const bArr =
      backup.expectedArrivalMin !== null ? `arriving ${formatMinutesTo12h(backup.expectedArrivalMin)}` : '';
    const timingClause = [bDep, bArr].filter(Boolean).join(', ');
    parts.push(
      `Backup option: ${backupVeh}${timingClause ? `, ${timingClause}` : ''}, fare ${backup.fareRs} rupees.`
    );
  }
  return parts.join(' ');
}
