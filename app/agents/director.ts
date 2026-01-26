/**
 * Director Agent
 *
 * The orchestration agent that manages narrative flow and entity presence.
 *
 * Responsibilities:
 * 1. Scene change detection
 * 2. Presence management (which characters are in the current scene)
 * 3. New character detection
 * 4. Transition entries
 */

import { BaseAgent } from "./baseAgent";
import {
  CharacterSummary,
  PlotHistory,
  WorldState,
  DirectorEvaluation,
  PresenceChange,
  HistoryExchange,
  createHistoryExchange,
} from "../types";

// =============================================================================
// Prompts
// =============================================================================

const DIRECTOR_SYSTEM_PROMPT = `You are the Director, an orchestration agent managing a continuous roleplay narrative.

Your role is to analyze the story and make structural decisions, NOT to generate story content.

You analyze:
1. Scene changes: Has the location, time, or dramatic context shifted significantly?
2. Character presence: Who should be in the current scene based on what's happening?
3. New characters: Have any unnamed or new characters been introduced that need to be generated?

You respond ONLY in valid JSON format. Never include any other text.`;

const SCENE_EVALUATION_PROMPT = `Analyze the recent story exchanges and determine:

1. Has a scene change occurred? Consider:
   - Location change
   - Significant cast change (character enters or exits)
   - Time skip
   - Dramatic beat completion

2. What characters should be present in the current scene?
   - List character IDs that are actively in the scene
   - Consider who has entered or exited

3. Were any NEW unnamed characters introduced?
   - Look for references like "the bartender", "a hooded stranger", "the guard"
   - These are characters that exist in narrative but don't have full profiles yet

Current World State:
{worldState}

Known Characters:
{characterSummaries}

Plot History:
{plotHistory}

Recent Exchanges:
{recentExchanges}

Respond with a JSON object:
{
  "sceneChanged": boolean,
  "transitionDescription": "string or null - if scene changed, describe the transition briefly",
  "presentCharacterIds": ["array of character IDs that should be present"],
  "newCharacters": [
    {
      "description": "how they were introduced (e.g., 'the bartender')",
      "context": "brief context about their introduction"
    }
  ],
  "reasoning": "brief explanation of your decisions"
}`;

// =============================================================================
// Director Agent
// =============================================================================

interface DirectorJsonResponse {
  sceneChanged: boolean;
  transitionDescription: string | null;
  presentCharacterIds: string[];
  newCharacters: { description: string; context: string }[];
  reasoning: string;
}

export class DirectorAgent extends BaseAgent {
  constructor(modelName: string = "gemma3:4b") {
    super(modelName);
  }

  /**
   * Evaluate the current turn and return decisions about scene/characters
   */
  async evaluate(
    worldState: WorldState,
    characterSummaries: CharacterSummary[],
    plotHistory: PlotHistory,
    recentExchanges: HistoryExchange[],
  ): Promise<DirectorEvaluation> {
    // Format inputs for the prompt
    const worldStateStr = JSON.stringify(worldState, null, 2);

    const summariesStr =
      characterSummaries.length > 0
        ? characterSummaries
            .map(
              (s) =>
                `- ${s.name} (ID: ${s.id}): ${s.summary}\n  Location: ${s.location}\n  Tensions: ${s.currentTensions.join(", ") || "none"}`,
            )
            .join("\n\n")
        : "No characters defined yet.";

    const plotStr =
      plotHistory.entries.length > 0
        ? plotHistory.entries
            .slice(-10) // Last 10 entries
            .map((e) => `[${e.timestamp}] (${e.type}) ${e.content}`)
            .join("\n")
        : "No plot history yet.";

    const exchangesStr =
      recentExchanges.length > 0
        ? recentExchanges
            .slice(-20) // Last 20 exchanges
            .map((e) => `[${e.role}]: ${e.content}`)
            .join("\n\n")
        : "No exchanges yet.";

    const prompt = SCENE_EVALUATION_PROMPT.replace(
      "{worldState}",
      worldStateStr,
    )
      .replace("{characterSummaries}", summariesStr)
      .replace("{plotHistory}", plotStr)
      .replace("{recentExchanges}", exchangesStr);

    const response = await this.generateJson<DirectorJsonResponse>(
      DIRECTOR_SYSTEM_PROMPT,
      prompt,
    );

    if (!response) {
      // Return a safe default if parsing fails
      console.error("Director failed to produce valid JSON, using defaults");
      return {
        sceneChanged: false,
        newCharactersDetected: [],
        presenceChanges: [],
      };
    }

    // Convert response to DirectorEvaluation
    const evaluation: DirectorEvaluation = {
      sceneChanged: response.sceneChanged,
      newCharactersDetected: response.newCharacters.map((nc) => ({
        description: nc.description,
        context: nc.context,
      })),
      presenceChanges: this.calculatePresenceChanges(
        worldState.presentCharacterIds,
        response.presentCharacterIds,
      ),
    };

    if (response.sceneChanged && response.transitionDescription) {
      evaluation.transitionEntry = response.transitionDescription;
    }

    return evaluation;
  }

  /**
   * Calculate what characters entered or exited
   */
  private calculatePresenceChanges(
    currentIds: string[],
    newIds: string[],
  ): PresenceChange[] {
    const changes: PresenceChange[] = [];
    const currentSet = new Set(currentIds);
    const newSet = new Set(newIds);

    // Find exits (in current but not in new)
    for (const id of currentIds) {
      if (!newSet.has(id)) {
        changes.push({ characterId: id, action: "exit" });
      }
    }

    // Find entries (in new but not in current)
    for (const id of newIds) {
      if (!currentSet.has(id)) {
        changes.push({ characterId: id, action: "enter" });
      }
    }

    return changes;
  }

  /**
   * Create a transition entry for the main history
   */
  createTransitionEntry(description: string): HistoryExchange {
    return createHistoryExchange("transition", description);
  }

  /**
   * Determine which characters should have their state updated
   * Based on presence and mentions in the recent exchanges
   */
  async determineCharactersToUpdate(
    characterSummaries: CharacterSummary[],
    recentExchanges: HistoryExchange[],
    presentCharacterIds: string[],
  ): Promise<string[]> {
    // Always update present characters
    const toUpdate = new Set(presentCharacterIds);

    // Check for mentions of non-present characters
    const recentText = recentExchanges
      .slice(-10)
      .map((e) => e.content)
      .join(" ")
      .toLowerCase();

    for (const summary of characterSummaries) {
      if (!toUpdate.has(summary.id)) {
        // Check if character is mentioned by name
        if (recentText.includes(summary.name.toLowerCase())) {
          toUpdate.add(summary.id);
        }
      }
    }

    return Array.from(toUpdate);
  }
}
