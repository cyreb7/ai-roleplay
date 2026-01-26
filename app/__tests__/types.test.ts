/**
 * Tests for app/types.ts
 *
 * Covers factory functions, type guards, and default values.
 */

import {
  // Factory functions
  createEmptyCharacterFullState,
  createEmptyCharacterSummary,
  createEmptyWorldState,
  createEmptyPlotHistory,
  createEmptyMainHistory,
  createHistoryExchange,
  createPlotHistoryEntry,
  createEmptyGameSession,
  // Type guards
  isCharacterFullState,
  isCharacterSummary,
  isHistoryExchange,
  isPlotHistoryEntry,
  isGameSession,
  // Constants
  DEFAULT_MODEL_CONFIG,
  DEFAULT_CONTEXT_SETTINGS,
} from "../types";

describe("Factory Functions", () => {
  describe("createEmptyCharacterFullState", () => {
    it("should create a character with the given id and name", () => {
      const char = createEmptyCharacterFullState("char-1", "Hero");

      expect(char.id).toBe("char-1");
      expect(char.name).toBe("Hero");
    });

    it("should initialize with default values", () => {
      const char = createEmptyCharacterFullState("char-1", "Hero");

      expect(char.present).toBe(false);
      expect(char.location).toBe("");
      expect(char.traits).toEqual([]);
      expect(char.publicGoals).toEqual([]);
      expect(char.secretGoals).toEqual([]);
      expect(char.relationships).toEqual({});
      expect(char.knowledge).toEqual([]);
      expect(char.emotionalState).toBe("neutral");
      expect(char.inventory).toEqual([]);
      expect(char.backstory).toBe("");
      expect(char.other).toEqual({});
    });

    it("should create independent instances", () => {
      const char1 = createEmptyCharacterFullState("char-1", "Hero");
      const char2 = createEmptyCharacterFullState("char-2", "Villain");

      char1.traits.push("brave");
      expect(char2.traits).toEqual([]);
    });
  });

  describe("createEmptyCharacterSummary", () => {
    it("should create a summary with the given id and name", () => {
      const summary = createEmptyCharacterSummary("char-1", "Hero");

      expect(summary.id).toBe("char-1");
      expect(summary.name).toBe("Hero");
    });

    it("should initialize with empty values", () => {
      const summary = createEmptyCharacterSummary("char-1", "Hero");

      expect(summary.location).toBe("");
      expect(summary.summary).toBe("");
      expect(summary.currentTensions).toEqual([]);
    });
  });

  describe("createEmptyWorldState", () => {
    it("should create world state with empty values", () => {
      const world = createEmptyWorldState();

      expect(world.currentLocation).toBe("");
      expect(world.locationDescription).toBe("");
      expect(world.time).toBe("");
      expect(world.atmosphere).toBe("");
      expect(world.presentCharacterIds).toEqual([]);
    });

    it("should create independent instances", () => {
      const world1 = createEmptyWorldState();
      const world2 = createEmptyWorldState();

      world1.presentCharacterIds.push("char-1");
      expect(world2.presentCharacterIds).toEqual([]);
    });
  });

  describe("createEmptyPlotHistory", () => {
    it("should create plot history with empty entries", () => {
      const history = createEmptyPlotHistory();

      expect(history.entries).toEqual([]);
    });

    it("should create independent instances", () => {
      const history1 = createEmptyPlotHistory();
      const history2 = createEmptyPlotHistory();

      history1.entries.push({
        timestamp: "now",
        type: "event",
        content: "test",
      });
      expect(history2.entries).toEqual([]);
    });
  });

  describe("createEmptyMainHistory", () => {
    it("should create main history with empty exchanges", () => {
      const history = createEmptyMainHistory();

      expect(history.exchanges).toEqual([]);
    });
  });

  describe("createHistoryExchange", () => {
    it("should create a user exchange", () => {
      const exchange = createHistoryExchange("user", "Hello");

      expect(exchange.role).toBe("user");
      expect(exchange.content).toBe("Hello");
      expect(exchange.timestamp).toBeDefined();
    });

    it("should create an assistant exchange", () => {
      const exchange = createHistoryExchange("assistant", "Hi there!");

      expect(exchange.role).toBe("assistant");
      expect(exchange.content).toBe("Hi there!");
    });

    it("should create a transition exchange", () => {
      const exchange = createHistoryExchange(
        "transition",
        "Scene changes to the forest",
      );

      expect(exchange.role).toBe("transition");
      expect(exchange.content).toBe("Scene changes to the forest");
    });

    it("should include ISO timestamp", () => {
      const before = new Date().toISOString();
      const exchange = createHistoryExchange("user", "test");
      const after = new Date().toISOString();

      expect(exchange.timestamp >= before).toBe(true);
      expect(exchange.timestamp <= after).toBe(true);
    });
  });

  describe("createPlotHistoryEntry", () => {
    it("should create an event entry", () => {
      const entry = createPlotHistoryEntry(
        "event",
        "The hero arrived",
        "morning",
      );

      expect(entry.type).toBe("event");
      expect(entry.content).toBe("The hero arrived");
      expect(entry.timestamp).toBe("morning");
    });

    it("should create a transition entry", () => {
      const entry = createPlotHistoryEntry(
        "transition",
        "Time passes",
        "later that day",
      );

      expect(entry.type).toBe("transition");
      expect(entry.content).toBe("Time passes");
      expect(entry.timestamp).toBe("later that day");
    });
  });

  describe("createEmptyGameSession", () => {
    it("should create session with given id and name", () => {
      const session = createEmptyGameSession("session-1", "My Adventure");

      expect(session.id).toBe("session-1");
      expect(session.name).toBe("My Adventure");
    });

    it("should include timestamps", () => {
      const before = new Date().toISOString();
      const session = createEmptyGameSession("session-1", "Test");
      const after = new Date().toISOString();

      expect(session.createdAt >= before).toBe(true);
      expect(session.createdAt <= after).toBe(true);
      expect(session.updatedAt).toBe(session.createdAt);
    });

    it("should initialize with empty system prompt", () => {
      const session = createEmptyGameSession("session-1", "Test");

      expect(session.systemPrompt.worldRules).toBe("");
      expect(session.systemPrompt.tone).toBe("");
      expect(session.systemPrompt.genre).toBe("");
      expect(session.systemPrompt.conventions).toBe("");
    });

    it("should initialize with empty world state", () => {
      const session = createEmptyGameSession("session-1", "Test");

      expect(session.worldState.currentLocation).toBe("");
      expect(session.worldState.presentCharacterIds).toEqual([]);
    });

    it("should initialize with empty character maps", () => {
      const session = createEmptyGameSession("session-1", "Test");

      expect(session.characters).toEqual({});
      expect(session.characterSummaries).toEqual({});
    });

    it("should initialize with empty histories", () => {
      const session = createEmptyGameSession("session-1", "Test");

      expect(session.plotHistory.entries).toEqual([]);
      expect(session.mainHistory.exchanges).toEqual([]);
    });

    it("should use default model config", () => {
      const session = createEmptyGameSession("session-1", "Test");

      expect(session.modelConfig).toEqual(DEFAULT_MODEL_CONFIG);
    });

    it("should create independent model config copies", () => {
      const session1 = createEmptyGameSession("session-1", "Test1");
      const session2 = createEmptyGameSession("session-2", "Test2");

      session1.modelConfig.mainThread = "custom-model";
      expect(session2.modelConfig.mainThread).toBe(
        DEFAULT_MODEL_CONFIG.mainThread,
      );
    });

    it("should use default context settings", () => {
      const session = createEmptyGameSession("session-1", "Test");

      expect(session.contextSettings).toEqual(DEFAULT_CONTEXT_SETTINGS);
      expect(session.contextSettings.maxContextTokens).toBe(6000);
      expect(session.contextSettings.historyWindow).toBe(50);
    });

    it("should create independent context settings copies", () => {
      const session1 = createEmptyGameSession("session-1", "Test1");
      const session2 = createEmptyGameSession("session-2", "Test2");

      session1.contextSettings.maxContextTokens = 8000;
      expect(session2.contextSettings.maxContextTokens).toBe(
        DEFAULT_CONTEXT_SETTINGS.maxContextTokens,
      );
    });
  });
});

describe("Default Constants", () => {
  describe("DEFAULT_CONTEXT_SETTINGS", () => {
    it("should have valid default values", () => {
      expect(DEFAULT_CONTEXT_SETTINGS.maxContextTokens).toBe(6000);
      expect(DEFAULT_CONTEXT_SETTINGS.historyWindow).toBe(50);
    });

    it("should have reasonable bounds", () => {
      expect(DEFAULT_CONTEXT_SETTINGS.maxContextTokens).toBeGreaterThan(1000);
      expect(DEFAULT_CONTEXT_SETTINGS.maxContextTokens).toBeLessThan(50000);
      expect(DEFAULT_CONTEXT_SETTINGS.historyWindow).toBeGreaterThan(0);
      expect(DEFAULT_CONTEXT_SETTINGS.historyWindow).toBeLessThan(500);
    });
  });
});

describe("Type Guards", () => {
  describe("isCharacterFullState", () => {
    it("should return true for valid character", () => {
      const char = createEmptyCharacterFullState("char-1", "Hero");
      expect(isCharacterFullState(char)).toBe(true);
    });

    it("should return false for null", () => {
      expect(isCharacterFullState(null)).toBe(false);
    });

    it("should return false for undefined", () => {
      expect(isCharacterFullState(undefined)).toBe(false);
    });

    it("should return false for primitive", () => {
      expect(isCharacterFullState("string")).toBe(false);
      expect(isCharacterFullState(123)).toBe(false);
    });

    it("should return false for object missing required fields", () => {
      expect(isCharacterFullState({ id: "1" })).toBe(false);
      expect(isCharacterFullState({ id: "1", name: "Hero" })).toBe(false);
    });

    it("should return false for object with wrong types", () => {
      const invalid = {
        id: 123, // should be string
        name: "Hero",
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
      };
      expect(isCharacterFullState(invalid)).toBe(false);
    });
  });

  describe("isCharacterSummary", () => {
    it("should return true for valid summary", () => {
      const summary = createEmptyCharacterSummary("char-1", "Hero");
      expect(isCharacterSummary(summary)).toBe(true);
    });

    it("should return false for null", () => {
      expect(isCharacterSummary(null)).toBe(false);
    });

    it("should return false for invalid objects", () => {
      expect(isCharacterSummary({})).toBe(false);
      expect(isCharacterSummary({ id: "1" })).toBe(false);
    });
  });

  describe("isHistoryExchange", () => {
    it("should return true for user exchange", () => {
      const exchange = createHistoryExchange("user", "Hello");
      expect(isHistoryExchange(exchange)).toBe(true);
    });

    it("should return true for assistant exchange", () => {
      const exchange = createHistoryExchange("assistant", "Hi");
      expect(isHistoryExchange(exchange)).toBe(true);
    });

    it("should return true for transition exchange", () => {
      const exchange = createHistoryExchange("transition", "Scene change");
      expect(isHistoryExchange(exchange)).toBe(true);
    });

    it("should return false for invalid role", () => {
      const invalid = {
        role: "invalid",
        content: "test",
        timestamp: "2024-01-01",
      };
      expect(isHistoryExchange(invalid)).toBe(false);
    });

    it("should return false for null", () => {
      expect(isHistoryExchange(null)).toBe(false);
    });
  });

  describe("isPlotHistoryEntry", () => {
    it("should return true for event entry", () => {
      const entry = createPlotHistoryEntry(
        "event",
        "Something happened",
        "now",
      );
      expect(isPlotHistoryEntry(entry)).toBe(true);
    });

    it("should return true for transition entry", () => {
      const entry = createPlotHistoryEntry(
        "transition",
        "Time passes",
        "later",
      );
      expect(isPlotHistoryEntry(entry)).toBe(true);
    });

    it("should return false for invalid type", () => {
      const invalid = {
        type: "invalid",
        content: "test",
        timestamp: "now",
      };
      expect(isPlotHistoryEntry(invalid)).toBe(false);
    });

    it("should return false for null", () => {
      expect(isPlotHistoryEntry(null)).toBe(false);
    });
  });

  describe("isGameSession", () => {
    it("should return true for valid session", () => {
      const session = createEmptyGameSession("session-1", "Test");
      expect(isGameSession(session)).toBe(true);
    });

    it("should return false for null", () => {
      expect(isGameSession(null)).toBe(false);
    });

    it("should return false for incomplete session", () => {
      expect(isGameSession({ id: "1" })).toBe(false);
      expect(isGameSession({ id: "1", name: "Test" })).toBe(false);
    });
  });
});

describe("DEFAULT_MODEL_CONFIG", () => {
  it("should have all required model keys", () => {
    expect(DEFAULT_MODEL_CONFIG.mainThread).toBeDefined();
    expect(DEFAULT_MODEL_CONFIG.director).toBeDefined();
    expect(DEFAULT_MODEL_CONFIG.characterUpdate).toBeDefined();
    expect(DEFAULT_MODEL_CONFIG.plotHistoryUpdate).toBeDefined();
    expect(DEFAULT_MODEL_CONFIG.newCharacterGeneration).toBeDefined();
  });

  it("should use appropriate model sizes", () => {
    // Main thread should use a larger model
    expect(DEFAULT_MODEL_CONFIG.mainThread).toContain("12b");
    // Other agents can use smaller models
    expect(DEFAULT_MODEL_CONFIG.director).toContain("4b");
  });
});
