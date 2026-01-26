/**
 * Storage abstraction for the Local AI Roleplaying System
 *
 * Provides persistent storage for game state with support for:
 * - Browser localStorage (default, works everywhere)
 * - File-based storage via API routes (for user-editable JSON files)
 */

import {
  GameSession,
  CharacterFullState,
  CharacterSummary,
  PlotHistory,
  MainHistory,
  WorldState,
  createEmptyGameSession,
} from "../types";

// =============================================================================
// Storage Interface
// =============================================================================

export interface StorageProvider {
  // Session management
  saveSession(session: GameSession): Promise<void>;
  loadSession(sessionId: string): Promise<GameSession | null>;
  deleteSession(sessionId: string): Promise<void>;
  listSessions(): Promise<{ id: string; name: string; updatedAt: string }[]>;

  // Individual component access (for selective updates)
  saveCharacter(
    sessionId: string,
    character: CharacterFullState,
  ): Promise<void>;
  loadCharacter(
    sessionId: string,
    characterId: string,
  ): Promise<CharacterFullState | null>;
  deleteCharacter(sessionId: string, characterId: string): Promise<void>;

  saveCharacterSummary(
    sessionId: string,
    summary: CharacterSummary,
  ): Promise<void>;
  loadCharacterSummary(
    sessionId: string,
    characterId: string,
  ): Promise<CharacterSummary | null>;

  savePlotHistory(sessionId: string, history: PlotHistory): Promise<void>;
  loadPlotHistory(sessionId: string): Promise<PlotHistory | null>;

  saveMainHistory(sessionId: string, history: MainHistory): Promise<void>;
  loadMainHistory(sessionId: string): Promise<MainHistory | null>;

  saveWorldState(sessionId: string, worldState: WorldState): Promise<void>;
  loadWorldState(sessionId: string): Promise<WorldState | null>;
}

// =============================================================================
// LocalStorage Provider
// =============================================================================

const STORAGE_PREFIX = "ai-roleplay";

function getKey(sessionId: string, component: string): string {
  return `${STORAGE_PREFIX}:${sessionId}:${component}`;
}

function getSessionListKey(): string {
  return `${STORAGE_PREFIX}:sessions`;
}

export class LocalStorageProvider implements StorageProvider {
  async saveSession(session: GameSession): Promise<void> {
    const key = getKey(session.id, "session");
    session.updatedAt = new Date().toISOString();
    localStorage.setItem(key, JSON.stringify(session));

    // Update session list
    const sessions = await this.listSessions();
    const existing = sessions.findIndex((s) => s.id === session.id);
    const entry = {
      id: session.id,
      name: session.name,
      updatedAt: session.updatedAt,
    };
    if (existing >= 0) {
      sessions[existing] = entry;
    } else {
      sessions.push(entry);
    }
    localStorage.setItem(getSessionListKey(), JSON.stringify(sessions));
  }

  async loadSession(sessionId: string): Promise<GameSession | null> {
    const key = getKey(sessionId, "session");
    const data = localStorage.getItem(key);
    if (!data) return null;
    try {
      return JSON.parse(data) as GameSession;
    } catch {
      return null;
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    // Delete main session
    localStorage.removeItem(getKey(sessionId, "session"));

    // Update session list
    const sessions = await this.listSessions();
    const filtered = sessions.filter((s) => s.id !== sessionId);
    localStorage.setItem(getSessionListKey(), JSON.stringify(filtered));

    // Clean up any component keys
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(`${STORAGE_PREFIX}:${sessionId}:`)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
  }

  async listSessions(): Promise<
    { id: string; name: string; updatedAt: string }[]
  > {
    const data = localStorage.getItem(getSessionListKey());
    if (!data) return [];
    try {
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  async saveCharacter(
    sessionId: string,
    character: CharacterFullState,
  ): Promise<void> {
    const session = await this.loadSession(sessionId);
    if (session) {
      session.characters[character.id] = character;
      await this.saveSession(session);
    }
  }

  async loadCharacter(
    sessionId: string,
    characterId: string,
  ): Promise<CharacterFullState | null> {
    const session = await this.loadSession(sessionId);
    return session?.characters[characterId] ?? null;
  }

  async deleteCharacter(sessionId: string, characterId: string): Promise<void> {
    const session = await this.loadSession(sessionId);
    if (session) {
      delete session.characters[characterId];
      delete session.characterSummaries[characterId];
      session.worldState.presentCharacterIds =
        session.worldState.presentCharacterIds.filter(
          (id) => id !== characterId,
        );
      await this.saveSession(session);
    }
  }

  async saveCharacterSummary(
    sessionId: string,
    summary: CharacterSummary,
  ): Promise<void> {
    const session = await this.loadSession(sessionId);
    if (session) {
      session.characterSummaries[summary.id] = summary;
      await this.saveSession(session);
    }
  }

  async loadCharacterSummary(
    sessionId: string,
    characterId: string,
  ): Promise<CharacterSummary | null> {
    const session = await this.loadSession(sessionId);
    return session?.characterSummaries[characterId] ?? null;
  }

  async savePlotHistory(
    sessionId: string,
    history: PlotHistory,
  ): Promise<void> {
    const session = await this.loadSession(sessionId);
    if (session) {
      session.plotHistory = history;
      await this.saveSession(session);
    }
  }

  async loadPlotHistory(sessionId: string): Promise<PlotHistory | null> {
    const session = await this.loadSession(sessionId);
    return session?.plotHistory ?? null;
  }

  async saveMainHistory(
    sessionId: string,
    history: MainHistory,
  ): Promise<void> {
    const session = await this.loadSession(sessionId);
    if (session) {
      session.mainHistory = history;
      await this.saveSession(session);
    }
  }

  async loadMainHistory(sessionId: string): Promise<MainHistory | null> {
    const session = await this.loadSession(sessionId);
    return session?.mainHistory ?? null;
  }

  async saveWorldState(
    sessionId: string,
    worldState: WorldState,
  ): Promise<void> {
    const session = await this.loadSession(sessionId);
    if (session) {
      session.worldState = worldState;
      await this.saveSession(session);
    }
  }

  async loadWorldState(sessionId: string): Promise<WorldState | null> {
    const session = await this.loadSession(sessionId);
    return session?.worldState ?? null;
  }
}

// =============================================================================
// Storage Manager
// =============================================================================

/**
 * Storage manager that handles all persistence operations
 * Provides a high-level API for game state management
 */
export class StorageManager {
  private provider: StorageProvider;

  constructor(provider?: StorageProvider) {
    this.provider = provider ?? new LocalStorageProvider();
  }

  // Session management
  async createSession(name: string): Promise<GameSession> {
    const id = crypto.randomUUID();
    const session = createEmptyGameSession(id, name);
    await this.provider.saveSession(session);
    return session;
  }

  async saveSession(session: GameSession): Promise<void> {
    await this.provider.saveSession(session);
  }

  async loadSession(sessionId: string): Promise<GameSession | null> {
    return this.provider.loadSession(sessionId);
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.provider.deleteSession(sessionId);
  }

  async listSessions(): Promise<
    { id: string; name: string; updatedAt: string }[]
  > {
    return this.provider.listSessions();
  }

  // Character management
  async saveCharacter(
    sessionId: string,
    character: CharacterFullState,
  ): Promise<void> {
    await this.provider.saveCharacter(sessionId, character);
  }

  async loadCharacter(
    sessionId: string,
    characterId: string,
  ): Promise<CharacterFullState | null> {
    return this.provider.loadCharacter(sessionId, characterId);
  }

  async deleteCharacter(sessionId: string, characterId: string): Promise<void> {
    await this.provider.deleteCharacter(sessionId, characterId);
  }

  async saveCharacterSummary(
    sessionId: string,
    summary: CharacterSummary,
  ): Promise<void> {
    await this.provider.saveCharacterSummary(sessionId, summary);
  }

  async loadCharacterSummary(
    sessionId: string,
    characterId: string,
  ): Promise<CharacterSummary | null> {
    return this.provider.loadCharacterSummary(sessionId, characterId);
  }

  // History management
  async savePlotHistory(
    sessionId: string,
    history: PlotHistory,
  ): Promise<void> {
    await this.provider.savePlotHistory(sessionId, history);
  }

  async loadPlotHistory(sessionId: string): Promise<PlotHistory | null> {
    return this.provider.loadPlotHistory(sessionId);
  }

  async saveMainHistory(
    sessionId: string,
    history: MainHistory,
  ): Promise<void> {
    await this.provider.saveMainHistory(sessionId, history);
  }

  async loadMainHistory(sessionId: string): Promise<MainHistory | null> {
    return this.provider.loadMainHistory(sessionId);
  }

  // World state management
  async saveWorldState(
    sessionId: string,
    worldState: WorldState,
  ): Promise<void> {
    await this.provider.saveWorldState(sessionId, worldState);
  }

  async loadWorldState(sessionId: string): Promise<WorldState | null> {
    return this.provider.loadWorldState(sessionId);
  }

  // Export/Import for user editing
  async exportSessionToJson(sessionId: string): Promise<string | null> {
    const session = await this.loadSession(sessionId);
    if (!session) return null;
    return JSON.stringify(session, null, 2);
  }

  async importSessionFromJson(json: string): Promise<GameSession | null> {
    try {
      const session = JSON.parse(json) as GameSession;
      // Validate basic structure
      if (!session.id || !session.name) {
        return null;
      }
      await this.saveSession(session);
      return session;
    } catch {
      return null;
    }
  }
}

// =============================================================================
// Default Export
// =============================================================================

// Singleton instance for the application
let defaultStorage: StorageManager | null = null;

export function getStorage(): StorageManager {
  if (!defaultStorage) {
    defaultStorage = new StorageManager();
  }
  return defaultStorage;
}
