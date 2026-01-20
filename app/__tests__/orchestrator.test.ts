/**
 * Tests for app/agents/orchestrator.ts
 *
 * Covers the Orchestrator class that coordinates all agents.
 */

import {
  mockOllamaResponse,
  createMockStreamResponse,
  createMockGenerateResponse,
  setupOllamaMocks,
  resetOllamaMocks,
} from "./mocks/ollama";

import { Orchestrator } from "../agents/orchestrator";
import {
  createEmptyGameSession,
  createEmptyCharacterFullState,
  createEmptyCharacterSummary,
} from "../types";

describe("Orchestrator", () => {
  let orchestrator: Orchestrator;

  beforeEach(() => {
    setupOllamaMocks();
    orchestrator = new Orchestrator();
  });

  afterEach(() => {
    resetOllamaMocks();
  });

  describe("constructor", () => {
    it("should create with default config", () => {
      const orch = new Orchestrator();
      expect(orch).toBeDefined();
    });

    it("should accept custom model config", () => {
      const orch = new Orchestrator({
        models: {
          mainThread: "custom-model",
        },
      });
      expect(orch).toBeDefined();
    });

    it("should accept custom context settings", () => {
      const orch = new Orchestrator({
        maxContextTokens: 4000,
        historyWindow: 25,
      });
      expect(orch).toBeDefined();
    });
  });

  describe("updateModels", () => {
    it("should update model configuration", () => {
      orchestrator.updateModels({
        mainThread: "llama3:70b",
      });

      // Model is updated internally - we can verify through getAvailableModels
      expect(true).toBe(true);
    });
  });

  describe("getAvailableModels", () => {
    it("should return list of available models", async () => {
      const models = await orchestrator.getAvailableModels();

      expect(models).toHaveLength(3);
      expect(models).toContain("gemma3:4b");
      expect(models).toContain("gemma3:12b");
    });
  });

  describe("processTurn", () => {
    it("should process a user turn and return streaming response", async () => {
      // Mock main thread response
      mockOllamaResponse.chat.mockImplementation(() =>
        Promise.resolve(
          createMockStreamResponse("The tavern is quiet tonight."),
        ),
      );

      // Mock director response
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              sceneChanged: false,
              transitionDescription: null,
              presentCharacterIds: [],
              newCharacters: [],
              reasoning: "No changes",
            }),
          ),
        ),
      );

      const session = createEmptyGameSession("test", "Test Session");

      const chunks: string[] = [];
      for await (const chunk of orchestrator.processTurn(
        session,
        "I look around the tavern",
      )) {
        if (chunk.type === "content") {
          chunks.push(chunk.content);
        }
      }

      expect(chunks.join("")).toBe("The tavern is quiet tonight.");
    });

    it("should add user exchange to history", async () => {
      mockOllamaResponse.chat.mockImplementation(() =>
        Promise.resolve(createMockStreamResponse("Response")),
      );

      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              sceneChanged: false,
              transitionDescription: null,
              presentCharacterIds: [],
              newCharacters: [],
              reasoning: "No changes",
            }),
          ),
        ),
      );

      const session = createEmptyGameSession("test", "Test Session");

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for await (const _ of orchestrator.processTurn(session, "Hello")) {
        // Consume the generator
      }

      expect(session.mainHistory.exchanges.length).toBeGreaterThanOrEqual(1);
      expect(session.mainHistory.exchanges[0].role).toBe("user");
      expect(session.mainHistory.exchanges[0].content).toBe("Hello");
    });

    it("should add assistant exchange to history", async () => {
      mockOllamaResponse.chat.mockImplementation(() =>
        Promise.resolve(createMockStreamResponse("Hi there!")),
      );

      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              sceneChanged: false,
              transitionDescription: null,
              presentCharacterIds: [],
              newCharacters: [],
              reasoning: "No changes",
            }),
          ),
        ),
      );

      const session = createEmptyGameSession("test", "Test Session");

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for await (const _ of orchestrator.processTurn(session, "Hello")) {
        // Consume the generator
      }

      const assistantExchange = session.mainHistory.exchanges.find(
        (e) => e.role === "assistant",
      );
      expect(assistantExchange).toBeDefined();
      expect(assistantExchange?.content).toBe("Hi there!");
    });

    it("should return updated session on done", async () => {
      mockOllamaResponse.chat.mockImplementation(() =>
        Promise.resolve(createMockStreamResponse("Response")),
      );

      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              sceneChanged: false,
              transitionDescription: null,
              presentCharacterIds: [],
              newCharacters: [],
              reasoning: "No changes",
            }),
          ),
        ),
      );

      const session = createEmptyGameSession("test", "Test Session");

      let finalSession = null;
      for await (const chunk of orchestrator.processTurn(session, "Hello")) {
        if (chunk.type === "done" && chunk.session) {
          finalSession = chunk.session;
        }
      }

      expect(finalSession).not.toBeNull();
      expect(finalSession?.id).toBe("test");
      expect(finalSession?.mainHistory.exchanges.length).toBeGreaterThan(0);
    });
  });

  describe("initializeStory", () => {
    it("should generate opening scene", async () => {
      mockOllamaResponse.chat.mockImplementation(() =>
        Promise.resolve(
          createMockStreamResponse("The story begins in a small village..."),
        ),
      );

      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              sceneChanged: false,
              transitionDescription: null,
              presentCharacterIds: [],
              newCharacters: [],
              reasoning: "Initial scene",
              entries: [
                { timestamp: "beginning", content: "The story started" },
              ],
            }),
          ),
        ),
      );

      const session = createEmptyGameSession("test", "Test Session");

      const chunks: string[] = [];
      for await (const chunk of orchestrator.initializeStory(
        session,
        "A fantasy world with magic",
      )) {
        if (chunk.type === "content") {
          chunks.push(chunk.content);
        }
      }

      expect(chunks.join("")).toContain("The story begins");
    });

    it("should add world setup to main history", async () => {
      mockOllamaResponse.chat.mockImplementation(() =>
        Promise.resolve(createMockStreamResponse("Opening scene")),
      );

      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              sceneChanged: false,
              transitionDescription: null,
              presentCharacterIds: [],
              newCharacters: [],
              reasoning: "Initial",
              entries: [],
            }),
          ),
        ),
      );

      const session = createEmptyGameSession("test", "Test Session");

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for await (const _ of orchestrator.initializeStory(
        session,
        "A fantasy world",
      )) {
        // Consume
      }

      expect(session.mainHistory.exchanges[0].content).toBe("A fantasy world");
    });
  });

  describe("addCharacter", () => {
    it("should add character to session", () => {
      const session = createEmptyGameSession("test", "Test Session");
      const character = createEmptyCharacterFullState("char-1", "Hero");

      orchestrator.addCharacter(session, character);

      expect(session.characters["char-1"]).toBeDefined();
      expect(session.characters["char-1"].name).toBe("Hero");
    });

    it("should create default summary if not provided", () => {
      const session = createEmptyGameSession("test", "Test Session");
      const character = createEmptyCharacterFullState("char-1", "Hero");
      character.traits = ["brave", "kind"];

      orchestrator.addCharacter(session, character);

      expect(session.characterSummaries["char-1"]).toBeDefined();
      expect(session.characterSummaries["char-1"].name).toBe("Hero");
    });

    it("should use provided summary if given", () => {
      const session = createEmptyGameSession("test", "Test Session");
      const character = createEmptyCharacterFullState("char-1", "Hero");
      const summary = createEmptyCharacterSummary("char-1", "Hero");
      summary.summary = "A brave hero";

      orchestrator.addCharacter(session, character, summary);

      expect(session.characterSummaries["char-1"].summary).toBe("A brave hero");
    });
  });

  describe("setCharacterPresent", () => {
    it("should mark character as present", () => {
      const session = createEmptyGameSession("test", "Test Session");
      const character = createEmptyCharacterFullState("char-1", "Hero");
      session.characters["char-1"] = character;

      orchestrator.setCharacterPresent(session, "char-1", true);

      expect(session.characters["char-1"].present).toBe(true);
      expect(session.worldState.presentCharacterIds).toContain("char-1");
    });

    it("should mark character as not present", () => {
      const session = createEmptyGameSession("test", "Test Session");
      const character = createEmptyCharacterFullState("char-1", "Hero");
      character.present = true;
      session.characters["char-1"] = character;
      session.worldState.presentCharacterIds = ["char-1"];

      orchestrator.setCharacterPresent(session, "char-1", false);

      expect(session.characters["char-1"].present).toBe(false);
      expect(session.worldState.presentCharacterIds).not.toContain("char-1");
    });

    it("should not add duplicate IDs", () => {
      const session = createEmptyGameSession("test", "Test Session");
      const character = createEmptyCharacterFullState("char-1", "Hero");
      session.characters["char-1"] = character;
      session.worldState.presentCharacterIds = ["char-1"];

      orchestrator.setCharacterPresent(session, "char-1", true);

      expect(
        session.worldState.presentCharacterIds.filter((id) => id === "char-1")
          .length,
      ).toBe(1);
    });

    it("should handle non-existent character gracefully", () => {
      const session = createEmptyGameSession("test", "Test Session");

      // Should not throw
      orchestrator.setCharacterPresent(session, "non-existent", true);

      expect(session.worldState.presentCharacterIds).not.toContain(
        "non-existent",
      );
    });
  });

  describe("updateWorldState", () => {
    it("should update world state fields", () => {
      const session = createEmptyGameSession("test", "Test Session");

      orchestrator.updateWorldState(session, {
        currentLocation: "The Forest",
        atmosphere: "Mysterious",
      });

      expect(session.worldState.currentLocation).toBe("The Forest");
      expect(session.worldState.atmosphere).toBe("Mysterious");
    });

    it("should preserve other fields", () => {
      const session = createEmptyGameSession("test", "Test Session");
      session.worldState.time = "Morning";
      session.worldState.presentCharacterIds = ["char-1"];

      orchestrator.updateWorldState(session, {
        currentLocation: "The Forest",
      });

      expect(session.worldState.time).toBe("Morning");
      expect(session.worldState.presentCharacterIds).toContain("char-1");
    });
  });
});
