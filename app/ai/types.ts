/**
 * The full, JSON-serializable state of an entity in the world. Everything the
 * system knows about a character lives here so it can be inspected and edited
 * by the user.
 */
export interface CharacterState {
  id: string;
  name: string;
  isPlayer: boolean;
  /** Whether the character is in the current scene. Managed by the director. */
  present: boolean;
  /** Compact 2-3 sentence view of the character, used by the director. */
  summary: string;
  /** Core identity: personality, appearance, mannerisms. Not auto-updated. */
  traits: string;
  emotionalState: string;
  goals: string;
  relationships: string;
  knowledge: string;
  location: string;
}

/** Character fields the background update passes are allowed to rewrite. */
export type CharacterUpdateField =
  | "summary"
  | "emotionalState"
  | "goals"
  | "relationships"
  | "knowledge"
  | "location";

/** Character fields the user can edit directly in the UI. */
export type EditableCharacterField = CharacterUpdateField | "traits";

export type StoryEntryKind = "player" | "story" | "transition";

export interface StoryEntry {
  id: string;
  kind: StoryEntryKind;
  /** Name of the speaking character for player entries, null for the narrator. */
  speaker: string | null;
  text: string;
  turn: number;
  generating: boolean;
}

/** One append-only entry in the global plot chronicle. */
export interface PlotEntry {
  id: string;
  turn: number;
  text: string;
}

/** The entire persistent world. Plain JSON so it can be exported and edited. */
export interface WorldState {
  version: 1;
  /** System prompt for the main thread: world rules, tone, genre conventions. */
  worldPrompt: string;
  characters: CharacterState[];
  story: StoryEntry[];
  plot: PlotEntry[];
  turn: number;
  /** Index into `story` up to which the chronicler has already written. */
  lastChronicledIndex: number;
}

export type AgentKind =
  | "mainThread"
  | "director"
  | "characterUpdate"
  | "characterGenerator"
  | "chronicler";

/** Which Ollama model each agent runs on. */
export type AgentModels = Record<AgentKind, string>;

/** What the background machinery is doing right now, for UI transparency. */
export interface AgentActivity {
  mainThread: boolean;
  director: boolean;
  chronicler: boolean;
  /** Names of characters with an update pass in flight. */
  characterUpdates: string[];
  /** Introductions ("the bartender") with a generation pass in flight. */
  characterGenerations: string[];
}

export function createIdleActivity(): AgentActivity {
  return {
    mainThread: false,
    director: false,
    chronicler: false,
    characterUpdates: [],
    characterGenerations: [],
  };
}
