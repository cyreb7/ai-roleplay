/**
 * New Character Generation Agent
 *
 * A dedicated agent for creating characters introduced through narrative.
 *
 * Triggers when the Director detects an unnamed or new character in the
 * main thread output (e.g., "the bartender", "a hooded stranger").
 */

import { BaseAgent } from "./baseAgent";
import {
  CharacterFullState,
  CharacterSummary,
  NewCharacterResult,
  PlotHistory,
  WorldState,
  createEmptyCharacterFullState,
} from "../types";

// =============================================================================
// Prompts
// =============================================================================

const CHARACTER_GENERATION_SYSTEM_PROMPT = `You are a Character Generator for a roleplay narrative. Your role is to create fully realized characters based on how they were introduced in the story.

You generate characters that:
1. Fit naturally into the current scene and world
2. Have interesting traits and motivations
3. Have potential for dramatic interaction with existing characters
4. Feel like real people, not stereotypes

Respond ONLY in valid JSON format. Never include any other text.`;

const CHARACTER_GENERATION_PROMPT = `A new character was just introduced in the story. Create a full character profile for them.

How they were introduced: "{description}"
Context of their introduction: "{introContext}"

Current Scene:
Location: {location}
Time: {time}
Atmosphere: {atmosphere}

Recent Plot Events:
{plotHistory}

Existing Characters (for relationship seeding):
{existingCharacters}

Generate a complete character. Consider:
- What role do they serve in this scene?
- What personal history led them here?
- What are their visible traits vs hidden depths?
- How might they relate to the existing characters?
- What goals or secrets might they have?

Respond with a JSON object:
{
  "name": "A fitting name for the character",
  "location": "Where they currently are",
  "traits": ["3-6 personality traits"],
  "publicGoals": ["1-3 goals that others might know about or observe"],
  "secretGoals": ["0-2 hidden motivations or goals"],
  "relationships": {
    "existingCharacterId": {
      "stance": "friendly/neutral/wary/hostile/unknown",
      "notes": "Initial impression or history if any"
    }
  },
  "knowledge": ["Things this character knows that might be relevant"],
  "emotionalState": "Current emotional state",
  "inventory": ["Notable possessions if any"],
  "backstory": "2-4 sentences about their background",
  "other": {},
  "summary": "A concise 2-3 sentence summary of the character",
  "currentTensions": ["Any immediate conflicts or goals in play"]
}`;

// =============================================================================
// Character Generation Agent
// =============================================================================

interface CharacterGenerationJsonResponse {
  name: string;
  location: string;
  traits: string[];
  publicGoals: string[];
  secretGoals: string[];
  relationships: Record<string, { stance: string; notes: string }>;
  knowledge: string[];
  emotionalState: string;
  inventory: string[];
  backstory: string;
  other: Record<string, unknown>;
  summary: string;
  currentTensions: string[];
}

export class CharacterGenerationAgent extends BaseAgent {
  constructor(modelName: string = "gemma3:4b") {
    super(modelName);
  }

  /**
   * Generate a new character based on how they were introduced
   */
  async generateCharacter(
    description: string,
    introContext: string,
    worldState: WorldState,
    plotHistory: PlotHistory,
    existingCharacters: CharacterSummary[],
  ): Promise<NewCharacterResult> {
    const plotStr =
      plotHistory.entries.length > 0
        ? plotHistory.entries
            .slice(-10)
            .map((e) => `[${e.timestamp}] ${e.content}`)
            .join("\n")
        : "The story is just beginning.";

    const existingStr =
      existingCharacters.length > 0
        ? existingCharacters
            .map(
              (c) =>
                `- ${c.name} (ID: ${c.id}): ${c.summary}\n  Current tensions: ${c.currentTensions.join(", ") || "none"}`,
            )
            .join("\n\n")
        : "No other characters yet.";

    const prompt = CHARACTER_GENERATION_PROMPT.replace(
      "{description}",
      description,
    )
      .replace("{introContext}", introContext)
      .replace("{location}", worldState.currentLocation || "Unknown location")
      .replace("{time}", worldState.time || "Unknown time")
      .replace("{atmosphere}", worldState.atmosphere || "Unspecified")
      .replace("{plotHistory}", plotStr)
      .replace("{existingCharacters}", existingStr);

    const response = await this.generateJson<CharacterGenerationJsonResponse>(
      CHARACTER_GENERATION_SYSTEM_PROMPT,
      prompt,
    );

    if (!response) {
      // Return a minimal character if generation fails
      const id = crypto.randomUUID();
      const fallbackChar = createEmptyCharacterFullState(id, description);
      fallbackChar.location = worldState.currentLocation;
      fallbackChar.present = true;

      return {
        fullState: fallbackChar,
        summary: {
          id,
          name: description,
          location: worldState.currentLocation,
          summary: `${description} - newly introduced character`,
          currentTensions: [],
        },
      };
    }

    // Create the character
    const id = crypto.randomUUID();
    const fullState: CharacterFullState = {
      id,
      name: response.name,
      present: true,
      location: response.location || worldState.currentLocation,
      traits: response.traits || [],
      publicGoals: response.publicGoals || [],
      secretGoals: response.secretGoals || [],
      relationships: response.relationships || {},
      knowledge: response.knowledge || [],
      emotionalState: response.emotionalState || "neutral",
      inventory: response.inventory || [],
      backstory: response.backstory || "",
      other: response.other || {},
    };

    const summary: CharacterSummary = {
      id,
      name: response.name,
      location: fullState.location,
      summary: response.summary || `${response.name} - ${description}`,
      currentTensions: response.currentTensions || [],
    };

    return {
      fullState,
      summary,
    };
  }

  /**
   * Generate multiple characters in parallel
   */
  async generateMultipleCharacters(
    introductions: { description: string; context: string }[],
    worldState: WorldState,
    plotHistory: PlotHistory,
    existingCharacters: CharacterSummary[],
  ): Promise<NewCharacterResult[]> {
    const generationPromises = introductions.map((intro) =>
      this.generateCharacter(
        intro.description,
        intro.context,
        worldState,
        plotHistory,
        existingCharacters,
      ),
    );
    return Promise.all(generationPromises);
  }
}
