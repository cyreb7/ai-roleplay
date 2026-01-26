/**
 * Tests for app/storage/storage.ts
 *
 * Covers LocalStorageProvider and StorageManager functionality.
 */

import {
  LocalStorageProvider,
  StorageManager,
  getStorage,
} from "../storage/storage";
import {
  createEmptyGameSession,
  createEmptyCharacterFullState,
  createEmptyCharacterSummary,
  createEmptyPlotHistory,
  createEmptyMainHistory,
  createEmptyWorldState,
  createPlotHistoryEntry,
  createHistoryExchange,
} from "../types";

describe("LocalStorageProvider", () => {
  let provider: LocalStorageProvider;

  beforeEach(() => {
    provider = new LocalStorageProvider();
    localStorage.clear();
  });

  describe("Session Management", () => {
    it("should save and load a session", async () => {
      const session = createEmptyGameSession("test-session", "Test Session");

      await provider.saveSession(session);
      const loaded = await provider.loadSession("test-session");

      expect(loaded).not.toBeNull();
      expect(loaded?.id).toBe("test-session");
      expect(loaded?.name).toBe("Test Session");
    });

    it("should return null for non-existent session", async () => {
      const loaded = await provider.loadSession("non-existent");
      expect(loaded).toBeNull();
    });

    it("should update session list when saving", async () => {
      const session = createEmptyGameSession("test-session", "Test Session");

      await provider.saveSession(session);
      const sessions = await provider.listSessions();

      expect(sessions).toHaveLength(1);
      expect(sessions[0].id).toBe("test-session");
      expect(sessions[0].name).toBe("Test Session");
    });

    it("should delete a session", async () => {
      const session = createEmptyGameSession("test-session", "Test Session");

      await provider.saveSession(session);
      await provider.deleteSession("test-session");

      const loaded = await provider.loadSession("test-session");
      const sessions = await provider.listSessions();

      expect(loaded).toBeNull();
      expect(sessions).toHaveLength(0);
    });

    it("should list multiple sessions", async () => {
      await provider.saveSession(
        createEmptyGameSession("session-1", "Session 1"),
      );
      await provider.saveSession(
        createEmptyGameSession("session-2", "Session 2"),
      );
      await provider.saveSession(
        createEmptyGameSession("session-3", "Session 3"),
      );

      const sessions = await provider.listSessions();

      expect(sessions).toHaveLength(3);
    });

    it("should update updatedAt when saving", async () => {
      const session = createEmptyGameSession("test-session", "Test Session");
      const originalUpdatedAt = session.updatedAt;

      // Wait a bit to ensure time difference
      await new Promise((resolve) => setTimeout(resolve, 10));

      await provider.saveSession(session);
      const loaded = await provider.loadSession("test-session");

      expect(loaded?.updatedAt).not.toBe(originalUpdatedAt);
    });
  });

  describe("Character Management", () => {
    it("should save and load a character", async () => {
      const session = createEmptyGameSession("test-session", "Test");
      await provider.saveSession(session);

      const character = createEmptyCharacterFullState("char-1", "Hero");
      character.traits = ["brave", "kind"];

      await provider.saveCharacter("test-session", character);
      const loaded = await provider.loadCharacter("test-session", "char-1");

      expect(loaded).not.toBeNull();
      expect(loaded?.id).toBe("char-1");
      expect(loaded?.name).toBe("Hero");
      expect(loaded?.traits).toEqual(["brave", "kind"]);
    });

    it("should return null for non-existent character", async () => {
      const session = createEmptyGameSession("test-session", "Test");
      await provider.saveSession(session);

      const loaded = await provider.loadCharacter(
        "test-session",
        "non-existent",
      );
      expect(loaded).toBeNull();
    });

    it("should delete a character", async () => {
      const session = createEmptyGameSession("test-session", "Test");
      const character = createEmptyCharacterFullState("char-1", "Hero");
      session.characters["char-1"] = character;
      session.worldState.presentCharacterIds = ["char-1"];
      await provider.saveSession(session);

      await provider.deleteCharacter("test-session", "char-1");
      const loaded = await provider.loadCharacter("test-session", "char-1");
      const updatedSession = await provider.loadSession("test-session");

      expect(loaded).toBeNull();
      expect(updatedSession?.worldState.presentCharacterIds).not.toContain(
        "char-1",
      );
    });
  });

  describe("Character Summary Management", () => {
    it("should save and load a character summary", async () => {
      const session = createEmptyGameSession("test-session", "Test");
      await provider.saveSession(session);

      const summary = createEmptyCharacterSummary("char-1", "Hero");
      summary.summary = "A brave hero";

      await provider.saveCharacterSummary("test-session", summary);
      const loaded = await provider.loadCharacterSummary(
        "test-session",
        "char-1",
      );

      expect(loaded).not.toBeNull();
      expect(loaded?.summary).toBe("A brave hero");
    });
  });

  describe("History Management", () => {
    it("should save and load plot history", async () => {
      const session = createEmptyGameSession("test-session", "Test");
      await provider.saveSession(session);

      const plotHistory = createEmptyPlotHistory();
      plotHistory.entries.push(
        createPlotHistoryEntry("event", "The hero arrived", "morning"),
      );

      await provider.savePlotHistory("test-session", plotHistory);
      const loaded = await provider.loadPlotHistory("test-session");

      expect(loaded?.entries).toHaveLength(1);
      expect(loaded?.entries[0].content).toBe("The hero arrived");
    });

    it("should save and load main history", async () => {
      const session = createEmptyGameSession("test-session", "Test");
      await provider.saveSession(session);

      const mainHistory = createEmptyMainHistory();
      mainHistory.exchanges.push(createHistoryExchange("user", "Hello"));
      mainHistory.exchanges.push(
        createHistoryExchange("assistant", "Hi there!"),
      );

      await provider.saveMainHistory("test-session", mainHistory);
      const loaded = await provider.loadMainHistory("test-session");

      expect(loaded?.exchanges).toHaveLength(2);
      expect(loaded?.exchanges[0].role).toBe("user");
      expect(loaded?.exchanges[1].role).toBe("assistant");
    });
  });

  describe("World State Management", () => {
    it("should save and load world state", async () => {
      const session = createEmptyGameSession("test-session", "Test");
      await provider.saveSession(session);

      const worldState = createEmptyWorldState();
      worldState.currentLocation = "The Tavern";
      worldState.atmosphere = "Lively";

      await provider.saveWorldState("test-session", worldState);
      const loaded = await provider.loadWorldState("test-session");

      expect(loaded?.currentLocation).toBe("The Tavern");
      expect(loaded?.atmosphere).toBe("Lively");
    });
  });
});

describe("StorageManager", () => {
  let manager: StorageManager;

  beforeEach(() => {
    manager = new StorageManager();
    localStorage.clear();
  });

  describe("Session Management", () => {
    it("should create a new session", async () => {
      const session = await manager.createSession("My Adventure");

      expect(session.name).toBe("My Adventure");
      expect(session.id).toBeDefined();
    });

    it("should save and load a session", async () => {
      const session = await manager.createSession("My Adventure");
      session.systemPrompt.genre = "Fantasy";

      await manager.saveSession(session);
      const loaded = await manager.loadSession(session.id);

      expect(loaded?.systemPrompt.genre).toBe("Fantasy");
    });

    it("should list sessions", async () => {
      await manager.createSession("Session 1");
      await manager.createSession("Session 2");

      const sessions = await manager.listSessions();

      expect(sessions).toHaveLength(2);
    });

    it("should delete a session", async () => {
      const session = await manager.createSession("To Delete");

      await manager.deleteSession(session.id);
      const loaded = await manager.loadSession(session.id);

      expect(loaded).toBeNull();
    });
  });

  describe("Export/Import", () => {
    it("should export session to JSON", async () => {
      const session = await manager.createSession("Export Test");
      session.systemPrompt.genre = "Sci-Fi";
      await manager.saveSession(session);

      const json = await manager.exportSessionToJson(session.id);

      expect(json).toBeDefined();
      expect(json).toContain("Sci-Fi");
    });

    it("should return null for non-existent session export", async () => {
      const json = await manager.exportSessionToJson("non-existent");
      expect(json).toBeNull();
    });

    it("should import session from JSON", async () => {
      const session = createEmptyGameSession("import-test", "Import Test");
      session.systemPrompt.genre = "Horror";
      const json = JSON.stringify(session);

      const imported = await manager.importSessionFromJson(json);

      expect(imported).not.toBeNull();
      expect(imported?.systemPrompt.genre).toBe("Horror");
    });

    it("should return null for invalid JSON", async () => {
      const imported = await manager.importSessionFromJson("invalid json");
      expect(imported).toBeNull();
    });

    it("should return null for JSON missing required fields", async () => {
      const imported = await manager.importSessionFromJson(
        JSON.stringify({ foo: "bar" }),
      );
      expect(imported).toBeNull();
    });
  });
});

describe("getStorage", () => {
  it("should return a StorageManager instance", () => {
    const storage = getStorage();
    expect(storage).toBeInstanceOf(StorageManager);
  });

  it("should return the same instance on multiple calls", () => {
    const storage1 = getStorage();
    const storage2 = getStorage();
    expect(storage1).toBe(storage2);
  });
});
