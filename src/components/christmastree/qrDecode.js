/**
 * Reads a QR code from a video frame or a photo. Uses the browser's BarcodeDetector where it has
 * one (Chrome on Android and desktop), otherwise jsQR, which is pure JavaScript and works in
 * iPhone Safari. jsQR is loaded on first use, so it only downloads when someone scans.
 */

/** Longest side of the image handed to jsQR; larger frames are scaled down (faster, still reliable). */
const MAX_SIDE = 960;

let detectorPromise = null;

/** A BarcodeDetector for QR codes, or null when the browser has none (or can't read QR). */
export function nativeQrDetector() {
  detectorPromise ??= (async () => {
    const Detector = globalThis.BarcodeDetector;
    if (!Detector) return null;
    try {
      const formats = (await Detector.getSupportedFormats?.()) ?? ['qr_code'];
      return formats.includes('qr_code') ? new Detector({ formats: ['qr_code'] }) : null;
    } catch {
      return null;
    }
  })();
  return detectorPromise;
}

/** Forget the cached detector (tests). */
export function resetQrDecoder() {
  detectorPromise = null;
}

let jsQrPromise = null;
const loadJsQr = () => {
  jsQrPromise ??= import('jsqr').then((m) => m.default ?? m);
  return jsQrPromise;
};

const sizeOf = (source) => ({
  width: source.videoWidth || source.naturalWidth || source.width || 0,
  height: source.videoHeight || source.naturalHeight || source.height || 0,
});

/**
 * The text of the QR code in `source` (a <video>, <img>, ImageBitmap or canvas), or null if there
 * isn't one. `canvas` is reused between calls to avoid allocating one per frame.
 */
export async function decodeQr(source, canvas) {
  const { width, height } = sizeOf(source);
  if (!width || !height) return null;

  const detector = await nativeQrDetector();
  if (detector) {
    try {
      const codes = await detector.detect(source);
      if (codes.length) return codes[0].rawValue;
      return null;
    } catch {
      // Fall through to jsQR (some browsers reject certain sources).
    }
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const target = canvas ?? document.createElement('canvas');
  target.width = w;
  target.height = h;
  const ctx = target.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const jsQR = await loadJsQr();
  const found = jsQR(data, w, h, { inversionAttempts: 'attemptBoth' });
  return found?.data || null;
}

/** Reads a QR code from an image file (a photo taken with the camera). Resolves the text or null. */
export async function decodeQrFromFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('That file is not an image this browser can open.'));
      image.src = url;
    });
    return await decodeQr(img);
  } finally {
    URL.revokeObjectURL(url);
  }
}
