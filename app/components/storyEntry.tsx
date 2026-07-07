import React from "react";
import { StoryEntry as StoryEntryData } from "../ai/types";

interface StoryEntryProps {
  entry: StoryEntryData;
}

export default function StoryEntry({ entry }: StoryEntryProps) {
  const text = entry.generating ? `${entry.text}…` : entry.text;

  if (entry.kind === "transition") {
    return (
      <div className="border-l-4 border-gray-400 pl-3 text-sm italic opacity-70">
        <span className="font-semibold not-italic">Scene · </span>
        {text}
      </div>
    );
  }

  if (entry.kind === "player") {
    return (
      <div>
        <span className="font-semibold">{entry.speaker}: </span>
        {text}
      </div>
    );
  }

  return <div className="whitespace-pre-wrap">{text}</div>;
}
