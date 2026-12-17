import type { HistoryEntry } from "../types/emotion";

export interface PreparedImagePayload {
  base64: string;
  mimeType: "image/jpeg";
  dataUrl: string;
  thumbnailDataUrl: string;
  canvas: HTMLCanvasElement;
}

const MAX_DIMENSION = 1024;
const THUMB_DIMENSION = 144;

function renderSourceToJpeg(
  source: HTMLImageElement | HTMLVideoElement,
  sourceWidth: number,
  sourceHeight: number,
  mirror = false
): PreparedImagePayload {
  const scale = Math.min(1, MAX_DIMENSION / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize image canvas context.");
  }

  if (mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, width, height);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
  const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, "");

  const thumbScale = Math.min(1, THUMB_DIMENSION / Math.max(width, height));
  const thumbCanvas = document.createElement("canvas");
  thumbCanvas.width = Math.max(1, Math.round(width * thumbScale));
  thumbCanvas.height = Math.max(1, Math.round(height * thumbScale));
  const thumbCtx = thumbCanvas.getContext("2d");
  if (thumbCtx) {
    thumbCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
  }
  const thumbnailDataUrl = thumbCanvas.toDataURL("image/jpeg", 0.72);

  return {
    base64,
    mimeType: "image/jpeg",
    dataUrl,
    thumbnailDataUrl,
    canvas,
  };
}

export async function prepareFileImage(file: File): Promise<PreparedImagePayload> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    return renderSourceToJpeg(img, img.naturalWidth, img.naturalHeight, false);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareUrlImage(url: string): Promise<PreparedImagePayload> {
  const img = await loadImage(url);
  return renderSourceToJpeg(img, img.naturalWidth, img.naturalHeight, false);
}

export function captureVideoFrame(
  video: HTMLVideoElement,
  mirror: boolean
): PreparedImagePayload {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) {
    throw new Error("Camera stream is not ready yet.");
  }
  return renderSourceToJpeg(video, width, height, mirror);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image for facial analysis."));
    img.src = src;
  });
}

export function formatTimestamp(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(ts));
}

export function exportHistoryToCsv(entries: HistoryEntry[]): void {
  const header = [
    "Timestamp",
    "Source",
    "Mode",
    "Faces Detected",
    "Primary Emotion",
    "Confidence (%)",
    "Intensity",
    "Valence",
    "Arousal",
    "Summary",
  ];

  const rows = entries.map((entry) => {
    const primaryFace = entry.result.faces[0];
    return [
      new Date(entry.timestamp).toISOString(),
      entry.sourceLabel,
      entry.sourceType,
      String(entry.result.faceCount),
      primaryFace ? primaryFace.primaryEmotion : "None",
      primaryFace ? primaryFace.confidence.toFixed(1) : "0",
      primaryFace ? primaryFace.intensity : "N/A",
      primaryFace ? primaryFace.valence.toFixed(2) : "0",
      primaryFace ? primaryFace.arousal.toFixed(2) : "0",
      primaryFace ? primaryFace.summary : entry.result.notes,
    ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`);
  });

  const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `visagelab-emotion-log-${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
