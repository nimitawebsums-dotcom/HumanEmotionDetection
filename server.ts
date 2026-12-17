import "dotenv/config";
import express from "express";
import path from "path";
import { GoogleGenAI } from "@google/genai";

const PORT = 3000;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const EMOTION_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    faceDetected: {
      type: "boolean",
      description: "True if at least one human face is clearly visible in the image.",
    },
    faceCount: {
      type: "integer",
      description: "Total number of human faces detected in the image.",
    },
    lightingQuality: {
      type: "string",
      enum: ["Good", "Moderate", "Low"],
      description: "Overall visibility and lighting quality on the face(s).",
    },
    notes: {
      type: "string",
      description: "Brief observation on image clarity or occlusion if any.",
    },
    faces: {
      type: "array",
      items: {
        type: "object",
        properties: {
          faceIndex: { type: "integer" },
          primaryEmotion: {
            type: "string",
            enum: ["Happy", "Sad", "Normal", "Angry", "Surprised", "Fearful", "Disgusted"],
          },
          confidence: {
            type: "number",
            description: "Confidence percentage from 0 to 100 for the primaryEmotion.",
          },
          secondaryEmotion: {
            type: "string",
            description: "Secondary emotion label if noticeable, or 'None'.",
          },
          intensity: {
            type: "string",
            enum: ["Subtle", "Moderate", "Strong"],
          },
          valence: {
            type: "number",
            description: "Emotional valence from -1.0 (unpleasant) to 1.0 (pleasant).",
          },
          arousal: {
            type: "number",
            description: "Emotional arousal from 0.0 (calm/low energy) to 1.0 (activated/high energy).",
          },
          scores: {
            type: "array",
            description: "Probability scores (0-100) for all 7 emotion categories summing to 100.",
            items: {
              type: "object",
              properties: {
                emotion: {
                  type: "string",
                  enum: ["Happy", "Sad", "Normal", "Angry", "Surprised", "Fearful", "Disgusted"],
                },
                score: { type: "number" },
              },
              required: ["emotion", "score"],
            },
          },
          boundingBox: {
            type: "object",
            description: "Normalized face bounding box on a 0 to 1000 coordinate grid.",
            properties: {
              ymin: { type: "number" },
              xmin: { type: "number" },
              ymax: { type: "number" },
              xmax: { type: "number" },
            },
            required: ["ymin", "xmin", "ymax", "xmax"],
          },
          facialCues: {
            type: "object",
            properties: {
              eyebrows: { type: "string" },
              eyes: { type: "string" },
              mouth: { type: "string" },
              jawAndPosture: { type: "string" },
            },
            required: ["eyebrows", "eyes", "mouth", "jawAndPosture"],
          },
          summary: {
            type: "string",
            description: "1-2 sentence explanation grounding the emotion prediction in visible facial cues.",
          },
        },
        required: [
          "faceIndex",
          "primaryEmotion",
          "confidence",
          "secondaryEmotion",
          "intensity",
          "valence",
          "arousal",
          "scores",
          "boundingBox",
          "facialCues",
          "summary",
        ],
      },
    },
  },
  required: ["faceDetected", "faceCount", "lightingQuality", "notes", "faces"],
};

const SYSTEM_INSTRUCTION = `You are a precision facial expression and human emotion analysis engine grounded in Facial Action Coding System (FACS) principles.
Analyze the provided image carefully:
1. Detect every clearly visible human face (up to 6 faces, ordered left-to-right or foreground-first).
2. If no human face is visible (e.g., obscured face, object only, blank frame), return faceDetected: false, faceCount: 0, faces: [], and explain concisely in notes.
3. Classify each detected face's primary emotion strictly into one of: "Happy", "Sad", "Normal", "Angry", "Surprised", "Fearful", "Disgusted".
   - Use "Normal" for calm, resting, neutral expressions without strong affective activation.
4. Provide calibrated probability scores across all 7 emotion categories in the scores array (0 to 100, summing to 100), ordered descending by score. Ensure confidence matches the top score.
5. Provide accurate normalized boundingBox coordinates (0-1000 scale, ymin/xmin/ymax/xmax) tightly framing each face from forehead to chin and cheek to cheek.
6. Ground facialCues (eyebrows, eyes, mouth, jawAndPosture) and summary strictly in observable facial geometry and muscle tension visible in the image.`;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

async function analyzeWithRetry(
  ai: GoogleGenAI,
  imageBase64: string,
  mimeType: string,
  attempts = 2
) {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction: SYSTEM_INSTRUCTION,
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: imageBase64,
          },
          {
            type: "text",
            text: "Predict the human emotion(s) from the face(s) in this image and return the structured JSON analysis.",
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: EMOTION_RESPONSE_SCHEMA,
        },
        generation_config: {
          thinking_level: "low",
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error("Empty analysis output received from Gemini model.");
      }
      return JSON.parse(rawText);
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: number }).status)
          : 0;
      const retryable = status === 429 || status >= 500 || status === 0;
      if (!retryable || i === attempts - 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (i + 1)));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.post("/api/analyze-emotion", async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== "string") {
        res.status(400).json({ error: "Missing image data for facial emotion analysis." });
        return;
      }

      const normalizedMime = typeof mimeType === "string" && ALLOWED_MIME_TYPES.has(mimeType)
        ? mimeType
        : "image/jpeg";

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, "");
      if (cleanBase64.length < 32) {
        res.status(400).json({ error: "Provided image payload is too small or invalid." });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            "Gemini API key is not configured. Check GEMINI_API_KEY in the Settings > Secrets panel.",
        });
        return;
      }

      const analysis = await analyzeWithRetry(ai, cleanBase64, normalizedMime);
      res.json(analysis);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to analyze facial emotion.";
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: number }).status)
          : 500;

      if (status === 403 || status === 400 || message.includes("API_KEY_INVALID")) {
        res.status(status === 403 ? 403 : 400).json({
          error:
            "Unable to authenticate with Gemini API. Please verify your API key in Settings > Secrets.",
        });
        return;
      }

      if (status === 429 || message.includes("RESOURCE_EXHAUSTED")) {
        res.status(429).json({
          error:
            "Rate limit reached on the Gemini API. Wait a moment before analyzing another frame.",
        });
        return;
      }

      console.error("Emotion analysis error:", err);
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VisageLab server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
