import { AlertTriangle, RotateCcw, ScanFace } from "lucide-react";
import { EMOTION_COLOR_MAP } from "../data/samples";
import type { EmotionAnalysisResult, EmotionLabel } from "../types/emotion";

interface EmotionPanelProps {
  result: EmotionAnalysisResult | null;
  selectedFaceIndex: number;
  onSelectFaceIndex: (index: number) => void;
  isAnalyzing: boolean;
  error: string | null;
  onRetry: () => void;
  onEnhanceWithGemini?: () => void;
  isEnhancing?: boolean;
  enhanceNotice?: string | null;
}

const ORDERED_EMOTIONS: EmotionLabel[] = [
  "Happy",
  "Normal",
  "Sad",
  "Angry",
  "Surprised",
  "Fearful",
  "Disgusted",
];

export function EmotionPanel({
  result,
  selectedFaceIndex,
  onSelectFaceIndex,
  isAnalyzing,
  error,
  onRetry,
  onEnhanceWithGemini,
  isEnhancing,
  enhanceNotice,
}: EmotionPanelProps) {
  if (error) {
    return (
      <div className="bg-[#26154A] border border-[#43277A] rounded-xl p-6 flex flex-col justify-center gap-4 min-h-[420px]">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-rose-950/70 text-rose-300 shrink-0">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-purple-50">
              Prediction Request Failed
            </h2>
            <p className="text-sm text-purple-200/85 leading-relaxed">{error}</p>
          </div>
        </div>
        <div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-500 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry Prediction</span>
          </button>
        </div>
      </div>
    );
  }

  if (isAnalyzing && !result) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading pre-trained model and predicting emotion"
        className="bg-[#26154A] border border-[#43277A] rounded-xl divide-y divide-[#43277A] animate-pulse"
      >
        <div className="p-6 space-y-4">
          <div className="h-3 w-44 bg-purple-800/70 rounded-xs" />
          <div className="flex items-baseline justify-between">
            <div className="h-10 w-36 bg-purple-800/70 rounded-xs" />
            <div className="h-9 w-24 bg-purple-800/70 rounded-xs" />
          </div>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="h-12 bg-purple-900/60 rounded-md" />
            <div className="h-12 bg-purple-900/60 rounded-md" />
          </div>
        </div>
        <div className="p-6 space-y-3">
          <div className="h-3 w-48 bg-purple-800/70 rounded-xs" />
          {ORDERED_EMOTIONS.map((e) => (
            <div key={e} className="h-6 bg-purple-900/60 rounded-xs" />
          ))}
        </div>
        <div className="p-6 space-y-3">
          <div className="h-3 w-36 bg-purple-800/70 rounded-xs" />
          <div className="h-20 bg-purple-900/60 rounded-md" />
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="bg-[#26154A] border border-[#43277A] rounded-xl p-8 flex flex-col items-center justify-center text-center gap-4 min-h-[420px]">
        <div className="w-12 h-12 rounded-lg bg-[#1F113D] border border-[#43277A] flex items-center justify-center text-purple-300">
          <ScanFace className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1 max-w-xs">
          <h2 className="text-base font-semibold text-purple-50">
            Ready for Emotion Prediction
          </h2>
          <p className="text-sm text-purple-200/75">
            Select a portrait, upload a face image, or capture from your live camera to inspect emotion probabilities.
          </p>
        </div>
      </div>
    );
  }

  if (!result.faceDetected || result.faces.length === 0) {
    return (
      <div className="bg-[#26154A] border border-[#43277A] rounded-xl p-8 flex flex-col items-center justify-center text-center gap-4 min-h-[420px]">
        <div className="w-12 h-12 rounded-lg bg-amber-950/60 border border-amber-500/40 flex items-center justify-center text-amber-300">
          <ScanFace className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5 max-w-sm">
          <h2 className="text-base font-semibold text-purple-50">
            No Human Face Detected
          </h2>
          <p className="text-sm text-purple-200/80 leading-relaxed">
            {result.notes ||
              "Center a clearly lit face looking toward the camera and run prediction again."}
          </p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 text-xs font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-500 transition-colors cursor-pointer"
        >
          Analyze Again
        </button>
      </div>
    );
  }

  const activeFace =
    result.faces.find((f) => f.faceIndex === selectedFaceIndex) ?? result.faces[0];
  const tone = EMOTION_COLOR_MAP[activeFace.primaryEmotion];

  const sortedScores = [...activeFace.scores].sort((a, b) => b.score - a.score);
  const scoreMap = new Map(sortedScores.map((item) => [item.emotion, item.score]));
  const completeScores = ORDERED_EMOTIONS.map((emotion) => ({
    emotion,
    score: scoreMap.get(emotion) ?? 0,
  })).sort((a, b) => b.score - a.score);

  const valencePercent = Math.max(0, Math.min(100, ((activeFace.valence + 1) / 2) * 100));
  const arousalPercent = Math.max(0, Math.min(100, activeFace.arousal * 100));

  return (
    <div className="bg-[#26154A] border border-[#43277A] rounded-xl divide-y divide-[#43277A]">
      {/* Section 1: Primary Readout */}
      <div className="p-5 sm:p-6 space-y-4">
        {result.faces.length > 1 && (
          <div className="flex items-center gap-1 p-1 bg-[#160B2C] rounded-lg w-fit max-w-full overflow-x-auto">
            {result.faces.map((face) => (
              <button
                key={face.faceIndex}
                type="button"
                onClick={() => onSelectFaceIndex(face.faceIndex)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  face.faceIndex === activeFace.faceIndex
                    ? "bg-purple-600 text-white shadow-xs"
                    : "text-purple-200/80 hover:text-white"
                }`}
              >
                Face {face.faceIndex} · {face.primaryEmotion}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 text-xs text-purple-300/80">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span>
              Face {activeFace.faceIndex} of {result.faceCount}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeFace.intensity} intensity</span>
            <span aria-hidden="true">·</span>
            <span>{result.lightingQuality} lighting</span>
          </div>
          {isAnalyzing && (
            <span className="font-mono text-purple-300 whitespace-nowrap shrink-0">
              Updating...
            </span>
          )}
        </div>

        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className={`text-3xl sm:text-4xl font-bold tracking-tight ${tone.text}`}>
              {activeFace.primaryEmotion}
            </h2>
            {activeFace.secondaryEmotion && activeFace.secondaryEmotion !== "None" && (
              <p className="text-xs text-purple-300/80 mt-1">
                Secondary undertone:{" "}
                <span className="font-medium text-purple-100">
                  {activeFace.secondaryEmotion}
                </span>
              </p>
            )}
          </div>
          <div className="text-right shrink-0">
            <div className="text-3xl font-mono font-semibold tabular-nums text-purple-50">
              {activeFace.confidence.toFixed(1)}
              <span className="text-sm font-normal text-purple-300/75 ml-0.5">%</span>
            </div>
            <div className="text-[11px] uppercase tracking-wider text-purple-300/70">
              Confidence
            </div>
          </div>
        </div>

        <p className="text-sm text-purple-100/90 leading-relaxed">{activeFace.summary}</p>

        {/* Valence & Arousal Dimensions */}
        <div className="grid grid-cols-2 gap-4 pt-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-purple-300/85 font-medium">Valence</span>
              <span className="font-mono tabular-nums font-semibold text-purple-50">
                {activeFace.valence >= 0 ? "+" : ""}
                {activeFace.valence.toFixed(2)}
              </span>
            </div>
            <div className="h-1.5 w-full bg-[#160B2C] rounded-full overflow-hidden">
              <div
                className="h-full bg-purple-300 rounded-full transition-all duration-200"
                style={{ width: `${valencePercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-purple-300/65">
              <span>Negative</span>
              <span>Positive</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-purple-300/85 font-medium">Arousal</span>
              <span className="font-mono tabular-nums font-semibold text-purple-50">
                {activeFace.arousal.toFixed(2)}
              </span>
            </div>
            <div className="h-1.5 w-full bg-[#160B2C] rounded-full overflow-hidden">
              <div
                className="h-full bg-purple-500 rounded-full transition-all duration-200"
                style={{ width: `${arousalPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-purple-300/65">
              <span>Calm</span>
              <span>Activated</span>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Emotion Distribution */}
      <div className="p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-300/80">
            Emotion Probability Distribution
          </h3>
          {result.modelEngine && (
            <span className="text-[11px] font-mono text-purple-300/70 truncate">
              {result.modelEngine}
            </span>
          )}
        </div>
        <div className="space-y-2.5">
          {completeScores.map((item, idx) => {
            const itemTone = EMOTION_COLOR_MAP[item.emotion];
            const clamped = Math.max(0, Math.min(100, item.score));
            return (
              <div key={item.emotion} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span
                    className={
                      idx === 0
                        ? `font-semibold ${itemTone.text}`
                        : "font-medium text-purple-100/85"
                    }
                  >
                    {item.emotion}
                  </span>
                  <span className="font-mono tabular-nums text-purple-100">
                    {clamped.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 w-full bg-[#160B2C] rounded-xs overflow-hidden">
                  <div
                    className={`h-full rounded-xs transition-all duration-200 ${
                      idx === 0 ? itemTone.bar : "bg-purple-400/35"
                    }`}
                    style={{ width: `${clamped}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 3: Observable Facial Cues */}
      <div className="p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-300/80">
            Observed Facial Cues
          </h3>
          {onEnhanceWithGemini && (
            <button
              type="button"
              onClick={onEnhanceWithGemini}
              disabled={isEnhancing}
              className="px-2.5 py-1 text-[11px] font-semibold text-purple-100 bg-[#311C5E] border border-[#523294] rounded-md hover:bg-[#3D2473] disabled:opacity-55 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isEnhancing ? "Refining..." : "Deep AI Refinement"}
            </button>
          )}
        </div>
        {enhanceNotice && (
          <p className="text-xs text-purple-300/85 bg-[#1F113D] border border-[#43277A] rounded-md px-3 py-2">
            {enhanceNotice}
          </p>
        )}
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
          <div>
            <dt className="font-semibold text-purple-50 mb-0.5">Eyebrows</dt>
            <dd className="text-purple-200/80 leading-relaxed">
              {activeFace.facialCues.eyebrows}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-purple-50 mb-0.5">Eyes &amp; Lids</dt>
            <dd className="text-purple-200/80 leading-relaxed">
              {activeFace.facialCues.eyes}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-purple-50 mb-0.5">Mouth &amp; Lips</dt>
            <dd className="text-purple-200/80 leading-relaxed">
              {activeFace.facialCues.mouth}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-purple-50 mb-0.5">Jaw &amp; Posture</dt>
            <dd className="text-purple-200/80 leading-relaxed">
              {activeFace.facialCues.jawAndPosture}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
