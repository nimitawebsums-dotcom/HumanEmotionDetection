import * as faceapi from "@vladmandic/face-api";
import type {
  EmotionAnalysisResult,
  EmotionLabel,
  EmotionScore,
  FacePrediction,
  FacialCues,
  NormalizedPoint,
} from "../types/emotion";

const MODEL_URI = "/models";

let modelLoadPromise: Promise<void> | null = null;

export async function ensureEmotionModelsLoaded(): Promise<void> {
  if (!modelLoadPromise) {
    modelLoadPromise = (async () => {
      await Promise.all([
        faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URI),
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URI),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URI),
        faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URI),
      ]);
    })().catch((err) => {
      modelLoadPromise = null;
      throw err;
    });
  }
  return modelLoadPromise;
}

const VALENCE_WEIGHTS: Record<EmotionLabel, number> = {
  Happy: 0.95,
  Surprised: 0.25,
  Normal: 0.0,
  Disgusted: -0.72,
  Fearful: -0.76,
  Sad: -0.8,
  Angry: -0.85,
};

const AROUSAL_WEIGHTS: Record<EmotionLabel, number> = {
  Surprised: 0.92,
  Angry: 0.88,
  Fearful: 0.86,
  Happy: 0.72,
  Disgusted: 0.58,
  Sad: 0.28,
  Normal: 0.14,
};

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function avgY(pts: Array<{ x: number; y: number }>): number {
  return pts.reduce((acc, p) => acc + p.y, 0) / Math.max(1, pts.length);
}

function deriveFacialCues(
  landmarks: faceapi.FaceLandmarks68,
  primary: EmotionLabel
): { cues: FacialCues; summary: string } {
  const leftEye = landmarks.getLeftEye();
  const rightEye = landmarks.getRightEye();
  const leftBrow = landmarks.getLeftEyeBrow();
  const rightBrow = landmarks.getRightEyeBrow();
  const mouth = landmarks.getMouth();
  const jaw = landmarks.getJawOutline();

  const interOcular = Math.max(1, dist(leftEye[0], rightEye[3]));

  const leftEyeHeight =
    (dist(leftEye[1], leftEye[5]) + dist(leftEye[2], leftEye[4])) / 2;
  const rightEyeHeight =
    (dist(rightEye[1], rightEye[5]) + dist(rightEye[2], rightEye[4])) / 2;
  const eyeOpenRatio = ((leftEyeHeight + rightEyeHeight) / 2) / interOcular;

  const browGap =
    ((avgY(leftEye) - avgY(leftBrow)) + (avgY(rightEye) - avgY(rightBrow))) /
    2 /
    interOcular;
  const innerBrowDist = dist(leftBrow[4], rightBrow[0]) / interOcular;

  const mouthWidth = dist(mouth[0], mouth[6]) / interOcular;
  const mouthOpen = dist(mouth[14], mouth[18]) / interOcular;
  const lipCornerLift =
    ((mouth[14].y + mouth[18].y) / 2 - (mouth[0].y + mouth[6].y) / 2) /
    interOcular;

  const eyeTiltDeg =
    (Math.atan2(rightEye[3].y - leftEye[0].y, rightEye[3].x - leftEye[0].x) *
      180) /
    Math.PI;

  const eyebrows =
    browGap > 0.27
      ? "Elevated brow arch increasing upper-lid clearance"
      : innerBrowDist < 0.26 || browGap < 0.17
      ? "Inner brows drawn together and lowered toward nasal bridge"
      : primary === "Sad"
      ? "Inner brow corners angled upward in subtle tension"
      : "Resting brow contour with balanced symmetry";

  const eyes =
    eyeOpenRatio > 0.145
      ? "Widened palpebral opening with raised upper eyelids"
      : eyeOpenRatio < 0.088
      ? "Narrowed aperture with lower-lid engagement"
      : primary === "Sad"
      ? "Softened upper lids with relaxed downward focus"
      : "Even, unstrained eye opening and steady gaze";

  const mouthCue =
    lipCornerLift > 0.045 && mouthWidth > 0.44
      ? mouthOpen > 0.09
        ? "Upturned lip corners with parted smile exposing teeth"
        : "Upturned lip corners with cheek elevation"
      : lipCornerLift < -0.02
      ? "Lip corners angled downward with softened lower lip"
      : mouthOpen > 0.12
      ? "Dropped jaw and separated lips in open aperture"
      : primary === "Angry"
      ? "Firmly compressed lips with tightened mouth perimeter"
      : "Resting lip alignment with relaxed mouth corners";

  const jawHeight = dist(landmarks.getNose()[0], jaw[8]) / interOcular;
  const tiltLabel =
    Math.abs(eyeTiltDeg) > 6
      ? `Head tilted ${Math.abs(eyeTiltDeg).toFixed(0)}°`
      : "Level frontal alignment";
  const jawAndPosture =
    jawHeight > 1.25 || mouthOpen > 0.12
      ? `${tiltLabel}; lowered mandible`
      : primary === "Angry"
      ? `${tiltLabel}; braced jaw muscle tone`
      : `${tiltLabel}; relaxed mandibular posture`;

  const summaries: Record<EmotionLabel, string> = {
    Happy:
      "Raised lip corners and cheek-eye engagement indicate positive joyful affect.",
    Normal:
      "Balanced brow, eye, and resting mouth geometry indicate a calm, neutral expression.",
    Sad: "Softened eyelids, downturned mouth corners, and inner-brow tension indicate sadness.",
    Angry:
      "Lowered, knitted eyebrows combined with compressed mouth and jaw tension indicate anger.",
    Surprised:
      "Elevated eyebrows, widened eyes, and dropped jaw indicate acute surprise.",
    Fearful:
      "Wide-open eyes with tense brows and horizontally pulled lips indicate fear.",
    Disgusted:
      "Upper-lip elevation and narrowed eye aperture indicate aversion or disgust.",
  };

  return {
    cues: {
      eyebrows,
      eyes,
      mouth: mouthCue,
      jawAndPosture,
    },
    summary: summaries[primary],
  };
}

function estimateLightingQuality(
  input: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement
): "Good" | "Moderate" | "Low" {
  try {
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 48;
    sampleCanvas.height = 48;
    const ctx = sampleCanvas.getContext("2d");
    if (!ctx) return "Good";
    ctx.drawImage(input, 0, 0, 48, 48);
    const { data } = ctx.getImageData(0, 0, 48, 48);
    let totalLum = 0;
    for (let i = 0; i < data.length; i += 4) {
      totalLum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    const avgLum = totalLum / (data.length / 4);
    if (avgLum < 55) return "Low";
    if (avgLum < 95) return "Moderate";
    return "Good";
  } catch {
    return "Good";
  }
}

export async function predictEmotionsLocally(
  input: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  options?: { fastMode?: boolean }
): Promise<EmotionAnalysisResult> {
  await ensureEmotionModelsLoaded();

  const sourceWidth =
    input instanceof HTMLVideoElement
      ? input.videoWidth
      : input instanceof HTMLImageElement
      ? input.naturalWidth || input.width
      : input.width;
  const sourceHeight =
    input instanceof HTMLVideoElement
      ? input.videoHeight
      : input instanceof HTMLImageElement
      ? input.naturalHeight || input.height
      : input.height;

  if (!sourceWidth || !sourceHeight) {
    throw new Error("Input frame has zero dimensions.");
  }

  let detections = options?.fastMode
    ? await faceapi
        .detectAllFaces(
          input,
          new faceapi.TinyFaceDetectorOptions({
            inputSize: 416,
            scoreThreshold: 0.3,
          })
        )
        .withFaceLandmarks()
        .withFaceExpressions()
    : await faceapi
        .detectAllFaces(
          input,
          new faceapi.SsdMobilenetv1Options({
            minConfidence: 0.35,
            maxResults: 6,
          })
        )
        .withFaceLandmarks()
        .withFaceExpressions();

  if (detections.length === 0) {
    detections = await faceapi
      .detectAllFaces(
        input,
        new faceapi.TinyFaceDetectorOptions({
          inputSize: 416,
          scoreThreshold: 0.22,
        })
      )
      .withFaceLandmarks()
      .withFaceExpressions();
  }

  const lightingQuality = estimateLightingQuality(input);

  if (detections.length === 0) {
    return {
      faceDetected: false,
      faceCount: 0,
      lightingQuality,
      notes:
        "No human face detected. Ensure the face is well-lit, unobstructed, and facing toward the camera.",
      modelEngine: "Pre-trained FaceExpressionNet CNN",
      faces: [],
    };
  }

  const sortedDetections = [...detections].sort(
    (a, b) => a.detection.box.x - b.detection.box.x
  );

  const faces: FacePrediction[] = sortedDetections.map((det, idx) => {
    const exp = det.expressions;
    const rawPairs: Array<{ emotion: EmotionLabel; raw: number }> = [
      { emotion: "Happy", raw: exp.happy || 0 },
      { emotion: "Normal", raw: exp.neutral || 0 },
      { emotion: "Sad", raw: exp.sad || 0 },
      { emotion: "Angry", raw: exp.angry || 0 },
      { emotion: "Surprised", raw: exp.surprised || 0 },
      { emotion: "Fearful", raw: exp.fearful || 0 },
      { emotion: "Disgusted", raw: exp.disgusted || 0 },
    ];

    const total = rawPairs.reduce((sum, p) => sum + p.raw, 0) || 1;
    const scores: EmotionScore[] = rawPairs
      .map((p) => ({
        emotion: p.emotion,
        score: Number(((p.raw / total) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.score - a.score);

    const primaryEmotion = scores[0].emotion;
    const confidence = scores[0].score;
    const secondaryEmotion =
      scores[1] && scores[1].score >= 8 ? scores[1].emotion : "None";
    const intensity =
      confidence >= 75 ? "Strong" : confidence >= 45 ? "Moderate" : "Subtle";

    let valence = 0;
    let arousal = 0;
    for (const item of scores) {
      const weight = item.score / 100;
      valence += VALENCE_WEIGHTS[item.emotion] * weight;
      arousal += AROUSAL_WEIGHTS[item.emotion] * weight;
    }

    const box = det.detection.box;
    const boundingBox = {
      ymin: Math.max(0, Math.min(1000, Math.round((box.y / sourceHeight) * 1000))),
      xmin: Math.max(0, Math.min(1000, Math.round((box.x / sourceWidth) * 1000))),
      ymax: Math.max(
        0,
        Math.min(1000, Math.round(((box.y + box.height) / sourceHeight) * 1000))
      ),
      xmax: Math.max(
        0,
        Math.min(1000, Math.round(((box.x + box.width) / sourceWidth) * 1000))
      ),
    };

    const landmarks: NormalizedPoint[] = det.landmarks.positions.map((pt) => ({
      x: Math.max(0, Math.min(1000, (pt.x / sourceWidth) * 1000)),
      y: Math.max(0, Math.min(1000, (pt.y / sourceHeight) * 1000)),
    }));

    const { cues, summary } = deriveFacialCues(det.landmarks, primaryEmotion);

    return {
      faceIndex: idx + 1,
      primaryEmotion,
      confidence,
      secondaryEmotion,
      intensity,
      valence: Number(valence.toFixed(2)),
      arousal: Number(arousal.toFixed(2)),
      scores,
      boundingBox,
      landmarks,
      facialCues: cues,
      summary,
    };
  });

  return {
    faceDetected: true,
    faceCount: faces.length,
    lightingQuality,
    notes: `Detected ${faces.length} ${faces.length === 1 ? "face" : "faces"} with 68-point landmark tracking.`,
    modelEngine: "Pre-trained FaceExpressionNet CNN",
    faces,
  };
}
