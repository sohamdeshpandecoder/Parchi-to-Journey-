import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCAL_PLACES } from '../data/demoTransport';
import {
  buildLocalVoiceInterpretation,
  buildSpokenRecommendation,
  classifyMicrophoneError,
  detectSpokenLanguage,
  extractTimeFromText,
  matchLocalCommand,
} from './voiceAssistant';
import type { VoiceJourneyOptionSummary } from '../types/journey';

const SAMPLE_PRIMARY: VoiceJourneyOptionSummary = {
  mode: 'bus',
  title: 'Bus DEMO-101',
  routeCodes: ['DEMO-101'],
  boardingStopName: 'Railway Station',
  exitStopName: 'Ghati Hospital Gate',
  departureMin: 8 * 60 + 15,
  recommendedLeaveMin: 8 * 60 + 5,
  expectedArrivalMin: 8 * 60 + 38,
  fareRs: 15,
  totalMinutes: 33,
  walkMinutes: 8,
  dataBadge: 'DEMO DATA',
};

const SAMPLE_BACKUP: VoiceJourneyOptionSummary = {
  mode: 'bus',
  title: 'Bus DEMO-102',
  routeCodes: ['DEMO-102'],
  boardingStopName: 'Railway Station',
  exitStopName: 'Ghati Hospital Gate',
  departureMin: 8 * 60 + 30,
  recommendedLeaveMin: 8 * 60 + 20,
  expectedArrivalMin: 8 * 60 + 52,
  fareRs: 15,
  totalMinutes: 32,
  walkMinutes: 8,
  dataBadge: 'DEMO DATA',
};

test('detects English, Hindi, and Marathi utterances accurately', () => {
  assert.equal(detectSpokenLanguage('I want to go to Government Medical College.', 'en'), 'en');
  assert.equal(detectSpokenLanguage('मुझे रेलवे स्टेशन जाना है।', 'en'), 'hi');
  assert.equal(detectSpokenLanguage('मला बसने कॉलेजला जायचे आहे.', 'en'), 'mr');
});

test('parses English destination request for Government Medical College with confirmation required', () => {
  const res = buildLocalVoiceInterpretation(
    'I want to go to Government Medical College.',
    'en',
    LOCAL_PLACES
  );
  assert.equal(res.language, 'en');
  assert.equal(res.command, 'plan_journey');
  assert.equal(res.matchedDestinationId, 'place-gmc');
  assert.equal(res.needsConfirmation, true);
});

test('parses Hindi destination request for Railway Station', () => {
  const res = buildLocalVoiceInterpretation('मुझे रेलवे स्टेशन जाना है।', 'en', LOCAL_PLACES);
  assert.equal(res.language, 'hi');
  assert.equal(res.command, 'plan_journey');
  assert.equal(res.matchedDestinationId, 'place-railway');
  assert.equal(res.needsConfirmation, true);
});

test('parses Marathi bus request to college with mode preference', () => {
  const res = buildLocalVoiceInterpretation('मला बसने कॉलेजला जायचे आहे.', 'en', LOCAL_PLACES);
  assert.equal(res.language, 'mr');
  assert.equal(res.command, 'plan_journey');
  assert.equal(res.preferredMode, 'bus');
  assert.equal(res.matchedDestinationId, 'place-geca');
  assert.equal(res.needsConfirmation, true);
});

test('handles exam centre arrival time without inventing an unverified centre', () => {
  const res = buildLocalVoiceInterpretation(
    'I need to reach my exam centre by 9 AM.',
    'en',
    LOCAL_PLACES
  );
  assert.equal(res.command, 'plan_journey');
  assert.equal(res.arrivalTime, '09:00');
  assert.equal(res.matchedDestinationId, null);
  assert.equal(res.needsConfirmation, true);
  assert.match(res.confidenceNote, /exam centre/i);
});

test('extracts AM/PM, 24h, and Devanagari time expressions', () => {
  assert.equal(extractTimeFromText('by 9 AM'), '09:00');
  assert.equal(extractTimeFromText('at 2:45 pm'), '14:45');
  assert.equal(extractTimeFromText('reach by 08:30'), '08:30');
  assert.equal(extractTimeFromText('सकाळी ९ वाजता'), '09:00');
  assert.equal(extractTimeFromText('शाम 7 बजे'), '19:00');
});

test('matches multilingual voice commands (backup, missed bus, repeat, less walking, modes, safety)', () => {
  assert.equal(matchLocalCommand('Show backup route'), 'show_backup');
  assert.equal(matchLocalCommand('Show my backup route.'), 'show_backup');
  assert.equal(matchLocalCommand('बैकअप रूट दिखाओ'), 'show_backup');
  assert.equal(matchLocalCommand('पर्यायी मार्ग दाखवा'), 'show_backup');

  assert.equal(matchLocalCommand('I missed my bus'), 'missed_bus');
  assert.equal(matchLocalCommand('I missed my bus.'), 'missed_bus');
  assert.equal(matchLocalCommand('मेरी बस छूट गई'), 'missed_bus');
  assert.equal(matchLocalCommand('माझी बस चुकली'), 'missed_bus');

  assert.equal(matchLocalCommand('Repeat instructions'), 'repeat_instructions');
  assert.equal(matchLocalCommand('Read my journey instructions.'), 'repeat_instructions');
  assert.equal(matchLocalCommand('दोबारा बताओ'), 'repeat_instructions');
  assert.equal(matchLocalCommand('पुन्हा सांगा'), 'repeat_instructions');

  assert.equal(matchLocalCommand('Find a route with less walking'), 'less_walking');
  assert.equal(matchLocalCommand('Find a route with less walking.'), 'less_walking');
  assert.equal(matchLocalCommand('कम चलने वाला रास्ता बताओ'), 'less_walking');
  assert.equal(matchLocalCommand('कमी चालण्याचा मार्ग दाखवा'), 'less_walking');

  assert.equal(matchLocalCommand('Find the cheapest auto.'), 'switch_mode_auto');
  assert.equal(matchLocalCommand('सस्ता ऑटो दिखाओ'), 'switch_mode_auto');
  assert.equal(matchLocalCommand('Show me a cab.'), 'switch_mode_taxi');
  assert.equal(matchLocalCommand('कॅब दाखवा'), 'switch_mode_taxi');
  assert.equal(matchLocalCommand('Show bus options.'), 'switch_mode_bus');
  assert.equal(matchLocalCommand('बस पर्याय दाखवा'), 'switch_mode_bus');

  assert.equal(matchLocalCommand('Show my emergency contacts.'), 'show_emergency_contacts');
  assert.equal(matchLocalCommand('आपातकालीन संपर्क'), 'show_emergency_contacts');
  assert.equal(matchLocalCommand('Trigger SOS'), 'open_sos_confirm');
  assert.equal(matchLocalCommand('एसओएस अलर्ट'), 'open_sos_confirm');
});

test('parses all hackathon journey utterances accurately with confirmation required', () => {
  const railway = buildLocalVoiceInterpretation(
    'Take me to the railway station.',
    'en',
    LOCAL_PLACES
  );
  assert.equal(railway.command, 'plan_journey');
  assert.equal(railway.matchedDestinationId, 'place-railway');
  assert.equal(railway.needsConfirmation, true);

  const reachBy9 = buildLocalVoiceInterpretation(
    'I need to reach by 9 AM.',
    'en',
    LOCAL_PLACES
  );
  assert.equal(reachBy9.command, 'plan_journey');
  assert.equal(reachBy9.arrivalTime, '09:00');
  assert.equal(reachBy9.needsConfirmation, true);
});

test('builds complete spoken recommendations in English, Hindi, and Marathi with backup details', () => {
  const en = buildSpokenRecommendation(
    SAMPLE_PRIMARY,
    SAMPLE_BACKUP,
    'Railway Station',
    'Government Medical College',
    'en'
  );
  assert.match(en, /DEMO-101/);
  assert.match(en, /Railway Station/);
  assert.match(en, /15 rupees/);
  assert.match(en, /Backup option: Bus DEMO-102/);

  const hi = buildSpokenRecommendation(
    SAMPLE_PRIMARY,
    SAMPLE_BACKUP,
    'रेलवे स्टेशन',
    'घाटी अस्पताल',
    'hi'
  );
  assert.match(hi, /DEMO-101/);
  assert.match(hi, /15 रुपये/);
  assert.match(hi, /बैकअप विकल्प/);

  const mr = buildSpokenRecommendation(
    SAMPLE_PRIMARY,
    SAMPLE_BACKUP,
    'रेल्वे स्टेशन',
    'घाटी रुग्णालय',
    'mr'
  );
  assert.match(mr, /DEMO-101/);
  assert.match(mr, /15 रुपये/);
  assert.match(mr, /बॅकअप पर्याय/);
});

test('classifies microphone permission, HTTPS, hardware, and speech errors separately', () => {
  const denied1 = classifyMicrophoneError('NotAllowedError');
  assert.equal(denied1.kind, 'permission_denied');
  assert.equal(denied1.denied, true);
  assert.match(denied1.message, /Allow/);

  const denied2 = classifyMicrophoneError('not-allowed');
  assert.equal(denied2.kind, 'permission_denied');
  assert.equal(denied2.denied, true);

  const sec = classifyMicrophoneError('SecurityError');
  assert.equal(sec.kind, 'insecure_context');
  assert.equal(sec.insecure, true);
  assert.match(sec.message, /HTTPS/);

  const missing = classifyMicrophoneError('NotFoundError');
  assert.equal(missing.kind, 'no_device');
  assert.equal(missing.denied, false);

  const busy = classifyMicrophoneError('NotReadableError');
  assert.equal(busy.kind, 'device_busy');
  assert.equal(busy.denied, false);

  const noSpeech = classifyMicrophoneError('no-speech');
  assert.equal(noSpeech.kind, 'no_speech');
  assert.equal(noSpeech.denied, false);

  const network = classifyMicrophoneError('network');
  assert.equal(network.kind, 'network');
  assert.equal(network.denied, false);
});

