import { useCallback, useEffect, useRef, useState } from "react";
import { EmotionGuide } from "./components/EmotionGuide";
import { EmotionPanel } from "./components/EmotionPanel";
import { FaceViewport, type InputMode } from "./components/FaceViewport";
import { SessionHistory } from "./components/SessionHistory";
import { TopBar } from "./components/TopBar";
import { SAMPLE_PORTRAITS, type SamplePortrait } from "./data/samples";
import {
  ensureEmotionModelsLoaded,
  predictEmotionsLocally,
} from "./services/emotionModel";
import type { EmotionAnalysisResult, HistoryEntry } from "./types/emotion";
import {
  captureVideoFrame,
  prepareFileImage,
  prepareUrlImage,
  type PreparedImagePayload,
} from "./utils/image";

const HISTORY_STORAGE_KEY = "visagelab_history_v1";
const MAX_HISTORY_ITEMS = 20;

function loadStoredHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [mode, setMode] = useState<InputMode>("sample");
  const [activeSampleId, setActiveSampleId] = useState<string>(SAMPLE_PORTRAITS[0].id);
  const [uploadedPayload, setUploadedPayload] = useState<PreparedImagePayload | null>(null);
  const [uploadedLabel, setUploadedLabel] = useState<string>("Uploaded Portrait");
  const [inspectedPreviewUrl, setInspectedPreviewUrl] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<PreparedImagePayload | null>(null);

  const [result, setResult] = useState<EmotionAnalysisResult | null>(null);
  const [selectedFaceIndex, setSelectedFaceIndex] = useState<number>(1);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isEnhancing, setIsEnhancing] = useState<boolean>(false);
  const [enhanceNotice, setEnhanceNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<HistoryEntry[]>(loadStoredHistory);
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [mirrorCamera, setMirrorCamera] = useState<boolean>(true);
  const [autoScan, setAutoScan] = useState<boolean>(false);
  const [openUploadSignal, setOpenUploadSignal] = useState<number>(0);

  const requestCounterRef = useRef<number>(0);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [history]);

  // Warm up pre-trained neural network weights immediately
  useEffect(() => {
    void ensureEmotionModelsLoaded().catch(() => {
      // Handled gracefully when running prediction
    });
  }, []);

  const stopCamera = useCallback(() => {
    setAutoScan(false);
    setCameraActive(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Camera capture is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraActive(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in your browser settings or upload a photo instead."
          : "Could not access a camera device. Check that no other app is locking the webcam.";
      setCameraError(msg);
      setCameraActive(false);
    }
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const runEmotionAnalysis = useCallback(
    async (
      payload: PreparedImagePayload,
      sourceLabel: string,
      sourceType: "sample" | "upload" | "camera",
      recordInHistory = true,
      fastMode = false
    ) => {
      const requestId = ++requestCounterRef.current;
      setIsAnalyzing(true);
      setError(null);
      setEnhanceNotice(null);
      setLastPayload(payload);

      try {
        const analysis = await predictEmotionsLocally(payload.canvas, { fastMode });

        if (requestId !== requestCounterRef.current) {
          return;
        }

        setResult(analysis);
        setSelectedFaceIndex(analysis.faces[0]?.faceIndex ?? 1);

        if (recordInHistory) {
          const entry: HistoryEntry = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            timestamp: Date.now(),
            sourceLabel,
            sourceType,
            thumbnailDataUrl: payload.thumbnailDataUrl,
            result: analysis,
          };
          setActiveEntryId(entry.id);
          setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));
        }
      } catch (err: unknown) {
        if (requestId !== requestCounterRef.current) {
          return;
        }
        setError(
          err instanceof Error ? err.message : "Unable to analyze facial emotion."
        );
      } finally {
        if (requestId === requestCounterRef.current) {
          setIsAnalyzing(false);
        }
      }
    },
    []
  );

  const handleEnhanceWithGemini = useCallback(async () => {
    if (!lastPayload || isEnhancing) return;
    setIsEnhancing(true);
    setEnhanceNotice(null);

    try {
      const response = await fetch("/api/analyze-emotion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: lastPayload.base64,
          mimeType: lastPayload.mimeType,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Gemini refinement unavailable right now.");
      }

      const refined = data as EmotionAnalysisResult;
      if (refined.faceDetected && refined.faces.length > 0) {
        setResult((prev) => {
          const existingFaces = prev?.faces ?? [];
          const mergedFaces = refined.faces.map((face, idx) => ({
            ...face,
            landmarks: existingFaces[idx]?.landmarks,
          }));
          return {
            ...refined,
            modelEngine: "Gemini Vision + 68-Landmark Geometry",
            faces: mergedFaces,
          };
        });
        setEnhanceNotice("Refined facial cues with Gemini Vision analysis.");
      } else {
        setEnhanceNotice("Kept local pre-trained neural prediction.");
      }
    } catch (err: unknown) {
      setEnhanceNotice(
        err instanceof Error
          ? `${err.message} Local pre-trained prediction remains active.`
          : "Cloud AI refinement unavailable; local pre-trained prediction remains active."
      );
    } finally {
      setIsEnhancing(false);
    }
  }, [isEnhancing, lastPayload]);

  const analyzeSample = useCallback(
    async (sample: SamplePortrait) => {
      setMode("sample");
      setActiveSampleId(sample.id);
      setInspectedPreviewUrl(null);
      setActiveEntryId(null);
      try {
        const payload = await prepareUrlImage(sample.imageUrl);
        await runEmotionAnalysis(payload, sample.label, "sample", true, false);
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : "Failed to prepare sample image."
        );
      }
    },
    [runEmotionAnalysis]
  );

  // Run initial prediction on the first sample portrait on mount
  useEffect(() => {
    void analyzeSample(SAMPLE_PORTRAITS[0]);
  }, [analyzeSample]);

  const handleModeChange = (nextMode: InputMode) => {
    if (nextMode !== "camera") {
      stopCamera();
    }
    setMode(nextMode);
    setError(null);
    setEnhanceNotice(null);

    if (nextMode === "camera" && !cameraActive) {
      void startCamera();
    }
  };

  const handleUploadFile = async (file: File) => {
    stopCamera();
    setMode("upload");
    setInspectedPreviewUrl(null);
    setActiveEntryId(null);
    setUploadedLabel(file.name);
    setError(null);

    try {
      const payload = await prepareFileImage(file);
      setUploadedPayload(payload);
      await runEmotionAnalysis(payload, file.name, "upload", true, false);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Could not read the selected image file."
      );
    }
  };

  const handlePredictCurrent = useCallback(async () => {
    if (mode === "sample") {
      const sample =
        SAMPLE_PORTRAITS.find((s) => s.id === activeSampleId) ?? SAMPLE_PORTRAITS[0];
      await analyzeSample(sample);
      return;
    }

    if (mode === "upload") {
      if (uploadedPayload) {
        await runEmotionAnalysis(uploadedPayload, uploadedLabel, "upload", true, false);
      } else if (inspectedPreviewUrl) {
        const payload = await prepareUrlImage(inspectedPreviewUrl);
        await runEmotionAnalysis(payload, uploadedLabel, "upload", true, false);
      } else {
        setOpenUploadSignal((n) => n + 1);
      }
      return;
    }

    if (mode === "camera") {
      if (!cameraActive || !videoRef.current) {
        await startCamera();
        return;
      }
      try {
        const frame = captureVideoFrame(videoRef.current, mirrorCamera);
        await runEmotionAnalysis(
          frame,
          "Live Camera Snapshot",
          "camera",
          !autoScan,
          false
        );
      } catch (err: unknown) {
        setError(
          err instanceof Error ? err.message : "Could not capture webcam frame."
        );
      }
    }
  }, [
    activeSampleId,
    analyzeSample,
    autoScan,
    cameraActive,
    inspectedPreviewUrl,
    mirrorCamera,
    mode,
    runEmotionAnalysis,
    startCamera,
    uploadedLabel,
    uploadedPayload,
  ]);

  // Fast real-time Auto-Scan loop in Live Camera mode (every 750ms)
  useEffect(() => {
    if (mode !== "camera" || !cameraActive || !autoScan) {
      return;
    }

    const intervalId = window.setInterval(() => {
      if (!isAnalyzing && videoRef.current && videoRef.current.readyState >= 2) {
        try {
          const frame = captureVideoFrame(videoRef.current, mirrorCamera);
          void runEmotionAnalysis(
            frame,
            "Live Camera Stream",
            "camera",
            false,
            true
          );
        } catch {
          // Ignore transient frame capture hiccups during stream warmup
        }
      }
    }, 750);

    return () => window.clearInterval(intervalId);
  }, [autoScan, cameraActive, isAnalyzing, mirrorCamera, mode, runEmotionAnalysis]);

  const handleSelectHistoryEntry = (entry: HistoryEntry) => {
    stopCamera();
    setError(null);
    setEnhanceNotice(null);
    setActiveEntryId(entry.id);
    setResult(entry.result);
    setSelectedFaceIndex(entry.result.faces[0]?.faceIndex ?? 1);

    if (entry.sourceType === "sample") {
      const matched = SAMPLE_PORTRAITS.find((s) => s.label === entry.sourceLabel);
      if (matched) {
        setMode("sample");
        setActiveSampleId(matched.id);
        setInspectedPreviewUrl(null);
        return;
      }
    }

    setMode("upload");
    setUploadedPayload(null);
    setUploadedLabel(entry.sourceLabel);
    setInspectedPreviewUrl(entry.thumbnailDataUrl);
  };

  const activeUploadPreview = uploadedPayload?.dataUrl ?? inspectedPreviewUrl;

  return (
    <div className="min-h-screen flex flex-col bg-[#1B0E35] text-purple-50">
      <TopBar onPredictClick={() => void handlePredictCurrent()} isAnalyzing={isAnalyzing} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
        {/* Hero / Analyzer Console */}
        <section id="analyzer" className="space-y-6">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-purple-50">
              Human Emotion Prediction
            </h1>
            <p className="text-base text-purple-200/85 leading-relaxed">
              Predict human emotions across Happy, Normal, Sad, Angry, Surprised, Fearful, and Disgusted states using a pre-trained 68-point facial landmark and expression neural network.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <FaceViewport
                mode={mode}
                onModeChange={handleModeChange}
                activeSampleId={activeSampleId}
                onSelectSample={(sample) => void analyzeSample(sample)}
                uploadedPreviewUrl={activeUploadPreview}
                onUploadFile={(file) => void handleUploadFile(file)}
                result={result}
                selectedFaceIndex={selectedFaceIndex}
                onSelectFaceIndex={setSelectedFaceIndex}
                isAnalyzing={isAnalyzing}
                onPredictCurrent={() => void handlePredictCurrent()}
                videoRef={videoRef}
                cameraActive={cameraActive}
                cameraError={cameraError}
                mirrorCamera={mirrorCamera}
                onToggleMirror={() => setMirrorCamera((v) => !v)}
                onStartCamera={() => void startCamera()}
                onStopCamera={stopCamera}
                autoScan={autoScan}
                onToggleAutoScan={() => setAutoScan((v) => !v)}
                openUploadSignal={openUploadSignal}
              />
            </div>

            <div className="lg:col-span-5">
              <EmotionPanel
                result={result}
                selectedFaceIndex={selectedFaceIndex}
                onSelectFaceIndex={setSelectedFaceIndex}
                isAnalyzing={isAnalyzing}
                error={error}
                onRetry={() => void handlePredictCurrent()}
                onEnhanceWithGemini={
                  lastPayload ? () => void handleEnhanceWithGemini() : undefined
                }
                isEnhancing={isEnhancing}
                enhanceNotice={enhanceNotice}
              />
            </div>
          </div>
        </section>

        <SessionHistory
          entries={history}
          activeEntryId={activeEntryId}
          onSelectEntry={handleSelectHistoryEntry}
          onClearHistory={() => {
            setHistory([]);
            setActiveEntryId(null);
          }}
        />

        <EmotionGuide />
      </main>

      <footer className="border-t border-[#43277A] bg-[#160B2C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-purple-300/75">
          <span>VisageLab · Pre-Trained Facial Expression &amp; Landmark Studio</span>
          <span>Pre-trained neural predictions run locally in your browser without server retention.</span>
        </div>
      </footer>
    </div>
  );
}
