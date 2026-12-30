import type { Language } from '../types/journey';

export const INSTRUCTION_COPY: Record<
  Language,
  {
    plannerTitle: string;
    plannerSubtitle: string;
    originLabel: string;
    destLabel: string;
    useGps: string;
    reverse: string;
    findRoutes: string;
    leaveNow: string;
    arriveBy: string;
    rankingTitle: string;
    noLiveTracking: string;
    conductorNotePrefix: string;
    conductorPhrase: (stopName: string) => string;
  }
> = {
  en: {
    plannerTitle: 'Plan a City Journey',
    plannerSubtitle: 'Compare city bus, walking, auto-rickshaw, and taxi options across Chhatrapati Sambhajinagar.',
    originLabel: 'From (Origin)',
    destLabel: 'To (Destination)',
    useGps: 'Use My Location',
    reverse: 'Reverse',
    findRoutes: 'Compare Journeys',
    leaveNow: 'Leave now',
    arriveBy: 'Arrive by',
    rankingTitle: 'Sort options by',
    noLiveTracking: 'No live GPS tracking. Published/DEMO bus data and indicative estimates are clearly labelled.',
    conductorNotePrefix: 'Show to bus conductor (Marathi)',
    conductorPhrase: (stop) => `Please, I need to get off at ${stop}. Please tell me when the stop arrives. Thank you.`,
  },
  mr: {
    plannerTitle: 'शहरातील प्रवास नियोजन',
    plannerSubtitle: 'छत्रपती संभाजीनगरमध्ये बस, चालणे, रिक्षा आणि टॅक्सी पर्यायांची तुलना करा.',
    originLabel: 'कुठून (सुरुवात)',
    destLabel: 'कुठे (ठिकाण)',
    useGps: 'माझे स्थान वापरा',
    reverse: 'अदलाबदल',
    findRoutes: 'पर्याय शोधा',
    leaveNow: 'आत्ता निघा',
    arriveBy: 'या वेळेपर्यंत पोहोचा',
    rankingTitle: 'पर्याय क्रमवारी',
    noLiveTracking: 'थेट GPS ट्रॅकिंग उपलब्ध नाही. प्रत्येक पर्यायाचा डेटा प्रकार स्पष्ट दाखवला आहे.',
    conductorNotePrefix: 'बस वाहकाला दाखवा (मराठी)',
    conductorPhrase: (stop) => `कृपया मला ${stop} येथे उतरायचे आहे. थांबा आल्यावर सांगा. धन्यवाद.`,
  },
  hi: {
    plannerTitle: 'शहर यात्रा योजना',
    plannerSubtitle: 'छत्रपति संभाजीनगर में बस, पैदल, ऑटो और टैक्सी विकल्पों की तुलना करें।',
    originLabel: 'कहाँ से (शुरुआत)',
    destLabel: 'कहाँ तक (गंतव्य)',
    useGps: 'मेरा स्थान उपयोग करें',
    reverse: 'बदलें',
    findRoutes: 'यात्रा विकल्प देखें',
    leaveNow: 'अभी निकलें',
    arriveBy: 'इस समय तक पहुँचें',
    rankingTitle: 'विकल्प क्रमबद्ध करें',
    noLiveTracking: 'लाइव GPS ट्रैकिंग उपलब्ध नहीं है। हर परिणाम का डेटा प्रकार स्पष्ट लिखा है।',
    conductorNotePrefix: 'बस कंडक्टर को दिखाएं (मराठी कार्ड)',
    conductorPhrase: (stop) => `कृपया मुझे ${stop} पर उतरना है। स्टॉप आने पर बता दें। धन्यवाद।`,
  },
};
