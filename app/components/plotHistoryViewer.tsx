"use client";

import React from "react";
import { PlotHistory, PlotHistoryEntry } from "../types";

interface PlotHistoryViewerProps {
  plotHistory: PlotHistory;
  showTransitions: boolean;
  onToggleTransitions: (show: boolean) => void;
}

export default function PlotHistoryViewer({
  plotHistory,
  showTransitions,
  onToggleTransitions,
}: PlotHistoryViewerProps) {
  // Filter transitions if hidden
  const visibleEntries = showTransitions
    ? plotHistory.entries
    : plotHistory.entries.filter((e) => e.type !== "transition");

  return (
    <div className="p-4 bg-white dark:bg-gray-800 rounded-lg shadow-md">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">Plot History</h2>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="plotShowTransitions"
            checked={showTransitions}
            onChange={(e) => onToggleTransitions(e.target.checked)}
            className="rounded"
          />
          <label
            htmlFor="plotShowTransitions"
            className="text-sm text-gray-600 dark:text-gray-400"
          >
            Show transitions
          </label>
        </div>
      </div>

      <div className="space-y-3 max-h-64 overflow-y-auto">
        {visibleEntries.length === 0 ? (
          <div className="text-gray-500 text-sm italic">
            No plot history yet. Start a story to see events recorded here.
          </div>
        ) : (
          visibleEntries.map((entry, index) => (
            <PlotEntry key={index} entry={entry} />
          ))
        )}
      </div>
    </div>
  );
}

interface PlotEntryProps {
  entry: PlotHistoryEntry;
}

function PlotEntry({ entry }: PlotEntryProps) {
  const isTransition = entry.type === "transition";

  return (
    <div
      className={`p-3 rounded ${
        isTransition
          ? "bg-gray-100 dark:bg-gray-700 border-l-4 border-gray-400"
          : "bg-blue-50 dark:bg-blue-900/30"
      }`}
    >
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
          {entry.timestamp}
        </span>
        {isTransition && (
          <span className="text-xs px-2 py-0.5 bg-gray-200 dark:bg-gray-600 rounded">
            Transition
          </span>
        )}
      </div>
      <div className="text-sm">{entry.content}</div>
    </div>
  );
}
