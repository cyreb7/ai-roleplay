import { v4 as uuidv4 } from "uuid";
import {
  AgentModels,
  CharacterState,
  PlotEntry,
  StoryEntry,
  WorldState,
} from "./types";

const WORLD_STORAGE_KEY = "ai-roleplay:world";
const MODELS_STORAGE_KEY = "ai-roleplay:models";

export const DEFAULT_MODEL = "gemma3:4b";

export function createDefaultModels(): AgentModels {
  return {
    mainThread: DEFAULT_MODEL,
    director: DEFAULT_MODEL,
    characterUpdate: DEFAULT_MODEL,
    characterGenerator: DEFAULT_MODEL,
    chronicler: DEFAULT_MODEL,
  };
}

export function createBlankCharacter(name: string): CharacterState {
  return {
    id: uuidv4(),
    name,
    isPlayer: false,
    present: false,
    summary: "",
    traits: "",
    emotionalState: "",
    goals: "",
    relationships: "",
    knowledge: "",
    location: "",
  };
}

export function createDefaultWorld(worldPrompt: string): WorldState {
  const player: CharacterState = {
    ...createBlankCharacter("Player"),
    isPlayer: true,
    present: true,
    summary:
      "The player character. Edit this character to describe who you are playing.",
  };

  return {
    version: 1,
    worldPrompt,
    characters: [player],
    story: [],
    plot: [],
    turn: 0,
    lastChronicledIndex: 0,
  };
}

/**
 * Coerce arbitrary parsed JSON into a valid WorldState, filling in defaults
 * for missing fields so hand-edited or imported files are forgiving to load.
 * Throws if the value is not recognizably a world.
 */
export function normalizeWorld(value: unknown): WorldState {
  if (typeof value !== "object" || value === null) {
    throw new Error("World state must be a JSON object");
  }

  const raw = value as Partial<WorldState>;
  if (!Array.isArray(raw.characters) || !Array.isArray(raw.story)) {
    throw new Error("World state must have characters and story arrays");
  }

  const characters: CharacterState[] = raw.characters.map((character) => ({
    id: asString(character?.id) || uuidv4(),
    name: asString(character?.name) || "Unnamed",
    isPlayer: character?.isPlayer === true,
    present: character?.present === true,
    summary: asString(character?.summary),
    traits: asString(character?.traits),
    emotionalState: asString(character?.emotionalState),
    goals: asString(character?.goals),
    relationships: asString(character?.relationships),
    knowledge: asString(character?.knowledge),
    location: asString(character?.location),
  }));

  const story: StoryEntry[] = raw.story
    .filter((entry) => asString(entry?.text))
    .map((entry) => ({
      id: asString(entry?.id) || uuidv4(),
      kind:
        entry?.kind === "player" || entry?.kind === "transition"
          ? entry.kind
          : "story",
      speaker: typeof entry?.speaker === "string" ? entry.speaker : null,
      text: asString(entry?.text),
      turn: typeof entry?.turn === "number" ? entry.turn : 0,
      generating: false,
    }));

  const plot: PlotEntry[] = (Array.isArray(raw.plot) ? raw.plot : [])
    .filter((entry) => asString(entry?.text))
    .map((entry) => ({
      id: asString(entry?.id) || uuidv4(),
      turn: typeof entry?.turn === "number" ? entry.turn : 0,
      text: asString(entry?.text),
    }));

  return {
    version: 1,
    worldPrompt: asString(raw.worldPrompt),
    characters,
    story,
    plot,
    turn: typeof raw.turn === "number" ? raw.turn : story.length,
    lastChronicledIndex: Math.min(
      typeof raw.lastChronicledIndex === "number" ? raw.lastChronicledIndex : 0,
      story.length,
    ),
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function parseWorld(json: string): WorldState {
  return normalizeWorld(JSON.parse(json));
}

export function saveWorld(world: WorldState): void {
  try {
    localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(world));
  } catch (error) {
    console.error("Failed to save world", error);
  }
}

export function loadWorld(): WorldState | null {
  try {
    const json = localStorage.getItem(WORLD_STORAGE_KEY);
    return json ? parseWorld(json) : null;
  } catch (error) {
    console.error("Failed to load world", error);
    return null;
  }
}

export function saveModels(models: AgentModels): void {
  try {
    localStorage.setItem(MODELS_STORAGE_KEY, JSON.stringify(models));
  } catch (error) {
    console.error("Failed to save model settings", error);
  }
}

export function loadModels(): AgentModels {
  try {
    const json = localStorage.getItem(MODELS_STORAGE_KEY);
    return json
      ? { ...createDefaultModels(), ...JSON.parse(json) }
      : createDefaultModels();
  } catch (error) {
    console.error("Failed to load model settings", error);
    return createDefaultModels();
  }
}
