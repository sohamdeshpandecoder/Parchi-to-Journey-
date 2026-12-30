import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_SELECTED_PDF_PAGES = 5;
export const MIN_EMBEDDED_TEXT_CHARS = 35; // Below this threshold, treat page as scanned/image-based

export type SupportedUploadMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'application/pdf';

const ACCEPTED_EXTENSIONS = /\.(jpe?g|png|webp|pdf)$/i;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function resolveSupportedMime(file: File): SupportedUploadMime | null {
  const mime = file.type.toLowerCase().trim();
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'image/jpeg';
  if (mime === 'image/png') return 'image/png';
  if (mime === 'image/webp') return 'image/webp';
  if (mime === 'application/pdf') return 'application/pdf';

  if (ACCEPTED_EXTENSIONS.test(file.name)) {
    if (/\.png$/i.test(file.name)) return 'image/png';
    if (/\.webp$/i.test(file.name)) return 'image/webp';
    if (/\.pdf$/i.test(file.name)) return 'application/pdf';
    return 'image/jpeg';
  }
  return null;
}

export function getDisplayFormatLabel(mime: SupportedUploadMime): string {
  switch (mime) {
    case 'image/png':
      return 'PNG Image';
    case 'image/webp':
      return 'WEBP Image';
    case 'application/pdf':
      return 'PDF Document';
    default:
      return 'JPEG Image';
  }
}

export async function verifyClientMagicBytes(
  file: File,
  mime: SupportedUploadMime
): Promise<boolean> {
  try {
    const slice = file.slice(0, 12);
    const bytes = new Uint8Array(await slice.arrayBuffer());
    if (bytes.length < 4) return false;

    if (mime === 'image/jpeg') {
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }
    if (mime === 'image/png') {
      return (
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47
      );
    }
    if (mime === 'image/webp') {
      return (
        bytes.length >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
    }
    if (mime === 'application/pdf') {
      return (
        bytes[0] === 0x25 && // %
        bytes[1] === 0x50 && // P
        bytes[2] === 0x44 && // D
        bytes[3] === 0x46 // F
      );
    }
    return false;
  } catch {
    return false;
  }
}

export interface PdfPagePreview {
  pageNumber: number;
  thumbnailDataUrl: string;
  embeddedText: string;
  isScanned: boolean;
}

export interface InspectedPdf {
  pageCount: number;
  pages: PdfPagePreview[];
  rawBytes: Uint8Array;
}

export class PdfProcessingError extends Error {
  code: 'PASSWORD_PROTECTED' | 'CORRUPTED_PDF' | 'EMPTY_PDF';
  constructor(
    code: 'PASSWORD_PROTECTED' | 'CORRUPTED_PDF' | 'EMPTY_PDF',
    message: string
  ) {
    super(message);
    this.code = code;
  }
}

async function renderPdfPageToDataUrl(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  targetScale: number,
  jpegQuality = 0.85
): Promise<string> {
  const page = await pdfDoc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: targetScale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // White background for transparent PDF pages
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
  }).promise;

  return canvas.toDataURL('image/jpeg', jpegQuality);
}

/**
 * Inspects a PDF strictly in memory (never stored permanently).
 * Detects password protection, corruption, embedded text vs scanned pages,
 * and generates lightweight thumbnails for page selection.
 */
export async function inspectPdfFile(file: File): Promise<InspectedPdf> {
  const arrayBuffer = await file.arrayBuffer();
  const rawBytes = new Uint8Array(arrayBuffer.slice(0));
  const workerBytes = new Uint8Array(arrayBuffer.slice(0));

  let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;
  let pdfDoc: pdfjsLib.PDFDocumentProxy;
  try {
    loadingTask = pdfjsLib.getDocument({
      data: workerBytes,
      useSystemFonts: true,
    });
    pdfDoc = await loadingTask.promise;
  } catch (err: unknown) {
    const name =
      typeof err === 'object' && err !== null && 'name' in err
        ? String((err as { name: unknown }).name)
        : '';
    const msg = err instanceof Error ? err.message : '';
    if (name === 'PasswordException' || /password/i.test(msg)) {
      throw new PdfProcessingError(
        'PASSWORD_PROTECTED',
        'This PDF is password-protected. Remove the password or upload screenshots/photos of the relevant pages instead.'
      );
    }
    throw new PdfProcessingError(
      'CORRUPTED_PDF',
      'This PDF appears corrupted or unreadable. Please try a different PDF or upload a JPG/PNG/WEBP photo of your slip.'
    );
  }

  try {
    const pageCount = pdfDoc.numPages;
    if (pageCount < 1) {
      throw new PdfProcessingError(
        'EMPTY_PDF',
        'This PDF contains no pages. Please upload a valid document or enter details manually.'
      );
    }

    // Generate preview thumbnails & check embedded text (cap initial thumbnail pass at 12 pages for responsiveness)
    const previewLimit = Math.min(pageCount, 12);
    const pages: PdfPagePreview[] = [];

    for (let p = 1; p <= previewLimit; p++) {
      const page = await pdfDoc.getPage(p);
      const textContent = await page.getTextContent();
      const embeddedText = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      const baseViewport = page.getViewport({ scale: 1 });
      const thumbScale = Math.min(0.45, 220 / Math.max(1, baseViewport.width));
      const thumbnailDataUrl = await renderPdfPageToDataUrl(pdfDoc, p, thumbScale, 0.72);

      pages.push({
        pageNumber: p,
        thumbnailDataUrl,
        embeddedText,
        isScanned: embeddedText.length < MIN_EMBEDDED_TEXT_CHARS,
      });
    }

    return { pageCount, pages, rawBytes };
  } finally {
    if (loadingTask) {
      await loadingTask.destroy();
    }
  }
}

export interface PreparedPdfExtractionPayload {
  extractedText: string;
  pageImages: Array<{ pageNumber: number; mimeType: 'image/jpeg'; base64: string }>;
  selectedPageNumbers: number[];
  usedVisionForPages: number[];
  usedTextForPages: number[];
}

/**
 * Prepares selected PDF pages for /api/extract-slip strictly in memory:
 * - Uses embedded text when a page has readable text
 * - Renders high-resolution JPEG page images for scanned/image-based pages (for Gemini vision)
 */
export async function preparePdfPagesForExtraction(
  rawBytes: Uint8Array,
  selectedPages: number[]
): Promise<PreparedPdfExtractionPayload> {
  const uniquePages = Array.from(new Set(selectedPages))
    .filter((n) => Number.isInteger(n) && n >= 1)
    .sort((a, b) => a - b)
    .slice(0, MAX_SELECTED_PDF_PAGES);

  if (uniquePages.length === 0) {
    throw new PdfProcessingError('EMPTY_PDF', 'Select at least one page to read.');
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(rawBytes.slice(0)),
    useSystemFonts: true,
  });
  const pdfDoc = await loadingTask.promise;

  try {
    const textChunks: string[] = [];
    const pageImages: Array<{ pageNumber: number; mimeType: 'image/jpeg'; base64: string }> = [];
    const usedTextForPages: number[] = [];
    const usedVisionForPages: number[] = [];

    for (const pageNum of uniquePages) {
      if (pageNum > pdfDoc.numPages) continue;
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const embeddedText = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (embeddedText.length >= MIN_EMBEDDED_TEXT_CHARS) {
        textChunks.push(`--- PAGE ${pageNum} ---\n${embeddedText.slice(0, 6000)}`);
        usedTextForPages.push(pageNum);
      } else {
        // Scanned or image-based PDF page: render crisp image for Gemini vision
        const baseViewport = page.getViewport({ scale: 1 });
        const hiScale = Math.min(2.0, 1400 / Math.max(1, baseViewport.width));
        const dataUrl = await renderPdfPageToDataUrl(pdfDoc, pageNum, hiScale, 0.86);
        const base64 = (dataUrl.split(',')[1] ?? '').trim();
        if (base64) {
          pageImages.push({
            pageNumber: pageNum,
            mimeType: 'image/jpeg',
            base64,
          });
          usedVisionForPages.push(pageNum);
        }
      }
    }

    return {
      extractedText: textChunks.join('\n\n').slice(0, 18000),
      pageImages,
      selectedPageNumbers: uniquePages,
      usedVisionForPages,
      usedTextForPages,
    };
  } finally {
    await loadingTask.destroy();
  }
}
