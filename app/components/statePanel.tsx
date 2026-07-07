"use client";

import React, { useRef, useState } from "react";
import { WorldState } from "../ai/types";
import { parseWorld } from "../ai/world";

interface StatePanelProps {
  world: WorldState;
  onReplaceWorld: (world: WorldState) => void;
  onResetWorld: () => void;
}

/**
 * Raw JSON view of the entire world state, for inspection, hand-editing,
 * export, and import.
 */
export default function StatePanel({
  world,
  onReplaceWorld,
  onResetWorld,
}: StatePanelProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const json = draft ?? JSON.stringify(world, null, 2);

  function applyJson(json: string) {
    try {
      onReplaceWorld(parseWorld(json));
      setDraft(null);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(world, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "world.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    applyJson(await file.text());
  }

  return (
    <div className="p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-semibold mb-4">World State</h2>
      <p className="text-xs opacity-70 mb-4">
        The complete world as JSON: characters, story, plot chronicle, and
        settings. Edit it directly, or export it as a file and import it later
        to continue playing.
      </p>

      <details>
        <summary className="cursor-pointer text-sm font-medium mb-2">
          Inspect / edit JSON
        </summary>
        <textarea
          value={json}
          onChange={(e) => setDraft(e.target.value)}
          className="mt-1 block w-full p-2 border rounded-md shadow-sm text-xs font-mono"
          rows={16}
        />
        {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
        <div className="flex gap-2 mt-2">
          <button
            onClick={() => applyJson(json)}
            disabled={draft === null}
            className={`px-3 py-1 rounded text-white text-sm ${draft === null ? "bg-gray-500" : "bg-blue-500 hover:bg-blue-700"}`}
          >
            Apply
          </button>
          <button
            onClick={() => {
              setDraft(null);
              setError(null);
            }}
            disabled={draft === null}
            className={`px-3 py-1 rounded text-white text-sm ${draft === null ? "bg-gray-500" : "bg-blue-500 hover:bg-blue-700"}`}
          >
            Discard edits
          </button>
        </div>
      </details>

      <div className="flex flex-wrap gap-2 mt-4">
        <button
          onClick={exportJson}
          className="px-3 py-1 rounded text-white text-sm bg-blue-500 hover:bg-blue-700"
        >
          Export
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="px-3 py-1 rounded text-white text-sm bg-blue-500 hover:bg-blue-700"
        >
          Import
        </button>
        <button
          onClick={() => {
            if (confirm("Reset the world? This deletes the whole story.")) {
              setDraft(null);
              setError(null);
              onResetWorld();
            }
          }}
          className="px-3 py-1 rounded text-white text-sm bg-red-600 hover:bg-red-800"
        >
          Reset world
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              importJson(file);
              e.target.value = "";
            }
          }}
        />
      </div>
    </div>
  );
}
