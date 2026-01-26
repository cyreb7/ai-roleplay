/**
 * Plot History Update Agent
 *
 * Maintains the global chronicle of significant events.
 *
 * Format:
 * - Natural language entries
 * - Unstructured prose describing what happened
 * - Append-only (entries are added, not modified)
 *
 * Update trigger:
 * - Scene changes (not every turn)
 */

import { BaseAgent } from "./baseAgent";
import {
  PlotHistory,
  PlotHistoryEntry,
  PlotHistoryUpdateResult,
  HistoryExchange,
  WorldState,
  createPlotHistoryEntry,
} from "../types";

// =============================================================================
// Prompts
// =============================================================================

const PLOT_HISTORY_SYSTEM_PROMPT = `You are a Chronicle Keeper. Your role is to record significant events in a narrative as concise, evocative prose entries.

You write:
- Clear summaries of what happened
- Focus on significant events, not every detail
- Natural language prose, not lists
- Entries that capture the dramatic weight of events

Respond ONLY in valid JSON format. Never include any other text.`;

const PLOT_HISTORY_UPDATE_PROMPT = `The scene has changed. Record the significant events that occurred.

Current Scene Context:
Location: {location}
Time: {time}

Recent Exchanges Since Last Update:
{exchanges}

Previous Plot History (for continuity):
{previousHistory}

Write 1-3 plot history entries summarizing what happened. Each entry should:
- Capture one significant event or development
- Be written as natural prose (1-3 sentences)
- Include relevant narrative time if it's clear from context

Respond with a JSON object:
{
  "entries": [
    {
      "timestamp": "narrative time (e.g., 'morning of day 3', 'after the ambush', 'late evening')",
      "content": "Prose description of what happened"
    }
  ]
}`;

const INITIAL_PLOT_PROMPT = `Create the opening plot history entry for a new story.

Opening Scene:
{openingContent}

Location: {location}
Time: {time}

Write 1-2 entries that establish:
- The initial situation
- Any key details about where/when the story begins

Respond with a JSON object:
{
  "entries": [
    {
      "timestamp": "narrative time",
      "content": "Prose description"
    }
  ]
}`;

// =============================================================================
// Plot History Agent
// =============================================================================

interface PlotHistoryJsonResponse {
  entries: {
    timestamp: string;
    content: string;
  }[];
}

export class PlotHistoryAgent extends BaseAgent {
  constructor(modelName: string = "gemma3:4b") {
    super(modelName);
  }

  /**
   * Update plot history with new entries based on recent exchanges
   * Called on scene changes
   */
  async updateHistory(
    worldState: WorldState,
    recentExchanges: HistoryExchange[],
    previousHistory: PlotHistory,
  ): Promise<PlotHistoryUpdateResult> {
    // Filter out transition entries for cleaner analysis
    const storyExchanges = recentExchanges.filter(
      (e) => e.role !== "transition",
    );

    if (storyExchanges.length === 0) {
      return { newEntries: [] };
    }

    const exchangesStr = storyExchanges
      .map((e) => `[${e.role}]: ${e.content}`)
      .join("\n\n");

    const previousStr =
      previousHistory.entries.length > 0
        ? previousHistory.entries
            .slice(-5)
            .map((e) => `[${e.timestamp}] ${e.content}`)
            .join("\n")
        : "This is the beginning of the story.";

    const prompt = PLOT_HISTORY_UPDATE_PROMPT.replace(
      "{location}",
      worldState.currentLocation || "Unknown",
    )
      .replace("{time}", worldState.time || "Unknown")
      .replace("{exchanges}", exchangesStr)
      .replace("{previousHistory}", previousStr);

    const response = await this.generateJson<PlotHistoryJsonResponse>(
      PLOT_HISTORY_SYSTEM_PROMPT,
      prompt,
    );

    if (!response || !response.entries) {
      return { newEntries: [] };
    }

    const newEntries: PlotHistoryEntry[] = response.entries.map((entry) =>
      createPlotHistoryEntry("event", entry.content, entry.timestamp),
    );

    return { newEntries };
  }

  /**
   * Create initial plot history entry from the opening scene
   */
  async createInitialHistory(
    openingContent: string,
    worldState: WorldState,
  ): Promise<PlotHistoryUpdateResult> {
    const prompt = INITIAL_PLOT_PROMPT.replace(
      "{openingContent}",
      openingContent,
    )
      .replace("{location}", worldState.currentLocation || "Unknown location")
      .replace("{time}", worldState.time || "The beginning");

    const response = await this.generateJson<PlotHistoryJsonResponse>(
      PLOT_HISTORY_SYSTEM_PROMPT,
      prompt,
    );

    if (!response || !response.entries) {
      // Create a basic initial entry
      return {
        newEntries: [
          createPlotHistoryEntry(
            "event",
            "The story begins.",
            worldState.time || "The beginning",
          ),
        ],
      };
    }

    const newEntries: PlotHistoryEntry[] = response.entries.map((entry) =>
      createPlotHistoryEntry("event", entry.content, entry.timestamp),
    );

    return { newEntries };
  }

  /**
   * Add a transition entry to the plot history
   * Called by the Director when a scene change is detected
   */
  createTransitionEntry(
    description: string,
    narrativeTime: string,
  ): PlotHistoryEntry {
    return createPlotHistoryEntry("transition", description, narrativeTime);
  }

  /**
   * Append entries to an existing plot history
   */
  appendToHistory(
    history: PlotHistory,
    newEntries: PlotHistoryEntry[],
  ): PlotHistory {
    return {
      entries: [...history.entries, ...newEntries],
    };
  }
}
