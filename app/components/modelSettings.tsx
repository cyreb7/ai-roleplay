"use client";

import React, { useEffect, useState } from "react";
import {
  ModelConfig,
  DEFAULT_MODEL_CONFIG,
  ContextSettings,
  DEFAULT_CONTEXT_SETTINGS,
} from "../types";

interface ModelSettingsProps {
  modelConfig: ModelConfig;
  contextSettings: ContextSettings;
  onModelConfigChange: (config: ModelConfig) => void;
  onContextSettingsChange: (settings: ContextSettings) => void;
  getAvailableModels: () => Promise<string[]>;
}

export default function ModelSettings({
  modelConfig,
  contextSettings,
  onModelConfigChange,
  onContextSettingsChange,
  getAvailableModels,
}: ModelSettingsProps) {
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadModels();
  }, []);

  async function loadModels() {
    setIsLoading(true);
    try {
      const models = await getAvailableModels();
      setAvailableModels(models);
    } catch (error) {
      console.error("Failed to load models:", error);
    } finally {
      setIsLoading(false);
    }
  }

  function updateModel(key: keyof ModelConfig, value: string) {
    onModelConfigChange({ ...modelConfig, [key]: value });
  }

  const modelFields: {
    key: keyof ModelConfig;
    label: string;
    description: string;
  }[] = [
    {
      key: "mainThread",
      label: "Main Story",
      description: "Generates story content (use best model)",
    },
    {
      key: "director",
      label: "Director",
      description: "Manages scenes and characters (medium model)",
    },
    {
      key: "characterUpdate",
      label: "Character Updates",
      description: "Updates character states (faster model)",
    },
    {
      key: "plotHistoryUpdate",
      label: "Plot History",
      description: "Summarizes plot events (faster model)",
    },
    {
      key: "newCharacterGeneration",
      label: "New Characters",
      description: "Generates new characters (medium model)",
    },
  ];

  if (isLoading) {
    return (
      <div className="p-4 bg-white dark:bg-gray-800 rounded-lg shadow-md">
        <h2 className="text-lg font-semibold mb-4">Model Settings</h2>
        <div className="text-gray-500">Loading models...</div>
      </div>
    );
  }

  return (
    <div className="p-4 bg-white dark:bg-gray-800 rounded-lg shadow-md">
      <h2 className="text-lg font-semibold mb-4">Model Settings</h2>

      {availableModels.length === 0 ? (
        <div className="text-red-500">
          No models found. Make sure Ollama is running.
          <button
            onClick={loadModels}
            className="ml-2 text-blue-500 hover:underline"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {modelFields.map(({ key, label, description }) => (
            <div key={key}>
              <label className="block text-sm font-medium mb-1">{label}</label>
              <select
                value={modelConfig[key]}
                onChange={(e) => updateModel(key, e.target.value)}
                className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
              >
                {availableModels.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
              <div className="text-xs text-gray-500 mt-1">{description}</div>
            </div>
          ))}

          {/* Context Settings */}
          <div className="border-t dark:border-gray-600 pt-4 mt-4">
            <h3 className="font-medium mb-3">Context Settings</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Max Context Tokens
                </label>
                <input
                  type="number"
                  value={contextSettings.maxContextTokens}
                  onChange={(e) =>
                    onContextSettingsChange({
                      ...contextSettings,
                      maxContextTokens: parseInt(e.target.value, 10) || 6000,
                    })
                  }
                  min={1000}
                  max={32000}
                  step={500}
                  className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
                />
                <div className="text-xs text-gray-500 mt-1">
                  Maximum tokens for context assembly (1000-32000)
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  History Window
                </label>
                <input
                  type="number"
                  value={contextSettings.historyWindow}
                  onChange={(e) =>
                    onContextSettingsChange({
                      ...contextSettings,
                      historyWindow: parseInt(e.target.value, 10) || 50,
                    })
                  }
                  min={5}
                  max={200}
                  step={5}
                  className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
                />
                <div className="text-xs text-gray-500 mt-1">
                  Number of recent exchanges to include (5-200)
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              onModelConfigChange({ ...DEFAULT_MODEL_CONFIG });
              onContextSettingsChange({ ...DEFAULT_CONTEXT_SETTINGS });
            }}
            className="w-full p-2 border rounded text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            Reset All to Defaults
          </button>
        </div>
      )}
    </div>
  );
}
