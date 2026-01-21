/**
 * Core type definitions for the Local AI Roleplaying System
 *
 * Entity-centric architecture where the main conversational thread remains
 * stateless while background agents maintain persistent world state.
 */

// =============================================================================
// Character Types
// =============================================================================

/**
 * Full character state - loaded only for present characters
 * Stored as JSON, user-editable
 */
export interface CharacterFullState {
  id: string;
  name: string;
  present: boolean;
  location: string;
  traits: string[];
  publicGoals: string[];
  secretGoals: string[];
  relationships: Record<string, CharacterRelationship>;
  knowledge: string[];
  emotionalState: string;
  inventory: string[];
  backstory: string;
  other: Record<string, unknown>;
}

export interface CharacterRelationship {
  stance: string;
  notes: string;
}

/**
 * Compact character summary - used by director only
 * Main thread never sees summaries
 */
export interface CharacterSummary {
  id: string;
  name: string;
  location: string;
  summary: string;
  currentTensions: string[];
}

// =============================================================================
// History Types
// =============================================================================

/**
 * Plot history entry - append-only chronicle of significant events
 */
export interface PlotHistoryEntry {
  timestamp: string; // Narrative time, not real time (e.g., "morning of day 3")
  type: "event" | "transition";
  content: string;
}

/**
 * Full plot history structure
 */
export interface PlotHistory {
  entries: PlotHistoryEntry[];
}

/**
 * Main history (chat log) exchange
 */
export interface HistoryExchange {
  role: "user" | "assistant" | "transition";
  content: string;
  timestamp: string; // ISO timestamp for ordering
}

/**
 * Full main history structure
 */
export interface MainHistory {
  exchanges: HistoryExchange[];
}

// =============================================================================
// World State Types
// =============================================================================

/**
 * World/Scene state - minimal state derived from director decisions
 */
export interface WorldState {
  currentLocation: string;
  locationDescription: string;
  time: string; // Narrative time
  atmosphere: string;
  presentCharacterIds: string[];
}

// =============================================================================
// System Prompt Types
// =============================================================================

/**
 * System prompt configuration for the main thread
 */
export interface SystemPrompt {
  worldRules: string;
  tone: string;
  genre: string;
  conventions: string;
}

// =============================================================================
// Director Types
// =============================================================================

/**
 * Director evaluation result after processing a turn
 */
export interface DirectorEvaluation {
  sceneChanged: boolean;
  newCharactersDetected: NewCharacterDetection[];
  presenceChanges: PresenceChange[];
  transitionEntry?: string;
}

export interface NewCharacterDetection {
  description: string; // How they were introduced (e.g., "the bartender")
  context: string; // Scene context for generation
}

export interface PresenceChange {
  characterId: string;
  action: "enter" | "exit";
}

// =============================================================================
// Agent Output Types
// =============================================================================

/**
 * Character update pass output
 */
export interface CharacterUpdateResult {
  characterId: string;
  updates: Partial<CharacterFullState>;
}

/**
 * New character generation output
 */
export interface NewCharacterResult {
  fullState: CharacterFullState;
  summary: CharacterSummary;
}

/**
 * Plot history update output
 */
export interface PlotHistoryUpdateResult {
  newEntries: PlotHistoryEntry[];
}

// =============================================================================
// Context Assembly Types
// =============================================================================

/**
 * Assembled context for the main thread
 */
export interface AssembledContext {
  systemPrompt: string;
  presentCharacters: CharacterFullState[];
  plotHistory: PlotHistory;
  recentHistory: HistoryExchange[];
}

// =============================================================================
// Model Configuration Types
// =============================================================================

/**
 * Model allocation configuration
 */
export interface ModelConfig {
  mainThread: string; // Largest/best model
  director: string; // Medium model
  characterUpdate: string; // Smaller/faster model
  plotHistoryUpdate: string; // Smaller/faster model
  newCharacterGeneration: string; // Medium model
}

/**
 * Default model configuration
 */
export const DEFAULT_MODEL_CONFIG: ModelConfig = {
  mainThread: "gemma3:12b",
  director: "gemma3:4b",
  characterUpdate: "gemma3:4b",
  plotHistoryUpdate: "gemma3:4b",
  newCharacterGeneration: "gemma3:4b",
};

// =============================================================================
// Factory Functions
// =============================================================================

/**
 * Create a new empty character full state
 */
export function createEmptyCharacterFullState(
  id: string,
  name: string,
): CharacterFullState {
  return {
    id,
    name,
    present: false,
    location: "",
    traits: [],
    publicGoals: [],
    secretGoals: [],
    relationships: {},
    knowledge: [],
    emotionalState: "neutral",
    inventory: [],
    backstory: "",
    other: {},
  };
}

/**
 * Create a new empty character summary
 */
export function createEmptyCharacterSummary(
  id: string,
  name: string,
): CharacterSummary {
  return {
    id,
    name,
    location: "",
    summary: "",
    currentTensions: [],
  };
}

/**
 * Create a new empty world state
 */
export function createEmptyWorldState(): WorldState {
  return {
    currentLocation: "",
    locationDescription: "",
    time: "",
    atmosphere: "",
    presentCharacterIds: [],
  };
}

/**
 * Create a new empty plot history
 */
export function createEmptyPlotHistory(): PlotHistory {
  return {
    entries: [],
  };
}

/**
 * Create a new empty main history
 */
export function createEmptyMainHistory(): MainHistory {
  return {
    exchanges: [],
  };
}

/**
 * Create a new history exchange
 */
export function createHistoryExchange(
  role: "user" | "assistant" | "transition",
  content: string,
): HistoryExchange {
  return {
    role,
    content,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Create a new plot history entry
 */
export function createPlotHistoryEntry(
  type: "event" | "transition",
  content: string,
  narrativeTime: string,
): PlotHistoryEntry {
  return {
    timestamp: narrativeTime,
    type,
    content,
  };
}

// =============================================================================
// Type Guards
// =============================================================================

/**
 * Type guard for CharacterFullState
 */
export function isCharacterFullState(obj: unknown): obj is CharacterFullState {
  if (typeof obj !== "object" || obj === null) return false;
  const char = obj as CharacterFullState;
  return (
    typeof char.id === "string" &&
    typeof char.name === "string" &&
    typeof char.present === "boolean" &&
    typeof char.location === "string" &&
    Array.isArray(char.traits) &&
    Array.isArray(char.publicGoals) &&
    Array.isArray(char.secretGoals) &&
    typeof char.relationships === "object" &&
    Array.isArray(char.knowledge) &&
    typeof char.emotionalState === "string" &&
    Array.isArray(char.inventory) &&
    typeof char.backstory === "string"
  );
}

/**
 * Type guard for CharacterSummary
 */
export function isCharacterSummary(obj: unknown): obj is CharacterSummary {
  if (typeof obj !== "object" || obj === null) return false;
  const summary = obj as CharacterSummary;
  return (
    typeof summary.id === "string" &&
    typeof summary.name === "string" &&
    typeof summary.location === "string" &&
    typeof summary.summary === "string" &&
    Array.isArray(summary.currentTensions)
  );
}

/**
 * Type guard for HistoryExchange
 */
export function isHistoryExchange(obj: unknown): obj is HistoryExchange {
  if (typeof obj !== "object" || obj === null) return false;
  const exchange = obj as HistoryExchange;
  return (
    (exchange.role === "user" ||
      exchange.role === "assistant" ||
      exchange.role === "transition") &&
    typeof exchange.content === "string" &&
    typeof exchange.timestamp === "string"
  );
}

/**
 * Type guard for PlotHistoryEntry
 */
export function isPlotHistoryEntry(obj: unknown): obj is PlotHistoryEntry {
  if (typeof obj !== "object" || obj === null) return false;
  const entry = obj as PlotHistoryEntry;
  return (
    typeof entry.timestamp === "string" &&
    (entry.type === "event" || entry.type === "transition") &&
    typeof entry.content === "string"
  );
}

/**
 * Type guard for GameSession
 */
export function isGameSession(obj: unknown): obj is GameSession {
  if (typeof obj !== "object" || obj === null) return false;
  const session = obj as GameSession;
  return (
    typeof session.id === "string" &&
    typeof session.name === "string" &&
    typeof session.createdAt === "string" &&
    typeof session.updatedAt === "string" &&
    typeof session.systemPrompt === "object" &&
    typeof session.worldState === "object" &&
    typeof session.characters === "object" &&
    typeof session.characterSummaries === "object" &&
    typeof session.plotHistory === "object" &&
    typeof session.mainHistory === "object" &&
    typeof session.modelConfig === "object" &&
    (typeof session.contextSettings === "object" ||
      session.contextSettings === undefined)
  );
}

// =============================================================================
// Utility Types
// =============================================================================

/**
 * Deep partial type for nested optional updates
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/**
 * Character ID type alias for clarity
 */
export type CharacterId = string;

/**
 * Session ID type alias for clarity
 */
export type SessionId = string;

/**
 * Exchange role type
 */
export type ExchangeRole = HistoryExchange["role"];

/**
 * Plot entry type
 */
export type PlotEntryType = PlotHistoryEntry["type"];

/**
 * Presence action type
 */
export type PresenceAction = PresenceChange["action"];

// =============================================================================
// Game Session Types
// =============================================================================

/**
 * Context settings for controlling AI context assembly
 */
export interface ContextSettings {
  maxContextTokens: number;
  historyWindow: number;
}

/**
 * Default context settings
 */
export const DEFAULT_CONTEXT_SETTINGS: ContextSettings = {
  maxContextTokens: 6000,
  historyWindow: 50,
};

/**
 * Complete game session state - everything needed to persist/restore a game
 */
export interface GameSession {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  systemPrompt: SystemPrompt;
  worldState: WorldState;
  characters: Record<string, CharacterFullState>;
  characterSummaries: Record<string, CharacterSummary>;
  plotHistory: PlotHistory;
  mainHistory: MainHistory;
  modelConfig: ModelConfig;
  contextSettings: ContextSettings;
}

/**
 * Create a new empty game session
 */
export function createEmptyGameSession(id: string, name: string): GameSession {
  const now = new Date().toISOString();
  return {
    id,
    name,
    createdAt: now,
    updatedAt: now,
    systemPrompt: {
      worldRules: "",
      tone: "",
      genre: "",
      conventions: "",
    },
    worldState: createEmptyWorldState(),
    characters: {},
    characterSummaries: {},
    plotHistory: createEmptyPlotHistory(),
    mainHistory: createEmptyMainHistory(),
    modelConfig: { ...DEFAULT_MODEL_CONFIG },
    contextSettings: { ...DEFAULT_CONTEXT_SETTINGS },
  };
}
