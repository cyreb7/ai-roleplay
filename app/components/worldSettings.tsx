"use client";

import React from "react";
import { SystemPrompt, WorldState } from "../types";

interface WorldSettingsProps {
  systemPrompt: SystemPrompt;
  worldState: WorldState;
  onSystemPromptChange: (prompt: SystemPrompt) => void;
  onWorldStateChange: (state: WorldState) => void;
}

export default function WorldSettings({
  systemPrompt,
  worldState,
  onSystemPromptChange,
  onWorldStateChange,
}: WorldSettingsProps) {
  return (
    <div className="p-4 bg-white dark:bg-gray-800 rounded-lg shadow-md">
      <h2 className="text-lg font-semibold mb-4">World Settings</h2>

      {/* System Prompt Configuration */}
      <div className="space-y-4 mb-6">
        <h3 className="font-medium">Narrative Configuration</h3>

        <div>
          <label className="block text-sm font-medium mb-1">World Rules</label>
          <textarea
            value={systemPrompt.worldRules}
            onChange={(e) =>
              onSystemPromptChange({
                ...systemPrompt,
                worldRules: e.target.value,
              })
            }
            placeholder="Define the rules of your world (magic systems, technology level, social structures)..."
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            rows={3}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Tone</label>
            <input
              type="text"
              value={systemPrompt.tone}
              onChange={(e) =>
                onSystemPromptChange({ ...systemPrompt, tone: e.target.value })
              }
              placeholder="e.g., dark, comedic, epic..."
              className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Genre</label>
            <input
              type="text"
              value={systemPrompt.genre}
              onChange={(e) =>
                onSystemPromptChange({ ...systemPrompt, genre: e.target.value })
              }
              placeholder="e.g., fantasy, sci-fi, noir..."
              className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Conventions</label>
          <textarea
            value={systemPrompt.conventions}
            onChange={(e) =>
              onSystemPromptChange({
                ...systemPrompt,
                conventions: e.target.value,
              })
            }
            placeholder="Writing style, POV, pacing preferences..."
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            rows={2}
          />
        </div>
      </div>

      {/* Current Scene State */}
      <div className="space-y-4">
        <h3 className="font-medium">Current Scene</h3>

        <div>
          <label className="block text-sm font-medium mb-1">Location</label>
          <input
            type="text"
            value={worldState.currentLocation}
            onChange={(e) =>
              onWorldStateChange({
                ...worldState,
                currentLocation: e.target.value,
              })
            }
            placeholder="Where is the scene taking place?"
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            Location Description
          </label>
          <textarea
            value={worldState.locationDescription}
            onChange={(e) =>
              onWorldStateChange({
                ...worldState,
                locationDescription: e.target.value,
              })
            }
            placeholder="Describe the location..."
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            rows={2}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Time</label>
            <input
              type="text"
              value={worldState.time}
              onChange={(e) =>
                onWorldStateChange({ ...worldState, time: e.target.value })
              }
              placeholder="e.g., dawn, midday, night..."
              className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Atmosphere</label>
            <input
              type="text"
              value={worldState.atmosphere}
              onChange={(e) =>
                onWorldStateChange({
                  ...worldState,
                  atmosphere: e.target.value,
                })
              }
              placeholder="e.g., tense, peaceful, chaotic..."
              className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
