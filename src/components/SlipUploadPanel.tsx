import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { SAMPLE_DEMO_SLIPS } from '../data/demoTransport';
import {
  formatFileSize,
  getDisplayFormatLabel,
  inspectPdfFile,
  MAX_SELECTED_PDF_PAGES,
  MAX_UPLOAD_BYTES,
  PdfProcessingError,
  preparePdfPagesForExtraction,
  resolveSupportedMime,
  verifyClientMagicBytes,
  type InspectedPdf,
  type SupportedUploadMime,
} from '../lib/documentProcessor';
import type { SlipDetails } from '../types/journey';

interface SlipUploadPanelProps {
  onExtracted: (details: SlipDetails) => void;
  onLoadSample: (details: SlipDetails) => void;
  onSkipToManual: () => void;
  geminiAvailable: boolean | null;
}

interface SelectedUpload {
  name: string;
  size: number;
  mimeType: SupportedUploadMime;
  imageDataUrl?: string;
  pdf?: InspectedPdf;
  selectedPages: number[];
}

export function SlipUploadPanel({
  onExtracted,
  onLoadSample,
  onSkipToManual,
  geminiAvailable,
}: SlipUploadPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [reading, setReading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<SelectedUpload | null>(null);

  // Ensure transient uploaded file bytes are discarded when component unmounts
  useEffect(() => {
    return () => {
      setSelectedFile(null);
    };
  }, []);

  const clearInputs = () => {
    if (inputRef.current) inputRef.current.value = '';
    if (cameraRef.current) cameraRef.current.value = '';
  };

  const handleRemove = () => {
    setSelectedFile(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    clearInputs();
  };

  const handleReplace = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    clearInputs();
    inputRef.current?.click();
  };

  const loadSelectedFile = async (file: File) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const mimeType = resolveSupportedMime(file);
    if (!mimeType) {
      setErrorMsg(
        'Unsupported file format. Please upload a JPG, JPEG, PNG, WEBP image or a PDF document.'
      );
      clearInputs();
      return;
    }

    if (file.size === 0) {
      setErrorMsg('This file is empty (0 bytes). Please choose a valid image or PDF document.');
      clearInputs();
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg(
        `This file is ${formatFileSize(file.size)}, which exceeds the 10 MB limit. Compress the file or upload a smaller image/PDF.`
      );
      clearInputs();
      return;
    }

    const signatureValid = await verifyClientMagicBytes(file, mimeType);
    if (!signatureValid) {
      setErrorMsg(
        'The file content does not match its extension or appears corrupted. Please upload a valid JPG, JPEG, PNG, WEBP, or PDF file.'
      );
      clearInputs();
      return;
    }

    if (mimeType === 'application/pdf') {
      setInspecting(true);
      try {
        const inspected = await inspectPdfFile(file);
        const initialSelection = inspected.pages
          .slice(0, Math.min(inspected.pages.length, 2))
          .map((p) => p.pageNumber);

        setSelectedFile({
          name: file.name,
          size: file.size,
          mimeType,
          pdf: inspected,
          selectedPages: initialSelection,
        });
      } catch (err) {
        if (err instanceof PdfProcessingError) {
          setErrorMsg(err.message);
        } else {
          setErrorMsg(
            'Could not open this PDF document. It may be corrupted or encrypted. You can upload page screenshots or enter details manually below.'
          );
        }
        setSelectedFile(null);
        clearInputs();
      } finally {
        setInspecting(false);
      }
      return;
    }

    // Image (JPG, JPEG, PNG, WEBP)
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('read_failed'));
      reader.readAsDataURL(file);
    }).catch(() => '');

    if (!dataUrl) {
      setErrorMsg(
        'Could not preview this image on your device. Please try another file or enter details manually.'
      );
      clearInputs();
      return;
    }

    setSelectedFile({
      name: file.name,
      size: file.size,
      mimeType,
      imageDataUrl: dataUrl,
      selectedPages: [],
    });
  };

  const togglePdfPage = (pageNumber: number) => {
    setSelectedFile((prev) => {
      if (!prev?.pdf) return prev;
      const exists = prev.selectedPages.includes(pageNumber);
      if (exists) {
        return {
          ...prev,
          selectedPages: prev.selectedPages.filter((p) => p !== pageNumber),
        };
      }
      if (prev.selectedPages.length >= MAX_SELECTED_PDF_PAGES) {
        setErrorMsg(
          `You can select up to ${MAX_SELECTED_PDF_PAGES} pages at a time for faster, accurate reading.`
        );
        return prev;
      }
      setErrorMsg(null);
      return {
        ...prev,
        selectedPages: [...prev.selectedPages, pageNumber].sort((a, b) => a - b),
      };
    });
  };

  const handleReadSlip = async () => {
    if (!selectedFile) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setReading(true);

    try {
      let requestBody: Record<string, unknown>;
      let pdfSummary = '';

      if (selectedFile.mimeType === 'application/pdf' && selectedFile.pdf) {
        if (selectedFile.selectedPages.length === 0) {
          setErrorMsg('Please select at least one PDF page to read.');
          return;
        }
        const prepared = await preparePdfPagesForExtraction(
          selectedFile.pdf.rawBytes,
          selectedFile.selectedPages
        );
        if (!prepared.extractedText && prepared.pageImages.length === 0) {
          setErrorMsg(
            'Could not extract text or render image previews from the selected PDF pages. Try selecting different pages or enter details manually.'
          );
          return;
        }
        requestBody = {
          mimeType: 'application/pdf',
          extractedText: prepared.extractedText,
          pageImages: prepared.pageImages,
          pageNumbers: prepared.selectedPageNumbers,
        };
        const parts: string[] = [];
        if (prepared.usedTextForPages.length > 0) {
          parts.push(`embedded text on p.${prepared.usedTextForPages.join(', ')}`);
        }
        if (prepared.usedVisionForPages.length > 0) {
          parts.push(`vision OCR on scanned p.${prepared.usedVisionForPages.join(', ')}`);
        }
        pdfSummary = parts.length > 0 ? ` (${parts.join(' + ')})` : '';
      } else {
        const base64 = (selectedFile.imageDataUrl?.split(',')[1] ?? '').trim();
        if (!base64) {
          setErrorMsg(
            'Could not read image data from this file. Please choose another JPG, JPEG, PNG, or WEBP file.'
          );
          return;
        }
        requestBody = {
          base64,
          mimeType: selectedFile.mimeType,
        };
      }

      const response = await fetch('/api/extract-slip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify(requestBody),
      });

      const payload = (await response.json()) as {
        error?: string;
        data?: {
          name: string | null;
          exam_or_hospital_name: string | null;
          venue: string | null;
          address: string | null;
          date: string | null;
          reporting_time: string | null;
          type: 'exam' | 'hospital' | 'other';
        };
        extracted?: {
          documentType: SlipDetails['documentType'];
          candidateName?: string;
          venue: string;
          address: string;
          date: string;
          reportingTime: string;
          departmentOrExam?: string;
          confidenceNote: string;
        };
      };

      if (!response.ok || !payload.extracted) {
        setErrorMsg(
          payload.error ||
            'Could not read this document automatically. You can continue immediately with manual entry below.'
        );
        return;
      }

      const extracted: SlipDetails = {
        documentType: payload.extracted.documentType,
        candidateName: payload.extracted.candidateName ?? '',
        venue: payload.extracted.venue,
        address: payload.extracted.address,
        date: payload.extracted.date,
        reportingTime: payload.extracted.reportingTime,
        departmentOrExam: payload.extracted.departmentOrExam ?? '',
        specialInstructions: '',
        confidenceNote: payload.extracted.confidenceNote,
        source: 'gemini',
      };

      const missingFields = [
        !extracted.venue ? 'venue' : null,
        !extracted.address ? 'address' : null,
        !extracted.date ? 'date' : null,
        !extracted.reportingTime ? 'reporting time' : null,
      ].filter(Boolean);

      setSuccessMsg(
        missingFields.length > 0
          ? `Document read${pdfSummary}. Missing/unreadable fields left blank (${missingFields.join(', ')}) — please fill them in and confirm below.`
          : `Document details extracted${pdfSummary}. Review and confirm before planning your journey.`
      );
      onExtracted(extracted);
    } catch (err: unknown) {
      const isTimeout =
        err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      setErrorMsg(
        isTimeout
          ? 'Document reading timed out while waiting for Gemini AI. Please try a clearer or smaller file, or enter details manually below.'
          : 'Unable to reach the document reading service right now. You can enter your trip details manually below without re-uploading.'
      );
    } finally {
      setReading(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void loadSelectedFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void loadSelectedFile(file);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 dark:border-slate-800 dark:bg-[#0F1E35]">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#0D7377] dark:text-teal-300">
            Step 1 of 2 · Upload document
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0B1F3A] dark:text-white">
            Upload your slip or PDF
          </h2>
          <p className="mt-1 text-[15px] text-slate-600 dark:text-slate-300">
            Upload a photo or PDF of your exam hall ticket or hospital appointment slip, then click Read My Slip.
          </p>
        </div>
        <button
          type="button"
          onClick={onSkipToManual}
          className="min-h-[44px] whitespace-nowrap text-sm font-semibold text-[#0D7377] underline underline-offset-4 hover:text-[#0B5F63] dark:text-teal-300"
        >
          Enter details manually
        </button>
      </div>

      {geminiAvailable === false && (
        <div
          role="status"
          className="mt-4 flex items-start gap-3 rounded-xl border border-amber-300/70 bg-amber-50 p-3.5 text-sm text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" />
          <p>
            Automatic document reading is currently unavailable on the server. Use manual entry or a sample DEMO slip below to plan your trip.
          </p>
        </div>
      )}

      {/* File picker supporting JPG, JPEG, PNG, WEBP, and PDF */}
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Choose a JPG, JPEG, PNG, WEBP, or PDF document"
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Take a photo of your slip"
      />

      {/* Drag-and-Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`mt-6 rounded-2xl border-2 border-dashed p-6 transition-colors sm:p-10 ${
          dragging
            ? 'border-[#0D7377] bg-[#E3F2F3] dark:border-teal-300 dark:bg-teal-950/40'
            : 'border-[#0D7377]/45 bg-[#EFF7F8] dark:border-teal-500/45 dark:bg-[#0B192C]'
        }`}
      >
        {inspecting ? (
          <div role="status" aria-live="polite" className="flex flex-col items-center justify-center py-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0D7377] text-white">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
            <p className="mt-5 text-lg font-bold text-[#0B1F3A] dark:text-white">
              Inspecting PDF pages…
            </p>
            <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">
              Checking for embedded text, scanned pages, and generating temporary in-memory previews.
            </p>
          </div>
        ) : reading ? (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center justify-center py-8 text-center"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0D7377] text-white shadow-md shadow-[#0D7377]/20">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
            <p className="mt-5 text-xl font-bold text-[#0B1F3A] dark:text-white">
              Reading your document…
            </p>
            <p className="mt-1.5 max-w-md text-[15px] text-slate-600 dark:text-slate-300">
              Extracting only venue, address, date, reporting time, and document type. Personal names, roll numbers, IDs, and medical details are ignored.
            </p>
          </div>
        ) : selectedFile ? (
          <div className="space-y-5">
            <div className="mx-auto flex max-w-3xl flex-col gap-5 md:flex-row md:items-start">
              {/* Preview box: Image OR PDF badge/first page thumbnail */}
              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:w-52 md:shrink-0 dark:border-slate-700 dark:bg-[#0F1E35]">
                {selectedFile.imageDataUrl ? (
                  <img
                    src={selectedFile.imageDataUrl}
                    alt="Preview of uploaded slip"
                    className="h-48 w-full bg-slate-50 object-contain dark:bg-[#071120]"
                  />
                ) : selectedFile.pdf?.pages[0] ? (
                  <img
                    src={selectedFile.pdf.pages[0].thumbnailDataUrl}
                    alt="First page preview of uploaded PDF"
                    className="h-48 w-full bg-slate-50 object-contain dark:bg-[#071120]"
                  />
                ) : (
                  <div className="flex h-48 items-center justify-center bg-slate-50 dark:bg-[#071120]">
                    <FileText className="h-12 w-12 text-[#0D7377]" />
                  </div>
                )}
              </div>

              {/* File metadata & controls */}
              <div className="flex flex-1 flex-col">
                <p className="text-xs font-semibold text-[#0D7377] dark:text-teal-300">
                  {getDisplayFormatLabel(selectedFile.mimeType)} · {formatFileSize(selectedFile.size)}
                  {selectedFile.pdf ? ` · ${selectedFile.pdf.pageCount} page(s)` : ''}
                </p>
                <p className="mt-1 break-all text-lg font-bold text-[#0B1F3A] dark:text-white">
                  {selectedFile.name}
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {selectedFile.pdf
                    ? 'Select the page(s) containing your venue, date, and reporting time. Text pages use embedded text; scanned pages use Gemini vision.'
                    : 'Check that the venue, address, date, and reporting time are readable before starting.'}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleReadSlip}
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-6 py-3 text-base font-bold text-white transition-colors hover:bg-emerald-500 active:scale-[0.99] sm:flex-none"
                  >
                    <Sparkles className="h-5 w-5 shrink-0" />
                    <span>
                      {selectedFile.pdf
                        ? `Read Selected (${selectedFile.selectedPages.length})`
                        : 'Read My Slip'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReplace}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1F3A] transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-[#13233D] dark:text-white dark:hover:bg-[#1B3154]"
                  >
                    <RefreshCw className="h-4 w-4 shrink-0" />
                    <span>Replace</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRemove}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-800/70 dark:bg-[#13233D] dark:text-rose-300 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4 shrink-0" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Multi-page PDF selector grid */}
            {selectedFile.pdf && selectedFile.pdf.pages.length > 0 && (
              <div className="mx-auto max-w-3xl border-t border-slate-200/80 pt-4 dark:border-slate-700">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0B1F3A] dark:text-white">
                    Choose PDF pages to read (max {MAX_SELECTED_PDF_PAGES} selected)
                  </p>
                  {selectedFile.pdf.pageCount > selectedFile.pdf.pages.length && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Showing first {selectedFile.pdf.pages.length} of {selectedFile.pdf.pageCount} pages
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {selectedFile.pdf.pages.map((pg) => {
                    const checked = selectedFile.selectedPages.includes(pg.pageNumber);
                    return (
                      <button
                        key={pg.pageNumber}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => togglePdfPage(pg.pageNumber)}
                        className={`overflow-hidden rounded-xl border-2 bg-white text-left transition-colors dark:bg-[#0F1E35] ${
                          checked
                            ? 'border-[#0D7377] ring-2 ring-[#0D7377]/25 dark:border-teal-400'
                            : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        <img
                          src={pg.thumbnailDataUrl}
                          alt={`PDF page ${pg.pageNumber}`}
                          className="h-28 w-full bg-slate-50 object-contain dark:bg-[#071120]"
                        />
                        <div className="flex items-center justify-between gap-1 border-t border-slate-100 px-2.5 py-1.5 text-[11px] dark:border-slate-800">
                          <span className="font-bold text-[#0B1F3A] dark:text-white">
                            Page {pg.pageNumber}
                          </span>
                          <span
                            className={`font-semibold ${
                              pg.isScanned
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {pg.isScanned ? 'Scanned' : 'Text'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center text-center">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              aria-label="Choose an image or PDF document to upload"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0D7377] text-white shadow-lg shadow-[#0D7377]/25 transition-transform hover:scale-[1.03] hover:bg-[#0B5F63] active:scale-[0.98]"
            >
              <Upload className="h-7 w-7" />
            </button>

            <h3 className="mt-5 text-xl font-bold text-[#0B1F3A] dark:text-white">
              Drop your slip or PDF here
            </h3>
            <p className="mt-1.5 max-w-md text-[15px] text-slate-600 dark:text-slate-300">
              Supports photos and multi-page PDFs (both text-based and scanned) of exam hall tickets or hospital appointment slips.
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              or click to select from your device
            </p>

            <div className="mt-6 flex w-full max-w-md flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0D7377] px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#0B5F63]"
              >
                <Upload className="h-5 w-5 shrink-0" />
                <span>Select Image / PDF</span>
              </button>
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-5 py-3 text-[15px] font-semibold text-[#0B1F3A] transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-[#13233D] dark:text-white dark:hover:bg-[#1B3154]"
              >
                <Camera className="h-5 w-5 shrink-0" />
                <span>Take Photo</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Error & Success States */}
      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-[15px] text-rose-950 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300" />
          <div className="space-y-1">
            <p className="font-semibold">Unable to process document</p>
            <p className="text-sm">{errorMsg}</p>
            <button
              type="button"
              onClick={onSkipToManual}
              className="mt-1 inline-block text-xs font-bold text-rose-800 underline underline-offset-4 dark:text-rose-200"
            >
              Continue with manual entry instead
            </button>
          </div>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-[15px] text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" />
          <p className="text-sm font-medium">{successMsg}</p>
        </div>
      )}

      {/* Privacy & Temporary-Processing Reassurance */}
      <div className="mt-7">
        <p className="text-center text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
          What happens to your document
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#0B1628]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0D7377]/12 text-[#0D7377] dark:bg-teal-400/15 dark:text-teal-300">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[15px] font-semibold text-[#0B1F3A] dark:text-white">
                Images &amp; multi-page PDFs
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Extracts embedded PDF text or uses vision OCR for scanned pages.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#0B1628]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-600/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[15px] font-semibold text-[#0B1F3A] dark:text-white">
                Not stored permanently
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Processed transiently in memory and discarded. Personal names, roll numbers, IDs, and medical details are ignored.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#0B1628]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B1F3A]/10 text-[#0B1F3A] dark:bg-slate-700/60 dark:text-white">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[15px] font-semibold text-[#0B1F3A] dark:text-white">
                You confirm first
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Edit any detail and confirm before calculating your route.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Supported Formats */}
      <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
        Supported formats: <strong className="font-semibold text-[#0B1F3A] dark:text-slate-200">JPG</strong> ·{' '}
        <strong className="font-semibold text-[#0B1F3A] dark:text-slate-200">JPEG</strong> ·{' '}
        <strong className="font-semibold text-[#0B1F3A] dark:text-slate-200">PNG</strong> ·{' '}
        <strong className="font-semibold text-[#0B1F3A] dark:text-slate-200">WEBP</strong> ·{' '}
        <strong className="font-semibold text-[#0B1F3A] dark:text-slate-200">PDF</strong> · Max 10 MB
      </p>

      {/* Manual sample DEMO presets */}
      <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Testing without a document? Load a sample DEMO entry to edit and confirm:
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {SAMPLE_DEMO_SLIPS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(`Loaded "${sample.label}" below. Review and confirm to plan your journey.`);
                onLoadSample({
                  ...sample.details,
                  departmentOrExam: '',
                  specialInstructions: '',
                });
              }}
              className="flex min-h-[56px] flex-col items-start justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-left transition-colors hover:border-[#0D7377] hover:bg-white dark:border-slate-700 dark:bg-[#0B1628] dark:hover:border-teal-400 dark:hover:bg-[#13233D]"
            >
              <span className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
                {sample.label}
              </span>
              <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {sample.subtitle}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
