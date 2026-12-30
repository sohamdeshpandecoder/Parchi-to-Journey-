import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { LOCAL_PLACES } from '../data/demoTransport';
import { useSpeechEngine } from '../hooks/useSpeechEngine';
import { formatMinutesTo12h, getIndiaNow } from '../lib/planner';
import {
  buildLocalVoiceInterpretation,
  buildSpokenRecommendation,
  matchLocalCommand,
  VOICE_EXAMPLE_UTTERANCES,
  VOICE_UI_COPY,
} from '../lib/voiceAssistant';
import type {
  ActiveJourneyVoiceSnapshot,
  Language,
  VoiceAppliedJourneyRequest,
  VoiceIntentCommand,
  VoiceParsedRequest,
  VoicePreferredMode,
} from '../types/journey';

interface VoiceAssistantDrawerProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  activeSnapshot: ActiveJourneyVoiceSnapshot | null;
  onConfirmJourney: (req: VoiceAppliedJourneyRequest) => void;
  onExecuteCommand: (command: VoiceIntentCommand) => void;
  emergencyContactsCount?: number;
  geminiAvailable: boolean | null;
}

export function VoiceAssistantDrawer({
  language,
  onChangeLanguage,
  activeSnapshot,
  onConfirmJourney,
  onExecuteCommand,
  emergencyContactsCount = 0,
  geminiAvailable,
}: VoiceAssistantDrawerProps) {
  const [open, setOpen] = useState(false);
  const [manualText, setManualText] = useState('');
  const [interpreting, setInterpreting] = useState(false);
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const [commandFeedback, setCommandFeedback] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<VoiceParsedRequest | null>(null);
  const [autoListen, setAutoListen] = useState<boolean>(true);
  const [pendingSensitiveAction, setPendingSensitiveAction] = useState<
    'ask_sos_confirm' | 'ask_demo_ride' | null
  >(null);
  const [chatHistory, setChatHistory] = useState<
    Array<{
      id: string;
      role: 'user' | 'assistant';
      text: string;
      source?: 'gemini' | 'fallback';
      lang?: Language;
    }>
  >([]);

  // Editable confirmation state (preserved & merged across multi-turn conversation!)
  const [editOriginId, setEditOriginId] = useState<string>('');
  const [editDestId, setEditDestId] = useState<string>('');
  const [editArrivalTime, setEditArrivalTime] = useState<string>('');
  const [editMode, setEditMode] = useState<VoicePreferredMode>('any');
  const [editStepFree, setEditStepFree] = useState<boolean>(false);
  const [editLessWalk, setEditLessWalk] = useState<boolean>(false);
  const [editWellLit, setEditWellLit] = useState<boolean>(false);
  const [autoSpeakNextSnapshot, setAutoSpeakNextSnapshot] = useState<boolean>(false);
  const lastSpokenSnapshotTs = useRef<number>(0);
  const awaitingCommandSpeakRef = useRef<'none' | 'backup' | 'updated'>('none');
  const openRef = useRef<boolean>(open);
  const autoListenRef = useRef<boolean>(autoListen);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const usedVoiceThisTurnRef = useRef<boolean>(false);
  const chatHistoryRef = useRef(chatHistory);

  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(() => {
    autoListenRef.current = autoListen;
  }, [autoListen]);
  useEffect(() => {
    chatHistoryRef.current = chatHistory;
    chatScrollRef.current?.scrollTo({ top: chatScrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [chatHistory]);

  const {
    sttSupported,
    ttsSupported,
    isSecure,
    permissionState,
    speechState,
    interimTranscript,
    errorMessage,
    errorKind,
    ttsVoiceNotice,
    clearError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  } = useSpeechEngine();

  const copy = VOICE_UI_COPY[language];

  const getSpokenTextForSnapshot = useCallback(
    (snap: ActiveJourneyVoiceSnapshot, forceBackup = false): string | null => {
      const useBackup = forceBackup || snap.activeKind === 'backup';
      const target = useBackup && snap.backup ? snap.backup : snap.primary;
      if (!target) return null;
      return buildSpokenRecommendation(
        target,
        useBackup ? null : snap.backup,
        snap.originName,
        snap.destinationName,
        language,
        useBackup && Boolean(snap.backup)
      );
    },
    [language]
  );

  // Automatically read the REAL planner result aloud after confirmed voice planning or voice commands
  useEffect(() => {
    if (!activeSnapshot) return;
    if (activeSnapshot.updatedAt <= lastSpokenSnapshotTs.current) return;

    if (autoSpeakNextSnapshot) {
      const text = getSpokenTextForSnapshot(activeSnapshot);
      if (text) {
        lastSpokenSnapshotTs.current = activeSnapshot.updatedAt;
        setAutoSpeakNextSnapshot(false);
        awaitingCommandSpeakRef.current = 'none';
        speak(text, language);
      }
      return;
    }

    if (awaitingCommandSpeakRef.current !== 'none') {
      const forceBackup = awaitingCommandSpeakRef.current === 'backup';
      const text = getSpokenTextForSnapshot(activeSnapshot, forceBackup);
      if (text) {
        lastSpokenSnapshotTs.current = activeSnapshot.updatedAt;
        awaitingCommandSpeakRef.current = 'none';
        speak(text, language);
      }
    }
  }, [activeSnapshot, autoSpeakNextSnapshot, getSpokenTextForSnapshot, language, speak]);

  // Escape key closes drawer safely
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopListening();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stopListening]);

  const populateConfirmationForm = useCallback((parsed: VoiceParsedRequest) => {
    setPendingConfirm(parsed);
    setEditOriginId(parsed.matchedOriginId ?? '');
    setEditDestId(parsed.matchedDestinationId ?? '');
    setEditArrivalTime(parsed.arrivalTime ?? '');
    setEditMode(parsed.preferredMode);
    setEditStepFree(parsed.accessibility.stepFree);
    setEditLessWalk(parsed.accessibility.lessWalking);
    setEditWellLit(parsed.accessibility.wellLitOnly);
  }, []);

  const handleDispatchCommand = useCallback(
    (cmd: VoiceIntentCommand, lang: Language) => {
      setPendingConfirm(null);
      setApiNotice(null);

      if (cmd === 'repeat_instructions') {
        if (!activeSnapshot) {
          setCommandFeedback(VOICE_UI_COPY[lang].noJourneyYet);
          return;
        }
        const text = getSpokenTextForSnapshot(activeSnapshot);
        if (text) {
          setCommandFeedback(
            lang === 'hi'
              ? 'यात्रा सुझाव फिर से पढ़ा जा रहा है।'
              : lang === 'mr'
                ? 'प्रवास माहिती पुन्हा वाचून दाखवत आहे.'
                : 'Repeating your journey recommendation.'
          );
          speak(text, lang);
        }
        return;
      }

      if (cmd === 'show_backup') {
        if (!activeSnapshot || !activeSnapshot.backup) {
          const msg =
            lang === 'hi'
              ? 'इस यात्रा के लिए कोई बैकअप मार्ग उपलब्ध नहीं है।'
              : lang === 'mr'
                ? 'या प्रवासासाठी कोणताही बॅकअप मार्ग उपलब्ध नाही.'
                : 'No backup route is available for the current journey yet.';
          setCommandFeedback(msg);
          speak(msg, lang);
          return;
        }
        awaitingCommandSpeakRef.current = 'backup';
        onExecuteCommand('show_backup');
        setCommandFeedback(
          lang === 'hi'
            ? 'बैकअप मार्ग दिखाया जा रहा है।'
            : lang === 'mr'
              ? 'बॅकअप मार्ग दाखवत आहे.'
              : 'Switched to the backup route.'
        );
        return;
      }

      if (cmd === 'missed_bus') {
        if (!activeSnapshot) {
          setCommandFeedback(VOICE_UI_COPY[lang].noJourneyYet);
          return;
        }
        awaitingCommandSpeakRef.current = 'updated';
        onExecuteCommand('missed_bus');
        setCommandFeedback(
          lang === 'hi'
            ? 'अगली उपलब्ध बस या बैकअप विकल्प की गणना की जा रही है।'
            : lang === 'mr'
              ? 'पुढील उपलब्ध बस किंवा बॅकअप पर्याय शोधत आहे.'
              : 'Checking the next qualifying departure or backup route.'
        );
        return;
      }

      if (cmd === 'show_emergency_contacts') {
        onExecuteCommand('show_emergency_contacts');
        const msg =
          lang === 'hi'
            ? `आपके आपातकालीन संपर्क खोले गए हैं। ${emergencyContactsCount} संपर्क सहेजे गए हैं।`
            : lang === 'mr'
              ? `तुमचे आपत्कालीन संपर्क उघडले आहेत. ${emergencyContactsCount} संपर्क जतन आहेत.`
              : `Opened Emergency Contacts. ${emergencyContactsCount} contact${emergencyContactsCount === 1 ? '' : 's'} saved on this device.`;
        setCommandFeedback(msg);
        speak(msg, lang);
        return;
      }

      if (cmd === 'open_sos_confirm') {
        onExecuteCommand('open_sos_confirm');
        const msg =
          lang === 'hi'
            ? 'SOS पुष्टि विंडो खोली गई है। भेजने से पहले कृपया पुष्टि करें।'
            : lang === 'mr'
              ? 'SOS खात्री विंडो उघडली आहे. पाठवण्यापूर्वी कृपया खात्री करा.'
              : 'Opened SOS confirmation dialog. No alert has been sent — please confirm on screen first.';
        setCommandFeedback(msg);
        speak(msg, lang);
        return;
      }

      if (cmd === 'switch_mode_auto' || cmd === 'switch_mode_taxi' || cmd === 'switch_mode_bus') {
        awaitingCommandSpeakRef.current = 'updated';
        onExecuteCommand(cmd);
        const modeWord =
          cmd === 'switch_mode_auto'
            ? lang === 'hi' ? 'ऑटो-रिक्शा' : lang === 'mr' ? 'ऑटो-रिक्षा' : 'cheapest auto-rickshaw'
            : cmd === 'switch_mode_taxi'
              ? lang === 'hi' ? 'टैक्सी / कैब' : lang === 'mr' ? 'टॅक्सी / कॅब' : 'cab / taxi'
              : lang === 'hi' ? 'बस विकल्प' : lang === 'mr' ? 'बस पर्याय' : 'bus options';
        setCommandFeedback(
          lang === 'hi'
            ? `${modeWord} दिखाए जा रहे हैं।`
            : lang === 'mr'
              ? `${modeWord} दाखवत आहे.`
              : `Showing ${modeWord} in the journey planner.`
        );
        return;
      }

      if (cmd === 'less_walking') {
        if (!activeSnapshot) {
          setCommandFeedback(VOICE_UI_COPY[lang].noJourneyYet);
          return;
        }
        awaitingCommandSpeakRef.current = 'updated';
        onExecuteCommand('less_walking');
        setCommandFeedback(
          lang === 'hi'
            ? 'कम पैदल चलने वाले मार्गों को प्राथमिकता दी गई है।'
            : lang === 'mr'
              ? 'कमी चालण्याच्या मार्गांना प्राधान्य दिले आहे.'
              : 'Updated planner to prioritise less walking.'
        );
      }
    },
    [activeSnapshot, emergencyContactsCount, getSpokenTextForSnapshot, onExecuteCommand, speak]
  );

  const interpretUtterance = useCallback(
    async (rawText: string, fromVoice = false) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;
      usedVoiceThisTurnRef.current = fromVoice;
      clearError();
      setApiNotice(null);
      setCommandFeedback(null);
      setPendingSensitiveAction(null);

      const userTurnId = `u-${Date.now()}`;
      const priorHistory = chatHistoryRef.current.slice(-10).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      setChatHistory((prev) => [
        ...prev,
        { id: userTurnId, role: 'user', text: cleaned, lang: language },
      ]);

      const activeJourneyContext = activeSnapshot?.primary
        ? {
            originName: activeSnapshot.originName,
            destinationName: activeSnapshot.destinationName,
            activeModeLabel: activeSnapshot.primary.title,
            boardingStop: activeSnapshot.primary.boardingStopName,
            departureLabel:
              activeSnapshot.primary.departureMin !== null
                ? formatMinutesTo12h(activeSnapshot.primary.departureMin)
                : null,
            arrivalLabel:
              activeSnapshot.primary.expectedArrivalMin !== null
                ? formatMinutesTo12h(activeSnapshot.primary.expectedArrivalMin)
                : null,
            fareRs: activeSnapshot.primary.fareRs,
            durationMin: activeSnapshot.primary.totalMinutes,
            backupSummary: activeSnapshot.backup
              ? `${activeSnapshot.backup.title}, fare Rs ${activeSnapshot.backup.fareRs}, duration ${activeSnapshot.backup.totalMinutes} min`
              : null,
          }
        : undefined;

      const scheduleAutoResume = (targetLang: Language) => {
        if (usedVoiceThisTurnRef.current && autoListenRef.current && openRef.current && sttSupported && isSecure) {
          void startListening(targetLang, (nextTranscript) => {
            setManualText(nextTranscript);
            void interpretUtterance(nextTranscript, true);
          });
        }
      };

      setInterpreting(true);
      try {
        const res = await fetch('/api/voice-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(18000),
          body: JSON.stringify({
            message: cleaned,
            history: priorHistory,
            preferredLanguage: language,
            todayDate: getIndiaNow().dateStr,
            activeJourney: activeJourneyContext,
          }),
        });

        const payload = (await res.json()) as {
          response?: {
            reply: string;
            language: Language;
            suggestedAction: string;
            readyToPlan: boolean;
            extractedJourney: {
              originText: string | null;
              destinationText: string | null;
              matchedOriginId: string | null;
              matchedDestinationId: string | null;
              arrivalTime: string | null;
              arrivalDate: string | null;
              preferredMode: VoicePreferredMode;
              accessibility: {
                stepFree: boolean;
                lessWalking: boolean;
                wellLitOnly: boolean;
              };
            };
          };
          error?: string;
        };

        if (!res.ok || !payload.response) {
          throw new Error(payload.error || 'Gemini voice conversation service unavailable.');
        }

        const replyData = payload.response;
        const replyLang = replyData.language;
        if (replyLang !== language) {
          onChangeLanguage(replyLang);
        }

        setChatHistory((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: replyData.reply,
            source: 'gemini',
            lang: replyLang,
          },
        ]);

        // Merge extracted slots across turns so follow-ups keep earlier date/time/destination!
        const ej = replyData.extractedJourney;
        const mergedOrigin = ej.matchedOriginId ?? editOriginId;
        const mergedDest = ej.matchedDestinationId ?? editDestId;
        const mergedTime = ej.arrivalTime ?? editArrivalTime;
        const mergedMode = ej.preferredMode !== 'any' ? ej.preferredMode : editMode;
        const mergedStepFree = ej.accessibility.stepFree || editStepFree;
        const mergedLessWalk = ej.accessibility.lessWalking || editLessWalk;
        const mergedWellLit = ej.accessibility.wellLitOnly || editWellLit;

        if (
          ej.matchedOriginId ||
          ej.matchedDestinationId ||
          ej.arrivalTime ||
          ej.arrivalDate ||
          ej.preferredMode !== 'any' ||
          ej.accessibility.stepFree ||
          ej.accessibility.lessWalking ||
          ej.accessibility.wellLitOnly
        ) {
          setEditOriginId(mergedOrigin);
          setEditDestId(mergedDest);
          setEditArrivalTime(mergedTime);
          setEditMode(mergedMode);
          setEditStepFree(mergedStepFree);
          setEditLessWalk(mergedLessWalk);
          setEditWellLit(mergedWellLit);
        }

        if (replyData.readyToPlan || ej.matchedDestinationId || ej.destinationText) {
          setPendingConfirm({
            rawText: cleaned,
            language: replyLang,
            command: 'plan_journey',
            originText: ej.originText,
            destinationText: ej.destinationText,
            matchedOriginId: mergedOrigin || null,
            matchedDestinationId: mergedDest || null,
            arrivalTime: mergedTime || null,
            arrivalDate: ej.arrivalDate ?? pendingConfirm?.arrivalDate ?? getIndiaNow().dateStr,
            preferredMode: mergedMode,
            accessibility: {
              stepFree: mergedStepFree,
              lessWalking: mergedLessWalk,
              wellLitOnly: mergedWellLit,
            },
            confidenceNote: '',
            parserSource: 'gemini',
            needsConfirmation: true,
          });
        }

        const action = replyData.suggestedAction;
        if (action === 'ask_sos_confirm' || action === 'ask_demo_ride') {
          setPendingSensitiveAction(action);
        } else if (action === 'show_backup' && activeSnapshot?.backup) {
          onExecuteCommand('show_backup');
        } else if (action === 'missed_bus' && activeSnapshot) {
          onExecuteCommand('missed_bus');
        } else if (action === 'less_walking') {
          onExecuteCommand('less_walking');
        } else if (action === 'switch_mode_bus' || action === 'switch_mode_auto' || action === 'switch_mode_taxi') {
          onExecuteCommand(action);
        } else if (action === 'ask_emergency_contacts') {
          onExecuteCommand('show_emergency_contacts');
        }

        setInterpreting(false);
        speak(replyData.reply, replyLang, () => {
          scheduleAutoResume(replyLang);
        });
      } catch (err) {
        // Honest fallback — NEVER pretend predefined logic is Gemini!
        const reason =
          err instanceof Error
            ? err.message
            : 'Could not reach Gemini voice conversation service.';
        setApiNotice(`Gemini unavailable: ${reason}`);
        const directCmd = matchLocalCommand(cleaned);
        if (directCmd) {
          setInterpreting(false);
          const local = buildLocalVoiceInterpretation(cleaned, language, LOCAL_PLACES);
          handleDispatchCommand(directCmd, local.language);
          setChatHistory((prev) => [
            ...prev,
            {
              id: `f-${Date.now()}`,
              role: 'assistant',
              text: `[Offline fallback — Gemini unavailable] Ran local command: ${directCmd.replace(/_/g, ' ')}.`,
              source: 'fallback',
              lang: local.language,
            },
          ]);
          return;
        }
        const fallback = buildLocalVoiceInterpretation(cleaned, language, LOCAL_PLACES);
        if (fallback.language !== language) {
          onChangeLanguage(fallback.language);
        }
        populateConfirmationForm(fallback);
        const honestFallbackMsg =
          fallback.language === 'hi'
            ? 'अभी Gemini AI उपलब्ध नहीं है, इसलिए मैंने ऑफ़लाइन नियम से आपकी जानकारी भरी है। कृपया नीचे जांच कर पुष्टि करें।'
            : fallback.language === 'mr'
              ? 'सध्या Gemini AI उपलब्ध नाही, त्यामुळे मी ऑफलाइन नियमांनी माहिती भरली आहे. कृपया खाली तपासून खात्री करा.'
              : 'Gemini AI is currently unavailable, so I used basic offline matching instead. Please review the form below and try again shortly.';
        setChatHistory((prev) => [
          ...prev,
          {
            id: `f-${Date.now()}`,
            role: 'assistant',
            text: honestFallbackMsg,
            source: 'fallback',
            lang: fallback.language,
          },
        ]);
        setInterpreting(false);
        speak(honestFallbackMsg, fallback.language);
      }
    },
    [
      activeSnapshot,
      clearError,
      editArrivalTime,
      editDestId,
      editLessWalk,
      editMode,
      editOriginId,
      editStepFree,
      editWellLit,
      handleDispatchCommand,
      isSecure,
      language,
      onChangeLanguage,
      onExecuteCommand,
      pendingConfirm?.arrivalDate,
      populateConfirmationForm,
      speak,
      startListening,
      sttSupported,
    ]
  );

  const handleMicToggle = () => {
    if (speechState === 'listening' || speechState === 'requesting_permission') {
      stopListening();
      return;
    }
    if (speechState === 'speaking') {
      stopSpeaking();
      return;
    }
    // Call startListening directly in the click handler so the browser permission popup is allowed
    void startListening(language, (transcript) => {
      setManualText(transcript);
      void interpretUtterance(transcript, true);
    });
  };

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!manualText.trim()) return;
    const text = manualText;
    setManualText('');
    void interpretUtterance(text, false);
  };

  const handleConfirmAndPlan = () => {
    if (!editDestId) return;
    setAutoSpeakNextSnapshot(true);
    setCommandFeedback(null);
    onConfirmJourney({
      id: Date.now(),
      originId: editOriginId || null,
      destinationId: editDestId,
      arrivalTime: editArrivalTime || null,
      arrivalDate: pendingConfirm?.arrivalDate ?? getIndiaNow().dateStr,
      preferredMode: editMode,
      stepFree: editStepFree,
      lessWalking: editLessWalk,
      wellLitOnly: editWellLit,
      language,
      autoSpeak: true,
    });
    setPendingConfirm(null);
    setCommandFeedback(
      language === 'hi'
        ? 'यात्रा प्लैनर अपडेट किया गया है।'
        : language === 'mr'
          ? 'प्रवास प्लॅनर अपडेट केला आहे.'
          : 'Planned using the main journey engine.'
    );
  };

  const activeSpokenPreview = activeSnapshot ? getSpokenTextForSnapshot(activeSnapshot) : null;

  const isRequestingPerm = speechState === 'requesting_permission';
  const isBusy = interpreting || speechState === 'listening' || isRequestingPerm;
  const permissionRequestLabel =
    language === 'hi'
      ? 'माइक्रोफ़ोन अनुमति की प्रतीक्षा है…'
      : language === 'mr'
        ? 'मायक्रोफोन परवानगीची प्रतीक्षा आहे…'
        : 'Waiting for microphone permission…';
  const statusLabel = interpreting
    ? copy.processing
    : isRequestingPerm
      ? permissionRequestLabel
      : speechState === 'listening'
        ? copy.listening
        : speechState === 'speaking'
          ? copy.speaking
          : copy.tapToSpeak;

  return (
    <>
      {/* Accessible Floating Mic Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open multilingual voice assistant"
        aria-expanded={open}
        className={`fixed bottom-[76px] right-4 z-40 inline-flex min-h-[54px] items-center gap-2 rounded-full px-4 py-3 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.98] md:bottom-6 md:right-6 ${
          speechState === 'listening'
            ? 'bg-emerald-600 ring-4 ring-emerald-300/60'
            : 'bg-[#0D7377] hover:bg-[#0B5F63] dark:bg-teal-500 dark:text-[#071120] dark:hover:bg-teal-400'
        }`}
      >
        <Mic className="h-5 w-5 shrink-0" />
        <span className="hidden sm:inline">{copy.title}</span>
      </button>

      {/* Slide-up Voice Assistant Dialog */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#071120]/55 p-0 backdrop-blur-[2px] sm:items-end sm:justify-end sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={copy.title}
        >
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#0F1E35] sm:max-w-md sm:rounded-2xl">
            {/* Panel Header */}
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#0F1E35]">
              <div>
                <h2 className={`text-lg font-bold text-[#0B1F3A] dark:text-white ${language !== 'en' ? 'font-marathi' : ''}`}>
                  {copy.title}
                </h2>
                <p className={`text-xs text-slate-600 dark:text-slate-300 ${language !== 'en' ? 'font-marathi' : ''}`}>
                  {copy.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopListening();
                  setOpen(false);
                }}
                aria-label="Close voice assistant"
                className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#0B1F3A] dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {/* Language Selector */}
              <div
                role="group"
                aria-label="Voice language"
                className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-[#0B1628]"
              >
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'hi', label: 'हिंदी' },
                    { id: 'mr', label: 'मराठी' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={language === item.id}
                    onClick={() => onChangeLanguage(item.id)}
                    className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                      item.id !== 'en' ? 'font-marathi' : ''
                    } ${
                      language === item.id
                        ? 'bg-[#0B1F3A] text-white dark:bg-teal-400 dark:text-[#071120]'
                        : 'text-slate-700 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Microphone Control Hub */}
              <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-[#F4F7FA] px-4 py-5 text-center dark:border-slate-700 dark:bg-[#0B1628]">
                <button
                  type="button"
                  onClick={handleMicToggle}
                  disabled={interpreting}
                  aria-label={
                    speechState === 'listening'
                      ? copy.stopListening
                      : isRequestingPerm
                        ? 'Cancel microphone request'
                        : speechState === 'speaking'
                          ? copy.stopSpeaking
                          : copy.tapToSpeak
                  }
                  className={`relative flex h-20 w-20 items-center justify-center rounded-full shadow-md transition-all focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0D7377] disabled:opacity-60 ${
                    speechState === 'listening'
                      ? 'bg-emerald-600 text-white ring-8 ring-emerald-500/25'
                      : isRequestingPerm
                        ? 'bg-amber-500 text-[#0B1F3A] ring-8 ring-amber-400/25'
                        : speechState === 'speaking'
                          ? 'bg-[#0B1F3A] text-emerald-300 ring-8 ring-teal-500/20'
                          : !sttSupported || !isSecure
                            ? 'bg-slate-400 text-white dark:bg-slate-600'
                            : 'bg-[#0D7377] text-white hover:bg-[#0B5F63]'
                  }`}
                >
                  {interpreting || isRequestingPerm ? (
                    <Loader2 className="h-8 w-8 animate-spin" />
                  ) : speechState === 'listening' ? (
                    <Square className="h-7 w-7 fill-current" />
                  ) : speechState === 'speaking' ? (
                    <Volume2 className="h-8 w-8 animate-pulse" />
                  ) : !sttSupported || !isSecure ? (
                    <MicOff className="h-8 w-8" />
                  ) : (
                    <Mic className="h-8 w-8" />
                  )}
                </button>

                <p
                  role="status"
                  aria-live="polite"
                  className={`mt-3 text-sm font-bold text-[#0B1F3A] dark:text-white ${language !== 'en' ? 'font-marathi' : ''}`}
                >
                  {statusLabel}
                </p>

                {isSecure && sttSupported && permissionState === 'granted' && speechState === 'idle' && (
                  <p className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Microphone ready
                  </p>
                )}

                {interimTranscript && speechState === 'listening' && (
                  <p className="mt-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:bg-[#0F1E35] dark:text-slate-200">
                    “{interimTranscript}”
                  </p>
                )}

                {speechState === 'listening' && (
                  <button
                    type="button"
                    onClick={stopListening}
                    className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 text-xs font-bold text-red-700 hover:bg-red-50 dark:border-red-700 dark:bg-[#0F1E35] dark:text-red-300"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>{copy.stopListening}</span>
                  </button>
                )}

                {isRequestingPerm && (
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    Tap <strong>Allow</strong> in the browser prompt to start speaking.
                  </p>
                )}

                {speechState === 'speaking' && (
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-bold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-600 dark:bg-[#0F1E35] dark:text-white"
                  >
                    <VolumeX className="h-3.5 w-3.5" />
                    <span>{copy.stopSpeaking}</span>
                  </button>
                )}

                {!isSecure && (
                  <p className="mt-2 text-xs font-medium text-amber-800 dark:text-amber-200">
                    Microphone requires HTTPS or localhost. Open this app over a secure link, or type below.
                  </p>
                )}

                {isSecure && !sttSupported && (
                  <p className="mt-2 text-xs text-amber-800 dark:text-amber-200">
                    Speech recognition is not supported in this browser (try Chrome, Edge, or Safari). You can still type below.
                  </p>
                )}

                <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={autoListen}
                    onChange={(e) => setAutoListen(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0D7377]"
                  />
                  <span>Hands-free conversation (listen again after reply)</span>
                </label>

                <p className="mt-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                  {copy.privacyHint}
                </p>
              </div>

              {/* Multi-turn Conversation Transcript */}
              {chatHistory.length > 0 && (
                <section aria-label="Voice conversation transcript" className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Conversation ({chatHistory.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeaking();
                        setChatHistory([]);
                        setPendingConfirm(null);
                        setPendingSensitiveAction(null);
                        setEditOriginId('');
                        setEditDestId('');
                        setEditArrivalTime('');
                        setEditMode('any');
                        setEditStepFree(false);
                        setEditLessWalk(false);
                        setEditWellLit(false);
                      }}
                      className="text-[11px] font-semibold text-[#0D7377] hover:underline dark:text-teal-300"
                    >
                      New chat
                    </button>
                  </div>
                  <div
                    ref={chatScrollRef}
                    className="max-h-52 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#0B1628]"
                  >
                    {chatHistory.map((turn) => (
                      <div
                        key={turn.id}
                        className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                            turn.role === 'user'
                              ? 'bg-[#0D7377] text-white'
                              : turn.source === 'fallback'
                                ? 'border border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/50 dark:text-amber-100'
                                : 'border border-slate-200 bg-white text-[#0B1F3A] dark:border-slate-700 dark:bg-[#13233D] dark:text-slate-100'
                          }`}
                        >
                          {turn.role === 'assistant' && (
                            <p className="mb-0.5 text-[10px] font-bold opacity-75">
                              {turn.source === 'gemini' ? 'Gemini AI' : 'Offline Fallback'}
                            </p>
                          )}
                          <p className={turn.lang && turn.lang !== 'en' ? 'font-marathi' : ''}>
                            {turn.text}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Explicit Confirmation Required for Sensitive Actions */}
              {pendingSensitiveAction && (
                <div className="space-y-2 rounded-xl border-2 border-amber-400 bg-amber-50 p-3.5 text-xs dark:border-amber-500 dark:bg-amber-950/40">
                  <p className="font-bold text-amber-950 dark:text-amber-100">
                    {pendingSensitiveAction === 'ask_sos_confirm'
                      ? 'Confirm before opening SOS dialog (nothing has been sent).'
                      : 'Confirm before opening demo ride booking.'}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const act = pendingSensitiveAction;
                        setPendingSensitiveAction(null);
                        if (act === 'ask_sos_confirm') {
                          onExecuteCommand('open_sos_confirm');
                        } else {
                          onExecuteCommand('switch_mode_auto');
                        }
                      }}
                      className="min-h-[36px] rounded-lg bg-[#0B1F3A] px-3.5 font-bold text-white dark:bg-teal-400 dark:text-[#071120]"
                    >
                      {pendingSensitiveAction === 'ask_sos_confirm' ? 'Open SOS Dialog' : 'Open Ride Options'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingSensitiveAction(null)}
                      className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-700 dark:border-slate-600 dark:bg-[#0B1628] dark:text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Error / Permission Guidance Banners */}
              {errorMessage && (
                <div
                  role="alert"
                  className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-100"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="space-y-1.5">
                      <p className="font-semibold leading-relaxed">{errorMessage}</p>
                      {errorKind === 'permission_denied' && (
                        <ul className="list-disc space-y-0.5 pl-4 text-[11px] leading-snug opacity-90">
                          <li>Click the lock / tune icon beside the browser address bar.</li>
                          <li>Change <strong>Microphone</strong> permission to <strong>Allow</strong>.</li>
                          <li>If embedded in a preview frame, allow microphone access or open the app in a new tab over HTTPS.</li>
                        </ul>
                      )}
                    </div>
                  </div>
                  {isSecure && sttSupported && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleMicToggle}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 text-xs font-bold text-white hover:bg-[#152E54] dark:bg-teal-400 dark:text-[#071120]"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        <span>Retry microphone</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {apiNotice && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-100"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{apiNotice}</span>
                </div>
              )}

              {commandFeedback && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-semibold text-emerald-950 dark:border-emerald-600/60 dark:bg-emerald-950/40 dark:text-emerald-100"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{commandFeedback}</span>
                </div>
              )}

              {/* Interpreted Details Confirmation Card (MUST confirm before planning) */}
              {pendingConfirm && (
                <section className="space-y-3 rounded-2xl border-2 border-[#0D7377] bg-teal-50/40 p-4 dark:border-teal-400 dark:bg-[#0D213B]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className={`text-sm font-bold text-[#0B1F3A] dark:text-white ${language !== 'en' ? 'font-marathi' : ''}`}>
                        {copy.confirmHeading}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {copy.confirmSubtitle}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#0D7377]/35 bg-white px-2 py-0.5 text-[10px] font-bold text-[#0D7377] dark:border-teal-500/40 dark:bg-[#0B1628] dark:text-teal-200">
                      {pendingConfirm.parserSource === 'gemini' ? (
                        <>
                          <Sparkles className="h-3 w-3" /> Gemini AI
                        </>
                      ) : (
                        'Offline parser'
                      )}
                    </span>
                  </div>

                  <p className="rounded-lg bg-white/80 px-2.5 py-1.5 text-xs italic text-slate-700 dark:bg-[#0B1628] dark:text-slate-200">
                    “{pendingConfirm.rawText}”
                  </p>

                  {pendingConfirm.confidenceNote && (
                    <p className="text-xs font-medium text-amber-900 dark:text-amber-200">
                      {pendingConfirm.confidenceNote}
                    </p>
                  )}

                  <div className="space-y-2.5">
                    <div>
                      <label htmlFor="va-origin" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {copy.originLabel}
                      </label>
                      <select
                        id="va-origin"
                        value={editOriginId}
                        onChange={(e) => setEditOriginId(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
                      >
                        <option value="">Keep current origin / default</option>
                        {LOCAL_PLACES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.area})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="va-dest" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {copy.destLabel} <span className="text-red-600">*</span>
                      </label>
                      <select
                        id="va-dest"
                        value={editDestId}
                        onChange={(e) => setEditDestId(e.target.value)}
                        className={`mt-1 min-h-[42px] w-full rounded-xl border bg-white px-3 text-sm font-medium text-[#0B1F3A] dark:bg-[#0B1628] dark:text-white ${
                          !editDestId
                            ? 'border-amber-500 ring-1 ring-amber-400'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        <option value="">— Select destination —</option>
                        {LOCAL_PLACES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.area})
                          </option>
                        ))}
                      </select>
                      {!editDestId && (
                        <p className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-200">
                          {copy.pickDestinationWarning}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="va-time" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {copy.arrivalTimeLabel}
                        </label>
                        <input
                          id="va-time"
                          type="time"
                          value={editArrivalTime}
                          onChange={(e) => setEditArrivalTime(e.target.value)}
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold tabular-nums text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
                        />
                      </div>

                      <div>
                        <label htmlFor="va-mode" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {copy.modeLabel}
                        </label>
                        <select
                          id="va-mode"
                          value={editMode}
                          onChange={(e) => setEditMode(e.target.value as VoicePreferredMode)}
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
                        >
                          <option value="any">Any / Compare all</option>
                          <option value="bus">Bus</option>
                          <option value="auto">Auto-rickshaw</option>
                          <option value="taxi">Taxi / Cab</option>
                          <option value="walk">Walk</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={editStepFree}
                          onChange={(e) => setEditStepFree(e.target.checked)}
                          className="h-4 w-4 accent-[#0D7377]"
                        />
                        <span>{copy.stepFreeLabel}</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={editLessWalk}
                          onChange={(e) => setEditLessWalk(e.target.checked)}
                          className="h-4 w-4 accent-[#0D7377]"
                        />
                        <span>{copy.lessWalkLabel}</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={editWellLit}
                          onChange={(e) => setEditWellLit(e.target.checked)}
                          className="h-4 w-4 accent-[#0D7377]"
                        />
                        <span>{copy.wellLitLabel}</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!editDestId}
                      onClick={handleConfirmAndPlan}
                      className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {copy.confirmBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingConfirm(null)}
                      className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-[#0B1628] dark:text-slate-200"
                    >
                      {copy.cancelBtn}
                    </button>
                  </div>
                </section>
              )}

              {/* Manual Text-Input Fallback */}
              <form onSubmit={handleTextSubmit} className="space-y-2">
                <label htmlFor="va-text-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Type instead of speaking
                </label>
                <div className="flex gap-2">
                  <input
                    id="va-text-input"
                    type="text"
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder={copy.textFallbackPlaceholder}
                    className="min-h-[46px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0D7377] focus:outline-none dark:border-slate-600 dark:bg-[#0B1628] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={isBusy || !manualText.trim()}
                    aria-label={copy.submitText}
                    className="inline-flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-xl bg-[#0B1F3A] px-4 text-sm font-bold text-white hover:bg-[#152E54] disabled:opacity-50 dark:bg-teal-400 dark:text-[#071120]"
                  >
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">{copy.submitText}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {VOICE_EXAMPLE_UTTERANCES.map((ex, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setManualText(ex.text);
                        if (ex.lang !== language) onChangeLanguage(ex.lang);
                        void interpretUtterance(ex.text);
                      }}
                      className={`rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-700 hover:border-[#0D7377] hover:text-[#0D7377] dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-300 ${
                        ex.lang !== 'en' ? 'font-marathi' : ''
                      }`}
                    >
                      “{ex.text}”
                    </button>
                  ))}
                </div>
              </form>

              {/* Quick Voice Commands */}
              <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Quick commands
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDispatchCommand('show_backup', language)}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-200"
                  >
                    Show backup route
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDispatchCommand('missed_bus', language)}
                    className="min-h-[40px] rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100 dark:border-amber-600/60 dark:bg-amber-950/35 dark:text-amber-100"
                  >
                    I missed my bus
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDispatchCommand('repeat_instructions', language)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{copy.repeatBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDispatchCommand('less_walking', language)}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-200"
                  >
                    Less walking
                  </button>
                </div>
              </div>

              {/* Read-Aloud Journey Summary */}
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-[#0B1628]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0B1F3A] dark:text-white">
                    Voice readout
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={!activeSpokenPreview || !ttsSupported}
                      onClick={() => activeSpokenPreview && speak(activeSpokenPreview, language)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0D7377] px-3 text-xs font-bold text-white hover:bg-[#0B5F63] disabled:opacity-50"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>{copy.readAloudBtn}</span>
                    </button>
                    {speechState === 'speaking' && (
                      <button
                        type="button"
                        onClick={stopSpeaking}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-[#0B1F3A] dark:border-slate-600 dark:bg-[#0F1E35] dark:text-white"
                      >
                        Stop
                      </button>
                    )}
                  </div>
                </div>

                {activeSpokenPreview ? (
                  <p className={`text-xs leading-relaxed text-slate-700 dark:text-slate-200 ${language !== 'en' ? 'font-marathi' : ''}`}>
                    {activeSpokenPreview}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {copy.noJourneyYet}
                  </p>
                )}

                {ttsVoiceNotice && (
                  <p className="text-[11px] font-medium text-amber-800 dark:text-amber-200">
                    {ttsVoiceNotice}
                  </p>
                )}
                {geminiAvailable === false && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Server AI key not detected — using offline multilingual command matching.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
