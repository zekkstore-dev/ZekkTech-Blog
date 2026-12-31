/**
 * Client-side image & PDF thumbnail utilities:
 * - Resize & convert JPG, PNG, WEBP, SVG to lightweight WebP
 * - Optional target aspect-ratio cropping (e.g. 16:9 for covers/portfolios)
 * - Read natural dimensions before upload
 * - Render page 1 of a PDF file to a crisp WebP thumbnail using /pdf.min.js
 */

export interface ConvertWebPOptions {
  quality?: number;
  maxWidth?: number;
  maxHeight?: number;
  cropAspectRatio?: number;
  cropPosition?: 'center' | 'top';
}

export interface ImageDimensions {
  width: number;
  height: number;
}

/**
 * Read natural width & height of an image File in the browser.
 */
export function readImageDimensions(file: File): Promise<ImageDimensions | null> {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) {
      return resolve(null);
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      URL.revokeObjectURL(objectUrl);
      resolve(width > 0 && height > 0 ? { width, height } : null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

/**
 * Convert an image file to optimized WebP with optional resizing & cropping.
 * Backward compatible: `convertToWebP(file, 0.82)` or `convertToWebP(file, { maxWidth: 1280 })`.
 */
export function convertToWebP(
  file: File,
  qualityOrOptions: number | ConvertWebPOptions = 0.82
): Promise<File> {
  const options: ConvertWebPOptions =
    typeof qualityOrOptions === 'number'
      ? { quality: qualityOrOptions }
      : qualityOrOptions;

  const quality = options.quality ?? 0.82;
  const maxWidth = options.maxWidth ?? 1600;
  const maxHeight = options.maxHeight ?? 1600;
  const cropAspectRatio = options.cropAspectRatio;
  const cropPosition = options.cropPosition ?? 'center';

  return new Promise((resolve) => {
    // Skip conversion for non-images, PDFs, or animated GIFs
    if (
      file.type === 'application/pdf' ||
      file.type === 'image/gif' ||
      !file.type.startsWith('image/')
    ) {
      return resolve(file);
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let srcWidth = img.naturalWidth || img.width;
        let srcHeight = img.naturalHeight || img.height;

        if (srcWidth === 0 || srcHeight === 0) {
          srcWidth = 1280;
          srcHeight = 720;
        }

        // Source crop rectangle
        let sx = 0;
        let sy = 0;
        let sw = srcWidth;
        let sh = srcHeight;

        if (cropAspectRatio && cropAspectRatio > 0) {
          const srcRatio = srcWidth / srcHeight;
          if (srcRatio > cropAspectRatio) {
            // Source is wider than target -> crop left & right evenly
            sw = Math.round(srcHeight * cropAspectRatio);
            sx = Math.round((srcWidth - sw) / 2);
          } else if (srcRatio < cropAspectRatio) {
            // Source is taller than target -> crop top/bottom or keep top
            sh = Math.round(srcWidth / cropAspectRatio);
            sy = cropPosition === 'top' ? 0 : Math.round((srcHeight - sh) / 2);
          }
        }

        // Scale down to maxWidth / maxHeight without upscaling
        let dstWidth = sw;
        let dstHeight = sh;
        if (dstWidth > maxWidth) {
          const scale = maxWidth / dstWidth;
          dstWidth = maxWidth;
          dstHeight = Math.round(dstHeight * scale);
        }
        if (dstHeight > maxHeight) {
          const scale = maxHeight / dstHeight;
          dstHeight = maxHeight;
          dstWidth = Math.round(dstWidth * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, dstWidth);
        canvas.height = Math.max(1, dstHeight);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          return resolve(file);
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              return resolve(file);
            }
            const nameWithoutExtension = file.name.replace(/\.[^.]+$/, '');
            const newFile = new File([blob], `${nameWithoutExtension}.webp`, {
              type: 'image/webp',
              lastModified: Date.now(),
            });
            resolve(newFile);
          },
          'image/webp',
          quality
        );
      } catch (err) {
        console.error('[WebP Conversion Error]', err);
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

// Singleton loader for /pdf.min.js to avoid duplicate script tags
let pdfJsPromise: Promise<unknown> | null = null;

export function loadPdfJs(): Promise<{
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (src: string | { data: ArrayBuffer }) => {
    promise: Promise<{
      getPage: (n: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number };
        render: (opts: {
          canvasContext: CanvasRenderingContext2D;
          viewport: { width: number; height: number };
        }) => { promise: Promise<void> };
      }>;
      destroy?: () => void;
    }>;
  };
}> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('PDF.js hanya tersedia di browser'));
  }

  const win = window as unknown as { pdfjsLib?: ReturnType<typeof loadPdfJs> extends Promise<infer T> ? T : never };
  if (win.pdfjsLib) {
    win.pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
    return Promise.resolve(win.pdfjsLib);
  }

  if (!pdfJsPromise) {
    pdfJsPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[src="/pdf.min.js"]');
      if (existing) {
        existing.addEventListener('load', () => {
          if (win.pdfjsLib) {
            win.pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
            resolve(win.pdfjsLib);
          } else {
            reject(new Error('pdfjsLib tidak tersedia'));
          }
        });
        existing.addEventListener('error', () => reject(new Error('Gagal memuat pdf.min.js')));
        return;
      }

      const script = document.createElement('script');
      script.src = '/pdf.min.js';
      script.async = true;
      script.onload = () => {
        if (win.pdfjsLib) {
          win.pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
          resolve(win.pdfjsLib);
        } else {
          pdfJsPromise = null;
          reject(new Error('pdfjsLib tidak tersedia'));
        }
      };
      script.onerror = () => {
        pdfJsPromise = null;
        reject(new Error('Gagal memuat pdf.min.js'));
      };
      document.head.appendChild(script);
    });
  }

  return pdfJsPromise as ReturnType<typeof loadPdfJs>;
}

/**
 * Render the first page of a local PDF File into a crisp WebP thumbnail File.
 * Used when uploading PDF certificates in the Admin Dashboard so visitors
 * get instant image thumbnails instead of downloading full PDFs on page load.
 */
export async function renderPdfFirstPageToWebP(
  pdfFile: File,
  maxWidth = 1000,
  quality = 0.84
): Promise<File | null> {
  try {
    const pdfjsLib = await loadPdfJs();
    const arrayBuffer = await pdfFile.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);

    const baseViewport = page.getViewport({ scale: 1.0 });
    const scale = Math.min(2.5, maxWidth / baseViewport.width);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // White background so transparent PDFs don't turn black
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    pdf.destroy?.();

    return await new Promise<File | null>((resolve) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(null);
          const baseName = pdfFile.name.replace(/\.[^.]+$/, '');
          resolve(
            new File([blob], `${baseName}-thumb.webp`, {
              type: 'image/webp',
              lastModified: Date.now(),
            })
          );
        },
        'image/webp',
        quality
      );
    });
  } catch (err) {
    console.error('[PDF Thumbnail Generation Error]', err);
    return null;
  }
}
