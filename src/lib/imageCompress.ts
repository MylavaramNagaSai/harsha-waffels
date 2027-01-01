export const MAX_ADMIN_IMAGE_BYTES = 750 * 1024; // 750 KB hard cap per image
export const MAX_VIDEO_BYTES = 150 * 1024 * 1024; // 150 MB cap (supports 1–3+ min HD videos)
export const MIN_RECOMMENDED_VIDEO_SECONDS = 60; // 1 minute

export interface CompressedImageBlobResult {
  blob: Blob;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  mimeType: string;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return "";
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function supportsWebP(): boolean {
  try {
    const testCanvas = document.createElement("canvas");
    testCanvas.width = 2;
    testCanvas.height = 2;
    return testCanvas.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    return false;
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image file."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  img: HTMLImageElement,
  width: number,
  height: number,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      reject(new Error("Canvas context unavailable."));
      return;
    }

    if (mimeType === "image/jpeg") {
      ctx.fillStyle = "#240701";
      ctx.fillRect(0, 0, width, height);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Image compression failed."));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

/**
 * Compresses any uploaded image to a Blob strictly <= 750 KB.
 */
export async function compressAdminImageToBlob(
  file: File,
  maxBytes: number = MAX_ADMIN_IMAGE_BYTES
): Promise<CompressedImageBlobResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select valid image files (JPG, PNG, or WebP).");
  }

  const img = await loadImage(file);
  const mimeType = supportsWebP() ? "image/webp" : "image/jpeg";

  const maxStartDim = 1280;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxStartDim || height > maxStartDim) {
    if (width >= height) {
      height = Math.max(1, Math.round((height * maxStartDim) / width));
      width = maxStartDim;
    } else {
      width = Math.max(1, Math.round((width * maxStartDim) / height));
      height = maxStartDim;
    }
  }

  const qualitySteps = [0.86, 0.78, 0.7, 0.62, 0.54, 0.45, 0.36];
  let bestBlob: Blob | null = null;
  let finalWidth = width;
  let finalHeight = height;

  for (let scalePass = 0; scalePass < 6; scalePass++) {
    for (const quality of qualitySteps) {
      const candidate = await canvasToBlob(img, width, height, mimeType, quality);
      bestBlob = candidate;
      finalWidth = width;
      finalHeight = height;

      if (candidate.size <= maxBytes) {
        return {
          blob: candidate,
          originalBytes: file.size,
          compressedBytes: candidate.size,
          width: finalWidth,
          height: finalHeight,
          mimeType,
        };
      }
    }

    width = Math.max(240, Math.round(width * 0.8));
    height = Math.max(240, Math.round(height * 0.8));
  }

  if (!bestBlob || bestBlob.size > maxBytes) {
    throw new Error(
      `Could not compress "${file.name}" under 750 KB. Try a smaller photo.`
    );
  }

  return {
    blob: bestBlob,
    originalBytes: file.size,
    compressedBytes: bestBlob.size,
    width: finalWidth,
    height: finalHeight,
    mimeType,
  };
}

/**
 * Reads local video duration in seconds before uploading.
 */
export function getVideoDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";

    video.onloadedmetadata = () => {
      const dur = video.duration;
      URL.revokeObjectURL(objectUrl);
      resolve(Number.isFinite(dur) ? dur : 0);
    };

    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not read video "${file.name}". Use MP4 or WebM.`));
    };

    video.src = objectUrl;
  });
}
