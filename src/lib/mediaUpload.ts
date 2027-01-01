import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { storage } from "./firebase";
import {
  compressAdminImageToBlob,
  getVideoDurationSeconds,
  MAX_ADMIN_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
} from "./imageCompress";

function randomTag(): string {
  return Math.random().toString(36).slice(2, 8);
}

function uploadBlobToStorage(
  path: string,
  data: Blob | File,
  contentType: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const storageRef = ref(storage, path);
    const task = uploadBytesResumable(storageRef, data, { contentType });

    task.on(
      "state_changed",
      (snap) => {
        if (onProgress && snap.totalBytes > 0) {
          onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
        }
      },
      (err) => {
        reject(err);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export async function uploadProductImage(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{
  url: string;
  originalBytes: number;
  compressedBytes: number;
}> {
  const compressed = await compressAdminImageToBlob(file, MAX_ADMIN_IMAGE_BYTES);
  const ext = compressed.mimeType === "image/webp" ? "webp" : "jpg";
  const path = `products/images/${Date.now()}-${randomTag()}.${ext}`;

  const url = await uploadBlobToStorage(
    path,
    compressed.blob,
    compressed.mimeType,
    onProgress
  );

  return {
    url,
    originalBytes: compressed.originalBytes,
    compressedBytes: compressed.compressedBytes,
  };
}

export async function uploadProductVideo(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{
  url: string;
  duration: number;
  name: string;
  sizeBytes: number;
}> {
  if (!file.type.startsWith("video/")) {
    throw new Error(`"${file.name}" is not a valid video file.`);
  }

  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error(
      `"${file.name}" exceeds the 150 MB upload limit. Compress it slightly and retry.`
    );
  }

  let duration = 0;
  try {
    duration = await getVideoDurationSeconds(file);
  } catch {
    duration = 0;
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "mp4";
  const safeExt = /^[a-z0-9]{2,5}$/.test(ext) ? ext : "mp4";
  const path = `products/videos/${Date.now()}-${randomTag()}.${safeExt}`;

  const url = await uploadBlobToStorage(
    path,
    file,
    file.type || "video/mp4",
    onProgress
  );

  return {
    url,
    duration: Math.round(duration),
    name: file.name,
    sizeBytes: file.size,
  };
}
