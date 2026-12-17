import type { EmotionLabel } from "../types/emotion";

export interface SamplePortrait {
  id: string;
  label: string;
  expectedEmotion: EmotionLabel;
  imageUrl: string;
  description: string;
}

export const SAMPLE_PORTRAITS: SamplePortrait[] = [
  {
    id: "sample-happy",
    label: "Joyful Smile",
    expectedEmotion: "Happy",
    imageUrl: "/src/assets/images/sample_happy_1797496012188.jpg",
    description: "Woman laughing with raised cheeks and eye crinkles",
  },
  {
    id: "sample-normal",
    label: "Calm Normal",
    expectedEmotion: "Normal",
    imageUrl: "/src/assets/images/sample_normal_1797496011438.jpg",
    description: "Adult with relaxed resting features and steady gaze",
  },
  {
    id: "sample-sad",
    label: "Melancholic",
    expectedEmotion: "Sad",
    imageUrl: "/src/assets/images/sample_sad_1797496011886.jpg",
    description: "Man with upturned inner brows and downturned mouth",
  },
  {
    id: "sample-angry",
    label: "Tense Frustration",
    expectedEmotion: "Angry",
    imageUrl: "/src/assets/images/sample_angry_1797496012039.jpg",
    description: "Man with furrowed lowered brows and compressed jaw",
  },
  {
    id: "sample-surprised",
    label: "Wide Astonishment",
    expectedEmotion: "Surprised",
    imageUrl: "/src/assets/images/sample_surprised_1797496011764.jpg",
    description: "Young woman with raised eyebrows and parted lips",
  },
];

export interface EmotionReference {
  emotion: EmotionLabel;
  valenceRange: string;
  arousalLevel: string;
  eyebrows: string;
  eyes: string;
  mouth: string;
  colorClass: string;
  barClass: string;
}

export const EMOTION_REFERENCES: EmotionReference[] = [
  {
    emotion: "Happy",
    valenceRange: "Positive (+0.6 to +1.0)",
    arousalLevel: "Moderate to High",
    eyebrows: "Relaxed or slightly lifted naturally",
    eyes: "Narrowed lower lids with outer corner crow's feet",
    mouth: "Lip corners pulled upward; cheeks elevated",
    colorClass: "text-emerald-300",
    barClass: "bg-emerald-400",
  },
  {
    emotion: "Normal",
    valenceRange: "Balanced (-0.1 to +0.1)",
    arousalLevel: "Low",
    eyebrows: "Resting neutral arch without furrow or lift",
    eyes: "Relaxed eyelids with calm, even focus",
    mouth: "Lips softly closed or resting without tension",
    colorClass: "text-purple-200",
    barClass: "bg-purple-400",
  },
  {
    emotion: "Sad",
    valenceRange: "Negative (-0.9 to -0.4)",
    arousalLevel: "Low to Moderate",
    eyebrows: "Inner corners drawn upward and together",
    eyes: "Upper lids slightly drooping; softened or downcast gaze",
    mouth: "Lip corners pulled downward; slight chin quiver",
    colorClass: "text-sky-300",
    barClass: "bg-sky-400",
  },
  {
    emotion: "Angry",
    valenceRange: "Negative (-0.9 to -0.5)",
    arousalLevel: "High",
    eyebrows: "Pulled tightly together and lowered over bridge",
    eyes: "Upper lids raised in hard glare; lower lids tensed",
    mouth: "Lips pressed firmly or squared open in tension",
    colorClass: "text-rose-300",
    barClass: "bg-rose-400",
  },
  {
    emotion: "Surprised",
    valenceRange: "Neutral to Positive (-0.1 to +0.5)",
    arousalLevel: "High",
    eyebrows: "Curved high across the forehead with horizontal lines",
    eyes: "Upper lids raised high exposing white sclera above iris",
    mouth: "Jaw dropped naturally with relaxed parted lips",
    colorClass: "text-amber-300",
    barClass: "bg-amber-400",
  },
  {
    emotion: "Fearful",
    valenceRange: "Negative (-0.9 to -0.4)",
    arousalLevel: "High",
    eyebrows: "Raised and drawn straight together",
    eyes: "Wide open upper lids with tensed lower eyelids",
    mouth: "Lips stretched horizontally backward toward ears",
    colorClass: "text-indigo-300",
    barClass: "bg-indigo-400",
  },
  {
    emotion: "Disgusted",
    valenceRange: "Negative (-0.8 to -0.4)",
    arousalLevel: "Moderate",
    eyebrows: "Lowered slightly without intense inward knitting",
    eyes: "Narrowed with raised lower cheeks and nose wrinkle",
    mouth: "Upper lip raised asymmetrically or curled upward",
    colorClass: "text-teal-300",
    barClass: "bg-teal-400",
  },
];

export const EMOTION_COLOR_MAP: Record<
  EmotionLabel,
  { text: string; bar: string; stroke: string }
> = {
  Happy: { text: "text-emerald-300", bar: "bg-emerald-400", stroke: "#34D399" },
  Normal: { text: "text-purple-200", bar: "bg-purple-400", stroke: "#C084FC" },
  Sad: { text: "text-sky-300", bar: "bg-sky-400", stroke: "#38BDF8" },
  Angry: { text: "text-rose-300", bar: "bg-rose-400", stroke: "#FB7185" },
  Surprised: { text: "text-amber-300", bar: "bg-amber-400", stroke: "#FBBF24" },
  Fearful: { text: "text-indigo-300", bar: "bg-indigo-400", stroke: "#818CF8" },
  Disgusted: { text: "text-teal-300", bar: "bg-teal-400", stroke: "#2DD4BF" },
};
