import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Eye,
  FlipHorizontal2,
  Image as ImageIcon,
  RefreshCw,
  ScanFace,
  Upload,
  VideoOff,
} from "lucide-react";
import type { SamplePortrait } from "../data/samples";
import { EMOTION_COLOR_MAP, SAMPLE_PORTRAITS } from "../data/samples";
import type { EmotionAnalysisResult, FacePrediction } from "../types/emotion";

export type InputMode = "sample" | "upload" | "camera";

interface FaceViewportProps {
  mode: InputMode;
  onModeChange: (mode: InputMode) => void;
  activeSampleId: string;
  onSelectSample: (sample: SamplePortrait) => void;
  uploadedPreviewUrl: string | null;
  onUploadFile: (file: File) => void;
  result: EmotionAnalysisResult | null;
  selectedFaceIndex: number;
  onSelectFaceIndex: (index: number) => void;
  isAnalyzing: boolean;
  onPredictCurrent: () => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  cameraActive: boolean;
  cameraError: string | null;
  mirrorCamera: boolean;
  onToggleMirror: () => void;
  onStartCamera: () => void;
  onStopCamera: () => void;
  autoScan: boolean;
  onToggleAutoScan: () => void;
  openUploadSignal: number;
}

function FaceLandmarkOverlay({ faces }: { faces: FacePrediction[] }) {
  const hasLandmarks = faces.some((f) => f.landmarks && f.landmarks.length > 0);
  if (!hasLandmarks) return null;

  return (
    <svg
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      {faces.map((face) => {
        if (!face.landmarks || face.landmarks.length === 0) return null;
        const pts = face.landmarks;
        const tone = EMOTION_COLOR_MAP[face.primaryEmotion];

        const pathFromIndices = (indices: number[], close = false) => {
          const coords = indices
            .map((i) => pts[i])
            .filter(Boolean)
            .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`);
          if (coords.length < 2) return "";
          return `M ${coords.join(" L ")}${close ? " Z" : ""}`;
        };

        const jawPath = pathFromIndices(
          Array.from({ length: 17 }, (_, i) => i)
        );
        const leftBrowPath = pathFromIndices([17, 18, 19, 20, 21]);
        const rightBrowPath = pathFromIndices([22, 23, 24, 25, 26]);
        const leftEyePath = pathFromIndices([36, 37, 38, 39, 40, 41], true);
        const rightEyePath = pathFromIndices([42, 43, 44, 45, 46, 47], true);
        const outerMouthPath = pathFromIndices(
          [48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59],
          true
        );

        return (
          <g key={face.faceIndex}>
            <g
              fill="none"
              stroke={tone.stroke}
              strokeOpacity="0.65"
              strokeWidth="2"
            >
              {jawPath && <path d={jawPath} />}
              {leftBrowPath && <path d={leftBrowPath} />}
              {rightBrowPath && <path d={rightBrowPath} />}
              {leftEyePath && <path d={leftEyePath} />}
              {rightEyePath && <path d={rightEyePath} />}
              {outerMouthPath && <path d={outerMouthPath} />}
            </g>
            {pts.map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r="3.2"
                fill="#F5F3FF"
                fillOpacity="0.88"
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export function FaceViewport({
  mode,
  onModeChange,
  activeSampleId,
  onSelectSample,
  uploadedPreviewUrl,
  onUploadFile,
  result,
  selectedFaceIndex,
  onSelectFaceIndex,
  isAnalyzing,
  onPredictCurrent,
  videoRef,
  cameraActive,
  cameraError,
  mirrorCamera,
  onToggleMirror,
  onStartCamera,
  onStopCamera,
  autoScan,
  onToggleAutoScan,
  openUploadSignal,
}: FaceViewportProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (openUploadSignal > 0) {
      fileInputRef.current?.click();
    }
  }, [openUploadSignal]);

  const activeSample =
    SAMPLE_PORTRAITS.find((s) => s.id === activeSampleId) ?? SAMPLE_PORTRAITS[0];

  const activeImageUrl =
    mode === "sample"
      ? activeSample.imageUrl
      : mode === "upload"
      ? uploadedPreviewUrl
      : null;

  useEffect(() => {
    setBrokenImages((prev) => {
      if (!activeImageUrl || !prev[activeImageUrl]) return prev;
      const next = { ...prev };
      delete next[activeImageUrl];
      return next;
    });
  }, [activeImageUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      onUploadFile(file);
    }
  };

  const faces = result?.faceDetected ? result.faces : [];

  return (
    <div className="bg-[#26154A] border border-[#43277A] rounded-xl overflow-hidden flex flex-col">
      {/* Workspace Toolbar */}
      <div className="px-4 py-3 border-b border-[#43277A] flex flex-wrap items-center justify-between gap-3 bg-[#1F113D]">
        <div
          role="tablist"
          aria-label="Input source"
          className="inline-flex items-center gap-1 p-1 bg-[#160B2C] rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "sample"}
            onClick={() => onModeChange("sample")}
            className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === "sample"
                ? "bg-purple-600 text-white shadow-xs"
                : "text-purple-200/80 hover:text-white"
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sample Portraits</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "upload"}
            onClick={() => onModeChange("upload")}
            className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === "upload"
                ? "bg-purple-600 text-white shadow-xs"
                : "text-purple-200/80 hover:text-white"
            }`}
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Upload Photo</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "camera"}
            onClick={() => onModeChange("camera")}
            className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === "camera"
                ? "bg-purple-600 text-white shadow-xs"
                : "text-purple-200/80 hover:text-white"
            }`}
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Live Camera</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLandmarks((v) => !v)}
            aria-pressed={showLandmarks}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showLandmarks
                ? "bg-purple-700/60 text-purple-50 border-purple-400/60"
                : "bg-[#26154A] text-purple-200/80 border-[#43277A] hover:text-white"
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Landmarks</span>
          </button>

          {mode === "upload" && uploadedPreviewUrl && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-purple-100 bg-[#26154A] border border-[#43277A] rounded-lg hover:bg-[#311C5E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Replace Photo</span>
            </button>
          )}

          {mode === "camera" && cameraActive && (
            <>
              <button
                type="button"
                onClick={onToggleMirror}
                aria-pressed={mirrorCamera}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mirrorCamera
                    ? "bg-purple-700/60 text-white border-purple-400/60"
                    : "bg-[#26154A] text-purple-200 border-[#43277A] hover:bg-[#311C5E]"
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mirror</span>
              </button>
              <button
                type="button"
                onClick={onToggleAutoScan}
                aria-pressed={autoScan}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  autoScan
                    ? "bg-purple-600 text-white border-purple-400"
                    : "bg-[#26154A] text-purple-100 border-[#43277A] hover:bg-[#311C5E]"
                }`}
              >
                {autoScan && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"
                    aria-hidden="true"
                  />
                )}
                <span>{autoScan ? "Auto-Scan On" : "Auto-Scan"}</span>
              </button>
              <button
                type="button"
                onClick={onStopCamera}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-300 bg-[#26154A] border border-[#43277A] rounded-lg hover:bg-rose-950/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <VideoOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Optical Viewport */}
      <div
        onDragOver={(e) => {
          if (mode === "upload") {
            e.preventDefault();
            setIsDragging(true);
          }
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={mode === "upload" ? handleDrop : undefined}
        className={`relative bg-[#130828] min-h-[380px] sm:min-h-[440px] flex items-center justify-center p-4 transition-colors ${
          isDragging ? "ring-2 ring-inset ring-purple-400 bg-[#1E0E3D]" : ""
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Upload facial portrait image"
        />

        {/* Mode: Sample or Uploaded Image */}
        {mode !== "camera" && activeImageUrl && (
          <div className="relative inline-block max-w-full max-h-[440px] overflow-hidden rounded-lg">
            {brokenImages[activeImageUrl] ? (
              <div className="w-80 h-80 bg-[#26154A] border border-[#43277A] rounded-lg flex flex-col items-center justify-center gap-3 p-6 text-center">
                <ScanFace className="w-10 h-10 text-purple-300" aria-hidden="true" />
                <p className="text-sm font-medium text-purple-50">
                  {mode === "sample" ? activeSample.label : "Uploaded Portrait"}
                </p>
                <p className="text-xs text-purple-300">
                  Image preview unavailable. Choose another sample or upload a photo.
                </p>
              </div>
            ) : (
              <>
                <img
                  src={activeImageUrl}
                  alt={
                    mode === "sample"
                      ? `${activeSample.label} — ${activeSample.description}`
                      : "Uploaded portrait for emotion prediction"
                  }
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [activeImageUrl]: true }))
                  }
                  className="block max-h-[440px] w-auto h-auto max-w-full object-contain select-none"
                />

                {showLandmarks && faces.length > 0 && (
                  <FaceLandmarkOverlay faces={faces} />
                )}

                {/* Face Bounding Boxes */}
                {faces.map((face) => {
                  const { ymin, xmin, ymax, xmax } = face.boundingBox;
                  const top = Math.max(0, Math.min(100, ymin / 10));
                  const left = Math.max(0, Math.min(100, xmin / 10));
                  const width = Math.max(4, Math.min(100 - left, (xmax - xmin) / 10));
                  const height = Math.max(4, Math.min(100 - top, (ymax - ymin) / 10));
                  const isSelected = face.faceIndex === selectedFaceIndex;
                  const tone = EMOTION_COLOR_MAP[face.primaryEmotion];

                  return (
                    <button
                      key={face.faceIndex}
                      type="button"
                      onClick={() => onSelectFaceIndex(face.faceIndex)}
                      aria-label={`Select Face ${face.faceIndex}: ${face.primaryEmotion} (${face.confidence.toFixed(0)}%)`}
                      style={{
                        top: `${top}%`,
                        left: `${left}%`,
                        width: `${width}%`,
                        height: `${height}%`,
                        borderColor: tone.stroke,
                      }}
                      className={`absolute border-2 rounded-xs transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                        isSelected
                          ? "opacity-100 shadow-[0_0_0_1px_rgba(255,255,255,0.45)]"
                          : "opacity-65 hover:opacity-95"
                      }`}
                    >
                      <span
                        style={{ backgroundColor: tone.stroke }}
                        className="absolute -top-6 left-0 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-950 whitespace-nowrap rounded-xs shadow-xs"
                      >
                        {faces.length > 1 ? `F${face.faceIndex} · ` : ""}
                        {face.primaryEmotion} · {face.confidence.toFixed(0)}%
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        )}

        {/* Mode: Upload Empty State */}
        {mode === "upload" && !uploadedPreviewUrl && (
          <div className="w-full max-w-md border border-dashed border-purple-500/50 rounded-xl p-8 text-center flex flex-col items-center gap-4 bg-[#1F113D]/80">
            <div className="w-12 h-12 rounded-lg bg-[#2D1959] border border-[#4D2E8C] flex items-center justify-center text-purple-200">
              <Upload className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-purple-50">
                Drop a portrait photo here
              </p>
              <p className="text-xs text-purple-200/75">
                Supports JPEG, PNG, or WebP images with one or multiple faces.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 text-xs font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-500 transition-colors cursor-pointer"
            >
              Choose Image File
            </button>
          </div>
        )}

        {/* Mode: Live Camera */}
        {mode === "camera" && (
          <div className="w-full flex flex-col items-center justify-center">
            {cameraActive ? (
              <div className="relative inline-block max-w-full max-h-[440px] overflow-hidden rounded-lg">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`block max-h-[440px] w-auto h-auto max-w-full rounded-lg ${
                    mirrorCamera ? "-scale-x-100" : ""
                  }`}
                />

                {showLandmarks && faces.length > 0 && (
                  <FaceLandmarkOverlay faces={faces} />
                )}

                {/* Live Bounding Boxes */}
                {faces.map((face) => {
                  const { ymin, xmin, ymax, xmax } = face.boundingBox;
                  const top = Math.max(0, Math.min(100, ymin / 10));
                  const left = Math.max(0, Math.min(100, xmin / 10));
                  const width = Math.max(4, Math.min(100 - left, (xmax - xmin) / 10));
                  const height = Math.max(4, Math.min(100 - top, (ymax - ymin) / 10));
                  const tone = EMOTION_COLOR_MAP[face.primaryEmotion];

                  return (
                    <div
                      key={face.faceIndex}
                      style={{
                        top: `${top}%`,
                        left: `${left}%`,
                        width: `${width}%`,
                        height: `${height}%`,
                        borderColor: tone.stroke,
                      }}
                      className="absolute border-2 rounded-xs pointer-events-none"
                    >
                      <span
                        style={{ backgroundColor: tone.stroke }}
                        className="absolute -top-6 left-0 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-950 whitespace-nowrap rounded-xs"
                      >
                        {face.primaryEmotion} · {face.confidence.toFixed(0)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="w-full max-w-md border border-[#43277A] rounded-xl p-8 text-center flex flex-col items-center gap-4 bg-[#1F113D]/80">
                <div className="w-12 h-12 rounded-lg bg-[#2D1959] border border-[#4D2E8C] flex items-center justify-center text-purple-200">
                  <Camera className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-purple-50">
                    {cameraError ? "Camera Access Unavailable" : "Enable Live Camera"}
                  </p>
                  <p className="text-xs text-purple-200/80 leading-relaxed">
                    {cameraError ??
                      "Predict facial emotions in real time directly from your webcam with 68-point landmark tracking."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={onStartCamera}
                    className="px-4 py-2 text-xs font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-500 transition-colors cursor-pointer"
                  >
                    {cameraError ? "Retry Camera" : "Start Camera"}
                  </button>
                  {cameraError && (
                    <button
                      type="button"
                      onClick={() => onModeChange("upload")}
                      className="px-4 py-2 text-xs font-medium text-purple-100 bg-[#311C5E] rounded-lg hover:bg-[#3E2475] transition-colors cursor-pointer"
                    >
                      Upload Photo Instead
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Viewport Footer Overlay Action for Camera */}
        {mode === "camera" && cameraActive && (
          <div className="absolute bottom-4 inset-x-4 flex items-center justify-between pointer-events-none">
            <div className="px-2.5 py-1 bg-[#160B2C]/85 border border-[#43277A] text-xs font-mono text-purple-100 rounded-md pointer-events-auto">
              {autoScan ? "● Live tracking active" : "Camera ready"}
            </div>
            <button
              type="button"
              onClick={onPredictCurrent}
              disabled={isAnalyzing}
              className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-500 disabled:opacity-60 transition-colors shadow-sm cursor-pointer"
            >
              <ScanFace className="w-4 h-4" aria-hidden="true" />
              <span>{isAnalyzing ? "Predicting..." : "Capture & Predict"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Sample Portrait Selector Strip */}
      <div id="samples" className="p-4 border-t border-[#43277A] bg-[#221242]">
        <div className="flex items-center justify-between gap-4 mb-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-purple-300/80">
            Calibration Sample Portraits
          </h2>
          <span className="text-xs text-purple-300/75">
            Click any portrait to predict emotion
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {SAMPLE_PORTRAITS.map((sample) => {
            const isSelected = mode === "sample" && sample.id === activeSampleId;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample(sample)}
                className={`group text-left rounded-lg border p-1.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-purple-400 ${
                  isSelected
                    ? "border-purple-400 bg-purple-900/50"
                    : "border-[#43277A] hover:border-purple-500/70 bg-[#26154A]"
                }`}
              >
                <div className="aspect-square w-full overflow-hidden rounded-md bg-[#160B2C] mb-1.5">
                  {brokenImages[sample.imageUrl] ? (
                    <div className="w-full h-full flex items-center justify-center text-purple-300 text-xs">
                      {sample.expectedEmotion}
                    </div>
                  ) : (
                    <img
                      src={sample.imageUrl}
                      alt={sample.label}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [sample.imageUrl]: true,
                        }))
                      }
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  )}
                </div>
                <p className="text-xs font-semibold text-purple-50 truncate">
                  {sample.label}
                </p>
                <p className="text-[11px] text-purple-300/80 truncate">
                  {sample.expectedEmotion}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
