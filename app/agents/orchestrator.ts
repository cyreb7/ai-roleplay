/**
 * Orchestrator
 *
 * Coordinates all agents and manages the turn flow for the roleplay system.
 *
 * Standard Turn Flow:
 * 1. User provides input
 * 2. Context assembly
 * 3. Main thread generates response
 * 4. Append exchange to chat history
 * 5. Director evaluates
 * 6. Character update passes run
 * 7. Return response to user
 *
 * Scene Change Flow:
 * 1. Director detects scene change
 * 2. Write transition entry
 * 3. Plot history update
 * 4. Character summary updates
 * 5. Clear present characters
 */

import { DirectorAgent } from "./director";
import { CharacterUpdateAgent } from "./characterUpdate";
import { CharacterGenerationAgent } from "./characterGeneration";
import { PlotHistoryAgent } from "./plotHistory";
import {
  MainThreadAgent,
  createUserExchange,
  createAssistantExchange,
} from "./mainThread";
import { assembleContext, trimContextToFit } from "./contextAssembly";
import {
  GameSession,
  CharacterFullState,
  CharacterSummary,
  WorldState,
  ModelConfig,
  DEFAULT_MODEL_CONFIG,
  ContextSettings,
  DEFAULT_CONTEXT_SETTINGS,
  HistoryExchange,
} from "../types";

// =============================================================================
// Orchestrator Configuration
// =============================================================================

export interface OrchestratorConfig {
  models?: Partial<ModelConfig>;
  maxContextTokens?: number;
  historyWindow?: number;
}

// =============================================================================
// Orchestrator
// =============================================================================

export class Orchestrator {
  private director: DirectorAgent;
  private characterUpdater: CharacterUpdateAgent;
  private characterGenerator: CharacterGenerationAgent;
  private plotHistoryAgent: PlotHistoryAgent;
  private mainThread: MainThreadAgent;

  private modelConfig: ModelConfig;
  private maxContextTokens: number;
  private historyWindow: number;

  constructor(config: OrchestratorConfig = {}) {
    this.modelConfig = { ...DEFAULT_MODEL_CONFIG, ...config.models };
    this.maxContextTokens = config.maxContextTokens ?? 6000;
    this.historyWindow = config.historyWindow ?? 50;

    // Initialize agents
    this.director = new DirectorAgent(this.modelConfig.director);
    this.characterUpdater = new CharacterUpdateAgent(
      this.modelConfig.characterUpdate,
    );
    this.characterGenerator = new CharacterGenerationAgent(
      this.modelConfig.newCharacterGeneration,
    );
    this.plotHistoryAgent = new PlotHistoryAgent(
      this.modelConfig.plotHistoryUpdate,
    );
    this.mainThread = new MainThreadAgent(this.modelConfig.mainThread);
  }

  /**
   * Update model configuration
   */
  updateModels(models: Partial<ModelConfig>): void {
    this.modelConfig = { ...this.modelConfig, ...models };
    this.director.setModel(this.modelConfig.director);
    this.characterUpdater.setModel(this.modelConfig.characterUpdate);
    this.characterGenerator.setModel(this.modelConfig.newCharacterGeneration);
    this.plotHistoryAgent.setModel(this.modelConfig.plotHistoryUpdate);
    this.mainThread.setModel(this.modelConfig.mainThread);
  }

  /**
   * Get available models from Ollama
   */
  async getAvailableModels(): Promise<string[]> {
    const models = await this.mainThread.getAvailableModels();
    return models.map((m) => m.name);
  }

  /**
   * Process a user turn - main entry point
   * Returns an async generator for streaming the response
   */
  async *processTurn(
    session: GameSession,
    userInput: string,
  ): AsyncGenerator<
    { type: "content" | "done"; content: string; session?: GameSession },
    void,
    unknown
  > {
    // 1. Create user exchange and add to history
    const userExchange = createUserExchange(userInput);
    session.mainHistory.exchanges.push(userExchange);

    // 2. Get present characters
    const presentCharacters = this.getPresentCharacters(session);

    // 3. Get context settings from session or use defaults
    const contextSettings = session.contextSettings ?? DEFAULT_CONTEXT_SETTINGS;

    // 4. Assemble context
    let context = assembleContext(
      session.systemPrompt,
      session.worldState,
      presentCharacters,
      session.plotHistory,
      session.mainHistory,
      { historyWindow: contextSettings.historyWindow },
    );

    // Trim if needed
    context = trimContextToFit(context, contextSettings.maxContextTokens);

    // 5. Generate response (streaming)
    let responseContent = "";
    for await (const chunk of this.mainThread.generateStoryStream(
      context,
      userInput,
    )) {
      responseContent += chunk;
      yield { type: "content", content: chunk };
    }

    // 6. Add assistant exchange to history
    const assistantExchange = createAssistantExchange(responseContent);
    session.mainHistory.exchanges.push(assistantExchange);

    // 7. Run background passes (non-blocking from user perspective)
    await this.runBackgroundPasses(session);

    // 8. Return updated session
    session.updatedAt = new Date().toISOString();
    yield { type: "done", content: responseContent, session };
  }

  /**
   * Run background passes after a turn
   */
  private async runBackgroundPasses(session: GameSession): Promise<void> {
    // Get recent exchanges for evaluation
    const recentExchanges = session.mainHistory.exchanges.slice(-20);

    // Get character summaries
    const summaries = Object.values(session.characterSummaries);

    // 1. Director evaluation
    const evaluation = await this.director.evaluate(
      session.worldState,
      summaries,
      session.plotHistory,
      recentExchanges,
    );

    // 2. Handle scene change
    if (evaluation.sceneChanged) {
      await this.handleSceneChange(session, evaluation.transitionEntry);
    }

    // 3. Handle new characters
    if (evaluation.newCharactersDetected.length > 0) {
      await this.handleNewCharacters(session, evaluation.newCharactersDetected);
    }

    // 4. Handle presence changes
    for (const change of evaluation.presenceChanges) {
      if (change.action === "enter") {
        if (
          !session.worldState.presentCharacterIds.includes(change.characterId)
        ) {
          session.worldState.presentCharacterIds.push(change.characterId);
        }
        const char = session.characters[change.characterId];
        if (char) {
          char.present = true;
        }
      } else {
        session.worldState.presentCharacterIds =
          session.worldState.presentCharacterIds.filter(
            (id) => id !== change.characterId,
          );
        const char = session.characters[change.characterId];
        if (char) {
          char.present = false;
        }
      }
    }

    // 5. Character updates for present/mentioned characters
    const toUpdate = await this.director.determineCharactersToUpdate(
      summaries,
      recentExchanges,
      session.worldState.presentCharacterIds,
    );

    const charactersToUpdate = toUpdate
      .map((id) => session.characters[id])
      .filter((c): c is CharacterFullState => c !== undefined);

    if (charactersToUpdate.length > 0) {
      const updateResults =
        await this.characterUpdater.updateMultipleCharacters(
          charactersToUpdate,
          session.plotHistory,
          recentExchanges,
        );

      // Apply updates
      for (const result of updateResults) {
        const char = session.characters[result.characterId];
        if (char) {
          Object.assign(char, result.updates);
        }
      }
    }
  }

  /**
   * Handle a scene change
   */
  private async handleSceneChange(
    session: GameSession,
    transitionDescription?: string,
  ): Promise<void> {
    // 1. Add transition entry to main history
    if (transitionDescription) {
      const transitionExchange: HistoryExchange = {
        role: "transition",
        content: transitionDescription,
        timestamp: new Date().toISOString(),
      };
      session.mainHistory.exchanges.push(transitionExchange);
    }

    // 2. Update plot history
    const exchangesSinceLastUpdate =
      this.getExchangesSinceLastPlotUpdate(session);
    const plotUpdate = await this.plotHistoryAgent.updateHistory(
      session.worldState,
      exchangesSinceLastUpdate,
      session.plotHistory,
    );

    if (plotUpdate.newEntries.length > 0) {
      session.plotHistory.entries.push(...plotUpdate.newEntries);
    }

    // 3. Update all character summaries
    const allCharacters = Object.values(session.characters);
    if (allCharacters.length > 0) {
      const newSummaries = await this.characterUpdater.updateMultipleSummaries(
        allCharacters,
        session.plotHistory,
      );

      for (const summary of newSummaries) {
        session.characterSummaries[summary.id] = summary;
      }
    }

    // 4. Clear present characters (director will add them back as they appear)
    session.worldState.presentCharacterIds = [];
    for (const char of Object.values(session.characters)) {
      char.present = false;
    }
  }

  /**
   * Handle new characters detected by the director
   */
  private async handleNewCharacters(
    session: GameSession,
    newCharacters: { description: string; context: string }[],
  ): Promise<void> {
    const existingSummaries = Object.values(session.characterSummaries);

    const results = await this.characterGenerator.generateMultipleCharacters(
      newCharacters,
      session.worldState,
      session.plotHistory,
      existingSummaries,
    );

    for (const result of results) {
      // Add to session
      session.characters[result.fullState.id] = result.fullState;
      session.characterSummaries[result.summary.id] = result.summary;

      // Mark as present
      if (
        !session.worldState.presentCharacterIds.includes(result.fullState.id)
      ) {
        session.worldState.presentCharacterIds.push(result.fullState.id);
      }
    }
  }

  /**
   * Get exchanges since the last plot history update
   */
  private getExchangesSinceLastPlotUpdate(
    session: GameSession,
  ): HistoryExchange[] {
    // Find the last transition in the main history
    const lastTransitionIndex =
      session.mainHistory.exchanges
        .map((e, i) => ({ e, i }))
        .filter(({ e }) => e.role === "transition")
        .pop()?.i ?? -1;

    return session.mainHistory.exchanges.slice(lastTransitionIndex + 1);
  }

  /**
   * Get present characters from session
   */
  private getPresentCharacters(session: GameSession): CharacterFullState[] {
    return session.worldState.presentCharacterIds
      .map((id) => session.characters[id])
      .filter((c): c is CharacterFullState => c !== undefined);
  }

  /**
   * Initialize a new story
   * Returns streaming opening scene
   */
  async *initializeStory(
    session: GameSession,
    worldSetup: string,
  ): AsyncGenerator<
    { type: "content" | "done"; content: string; session?: GameSession },
    void,
    unknown
  > {
    // Build system prompt string
    const systemPromptStr = [
      session.systemPrompt.worldRules,
      session.systemPrompt.tone ? `Tone: ${session.systemPrompt.tone}` : "",
      session.systemPrompt.genre ? `Genre: ${session.systemPrompt.genre}` : "",
      session.systemPrompt.conventions,
    ]
      .filter(Boolean)
      .join("\n\n");

    // Generate opening scene
    let openingContent = "";
    for await (const chunk of this.mainThread.generateOpeningStream(
      worldSetup,
      systemPromptStr,
    )) {
      openingContent += chunk;
      yield { type: "content", content: chunk };
    }

    // Add to main history
    const userExchange = createUserExchange(worldSetup);
    const assistantExchange = createAssistantExchange(openingContent);
    session.mainHistory.exchanges.push(userExchange, assistantExchange);

    // Initialize plot history
    const initialPlot = await this.plotHistoryAgent.createInitialHistory(
      openingContent,
      session.worldState,
    );
    session.plotHistory.entries.push(...initialPlot.newEntries);

    // Run director to detect initial characters
    const summaries = Object.values(session.characterSummaries);
    const evaluation = await this.director.evaluate(
      session.worldState,
      summaries,
      session.plotHistory,
      session.mainHistory.exchanges,
    );

    // Generate any detected characters
    if (evaluation.newCharactersDetected.length > 0) {
      await this.handleNewCharacters(session, evaluation.newCharactersDetected);
    }

    session.updatedAt = new Date().toISOString();
    yield { type: "done", content: openingContent, session };
  }

  /**
   * Manually add a character to the session
   */
  addCharacter(
    session: GameSession,
    character: CharacterFullState,
    summary?: CharacterSummary,
  ): void {
    session.characters[character.id] = character;
    session.characterSummaries[character.id] = summary ?? {
      id: character.id,
      name: character.name,
      location: character.location,
      summary: `${character.name} - ${character.traits.slice(0, 3).join(", ")}`,
      currentTensions: [],
    };
  }

  /**
   * Set a character as present in the current scene
   */
  setCharacterPresent(
    session: GameSession,
    characterId: string,
    present: boolean,
  ): void {
    const char = session.characters[characterId];
    if (!char) return;

    char.present = present;
    if (present) {
      if (!session.worldState.presentCharacterIds.includes(characterId)) {
        session.worldState.presentCharacterIds.push(characterId);
      }
    } else {
      session.worldState.presentCharacterIds =
        session.worldState.presentCharacterIds.filter(
          (id) => id !== characterId,
        );
    }
  }

  /**
   * Update world state
   */
  updateWorldState(session: GameSession, updates: Partial<WorldState>): void {
    session.worldState = { ...session.worldState, ...updates };
  }

  /**
   * Update context settings
   */
  updateContextSettings(
    session: GameSession,
    settings: Partial<ContextSettings>,
  ): void {
    session.contextSettings = {
      ...(session.contextSettings ?? DEFAULT_CONTEXT_SETTINGS),
      ...settings,
    };
  }
}
