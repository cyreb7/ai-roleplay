import { Message } from "ollama";
import { chatJson } from "../ollama";
import { WorldState } from "../types";
import { NewCharacterFlag } from "./director";
import {
  formatCharacterSummaries,
  formatPlotHistory,
  formatRecentStory,
} from "../prompts";

/** A freshly generated character, before it gets an id and presence. */
export interface GeneratedCharacter {
  name: string;
  summary: string;
  traits: string;
  emotionalState: string;
  goals: string;
  relationships: string;
  knowledge: string;
  location: string;
}

interface RawGeneratedCharacter {
  name: string;
  summary: string;
  traits: string;
  emotional_state: string;
  goals: string;
  relationships: string;
  knowledge: string;
  location: string;
}

const GENERATOR_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    summary: { type: "string" },
    traits: { type: "string" },
    emotional_state: { type: "string" },
    goals: { type: "string" },
    relationships: { type: "string" },
    knowledge: { type: "string" },
    location: { type: "string" },
  },
  required: [
    "name",
    "summary",
    "traits",
    "emotional_state",
    "goals",
    "relationships",
    "knowledge",
    "location",
  ],
};

const GENERATOR_INSTRUCTIONS = `You create characters for an ongoing roleplaying story. A new character was just introduced in the narrative and needs a full state so they can participate in the story.

Rules:
- Stay consistent with everything established in the story; invent freely where the story is silent.
- Make the character specific and playable: concrete personality, wants, and flaws rather than generic archetypes.
- name: the character's proper name if the story revealed one; otherwise invent a fitting name, optionally with their role (e.g. "Marla, the bartender").
- summary: a compact two-to-three sentence overview of who they are and their current situation.
- relationships: how they relate to the characters present in the scene, where sensible.
- knowledge: what they plausibly know, including anything they witnessed in the scene.
- location: where they are right now.
- Keep each field concise: a short paragraph or brief list.`;

export async function runCharacterGenerator(
  model: string,
  world: WorldState,
  flag: NewCharacterFlag,
): Promise<GeneratedCharacter> {
  const messages: Message[] = [
    { role: "system", content: GENERATOR_INSTRUCTIONS },
    {
      role: "user",
      content: [
        `The story introduced a new character as "${flag.introducedAs}".`,
        ...(flag.context ? [`How they came up: ${flag.context}`] : []),
        `Existing characters (do not duplicate them):\n${formatCharacterSummaries(world.characters)}`,
        `Plot chronicle:\n${formatPlotHistory(world.plot)}`,
        `Recent exchanges:\n${formatRecentStory(world.story)}`,
        "Create the full state for this new character.",
      ].join("\n\n"),
    },
  ];

  const raw = await chatJson<RawGeneratedCharacter>(
    model,
    messages,
    GENERATOR_SCHEMA,
  );

  return {
    name: raw.name.trim() || flag.introducedAs,
    summary: raw.summary,
    traits: raw.traits,
    emotionalState: raw.emotional_state,
    goals: raw.goals,
    relationships: raw.relationships,
    knowledge: raw.knowledge,
    location: raw.location,
  };
}
