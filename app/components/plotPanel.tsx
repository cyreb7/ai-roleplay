import React from "react";
import { PlotEntry } from "../ai/types";

interface PlotPanelProps {
  plot: PlotEntry[];
  chronicling: boolean;
}

/** The global chronicle of significant events, appended to on scene changes. */
export default function PlotPanel({ plot, chronicling }: PlotPanelProps) {
  return (
    <div className="p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-semibold mb-4">
        Plot Chronicle
        {chronicling && (
          <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-gray-500 text-white animate-pulse align-middle">
            writing…
          </span>
        )}
      </h2>

      {plot.length === 0 ? (
        <p className="text-sm italic opacity-70">
          Nothing chronicled yet. A new entry is written every time a scene
          ends.
        </p>
      ) : (
        <ol className="space-y-3">
          {plot.map((entry) => (
            <li key={entry.id} className="text-sm border-l-2 pl-3">
              {entry.text}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
