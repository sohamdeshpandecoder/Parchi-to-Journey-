import { AlertCircle, Check, Copy, Maximize2, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import type { JourneyPlan, MarathiConductorCardData } from '../types/journey';

interface MarathiConductorCardProps {
  plan: JourneyPlan | null;
  overrideCard?: MarathiConductorCardData | null;
  onGoToPlan: () => void;
}

const FONT_SCALE_CLASSES = [
  'text-2xl sm:text-3xl',
  'text-[26px] sm:text-[32px]',
  'text-3xl sm:text-4xl',
  'text-[34px] sm:text-[42px]',
  'text-4xl sm:text-[48px]',
] as const;

export function MarathiConductorCard({ plan, overrideCard, onGoToPlan }: MarathiConductorCardProps) {
  const [fullScreen, setFullScreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [textScale, setTextScale] = useState(2); // 0..4
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  const activeCard = overrideCard ?? plan?.conductorCard ?? null;

  if (!activeCard) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-[#0F1E35] sm:p-10">
        <h2 className="text-xl font-bold text-[#0B1F3A] dark:text-white">
          Marathi conductor card ready after planning
        </h2>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
          Calculate your journey first so we can prepare a large, easy-to-read Marathi card to show the bus conductor.
        </p>
        <button
          type="button"
          onClick={onGoToPlan}
          className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#0D7377] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#0B5F63]"
        >
          Plan a Journey
        </button>
      </section>
    );
  }

  const card = activeCard;
  const headlineSizeClass = FONT_SCALE_CLASSES[textScale] ?? FONT_SCALE_CLASSES[2];

  const copyPayload = [
    card.headlineMarathi,
    card.englishTranslation,
    '',
    `चढायचा थांबा (From): ${card.boardingStopMarathi} (${card.boardingStopEnglish})`,
    `उतरायचा थांबा (To): ${card.destinationStopMarathi} (${card.destinationStopEnglish})`,
    `मार्ग (Route - DEMO): ${card.routeCode}`,
    `Accessibility: ${card.accessibilityStatusText}`,
    card.fareTextMarathi,
  ].join('\n');

  const handleCopy = async () => {
    setCopyNotice(null);
    let success = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(copyPayload);
        success = true;
      } catch {
        success = false;
      }
    }
    if (!success && typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = copyPayload;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      try {
        textarea.focus();
        textarea.select();
        success = document.execCommand('copy');
      } catch {
        success = false;
      } finally {
        document.body.removeChild(textarea);
      }
    }
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } else {
      setCopied(false);
      setCopyNotice(
        'Could not copy automatically in this browser. Please select the card text and copy it manually, or show the card full-screen.'
      );
    }
  };

  const handleSpeak = () => {
    setSpeechNotice(null);
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice('Audio readout is not supported on this browser. Please show the large text card directly.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(card.spokenSentenceMarathi);
      utterance.lang = 'mr-IN';
      utterance.rate = 0.86;
      window.speechSynthesis.speak(utterance);
      setSpeechNotice('Playing Marathi voice message on device speaker.');
    } catch {
      setSpeechNotice('Could not play audio right now. You can still show the card full-screen.');
    }
  };

  const isUnverified = card.lowFloorStatus === null;

  const cardBody = (
    <div>
      <p className="font-marathi text-sm font-semibold text-[#0D7377] dark:text-teal-300">
        बस वाहक कार्ड · Marathi Conductor Card · DEMO DATA
      </p>

      {/* Main Marathi message + English translation directly below */}
      <div className="mt-4 rounded-2xl border border-slate-200 bg-[#F8FAFB] p-5 sm:p-7 dark:border-slate-700 dark:bg-[#0B1628]">
        <p
          className={`font-marathi font-bold leading-snug tracking-tight text-[#0B1F3A] dark:text-white ${headlineSizeClass}`}
        >
          {card.headlineMarathi}
        </p>
        <p className="mt-4 border-t border-slate-200 pt-3.5 text-base font-medium leading-relaxed text-slate-700 sm:text-lg dark:border-slate-700 dark:text-slate-200">
          {card.englishTranslation}
        </p>
      </div>

      {/* Honest tri-state accessibility status */}
      <div
        className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold ${
          isUnverified
            ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/35 dark:text-amber-100'
            : card.lowFloorStatus === true
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-700/60 dark:bg-emerald-950/30 dark:text-emerald-100'
              : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-[#0B1628] dark:text-slate-200'
        }`}
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          {card.accessibilityStatusText}
          {isUnverified
            ? ' — Please confirm boarding step height with the conductor before getting on.'
            : ''}
        </span>
      </div>

      <div className="font-marathi mt-5 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 dark:border-slate-700 dark:bg-[#0B1628]">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            चढायचा थांबा (From)
          </p>
          <p className="mt-1 text-xl font-bold text-[#0B1F3A] dark:text-white sm:text-2xl">
            {card.boardingStopMarathi}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {card.boardingStopEnglish}
          </p>
        </div>
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            उतरायचा थांबा (To)
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-300 sm:text-2xl">
            {card.destinationStopMarathi}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {card.destinationStopEnglish}
          </p>
        </div>
      </div>

      {card.accessibilityLineMarathi.length > 0 && (
        <div className="font-marathi mt-5 space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          {card.accessibilityLineMarathi.map((line, i) => (
            <p key={i} className="text-base font-semibold leading-relaxed text-[#0B1F3A] sm:text-lg dark:text-slate-100">
              {line}
            </p>
          ))}
        </div>
      )}

      <div className="font-marathi mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-base dark:border-slate-800">
        <span className="font-mono font-bold text-[#0B1F3A] dark:text-white">
          मार्ग: {card.routeCode}
        </span>
        <span className="font-semibold text-emerald-700 dark:text-emerald-300">
          {card.fareTextMarathi}
        </span>
      </div>

      <p className="font-marathi mt-2 text-sm text-slate-600 dark:text-slate-300">
        {card.returnHintMarathi}
      </p>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Text size slider inspired by calm senior-friendly accessibility reference */}
      <section
        aria-label="Conductor card text size"
        className="rounded-2xl border border-slate-200 bg-white px-5 py-4 sm:px-6 dark:border-slate-800 dark:bg-[#0F1E35]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="conductor-text-size"
            className="text-sm font-bold text-[#0B1F3A] dark:text-white"
          >
            Text size
          </label>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Adjust for comfortable reading by the conductor
          </span>
        </div>
        <div className="mt-3 flex items-center gap-4">
          <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Ab</span>
          <input
            id="conductor-text-size"
            type="range"
            min={0}
            max={4}
            step={1}
            value={textScale}
            onChange={(e) => setTextScale(Number(e.target.value))}
            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-[#0D7377] dark:bg-slate-700 dark:accent-teal-400"
          />
          <span className="text-2xl font-bold text-[#0B1F3A] dark:text-white">Ab</span>
        </div>
      </section>

      <section className="rounded-2xl border-2 border-[#0B1F3A]/15 bg-white p-6 sm:p-8 dark:border-teal-400/40 dark:bg-[#0F1E35]">
        {cardBody}

        <div className="mt-7 flex flex-wrap gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0D7377] px-5 py-3 text-[15px] font-bold text-white hover:bg-[#0B5F63]"
          >
            {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
            <span>{copied ? 'Copied' : 'Copy Card'}</span>
          </button>
          <button
            type="button"
            onClick={() => setFullScreen(true)}
            className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0B1F3A] px-5 py-3 text-[15px] font-semibold text-white hover:bg-[#132B4F] dark:bg-teal-500 dark:text-[#071120]"
          >
            <Maximize2 className="h-5 w-5" />
            <span>Show Full Screen</span>
          </button>
          <button
            type="button"
            onClick={handleSpeak}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-5 py-3 text-[15px] font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-600 dark:bg-[#13233D] dark:text-white"
          >
            <Volume2 className="h-5 w-5" />
            <span>Read Aloud</span>
          </button>
        </div>

        {(speechNotice || copyNotice) && (
          <div className="mt-3 space-y-1 text-sm">
            {copyNotice && (
              <p role="alert" className="font-medium text-amber-800 dark:text-amber-200">
                {copyNotice}
              </p>
            )}
            {speechNotice && (
              <p className="text-slate-600 dark:text-slate-300">{speechNotice}</p>
            )}
          </div>
        )}
      </section>

      <p className="text-center text-xs text-slate-500 dark:text-slate-400">
        Route numbers, accessibility status, and fare shown above are DEMO DATA. Always confirm the exact stop and boarding details with the conductor.
      </p>

      {/* High-Contrast Full Screen Show Mode */}
      {fullScreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full screen Marathi conductor card"
          className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-white p-6 dark:bg-[#071120] sm:p-10"
        >
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
            <span className="font-marathi text-base font-bold text-[#0B1F3A] dark:text-white">
              Parchi-to-Journey · बस वाहक कार्ड
            </span>
            <button
              type="button"
              onClick={() => setFullScreen(false)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-[#0B1F3A] hover:bg-slate-100 dark:border-slate-600 dark:text-white dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
              <span>Close</span>
            </button>
          </div>
          <div className="mx-auto my-auto w-full max-w-3xl py-8">{cardBody}</div>
          <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={handleSpeak}
                className="inline-flex min-h-[52px] items-center gap-2 rounded-xl bg-[#0D7377] px-8 py-3 text-base font-semibold text-white hover:bg-[#0B5F63]"
              >
                <Volume2 className="h-5 w-5" />
                <span>Read Aloud in Marathi</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[52px] items-center gap-2 rounded-xl border border-slate-300 px-6 py-3 text-base font-semibold text-[#0B1F3A] hover:bg-slate-50 dark:border-slate-600 dark:text-white"
              >
                {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
                <span>{copied ? 'Copied' : 'Copy Card'}</span>
              </button>
            </div>
            {(copyNotice || speechNotice) && (
              <div className="text-center text-sm">
                {copyNotice && (
                  <p role="alert" className="font-medium text-amber-800 dark:text-amber-200">
                    {copyNotice}
                  </p>
                )}
                {speechNotice && (
                  <p className="text-slate-600 dark:text-slate-300">{speechNotice}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
