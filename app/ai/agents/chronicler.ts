import { Message } from "ollama";
import { chatText } from "../ollama";
import { StoryEntry, WorldState } from "../types";
import { formatStoryEntry } from "../prompts";

/** How many previous chronicle entries the chronicler sees for continuity. */
const CHRONICLE_TAIL = 3;

const CHRONICLER_INSTRUCTIONS = `You are the chronicler of an ongoing roleplaying story. You maintain the plot history: an append-only chronicle of significant events, written in plain prose.

Write the next chronicle entry covering the exchanges you are given. One paragraph of unstructured prose describing what actually happened: events, decisions, reveals, and changes in circumstance. Refer to characters by name. Do not editorialize, speculate about the future, or repeat events already chronicled. Respond with the chronicle entry only.`;

/**
 * The chronicler: writes one new plot history entry covering the story
 * entries since the last chronicle update. Runs on scene changes.
 */
export async function runChronicler(
  model: string,
  world: WorldState,
  entries: StoryEntry[],
): Promise<string> {
  const previous = world.plot.slice(-CHRONICLE_TAIL);

  const messages: Message[] = [
    { role: "system", content: CHRONICLER_INSTRUCTIONS },
    {
      role: "user",
      content: [
        previous.length > 0
          ? `Most recent chronicle entries (already recorded, do not repeat):\n${previous
              .map((entry) => `- ${entry.text}`)
              .join("\n")}`
          : "The chronicle is empty; this will be the first entry.",
        `Exchanges to chronicle:\n${entries.map(formatStoryEntry).join("\n\n")}`,
      ].join("\n\n"),
    },
  ];

  const text = await chatText(model, messages);
  return text.trim();
}
