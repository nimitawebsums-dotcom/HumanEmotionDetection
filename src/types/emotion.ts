export type EmotionLabel =
  | "Happy"
  | "Sad"
  | "Normal"
  | "Angry"
  | "Surprised"
  | "Fearful"
  | "Disgusted";

export type EmotionIntensity = "Subtle" | "Moderate" | "Strong";

export interface EmotionScore {
  emotion: EmotionLabel;
  score: number;
}

export interface FaceBoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface FacialCues {
  eyebrows: string;
  eyes: string;
  mouth: string;
  jawAndPosture: string;
}

export interface FacePrediction {
  faceIndex: number;
  primaryEmotion: EmotionLabel;
  confidence: number;
  secondaryEmotion: string;
  intensity: EmotionIntensity;
  valence: number;
  arousal: number;
  scores: EmotionScore[];
  boundingBox: FaceBoundingBox;
  landmarks?: NormalizedPoint[];
  facialCues: FacialCues;
  summary: string;
}

export interface EmotionAnalysisResult {
  faceDetected: boolean;
  faceCount: number;
  lightingQuality: "Good" | "Moderate" | "Low";
  notes: string;
  modelEngine?: string;
  faces: FacePrediction[];
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  sourceLabel: string;
  sourceType: "sample" | "upload" | "camera";
  thumbnailDataUrl: string;
  result: EmotionAnalysisResult;
}
