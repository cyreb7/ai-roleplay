/**
 * Tests for app/agents/contextAssembly.ts
 *
 * Covers context assembly, formatting, and trimming functionality.
 */

import {
  assembleContext,
  formatContextForLLM,
  estimateTokenCount,
  trimContextToFit,
} from "../agents/contextAssembly";
import {
  createEmptyCharacterFullState,
  createEmptyPlotHistory,
  createEmptyMainHistory,
  createEmptyWorldState,
  createHistoryExchange,
  createPlotHistoryEntry,
  SystemPrompt,
  CharacterFullState,
  PlotHistory,
  MainHistory,
  WorldState,
} from "../types";

describe("assembleContext", () => {
  let systemPrompt: SystemPrompt;
  let worldState: WorldState;
  let presentCharacters: CharacterFullState[];
  let plotHistory: PlotHistory;
  let mainHistory: MainHistory;

  beforeEach(() => {
    systemPrompt = {
      worldRules: "Magic exists in this world.",
      tone: "Epic",
      genre: "Fantasy",
      conventions: "Third person narrative",
    };

    worldState = createEmptyWorldState();
    worldState.currentLocation = "The Tavern";
    worldState.time = "Evening";
    worldState.atmosphere = "Lively";

    presentCharacters = [
      createEmptyCharacterFullState("char-1", "Hero"),
      createEmptyCharacterFullState("char-2", "Mentor"),
    ];
    presentCharacters[0].traits = ["brave", "kind"];
    presentCharacters[1].traits = ["wise", "patient"];

    plotHistory = createEmptyPlotHistory();
    plotHistory.entries.push(
      createPlotHistoryEntry("event", "The hero entered the tavern", "evening"),
    );

    mainHistory = createEmptyMainHistory();
    mainHistory.exchanges.push(createHistoryExchange("user", "I look around"));
    mainHistory.exchanges.push(
      createHistoryExchange(
        "assistant",
        "The tavern is bustling with activity",
      ),
    );
  });

  it("should assemble context with all components", () => {
    const context = assembleContext(
      systemPrompt,
      worldState,
      presentCharacters,
      plotHistory,
      mainHistory,
    );

    expect(context.systemPrompt).toContain("Magic exists");
    expect(context.systemPrompt).toContain("The Tavern");
    expect(context.presentCharacters).toHaveLength(2);
    expect(context.plotHistory.entries).toHaveLength(1);
    expect(context.recentHistory).toHaveLength(2);
  });

  it("should include world rules in system prompt", () => {
    const context = assembleContext(
      systemPrompt,
      worldState,
      presentCharacters,
      plotHistory,
      mainHistory,
    );

    expect(context.systemPrompt).toContain("World Rules");
    expect(context.systemPrompt).toContain("Magic exists in this world");
  });

  it("should include tone and genre in system prompt", () => {
    const context = assembleContext(
      systemPrompt,
      worldState,
      presentCharacters,
      plotHistory,
      mainHistory,
    );

    expect(context.systemPrompt).toContain("Epic");
    expect(context.systemPrompt).toContain("Fantasy");
  });

  it("should include current scene in system prompt", () => {
    const context = assembleContext(
      systemPrompt,
      worldState,
      presentCharacters,
      plotHistory,
      mainHistory,
    );

    expect(context.systemPrompt).toContain("Current Scene");
    expect(context.systemPrompt).toContain("The Tavern");
    expect(context.systemPrompt).toContain("Evening");
    expect(context.systemPrompt).toContain("Lively");
  });

  it("should limit history based on historyWindow option", () => {
    // Add more exchanges
    for (let i = 0; i < 100; i++) {
      mainHistory.exchanges.push(createHistoryExchange("user", `Message ${i}`));
    }

    const context = assembleContext(
      systemPrompt,
      worldState,
      presentCharacters,
      plotHistory,
      mainHistory,
      { historyWindow: 10 },
    );

    expect(context.recentHistory).toHaveLength(10);
  });

  it("should work with empty components", () => {
    const context = assembleContext(
      { worldRules: "", tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      [],
      createEmptyPlotHistory(),
      createEmptyMainHistory(),
    );

    expect(context.presentCharacters).toHaveLength(0);
    expect(context.plotHistory.entries).toHaveLength(0);
    expect(context.recentHistory).toHaveLength(0);
  });
});

describe("formatContextForLLM", () => {
  it("should format context into LLM messages", () => {
    const context = assembleContext(
      {
        worldRules: "Magic exists",
        tone: "Epic",
        genre: "Fantasy",
        conventions: "",
      },
      createEmptyWorldState(),
      [],
      createEmptyPlotHistory(),
      createEmptyMainHistory(),
    );

    const messages = formatContextForLLM(context);

    expect(messages.length).toBeGreaterThan(0);
    expect(messages[0].role).toBe("system");
  });

  it("should include character information as system message", () => {
    const characters = [createEmptyCharacterFullState("char-1", "Hero")];
    characters[0].traits = ["brave"];
    characters[0].emotionalState = "determined";

    const context = assembleContext(
      { worldRules: "", tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      characters,
      createEmptyPlotHistory(),
      createEmptyMainHistory(),
    );

    const messages = formatContextForLLM(context);
    const characterMessage = messages.find(
      (m) => m.content.includes("Hero") && m.role === "system",
    );

    expect(characterMessage).toBeDefined();
    expect(characterMessage?.content).toContain("brave");
    expect(characterMessage?.content).toContain("determined");
  });

  it("should include plot history as system message", () => {
    const plotHistory = createEmptyPlotHistory();
    plotHistory.entries.push(
      createPlotHistoryEntry("event", "The hero arrived", "morning"),
    );

    const context = assembleContext(
      { worldRules: "", tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      [],
      plotHistory,
      createEmptyMainHistory(),
    );

    const messages = formatContextForLLM(context);
    const plotMessage = messages.find((m) =>
      m.content.includes("The hero arrived"),
    );

    expect(plotMessage).toBeDefined();
  });

  it("should format user and assistant exchanges correctly", () => {
    const mainHistory = createEmptyMainHistory();
    mainHistory.exchanges.push(createHistoryExchange("user", "Hello"));
    mainHistory.exchanges.push(createHistoryExchange("assistant", "Hi there!"));

    const context = assembleContext(
      { worldRules: "", tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      [],
      createEmptyPlotHistory(),
      mainHistory,
    );

    const messages = formatContextForLLM(context);
    const userMessage = messages.find(
      (m) => m.role === "user" && m.content === "Hello",
    );
    const assistantMessage = messages.find(
      (m) => m.role === "assistant" && m.content === "Hi there!",
    );

    expect(userMessage).toBeDefined();
    expect(assistantMessage).toBeDefined();
  });

  it("should format transition exchanges as system messages", () => {
    const mainHistory = createEmptyMainHistory();
    mainHistory.exchanges.push(
      createHistoryExchange("transition", "Scene changes to the forest"),
    );

    const context = assembleContext(
      { worldRules: "", tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      [],
      createEmptyPlotHistory(),
      mainHistory,
    );

    const messages = formatContextForLLM(context);
    const transitionMessage = messages.find((m) =>
      m.content.includes("Scene Transition"),
    );

    expect(transitionMessage).toBeDefined();
    expect(transitionMessage?.role).toBe("system");
  });
});

describe("estimateTokenCount", () => {
  it("should estimate tokens based on character count", () => {
    const context = assembleContext(
      { worldRules: "Test rules", tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      [],
      createEmptyPlotHistory(),
      createEmptyMainHistory(),
    );

    const tokens = estimateTokenCount(context);

    expect(tokens).toBeGreaterThan(0);
  });

  it("should increase with more content", () => {
    const smallContext = assembleContext(
      { worldRules: "Small", tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      [],
      createEmptyPlotHistory(),
      createEmptyMainHistory(),
    );

    const largeWorldRules = "A".repeat(10000);
    const largeContext = assembleContext(
      { worldRules: largeWorldRules, tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      [],
      createEmptyPlotHistory(),
      createEmptyMainHistory(),
    );

    expect(estimateTokenCount(largeContext)).toBeGreaterThan(
      estimateTokenCount(smallContext),
    );
  });
});

describe("trimContextToFit", () => {
  it("should return unchanged context if within limits", () => {
    const context = assembleContext(
      { worldRules: "Small rules", tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      [],
      createEmptyPlotHistory(),
      createEmptyMainHistory(),
    );

    const trimmed = trimContextToFit(context, 10000);

    expect(trimmed.recentHistory).toEqual(context.recentHistory);
    expect(trimmed.plotHistory).toEqual(context.plotHistory);
  });

  it("should trim recent history first when over limit", () => {
    const mainHistory = createEmptyMainHistory();
    for (let i = 0; i < 100; i++) {
      mainHistory.exchanges.push(
        createHistoryExchange("user", `Long message content ${i} `.repeat(50)),
      );
    }

    const context = assembleContext(
      { worldRules: "", tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      [],
      createEmptyPlotHistory(),
      mainHistory,
    );

    const trimmed = trimContextToFit(context, 1000);

    expect(trimmed.recentHistory.length).toBeLessThan(
      context.recentHistory.length,
    );
  });

  it("should preserve minimum history entries", () => {
    const mainHistory = createEmptyMainHistory();
    for (let i = 0; i < 100; i++) {
      mainHistory.exchanges.push(
        createHistoryExchange("user", `Message ${i} `.repeat(100)),
      );
    }

    const context = assembleContext(
      { worldRules: "", tone: "", genre: "", conventions: "" },
      createEmptyWorldState(),
      [],
      createEmptyPlotHistory(),
      mainHistory,
    );

    const trimmed = trimContextToFit(context, 100);

    // Should keep at least 10 recent history entries
    expect(trimmed.recentHistory.length).toBeGreaterThanOrEqual(10);
  });
});
