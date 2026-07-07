import { Message } from "ollama";
import { chatJson } from "../ollama";
import { WorldState } from "../types";
import {
  formatCharacterSummaries,
  formatPlotHistory,
  formatRecentStory,
} from "../prompts";

export interface NewCharacterFlag {
  /** The name or phrase the narrative used, e.g. "the bartender". */
  introducedAs: string;
  /** One sentence on how the character was introduced. */
  context: string;
}

/** The director's report on the state of the narrative after a turn. */
export interface DirectorReport {
  sceneChanged: boolean;
  /** Short note recorded in the story on a scene change. */
  transitionNote: string;
  /** Names of known characters present in the current scene. */
  presentCharacters: string[];
  /** Names of known characters referenced but not present. */
  mentionedCharacters: string[];
  /** Characters the narrative introduced that don't exist yet. */
  newCharacters: NewCharacterFlag[];
}

interface RawDirectorReport {
  scene_changed: boolean;
  transition_note: string;
  present_characters: string[];
  mentioned_characters: string[];
  new_characters: { introduced_as: string; context: string }[];
}

const DIRECTOR_SCHEMA = {
  type: "object",
  properties: {
    scene_changed: { type: "boolean" },
    transition_note: { type: "string" },
    present_characters: { type: "array", items: { type: "string" } },
    mentioned_characters: { type: "array", items: { type: "string" } },
    new_characters: {
      type: "array",
      items: {
        type: "object",
        properties: {
          introduced_as: { type: "string" },
          context: { type: "string" },
        },
        required: ["introduced_as", "context"],
      },
    },
  },
  required: [
    "scene_changed",
    "transition_note",
    "present_characters",
    "mentioned_characters",
    "new_characters",
  ],
};

const DIRECTOR_INSTRUCTIONS = `You are the director of an ongoing roleplaying story. You never write story content yourself; you observe the story and manage the state behind it.

Analyze the character list, plot chronicle, and recent exchanges, then report:

1. scene_changed: whether a scene transition has just occurred. Signs of a scene change: the location changed, the cast changed significantly (a character entered or left), time skipped forward, or a dramatic beat clearly completed. Use your judgement; any combination counts. Report false while a scene is still in progress.
2. transition_note: if the scene changed, one to three sentences of context for the transition — where and when the new scene takes place and who is there. Empty string if the scene did not change.
3. present_characters: the exact names, from the known character list, of every character physically present in the current scene. If the scene just changed, list only who is present in the new scene. The player character is usually present.
4. mentioned_characters: exact names of known characters who were mentioned or referenced in the recent exchanges but are not present.
5. new_characters: individual characters who appeared or were referenced in the recent exchanges but are NOT in the known character list — for example "the bartender" or "a hooded stranger". For each, report introduced_as (the name or phrase the story used) and context (one sentence on how they came up). Only flag actual individuals who matter to the story, not crowds or background extras. Leave the list empty if there are none.`;

export async function runDirector(
  model: string,
  world: WorldState,
): Promise<DirectorReport> {
  const messages: Message[] = [
    { role: "system", content: DIRECTOR_INSTRUCTIONS },
    {
      role: "user",
      content: [
        `Known characters:\n${formatCharacterSummaries(world.characters)}`,
        `Plot chronicle:\n${formatPlotHistory(world.plot)}`,
        `Recent exchanges:\n${formatRecentStory(world.story)}`,
        "Report on the current state of the narrative.",
      ].join("\n\n"),
    },
  ];

  const raw = await chatJson<RawDirectorReport>(
    model,
    messages,
    DIRECTOR_SCHEMA,
  );

  return {
    sceneChanged: raw.scene_changed === true,
    transitionNote: raw.transition_note?.trim() ?? "",
    presentCharacters: raw.present_characters ?? [],
    mentionedCharacters: raw.mentioned_characters ?? [],
    newCharacters: (raw.new_characters ?? [])
      .filter((flag) => flag.introduced_as?.trim())
      .map((flag) => ({
        introducedAs: flag.introduced_as.trim(),
        context: flag.context?.trim() ?? "",
      })),
  };
}
