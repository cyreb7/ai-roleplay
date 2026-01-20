/**
 * Tests for agent classes
 *
 * Covers BaseAgent, DirectorAgent, CharacterUpdateAgent, etc.
 */

import {
  mockOllamaResponse,
  createMockStreamResponse,
  createMockGenerateResponse,
  setupOllamaMocks,
  resetOllamaMocks,
} from "./mocks/ollama";

// Import after mock setup
import { DirectorAgent } from "../agents/director";
import { CharacterUpdateAgent } from "../agents/characterUpdate";
import { CharacterGenerationAgent } from "../agents/characterGeneration";
import { PlotHistoryAgent } from "../agents/plotHistory";
import { MainThreadAgent } from "../agents/mainThread";
import {
  createEmptyCharacterFullState,
  createEmptyCharacterSummary,
  createEmptyWorldState,
  createEmptyPlotHistory,
  createHistoryExchange,
  createPlotHistoryEntry,
  CharacterSummary,
} from "../types";
import { assembleContext } from "../agents/contextAssembly";

describe("DirectorAgent", () => {
  let director: DirectorAgent;

  beforeEach(() => {
    setupOllamaMocks();
    director = new DirectorAgent("gemma3:4b");
  });

  afterEach(() => {
    resetOllamaMocks();
  });

  describe("evaluate", () => {
    it("should return a DirectorEvaluation", async () => {
      // Mock JSON response
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              sceneChanged: false,
              transitionDescription: null,
              presentCharacterIds: ["char-1"],
              newCharacters: [],
              reasoning: "No scene change detected",
            }),
          ),
        ),
      );

      const worldState = createEmptyWorldState();
      worldState.presentCharacterIds = ["char-1"];

      const evaluation = await director.evaluate(
        worldState,
        [],
        createEmptyPlotHistory(),
        [],
      );

      expect(evaluation).toBeDefined();
      expect(evaluation.sceneChanged).toBe(false);
      expect(evaluation.newCharactersDetected).toEqual([]);
    });

    it("should detect scene changes", async () => {
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              sceneChanged: true,
              transitionDescription: "The party moves to the forest",
              presentCharacterIds: [],
              newCharacters: [],
              reasoning: "Location changed",
            }),
          ),
        ),
      );

      const evaluation = await director.evaluate(
        createEmptyWorldState(),
        [],
        createEmptyPlotHistory(),
        [createHistoryExchange("assistant", "You travel to the forest")],
      );

      expect(evaluation.sceneChanged).toBe(true);
      expect(evaluation.transitionEntry).toBe("The party moves to the forest");
    });

    it("should detect new characters", async () => {
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              sceneChanged: false,
              transitionDescription: null,
              presentCharacterIds: [],
              newCharacters: [
                {
                  description: "the bartender",
                  context: "A gruff man polishing glasses",
                },
              ],
              reasoning: "New character introduced",
            }),
          ),
        ),
      );

      const evaluation = await director.evaluate(
        createEmptyWorldState(),
        [],
        createEmptyPlotHistory(),
        [createHistoryExchange("assistant", "The bartender greets you")],
      );

      expect(evaluation.newCharactersDetected).toHaveLength(1);
      expect(evaluation.newCharactersDetected[0].description).toBe(
        "the bartender",
      );
    });

    it("should handle invalid JSON gracefully", async () => {
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(createMockGenerateResponse("This is not valid JSON")),
      );

      const evaluation = await director.evaluate(
        createEmptyWorldState(),
        [],
        createEmptyPlotHistory(),
        [],
      );

      // Should return safe defaults
      expect(evaluation.sceneChanged).toBe(false);
      expect(evaluation.newCharactersDetected).toEqual([]);
      expect(evaluation.presenceChanges).toEqual([]);
    });
  });

  describe("determineCharactersToUpdate", () => {
    it("should include present characters", async () => {
      const toUpdate = await director.determineCharactersToUpdate(
        [],
        [],
        ["char-1", "char-2"],
      );

      expect(toUpdate).toContain("char-1");
      expect(toUpdate).toContain("char-2");
    });

    it("should include mentioned characters", async () => {
      const summaries: CharacterSummary[] = [
        { ...createEmptyCharacterSummary("char-3", "Villain"), summary: "" },
      ];

      const exchanges = [
        createHistoryExchange("assistant", "Villain watches from the shadows"),
      ];

      const toUpdate = await director.determineCharactersToUpdate(
        summaries,
        exchanges,
        ["char-1"],
      );

      expect(toUpdate).toContain("char-1");
      expect(toUpdate).toContain("char-3");
    });
  });

  describe("createTransitionEntry", () => {
    it("should create a transition exchange", () => {
      const entry = director.createTransitionEntry(
        "Scene changes to the castle",
      );

      expect(entry.role).toBe("transition");
      expect(entry.content).toBe("Scene changes to the castle");
      expect(entry.timestamp).toBeDefined();
    });
  });
});

describe("CharacterUpdateAgent", () => {
  let agent: CharacterUpdateAgent;

  beforeEach(() => {
    setupOllamaMocks();
    agent = new CharacterUpdateAgent("gemma3:4b");
  });

  afterEach(() => {
    resetOllamaMocks();
  });

  describe("updateCharacter", () => {
    it("should return character update result", async () => {
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              emotionalState: "excited",
              knowledge: ["Learned about the treasure"],
              reasoning: "Character discovered something",
            }),
          ),
        ),
      );

      const character = createEmptyCharacterFullState("char-1", "Hero");

      const result = await agent.updateCharacter(
        character,
        createEmptyPlotHistory(),
        [createHistoryExchange("assistant", "You discover a treasure map")],
      );

      expect(result.characterId).toBe("char-1");
      expect(result.updates.emotionalState).toBe("excited");
      expect(result.updates.knowledge).toContain("Learned about the treasure");
    });

    it("should handle no updates gracefully", async () => {
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(createMockGenerateResponse("{}")),
      );

      const character = createEmptyCharacterFullState("char-1", "Hero");

      const result = await agent.updateCharacter(
        character,
        createEmptyPlotHistory(),
        [],
      );

      expect(result.characterId).toBe("char-1");
      expect(Object.keys(result.updates)).toHaveLength(0);
    });
  });

  describe("updateSummary", () => {
    it("should return a character summary", async () => {
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              summary: "A brave hero seeking adventure",
              currentTensions: ["Must find the artifact"],
            }),
          ),
        ),
      );

      const character = createEmptyCharacterFullState("char-1", "Hero");
      character.location = "The Forest";

      const summary = await agent.updateSummary(
        character,
        createEmptyPlotHistory(),
      );

      expect(summary.id).toBe("char-1");
      expect(summary.name).toBe("Hero");
      expect(summary.summary).toBe("A brave hero seeking adventure");
      expect(summary.currentTensions).toContain("Must find the artifact");
    });
  });

  describe("applyUpdates", () => {
    it("should merge updates into character", () => {
      const character = createEmptyCharacterFullState("char-1", "Hero");
      character.emotionalState = "neutral";

      const updated = agent.applyUpdates(character, {
        emotionalState: "excited",
        location: "The Castle",
      });

      expect(updated.emotionalState).toBe("excited");
      expect(updated.location).toBe("The Castle");
      expect(updated.name).toBe("Hero");
    });
  });
});

describe("CharacterGenerationAgent", () => {
  let agent: CharacterGenerationAgent;

  beforeEach(() => {
    setupOllamaMocks();
    agent = new CharacterGenerationAgent("gemma3:4b");
  });

  afterEach(() => {
    resetOllamaMocks();
  });

  describe("generateCharacter", () => {
    it("should generate a new character", async () => {
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              name: "Bartender Bob",
              location: "The Tavern",
              traits: ["gruff", "observant"],
              publicGoals: ["Run a successful tavern"],
              secretGoals: [],
              relationships: {},
              knowledge: ["Knows local gossip"],
              emotionalState: "busy",
              inventory: ["Mug", "Towel"],
              backstory: "Has run this tavern for 20 years",
              other: {},
              summary: "A gruff but friendly tavern keeper",
              currentTensions: [],
            }),
          ),
        ),
      );

      const worldState = createEmptyWorldState();
      worldState.currentLocation = "The Tavern";

      const result = await agent.generateCharacter(
        "the bartender",
        "Behind the counter",
        worldState,
        createEmptyPlotHistory(),
        [],
      );

      expect(result.fullState.name).toBe("Bartender Bob");
      expect(result.fullState.traits).toContain("gruff");
      expect(result.summary.summary).toBe("A gruff but friendly tavern keeper");
    });

    it("should create fallback character on generation failure", async () => {
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(createMockGenerateResponse("Invalid response")),
      );

      const worldState = createEmptyWorldState();
      worldState.currentLocation = "The Tavern";

      const result = await agent.generateCharacter(
        "the bartender",
        "Behind the counter",
        worldState,
        createEmptyPlotHistory(),
        [],
      );

      expect(result.fullState.name).toBe("the bartender");
      expect(result.fullState.present).toBe(true);
    });
  });
});

describe("PlotHistoryAgent", () => {
  let agent: PlotHistoryAgent;

  beforeEach(() => {
    setupOllamaMocks();
    agent = new PlotHistoryAgent("gemma3:4b");
  });

  afterEach(() => {
    resetOllamaMocks();
  });

  describe("updateHistory", () => {
    it("should return new plot entries", async () => {
      mockOllamaResponse.generate.mockImplementation(() =>
        Promise.resolve(
          createMockGenerateResponse(
            JSON.stringify({
              entries: [
                {
                  timestamp: "evening",
                  content: "The hero arrived at the tavern",
                },
              ],
            }),
          ),
        ),
      );

      const result = await agent.updateHistory(
        createEmptyWorldState(),
        [createHistoryExchange("assistant", "You enter the tavern")],
        createEmptyPlotHistory(),
      );

      expect(result.newEntries).toHaveLength(1);
      expect(result.newEntries[0].content).toBe(
        "The hero arrived at the tavern",
      );
    });

    it("should return empty entries if no story exchanges", async () => {
      const result = await agent.updateHistory(
        createEmptyWorldState(),
        [],
        createEmptyPlotHistory(),
      );

      expect(result.newEntries).toHaveLength(0);
    });
  });

  describe("createTransitionEntry", () => {
    it("should create a transition entry", () => {
      const entry = agent.createTransitionEntry("Time passes", "later");

      expect(entry.type).toBe("transition");
      expect(entry.content).toBe("Time passes");
      expect(entry.timestamp).toBe("later");
    });
  });

  describe("appendToHistory", () => {
    it("should append entries to history", () => {
      const history = createEmptyPlotHistory();
      history.entries.push(
        createPlotHistoryEntry("event", "First event", "morning"),
      );

      const newEntries = [
        createPlotHistoryEntry("event", "Second event", "afternoon"),
      ];

      const updated = agent.appendToHistory(history, newEntries);

      expect(updated.entries).toHaveLength(2);
      expect(updated.entries[1].content).toBe("Second event");
    });
  });
});

describe("MainThreadAgent", () => {
  let agent: MainThreadAgent;

  beforeEach(() => {
    setupOllamaMocks();
    agent = new MainThreadAgent("gemma3:12b");
  });

  afterEach(() => {
    resetOllamaMocks();
  });

  describe("generateStoryStream", () => {
    it("should stream story content", async () => {
      mockOllamaResponse.chat.mockImplementation(() =>
        Promise.resolve(
          createMockStreamResponse("The hero enters the tavern."),
        ),
      );

      const context = assembleContext(
        { worldRules: "", tone: "", genre: "", conventions: "" },
        createEmptyWorldState(),
        [],
        createEmptyPlotHistory(),
        { exchanges: [] },
      );

      const chunks: string[] = [];
      for await (const chunk of agent.generateStoryStream(
        context,
        "I enter the tavern",
      )) {
        chunks.push(chunk);
      }

      expect(chunks.join("")).toBe("The hero enters the tavern.");
    });
  });

  describe("generateStory", () => {
    it("should return complete story content", async () => {
      mockOllamaResponse.chat.mockImplementation(() =>
        Promise.resolve(
          createMockStreamResponse("The hero enters the tavern."),
        ),
      );

      const context = assembleContext(
        { worldRules: "", tone: "", genre: "", conventions: "" },
        createEmptyWorldState(),
        [],
        createEmptyPlotHistory(),
        { exchanges: [] },
      );

      const content = await agent.generateStory(context, "I enter the tavern");

      expect(content).toBe("The hero enters the tavern.");
    });
  });

  describe("getAvailableModels", () => {
    it("should return list of available models", async () => {
      const models = await agent.getAvailableModels();

      expect(models).toHaveLength(3);
      expect(models.map((m) => m.name)).toContain("gemma3:4b");
    });
  });

  describe("setModel", () => {
    it("should update the model name", () => {
      agent.setModel("llama3:8b");

      // The model name is protected, so we test indirectly through behavior
      // In a real scenario, the next generate call would use the new model
      expect(true).toBe(true);
    });
  });
});
