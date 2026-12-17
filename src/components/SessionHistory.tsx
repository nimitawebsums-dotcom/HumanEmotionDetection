import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { EMOTION_COLOR_MAP } from "../data/samples";
import type { EmotionLabel, HistoryEntry } from "../types/emotion";
import { exportHistoryToCsv, formatTimestamp } from "../utils/image";

interface SessionHistoryProps {
  entries: HistoryEntry[];
  activeEntryId: string | null;
  onSelectEntry: (entry: HistoryEntry) => void;
  onClearHistory: () => void;
}

const FILTER_OPTIONS: Array<"All" | EmotionLabel> = [
  "All",
  "Happy",
  "Normal",
  "Sad",
  "Angry",
  "Surprised",
  "Fearful",
  "Disgusted",
];

export function SessionHistory({
  entries,
  activeEntryId,
  onSelectEntry,
  onClearHistory,
}: SessionHistoryProps) {
  const [filter, setFilter] = useState<"All" | EmotionLabel>("All");

  const filteredEntries = entries.filter((entry) => {
    if (filter === "All") return true;
    return entry.result.faces[0]?.primaryEmotion === filter;
  });

  return (
    <section id="history" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-purple-50">
            Session Prediction History
          </h2>
          <p className="text-sm text-purple-200/75 mt-0.5">
            Recent facial emotion readings saved locally in your browser session.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportHistoryToCsv(entries)}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-purple-100 bg-[#26154A] border border-[#43277A] rounded-lg hover:bg-[#311C5E] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onClearHistory}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-purple-100 bg-[#26154A] border border-[#43277A] rounded-lg hover:bg-rose-950/60 hover:text-rose-200 hover:border-rose-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear History</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#160B2C] border border-[#43277A] rounded-lg overflow-x-auto w-fit max-w-full">
        {FILTER_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setFilter(option)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === option
                ? "bg-purple-600 text-white shadow-xs"
                : "text-purple-200/80 hover:text-white"
            }`}
          >
            {option}
          </button>
        ))}
      </div>

      <div className="bg-[#26154A] border border-[#43277A] rounded-xl overflow-hidden">
        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-purple-200/75">
            No predictions logged yet. Analyze a sample portrait, upload a photo, or capture a webcam frame to record entries here.
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-8 text-center text-sm text-purple-200/75">
            No predictions matched the <span className="font-semibold text-purple-50">{filter}</span> filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#43277A] bg-[#1F113D] text-xs font-semibold text-purple-300/85">
                  <th className="py-3 px-4">Frame</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Predicted Emotion</th>
                  <th className="py-3 px-4 text-right">Confidence</th>
                  <th className="py-3 px-4 text-right">Valence</th>
                  <th className="py-3 px-4 text-right">Arousal</th>
                  <th className="py-3 px-4 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#43277A]">
                {filteredEntries.map((entry) => {
                  const primary = entry.result.faces[0];
                  const isActive = entry.id === activeEntryId;
                  const tone = primary
                    ? EMOTION_COLOR_MAP[primary.primaryEmotion]
                    : null;

                  return (
                    <tr
                      key={entry.id}
                      onClick={() => onSelectEntry(entry)}
                      className={`transition-colors cursor-pointer ${
                        isActive ? "bg-purple-800/35" : "hover:bg-[#301B5C]"
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <img
                          src={entry.thumbnailDataUrl}
                          alt={entry.sourceLabel}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-md object-cover bg-[#160B2C] border border-[#43277A]"
                        />
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-purple-50">
                          {entry.sourceLabel}
                        </div>
                        <div className="text-xs text-purple-300/75 capitalize">
                          {entry.sourceType} · {entry.result.faceCount}{" "}
                          {entry.result.faceCount === 1 ? "face" : "faces"}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        {primary && tone ? (
                          <div>
                            <span className={`font-semibold ${tone.text}`}>
                              {primary.primaryEmotion}
                            </span>
                            <span className="text-xs text-purple-300/75 ml-2">
                              {primary.intensity}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-purple-300/75">
                            No face detected
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-purple-50">
                        {primary ? `${primary.confidence.toFixed(1)}%` : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-purple-200/85">
                        {primary
                          ? `${primary.valence >= 0 ? "+" : ""}${primary.valence.toFixed(2)}`
                          : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-purple-200/85">
                        {primary ? primary.arousal.toFixed(2) : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-purple-300/75 whitespace-nowrap">
                        {formatTimestamp(entry.timestamp)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
