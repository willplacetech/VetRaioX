export interface CompressedImage {
  blob: Blob;
  compressed: boolean;
  width: number | null;
  height: number | null;
}

export async function compressImageFile(
  file: File,
  enabled: boolean,
  maxDimension = 1600,
  quality = 0.82
): Promise<CompressedImage> {
  if (!enabled || file.type === "image/png" || !file.type.startsWith("image/")) {
    return { blob: file, compressed: false, width: null, height: null };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponível");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality)
    );
    if (!blob || blob.size >= file.size) {
      return { blob: file, compressed: false, width: null, height: null };
    }

    return {
      blob,
      compressed: true,
      width: canvas.width,
      height: canvas.height,
    };
  } catch (err) {
    console.warn("[OFFLINE] compressão local indisponível;", err);
    return { blob: file, compressed: false, width: null, height: null };
  }
}

export interface StorageUsage {
  usage: number;
  quota: number;
  ratio: number;
}

export async function estimateStorageUsage(): Promise<StorageUsage> {
  if (!("storage" in navigator) || !navigator.storage.estimate) {
    return { usage: 0, quota: 0, ratio: 0 };
  }
  const estimate = await navigator.storage.estimate();
  const usage = estimate.usage ?? 0;
  const quota = estimate.quota ?? 0;
  return { usage, quota, ratio: quota > 0 ? usage / quota : 0 };
}
