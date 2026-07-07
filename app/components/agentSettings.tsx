"use client";

import React, { useEffect, useState } from "react";
import { AgentKind, AgentModels } from "../ai/types";
import { AiModel, getAllModels } from "../ai/ollama";

const AGENTS: { key: AgentKind; label: string; description: string }[] = [
  {
    key: "mainThread",
    label: "Main Thread",
    description: "Writes the story itself.",
  },
  {
    key: "director",
    label: "Director",
    description:
      "Detects scene changes, tracks who is present, flags new characters.",
  },
  {
    key: "characterUpdate",
    label: "Character Updater",
    description: "Keeps each character's state current.",
  },
  {
    key: "characterGenerator",
    label: "Character Generator",
    description: "Creates characters the narrative introduces.",
  },
  {
    key: "chronicler",
    label: "Chronicler",
    description: "Appends plot history when scenes end.",
  },
];

interface AgentSettingsProps {
  models: AgentModels;
  onModelChange: (agent: AgentKind, model: string) => void;
}

export default function AgentSettings({
  models,
  onModelChange,
}: AgentSettingsProps) {
  const [availableModels, setAvailableModels] = useState<AiModel[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAllModels()
      .then((models) => {
        setAvailableModels(models);
        setError(null);
      })
      .catch((e) => {
        console.error("Failed to list Ollama models", e);
        setError("Could not reach Ollama at 127.0.0.1:11434. Is it running?");
      });
  }, []);

  return (
    <div className="p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-semibold mb-4">Agent Models</h2>
      <p className="text-xs opacity-70 mb-4">
        Each agent can run on its own Ollama model. Smaller models are often
        enough for the background passes.
      </p>

      {error && <p className="text-sm text-red-600 mb-4">{error}</p>}

      {AGENTS.map((agent) => (
        <div key={agent.key} className="mb-4">
          <label className="block text-sm font-medium">
            {agent.label}:
            <select
              value={models[agent.key]}
              onChange={(e) => onModelChange(agent.key, e.target.value)}
              className="mt-1 block w-full p-2 border rounded-md shadow-sm text-sm font-normal"
            >
              {!availableModels.some(
                (model) => model.name === models[agent.key],
              ) && (
                <option value={models[agent.key]} className="text-black">
                  {models[agent.key]}
                </option>
              )}
              {availableModels.map((model) => (
                <option
                  key={model.name}
                  value={model.name}
                  className="text-black"
                >
                  {model.name}
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs opacity-70 mt-1">{agent.description}</p>
        </div>
      ))}
    </div>
  );
}
