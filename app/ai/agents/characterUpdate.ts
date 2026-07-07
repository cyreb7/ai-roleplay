import { Message } from "ollama";
import { chatJson } from "../ollama";
import { CharacterState, CharacterUpdateField, WorldState } from "../types";
import {
  formatCharacterState,
  formatPlotHistory,
  formatRecentStory,
} from "../prompts";

/** The fields a character update pass is allowed to rewrite. */
export type CharacterPatch = Record<CharacterUpdateField, string>;

interface RawCharacterPatch {
  summary: string;
  emotional_state: string;
  goals: string;
  relationships: string;
  knowledge: string;
  location: string;
}

const UPDATE_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    emotional_state: { type: "string" },
    goals: { type: "string" },
    relationships: { type: "string" },
    knowledge: { type: "string" },
    location: { type: "string" },
  },
  required: [
    "summary",
    "emotional_state",
    "goals",
    "relationships",
    "knowledge",
    "location",
  ],
};

const UPDATE_INSTRUCTIONS = `You maintain the state of a single character in an ongoing roleplaying story. You will be given the character's current state, the plot chronicle, and the recent exchanges. Rewrite the character's state fields to reflect what just happened.

Rules:
- Only change what the recent exchanges justify: emotional state changes, knowledge the character acquired, relationship shifts, progress toward or changes of goals, and movement to a new location.
- Copy a field through unchanged when nothing new happened to it.
- Never invent events that did not occur in the story, and never include things this character has no way of knowing.
- Keep each field concise: a short paragraph or brief list.
- summary is a compact two-to-three sentence overview of who the character is and their current situation.`;

const SUMMARY_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
  },
  required: ["summary"],
};

const SUMMARY_INSTRUCTIONS = `You maintain the state of a single character in an ongoing roleplaying story. Write a compact two-to-three sentence summary of the character based on their full state below: who they are and their current situation. Respond with the summary only.`;

/** Full update pass: runs for characters that are present or mentioned. */
export async function runCharacterUpdate(
  model: string,
  world: WorldState,
  character: CharacterState,
): Promise<CharacterPatch> {
  const messages: Message[] = [
    { role: "system", content: UPDATE_INSTRUCTIONS },
    {
      role: "user",
      content: [
        `Current state of ${character.name}:\n${formatCharacterState(character)}`,
        `Plot chronicle:\n${formatPlotHistory(world.plot)}`,
        `Recent exchanges:\n${formatRecentStory(world.story)}`,
        `Rewrite the state fields for ${character.name}.`,
      ].join("\n\n"),
    },
  ];

  const raw = await chatJson<RawCharacterPatch>(model, messages, UPDATE_SCHEMA);

  return {
    summary: raw.summary,
    emotionalState: raw.emotional_state,
    goals: raw.goals,
    relationships: raw.relationships,
    knowledge: raw.knowledge,
    location: raw.location,
  };
}

/** Summary-only refresh: runs for all characters on a scene change. */
export async function runCharacterSummary(
  model: string,
  character: CharacterState,
): Promise<string> {
  const messages: Message[] = [
    { role: "system", content: SUMMARY_INSTRUCTIONS },
    {
      role: "user",
      content: `Full state of ${character.name}:\n${formatCharacterState(character)}`,
    },
  ];

  const raw = await chatJson<{ summary: string }>(
    model,
    messages,
    SUMMARY_SCHEMA,
  );

  return raw.summary;
}
