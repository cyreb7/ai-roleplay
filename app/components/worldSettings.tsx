"use client";

import React from "react";

interface WorldSettingsProps {
  worldPrompt: string;
  onWorldPromptChange: (worldPrompt: string) => void;
}

/** Edits the main thread's system prompt: world rules, tone, and genre. */
export default function WorldSettings({
  worldPrompt,
  onWorldPromptChange,
}: WorldSettingsProps) {
  return (
    <div className="p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-semibold mb-4">World Settings</h2>
      <label className="block text-sm font-medium">
        World rules, tone, and genre:
        <textarea
          value={worldPrompt}
          onChange={(e) => onWorldPromptChange(e.target.value)}
          className="mt-1 block w-full p-2 border rounded-md shadow-sm text-sm font-normal"
          rows={12}
        />
      </label>
    </div>
  );
}
