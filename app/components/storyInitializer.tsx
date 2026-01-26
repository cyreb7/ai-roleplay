"use client";

import React, { useState } from "react";
import GeneratingButton from "./generatingButton";

interface StoryInitializerProps {
  isInitializing: boolean;
  onInitializeStory: (worldSetup: string) => void;
}

export default function StoryInitializer({
  isInitializing,
  onInitializeStory,
}: StoryInitializerProps) {
  const [worldSetup, setWorldSetup] = useState("");

  const handleInitialize = () => {
    if (worldSetup.trim() && !isInitializing) {
      onInitializeStory(worldSetup.trim());
    }
  };

  const examples = [
    {
      title: "Fantasy Tavern",
      setup:
        "A medieval fantasy world. The story begins in The Rusty Tankard, a lively tavern in the border town of Millbrook. It's evening, and the tavern is filled with travelers, merchants, and locals. My character is a wandering sellsword looking for work.",
    },
    {
      title: "Space Station",
      setup:
        "The year is 2347. Humanity has spread across the solar system. The story takes place on Orbital Station Kepler-7, a trading hub in the asteroid belt. I'm the newly assigned security officer, arriving on my first day. The station has been experiencing mysterious power fluctuations.",
    },
    {
      title: "Victorian Mystery",
      setup:
        "London, 1888. Fog rolls through the gaslit streets. I'm a private investigator who has just received an urgent letter from Lady Ashworth, requesting my services. Something terrible has happened at her estate, and the police are baffled.",
    },
  ];

  return (
    <div className="w-full max-w-2xl p-6 bg-white dark:bg-gray-800 rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold mb-4">Begin Your Story</h2>

      <p className="text-gray-600 dark:text-gray-400 mb-4">
        Describe the world, setting, and initial situation. Include any
        characters you want to start with, the location, and what&apos;s
        happening when the story begins.
      </p>

      <textarea
        value={worldSetup}
        onChange={(e) => setWorldSetup(e.target.value)}
        placeholder="Describe your world and starting situation..."
        className="w-full p-4 border rounded-lg dark:bg-gray-700 dark:border-gray-600 mb-4"
        rows={8}
        disabled={isInitializing}
      />

      <GeneratingButton onClick={handleInitialize} generating={isInitializing}>
        {isInitializing ? "Creating opening scene..." : "Begin Story"}
      </GeneratingButton>

      {/* Example setups */}
      <div className="mt-6">
        <h3 className="font-medium mb-3 text-gray-700 dark:text-gray-300">
          Quick Start Examples
        </h3>
        <div className="space-y-2">
          {examples.map((example) => (
            <button
              key={example.title}
              onClick={() => setWorldSetup(example.setup)}
              disabled={isInitializing}
              className="w-full p-3 text-left border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
            >
              <div className="font-medium">{example.title}</div>
              <div className="text-sm text-gray-500 truncate">
                {example.setup.substring(0, 80)}...
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
