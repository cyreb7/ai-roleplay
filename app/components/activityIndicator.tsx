import React from "react";
import { AgentActivity } from "../ai/types";

interface ActivityIndicatorProps {
  activity: AgentActivity;
}

/** Shows what the background agents are doing right now. */
export default function ActivityIndicator({
  activity,
}: ActivityIndicatorProps) {
  const labels: string[] = [
    ...(activity.mainThread ? ["Narrating…"] : []),
    ...(activity.director ? ["Director thinking…"] : []),
    ...(activity.chronicler ? ["Chronicling…"] : []),
    ...activity.characterUpdates.map((name) => `Updating ${name}…`),
    ...activity.characterGenerations.map((name) => `Creating ${name}…`),
  ];

  if (labels.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2 justify-center">
      {labels.map((label) => (
        <span
          key={label}
          className="text-xs px-2 py-1 rounded-full bg-blue-500 text-white animate-pulse"
        >
          {label}
        </span>
      ))}
    </div>
  );
}
