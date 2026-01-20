/**
 * Context Assembly System
 *
 * Assembles the context that the main thread sees each turn.
 * This is the critical step that determines what the main story generation knows.
 *
 * Always included:
 * - System prompt
 * - Full plot history
 * - Recent chat history (rolling window)
 *
 * Conditionally included:
 * - Full state of each character in presentCharacterIds
 *
 * Never included:
 * - Character summaries (director only)
 * - Characters not present
 * - System machinery, agent prompts, or meta-information
 */

import {
  CharacterFullState,
  PlotHistory,
  MainHistory,
  WorldState,
  SystemPrompt,
  AssembledContext,
} from "../types";

// =============================================================================
// Configuration
// =============================================================================

// Maximum number of recent exchanges to include
const DEFAULT_HISTORY_WINDOW = 50;

// =============================================================================
// Context Assembly
// =============================================================================

export interface ContextAssemblyOptions {
  historyWindow?: number;
  maxContextLength?: number;
}

/**
 * Assembles all context for the main thread
 */
export function assembleContext(
  systemPrompt: SystemPrompt,
  worldState: WorldState,
  presentCharacters: CharacterFullState[],
  plotHistory: PlotHistory,
  mainHistory: MainHistory,
  options: ContextAssemblyOptions = {},
): AssembledContext {
  const historyWindow = options.historyWindow ?? DEFAULT_HISTORY_WINDOW;

  // Build the system prompt string
  const systemPromptStr = buildSystemPrompt(systemPrompt, worldState);

  // Get recent exchanges
  const recentHistory = mainHistory.exchanges.slice(-historyWindow);

  return {
    systemPrompt: systemPromptStr,
    presentCharacters,
    plotHistory,
    recentHistory,
  };
}

/**
 * Build the complete system prompt for the main thread
 */
function buildSystemPrompt(
  systemPrompt: SystemPrompt,
  worldState: WorldState,
): string {
  const parts: string[] = [];

  // World rules and setting
  if (systemPrompt.worldRules) {
    parts.push(`# World Rules\n${systemPrompt.worldRules}`);
  }

  // Tone and genre
  if (systemPrompt.tone || systemPrompt.genre) {
    parts.push(
      `# Narrative Style\nTone: ${systemPrompt.tone || "Not specified"}\nGenre: ${systemPrompt.genre || "Not specified"}`,
    );
  }

  // Conventions
  if (systemPrompt.conventions) {
    parts.push(`# Conventions\n${systemPrompt.conventions}`);
  }

  // Current scene context
  if (worldState.currentLocation || worldState.time || worldState.atmosphere) {
    const sceneLines: string[] = ["# Current Scene"];
    if (worldState.currentLocation) {
      sceneLines.push(`Location: ${worldState.currentLocation}`);
    }
    if (worldState.locationDescription) {
      sceneLines.push(worldState.locationDescription);
    }
    if (worldState.time) {
      sceneLines.push(`Time: ${worldState.time}`);
    }
    if (worldState.atmosphere) {
      sceneLines.push(`Atmosphere: ${worldState.atmosphere}`);
    }
    parts.push(sceneLines.join("\n"));
  }

  return parts.join("\n\n");
}

/**
 * Format assembled context into messages for the LLM
 */
export function formatContextForLLM(
  context: AssembledContext,
): { role: "system" | "user" | "assistant"; content: string }[] {
  const messages: { role: "system" | "user" | "assistant"; content: string }[] =
    [];

  // System prompt
  messages.push({
    role: "system",
    content: context.systemPrompt,
  });

  // Character information as part of the system context
  if (context.presentCharacters.length > 0) {
    const characterContext = formatPresentCharacters(context.presentCharacters);
    messages.push({
      role: "system",
      content: `# Characters Present in Scene\n\n${characterContext}`,
    });
  }

  // Plot history as system context
  if (context.plotHistory.entries.length > 0) {
    const plotContext = formatPlotHistory(context.plotHistory);
    messages.push({
      role: "system",
      content: `# Story So Far\n\n${plotContext}`,
    });
  }

  // Recent exchanges as conversation history
  for (const exchange of context.recentHistory) {
    if (exchange.role === "transition") {
      // Include transitions as system messages
      messages.push({
        role: "system",
        content: `[Scene Transition: ${exchange.content}]`,
      });
    } else {
      messages.push({
        role: exchange.role as "user" | "assistant",
        content: exchange.content,
      });
    }
  }

  return messages;
}

/**
 * Format present characters for context
 */
function formatPresentCharacters(characters: CharacterFullState[]): string {
  return characters
    .map((char) => {
      const lines: string[] = [`## ${char.name}`];

      if (char.traits.length > 0) {
        lines.push(`Traits: ${char.traits.join(", ")}`);
      }

      if (char.emotionalState) {
        lines.push(`Current state: ${char.emotionalState}`);
      }

      if (char.publicGoals.length > 0) {
        lines.push(`Apparent goals: ${char.publicGoals.join("; ")}`);
      }

      if (char.backstory) {
        lines.push(`Background: ${char.backstory}`);
      }

      if (char.inventory.length > 0) {
        lines.push(`Notable possessions: ${char.inventory.join(", ")}`);
      }

      return lines.join("\n");
    })
    .join("\n\n");
}

/**
 * Format plot history for context
 */
function formatPlotHistory(plotHistory: PlotHistory): string {
  return plotHistory.entries
    .map((entry) => {
      const prefix = entry.type === "transition" ? "[Transition] " : "";
      return `[${entry.timestamp}] ${prefix}${entry.content}`;
    })
    .join("\n\n");
}

/**
 * Estimate the token count of the assembled context
 * (Rough approximation: ~4 characters per token)
 */
export function estimateTokenCount(context: AssembledContext): number {
  let totalChars = context.systemPrompt.length;

  for (const char of context.presentCharacters) {
    totalChars += JSON.stringify(char).length;
  }

  for (const entry of context.plotHistory.entries) {
    totalChars += entry.content.length + entry.timestamp.length + 10;
  }

  for (const exchange of context.recentHistory) {
    totalChars += exchange.content.length + 10;
  }

  return Math.ceil(totalChars / 4);
}

/**
 * Trim context to fit within limits if needed
 */
export function trimContextToFit(
  context: AssembledContext,
  maxTokens: number,
): AssembledContext {
  let currentTokens = estimateTokenCount(context);

  if (currentTokens <= maxTokens) {
    return context;
  }

  // First, trim recent history
  let { recentHistory } = context;
  while (currentTokens > maxTokens && recentHistory.length > 10) {
    recentHistory = recentHistory.slice(1);
    currentTokens = estimateTokenCount({ ...context, recentHistory });
  }

  // If still too large, trim plot history (keep most recent)
  let { plotHistory } = context;
  while (currentTokens > maxTokens && plotHistory.entries.length > 5) {
    plotHistory = {
      entries: plotHistory.entries.slice(1),
    };
    currentTokens = estimateTokenCount({
      ...context,
      recentHistory,
      plotHistory,
    });
  }

  return {
    ...context,
    recentHistory,
    plotHistory,
  };
}
