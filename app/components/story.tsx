"use client";

import React, { useState } from "react";
import { StoryEntry as StoryEntryData } from "../ai/types";
import StoryEntry from "./storyEntry";
import GeneratingButton from "./generatingButton";

interface StoryProps {
  story: StoryEntryData[];
  generating: boolean;
  sendMessage: (message: string) => void;
}

export default function Story({ story, generating, sendMessage }: StoryProps) {
  const [input, setInput] = useState("");
  const [showTransitions, setShowTransitions] = useState(true);

  const visibleStory = showTransitions
    ? story
    : story.filter((entry) => entry.kind !== "transition");

  const handleSendMessage = () => {
    const trimmedInput = input.trim();
    if (trimmedInput && !generating) {
      sendMessage(trimmedInput);
      setInput("");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSendMessage();
    }
  };

  return (
    <div className="w-full text-justify text-pretty hyphens-auto">
      <div className="flex justify-end mb-2">
        <label className="text-sm opacity-70 flex items-center gap-2">
          <input
            type="checkbox"
            checked={showTransitions}
            onChange={(e) => setShowTransitions(e.target.checked)}
          />
          Show scene transitions
        </label>
      </div>
      <ol className="p-4 rounded shadow-md divide-y divide-gray-200 mb-4">
        {visibleStory.length === 0 && (
          <li className="py-3 text-sm italic opacity-70">
            Describe your character in the panel on the left, set the tone in
            World Settings, then write your first action or line of dialogue
            below to begin the story.
          </li>
        )}
        {visibleStory.map((entry) => (
          <li key={entry.id} className="py-3">
            <StoryEntry entry={entry} />
          </li>
        ))}
      </ol>
      <div className="flex flex-col space-y-4">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyPress}
          className="p-2 border rounded"
          placeholder="What do you say or do?"
          disabled={generating}
        />
        <GeneratingButton onClick={handleSendMessage} generating={generating}>
          Send
        </GeneratingButton>
      </div>
    </div>
  );
}
