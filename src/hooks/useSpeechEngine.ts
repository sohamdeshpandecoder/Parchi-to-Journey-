import { useCallback, useEffect, useRef, useState } from 'react';
import {
  classifyMicrophoneError,
  VOICE_LOCALE_MAP,
  type MicErrorKind,
} from '../lib/voiceAssistant';
import type { Language } from '../types/journey';

export type SpeechEngineState =
  | 'idle'
  | 'requesting_permission'
  | 'listening'
  | 'speaking'
  | 'error';

export type MicPermissionState =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported'
  | 'insecure';

interface MinimalSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface MinimalSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface MinimalSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((ev: MinimalSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: MinimalSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => MinimalSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function checkSecureContext(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.isSecureContext) return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function stopStreamTracks(stream: MediaStream | null) {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore individual track stop errors
      }
    });
  } catch {
    // ignore
  }
}

export function useSpeechEngine() {
  const [sttSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [ttsSupported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window
  );
  const [isSecure] = useState<boolean>(() => checkSecureContext());
  const [permissionState, setPermissionState] = useState<MicPermissionState>(() => {
    if (typeof window === 'undefined') return 'prompt';
    if (!checkSecureContext()) return 'insecure';
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return 'unsupported';
    }
    return 'prompt';
  });

  const [speechState, setSpeechState] = useState<SpeechEngineState>('idle');
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<MicErrorKind | null>(null);
  const [ttsVoiceNotice, setTtsVoiceNotice] = useState<string | null>(null);

  const recognitionRef = useRef<MinimalSpeechRecognition | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef<boolean>(true);
  const hasRequestedRef = useRef<boolean>(false);
  const speakSessionRef = useRef<number>(0);
  const autoResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const releaseMediaStream = useCallback(() => {
    if (mediaStreamRef.current) {
      stopStreamTracks(mediaStreamRef.current);
      mediaStreamRef.current = null;
    }
  }, []);

  // Passively observe browser microphone permission state without triggering any prompt
  // or showing an error before the user explicitly taps the microphone button.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!checkSecureContext()) return;
    if (!navigator.permissions || typeof navigator.permissions.query !== 'function') return;

    let active = true;
    let statusObj: PermissionStatus | null = null;
    const handleChange = () => {
      if (!active || !statusObj) return;
      if (statusObj.state === 'granted' || statusObj.state === 'denied' || statusObj.state === 'prompt') {
        setPermissionState(statusObj.state);
        if (statusObj.state === 'granted') {
          setErrorMessage(null);
          setErrorKind(null);
        }
      }
    };

    navigator.permissions
      .query({ name: 'microphone' as PermissionName })
      .then((status) => {
        if (!active) return;
        statusObj = status;
        if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
          setPermissionState(status.state);
        }
        status.addEventListener?.('change', handleChange);
      })
      .catch(() => {
        // Firefox/older Safari may not support querying 'microphone'; keep default 'prompt'.
      });

    return () => {
      active = false;
      statusObj?.removeEventListener?.('change', handleChange);
    };
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup error
      }
      releaseMediaStream();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore cleanup error
        }
      }
    };
  }, [releaseMediaStream]);

  const clearError = useCallback(() => {
    setErrorMessage(null);
    setErrorKind(null);
    setSpeechState((prev) => (prev === 'error' ? 'idle' : prev));
  }, []);

  const stopSpeaking = useCallback(() => {
    speakSessionRef.current += 1;
    if (autoResumeTimerRef.current) {
      clearTimeout(autoResumeTimerRef.current);
      autoResumeTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (mountedRef.current) {
      setSpeechState((prev) => (prev === 'speaking' ? 'idle' : prev));
    }
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore if already stopped
    }
    releaseMediaStream();
    if (mountedRef.current) {
      setSpeechState((prev) =>
        prev === 'listening' || prev === 'requesting_permission' ? 'idle' : prev
      );
    }
  }, [releaseMediaStream]);

  // Must be called directly inside the user's microphone button click handler.
  const startListening = useCallback(
    async (lang: Language, onFinalTranscript: (transcript: string) => void) => {
      hasRequestedRef.current = true;
      setErrorMessage(null);
      setErrorKind(null);
      setInterimTranscript('');

      // 1. Verify secure context (HTTPS or localhost)
      if (!checkSecureContext()) {
        setPermissionState('insecure');
        setErrorKind('insecure_context');
        setErrorMessage(
          'Microphone access requires HTTPS or localhost. Open this app over a secure URL, or type your request below.'
        );
        setSpeechState('error');
        return;
      }

      // 2. Check SpeechRecognition support separately from microphone permission
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setErrorKind('unsupported_browser');
        setErrorMessage(
          'Speech recognition is not supported in this browser (try Chrome, Edge, or Safari). You can still type your request below.'
        );
        setSpeechState('error');
        return;
      }

      // 3. Check getUserMedia availability
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setPermissionState('unsupported');
        setErrorKind('unsupported_browser');
        setErrorMessage(
          'Microphone access is not available in this browser environment. Please type your request below.'
        );
        setSpeechState('error');
        return;
      }

      // Stop any active speech output or prior session before requesting mic
      stopSpeaking();
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      releaseMediaStream();

      // 4. Explicitly request microphone access inside the user click handler
      setSpeechState('requesting_permission');
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err: unknown) {
        if (!mountedRef.current) return;
        const errName =
          typeof err === 'object' && err !== null && 'name' in err
            ? String((err as { name: unknown }).name)
            : 'UnknownError';
        const classified = classifyMicrophoneError(errName);
        if (classified.denied) {
          setPermissionState('denied');
        } else if (classified.insecure) {
          setPermissionState('insecure');
        }
        setErrorKind(classified.kind);
        setErrorMessage(classified.message);
        setSpeechState('error');
        return;
      }

      if (!mountedRef.current) {
        stopStreamTracks(stream);
        return;
      }

      mediaStreamRef.current = stream;
      setPermissionState('granted');

      // 5. Only start SpeechRecognition AFTER microphone access is granted
      let finalCaptured = '';
      try {
        const recognition = new Ctor();
        recognition.lang = VOICE_LOCALE_MAP[lang];
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          if (!mountedRef.current) return;
          setSpeechState('listening');
        };

        recognition.onresult = (event) => {
          if (!mountedRef.current) return;
          let interim = '';
          let finalChunk = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const text = res[0]?.transcript ?? '';
            if (res.isFinal) {
              finalChunk += text;
            } else {
              interim += text;
            }
          }
          if (finalChunk) {
            finalCaptured = `${finalCaptured} ${finalChunk}`.trim();
          }
          setInterimTranscript((finalCaptured || interim).trim());
        };

        recognition.onerror = (event) => {
          releaseMediaStream();
          if (!mountedRef.current) return;
          const code = event.error;
          if (code === 'aborted') {
            setSpeechState('idle');
            return;
          }
          const classified = classifyMicrophoneError(code);
          if (classified.denied) {
            setPermissionState('denied');
          }
          setErrorKind(classified.kind);
          setErrorMessage(classified.message);
          setSpeechState('error');
        };

        recognition.onend = () => {
          recognitionRef.current = null;
          // 6. Always stop microphone tracks as soon as listening ends
          releaseMediaStream();
          if (!mountedRef.current) return;
          if (finalCaptured) {
            setSpeechState('idle');
            onFinalTranscript(finalCaptured);
          } else {
            setSpeechState((prev) => (prev === 'listening' ? 'idle' : prev));
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        releaseMediaStream();
        setErrorKind('unknown');
        setErrorMessage('Could not start speech recognition. Tap Retry or type your request below.');
        setSpeechState('error');
      }
    },
    [releaseMediaStream, stopSpeaking]
  );

  const speak = useCallback(
    (text: string, lang: Language, onComplete?: () => void) => {
      setTtsVoiceNotice(null);
      if (!text.trim()) {
        onComplete?.();
        return;
      }

      // CRITICAL: Stop and release microphone BEFORE speaking so mic never captures assistant's own voice
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      releaseMediaStream();
      if (autoResumeTimerRef.current) {
        clearTimeout(autoResumeTimerRef.current);
        autoResumeTimerRef.current = null;
      }

      const mySession = ++speakSessionRef.current;

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setTtsVoiceNotice('Speech output is not supported in this browser. Read the reply below.');
        return;
      }

      const finish = () => {
        if (!mountedRef.current || speakSessionRef.current !== mySession) return;
        setSpeechState((prev) => (prev === 'speaking' ? 'idle' : prev));
        if (onComplete) {
          autoResumeTimerRef.current = setTimeout(() => {
            if (mountedRef.current && speakSessionRef.current === mySession) {
              onComplete();
            }
          }, 350);
        }
      };

      try {
        const synth = window.speechSynthesis;
        synth.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        const targetLocale = VOICE_LOCALE_MAP[lang];
        utterance.lang = targetLocale;
        utterance.rate = 0.94; // slightly slower for elderly accessibility

        const voices = synth.getVoices();
        const exactMatch = voices.find(
          (v) => v.lang.toLowerCase() === targetLocale.toLowerCase()
        );
        const langPrefixMatch = voices.find((v) =>
          v.lang.toLowerCase().startsWith(lang.toLowerCase())
        );
        const fallbackIndian =
          lang === 'mr'
            ? voices.find((v) => v.lang.toLowerCase().startsWith('hi'))
            : voices.find((v) => v.lang.toLowerCase().startsWith('en-in'));

        if (exactMatch) {
          utterance.voice = exactMatch;
        } else if (langPrefixMatch) {
          utterance.voice = langPrefixMatch;
        } else if (fallbackIndian) {
          utterance.voice = fallbackIndian;
          if (lang === 'mr') {
            setTtsVoiceNotice('No Marathi voice installed on this device; using Hindi fallback voice.');
          }
        } else if (voices.length > 0 && lang !== 'en') {
          setTtsVoiceNotice(
            `Your device does not have a ${lang === 'mr' ? 'Marathi' : 'Hindi'} speech voice installed. Text reply is shown below.`
          );
        }

        utterance.onstart = () => {
          if (mountedRef.current && speakSessionRef.current === mySession) {
            setSpeechState('speaking');
          }
        };
        utterance.onend = finish;
        utterance.onerror = finish;

        setSpeechState('speaking');
        synth.speak(utterance);
      } catch {
        setTtsVoiceNotice('Could not play spoken audio on this device. Please read the reply below.');
        setSpeechState('idle');
      }
    },
    [releaseMediaStream]
  );

  return {
    sttSupported,
    ttsSupported,
    isSecure,
    permissionState,
    hasRequestedPermission: hasRequestedRef.current,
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
  };
}
