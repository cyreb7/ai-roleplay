import { CharacterState, PlotEntry, StoryEntry } from "./types";

/** How many story entries the main thread sees as recent exchanges. */
export const MAIN_THREAD_STORY_WINDOW = 40;
/** How many story entries the background agents see as recent exchanges. */
export const AGENT_STORY_WINDOW = 24;

export function formatCharacterState(character: CharacterState): string {
  return [
    `Name: ${character.name}${character.isPlayer ? " (the player character)" : ""}`,
    `Summary: ${character.summary}`,
    `Traits: ${character.traits}`,
    `Emotional state: ${character.emotionalState}`,
    `Goals: ${character.goals}`,
    `Relationships: ${character.relationships}`,
    `Knowledge: ${character.knowledge}`,
    `Location: ${character.location}`,
  ].join("\n");
}

export function formatCharacterSummaries(characters: CharacterState[]): string {
  if (characters.length === 0) {
    return "No characters exist yet.";
  }

  return characters
    .map((character) => {
      const tags = [
        ...(character.isPlayer ? ["player character"] : []),
        ...(character.present ? ["present in scene"] : []),
      ];
      const tagText = tags.length > 0 ? ` (${tags.join(", ")})` : "";
      return `- ${character.name}${tagText}: ${character.summary || "No summary yet."}`;
    })
    .join("\n");
}

export function formatPlotHistory(plot: PlotEntry[]): string {
  if (plot.length === 0) {
    return "Nothing has been chronicled yet; the story is just beginning.";
  }

  return plot.map((entry) => `- ${entry.text}`).join("\n");
}

export function formatStoryEntry(entry: StoryEntry): string {
  switch (entry.kind) {
    case "player":
      return `${entry.speaker}: ${entry.text}`;
    case "transition":
      return `[Scene transition] ${entry.text}`;
    default:
      return `Narrator: ${entry.text}`;
  }
}

/** Format the most recent story entries as a plain-text exchange log. */
export function formatRecentStory(
  story: StoryEntry[],
  window: number = AGENT_STORY_WINDOW,
): string {
  const recent = story
    .filter((entry) => !entry.generating && entry.text)
    .slice(-window);

  if (recent.length === 0) {
    return "The story has not started yet.";
  }

  return recent.map(formatStoryEntry).join("\n\n");
}
