import { Message } from "ollama";
import { streamChat } from "../ollama";
import { StoryEntry, WorldState } from "../types";
import {
  MAIN_THREAD_STORY_WINDOW,
  formatCharacterState,
  formatPlotHistory,
} from "../prompts";

/**
 * The main thread: the stateless story generator. It knows nothing about the
 * machinery behind the story — it only sees the context assembled here (world
 * prompt, present characters, plot chronicle, recent exchanges) and produces
 * the next story beat.
 */
export function runMainThread(
  model: string,
  world: WorldState,
  onUpdate: (text: string) => void,
): Promise<string> {
  return streamChat(model, buildMainThreadMessages(world), onUpdate);
}

function buildMainThreadMessages(world: WorldState): Message[] {
  const present = world.characters.filter((character) => character.present);

  const presentContext =
    present.length > 0
      ? `Characters present in the current scene:\n\n${present
          .map(formatCharacterState)
          .join("\n\n")}`
      : "No established characters are present in the current scene. Narrate the environment, transitional moments, or whoever the story brings in.";

  const recentStory = world.story
    .filter((entry) => !entry.generating && entry.text)
    .slice(-MAIN_THREAD_STORY_WINDOW);

  return [
    { role: "system", content: world.worldPrompt },
    { role: "system", content: presentContext },
    {
      role: "system",
      content: `Plot chronicle of the story so far:\n${formatPlotHistory(world.plot)}`,
    },
    ...recentStory.map(storyEntryToMessage),
  ];
}

function storyEntryToMessage(entry: StoryEntry): Message {
  switch (entry.kind) {
    case "player":
      return { role: "user", content: `${entry.speaker}: ${entry.text}` };
    case "transition":
      return { role: "system", content: `[Scene transition] ${entry.text}` };
    default:
      return { role: "assistant", content: entry.text };
  }
}
