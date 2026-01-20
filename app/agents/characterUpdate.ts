/**
 * Character Update Agent
 *
 * Per-character agent that maintains individual character state.
 *
 * Triggers:
 * - Character is present in the current scene
 * - Character is explicitly mentioned or referenced (even if not present)
 *
 * Updates:
 * - Emotional state changes
 * - New knowledge acquired
 * - Relationship shifts
 * - Goal progress
 * - Location changes
 */

import { BaseAgent } from "./baseAgent";
import {
  CharacterFullState,
  CharacterSummary,
  CharacterUpdateResult,
  PlotHistory,
  HistoryExchange,
} from "../types";

// =============================================================================
// Prompts
// =============================================================================

const CHARACTER_UPDATE_SYSTEM_PROMPT = `You are a Character State Manager. Your role is to analyze recent story events and update a character's internal state.

You analyze the character's perspective on what happened and determine:
1. How their emotional state has changed
2. What new information they've learned
3. How their relationships have shifted
4. Progress toward their goals
5. Any location changes

You can ONLY see this character's state. You cannot see other characters' internal states.

Respond ONLY in valid JSON format. Never include any other text.`;

const CHARACTER_UPDATE_PROMPT = `Analyze the recent story events from {characterName}'s perspective and determine what updates to their state are needed.

Character's Current State:
{characterState}

Recent Plot Events:
{plotHistory}

Recent Exchanges:
{recentExchanges}

Consider:
- What emotions would {characterName} be feeling after these events?
- What new information did {characterName} learn?
- How did {characterName}'s view of other characters change?
- Did {characterName} make progress on any goals?
- Did {characterName} change location?
- Did {characterName} gain or lose any items?

Respond with a JSON object containing ONLY the fields that changed:
{
  "emotionalState": "new emotional state if changed",
  "knowledge": ["any NEW pieces of information learned"],
  "relationships": {
    "characterId": {
      "stance": "new stance if changed",
      "notes": "new observations about the relationship"
    }
  },
  "location": "new location if changed",
  "inventory": ["items gained"] or null,
  "inventoryRemoved": ["items lost"] or null,
  "publicGoals": ["updated public goals if changed"] or null,
  "secretGoals": ["updated secret goals if changed"] or null,
  "reasoning": "brief explanation of the changes"
}

Only include fields that actually changed. Use null for arrays/objects that didn't change.`;

const CHARACTER_SUMMARY_SYSTEM_PROMPT = `You are a Character Summarizer. Your role is to create concise summaries of characters for narrative management.

Respond ONLY in valid JSON format. Never include any other text.`;

const CHARACTER_SUMMARY_PROMPT = `Create a compact summary of this character for use in narrative management.

Character Full State:
{characterState}

Recent Plot Events (for context):
{plotHistory}

Create a summary that captures:
1. Who they are (1-2 sentences)
2. What they're currently doing/pursuing
3. Key motivations
4. Current tensions or unresolved conflicts

Respond with a JSON object:
{
  "summary": "A concise prose summary (2-4 sentences) of who this character is and what they're about",
  "currentTensions": ["list of unresolved conflicts, goals in progress, or dramatic tensions involving this character"]
}`;

// =============================================================================
// Character Update Agent
// =============================================================================

interface CharacterUpdateJsonResponse {
  emotionalState?: string;
  knowledge?: string[];
  relationships?: Record<string, { stance?: string; notes?: string }>;
  location?: string;
  inventory?: string[] | null;
  inventoryRemoved?: string[] | null;
  publicGoals?: string[] | null;
  secretGoals?: string[] | null;
  reasoning?: string;
}

interface CharacterSummaryJsonResponse {
  summary: string;
  currentTensions: string[];
}

export class CharacterUpdateAgent extends BaseAgent {
  constructor(modelName: string = "gemma3:4b") {
    super(modelName);
  }

  /**
   * Update a character's state based on recent events
   */
  async updateCharacter(
    character: CharacterFullState,
    plotHistory: PlotHistory,
    recentExchanges: HistoryExchange[],
  ): Promise<CharacterUpdateResult> {
    const characterStateStr = JSON.stringify(character, null, 2);

    const plotStr =
      plotHistory.entries.length > 0
        ? plotHistory.entries
            .slice(-10)
            .map((e) => `[${e.timestamp}] ${e.content}`)
            .join("\n")
        : "No plot history yet.";

    const exchangesStr =
      recentExchanges.length > 0
        ? recentExchanges
            .slice(-15)
            .map((e) => `[${e.role}]: ${e.content}`)
            .join("\n\n")
        : "No recent exchanges.";

    const prompt = CHARACTER_UPDATE_PROMPT.replaceAll(
      "{characterName}",
      character.name,
    )
      .replace("{characterState}", characterStateStr)
      .replace("{plotHistory}", plotStr)
      .replace("{recentExchanges}", exchangesStr);

    const response = await this.generateJson<CharacterUpdateJsonResponse>(
      CHARACTER_UPDATE_SYSTEM_PROMPT,
      prompt,
    );

    if (!response) {
      console.error(
        `Character update failed for ${character.name}, no changes applied`,
      );
      return {
        characterId: character.id,
        updates: {},
      };
    }

    // Build the updates object
    const updates: Partial<CharacterFullState> = {};

    if (response.emotionalState) {
      updates.emotionalState = response.emotionalState;
    }

    if (response.knowledge && response.knowledge.length > 0) {
      // Append new knowledge
      updates.knowledge = [...character.knowledge, ...response.knowledge];
    }

    if (response.relationships) {
      // Merge relationship updates
      updates.relationships = { ...character.relationships };
      for (const [charId, update] of Object.entries(response.relationships)) {
        const existing = updates.relationships[charId] || {
          stance: "",
          notes: "",
        };
        updates.relationships[charId] = {
          stance: update.stance || existing.stance,
          notes: update.notes || existing.notes,
        };
      }
    }

    if (response.location) {
      updates.location = response.location;
    }

    if (response.inventory) {
      updates.inventory = [...character.inventory, ...response.inventory];
    }

    if (response.inventoryRemoved && response.inventoryRemoved.length > 0) {
      const toRemove = new Set(response.inventoryRemoved);
      updates.inventory = (updates.inventory || character.inventory).filter(
        (item) => !toRemove.has(item),
      );
    }

    if (response.publicGoals) {
      updates.publicGoals = response.publicGoals;
    }

    if (response.secretGoals) {
      updates.secretGoals = response.secretGoals;
    }

    return {
      characterId: character.id,
      updates,
    };
  }

  /**
   * Generate/update a character's summary
   * Called on scene changes
   */
  async updateSummary(
    character: CharacterFullState,
    plotHistory: PlotHistory,
  ): Promise<CharacterSummary> {
    const characterStateStr = JSON.stringify(character, null, 2);

    const plotStr =
      plotHistory.entries.length > 0
        ? plotHistory.entries
            .slice(-10)
            .map((e) => `[${e.timestamp}] ${e.content}`)
            .join("\n")
        : "No plot history yet.";

    const prompt = CHARACTER_SUMMARY_PROMPT.replace(
      "{characterState}",
      characterStateStr,
    ).replace("{plotHistory}", plotStr);

    const response = await this.generateJson<CharacterSummaryJsonResponse>(
      CHARACTER_SUMMARY_SYSTEM_PROMPT,
      prompt,
    );

    if (!response) {
      // Return a basic summary if generation fails
      return {
        id: character.id,
        name: character.name,
        location: character.location,
        summary: `${character.name} - ${character.traits.slice(0, 3).join(", ")}`,
        currentTensions: [],
      };
    }

    return {
      id: character.id,
      name: character.name,
      location: character.location,
      summary: response.summary,
      currentTensions: response.currentTensions,
    };
  }

  /**
   * Apply updates to a character state, returning the updated state
   */
  applyUpdates(
    character: CharacterFullState,
    updates: Partial<CharacterFullState>,
  ): CharacterFullState {
    return {
      ...character,
      ...updates,
    };
  }

  /**
   * Batch update multiple characters in parallel
   */
  async updateMultipleCharacters(
    characters: CharacterFullState[],
    plotHistory: PlotHistory,
    recentExchanges: HistoryExchange[],
  ): Promise<CharacterUpdateResult[]> {
    const updatePromises = characters.map((char) =>
      this.updateCharacter(char, plotHistory, recentExchanges),
    );
    return Promise.all(updatePromises);
  }

  /**
   * Batch update summaries for multiple characters in parallel
   */
  async updateMultipleSummaries(
    characters: CharacterFullState[],
    plotHistory: PlotHistory,
  ): Promise<CharacterSummary[]> {
    const summaryPromises = characters.map((char) =>
      this.updateSummary(char, plotHistory),
    );
    return Promise.all(summaryPromises);
  }
}
