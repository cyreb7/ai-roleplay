/**
 * Main Thread Agent
 *
 * The primary story generation agent.
 *
 * Input (assembled per-turn):
 * - System prompt defining world rules, tone, genre conventions
 * - Full state of all characters currently present in the scene
 * - Complete plot history
 * - Recent dialogue/exchange history
 * - User's new input
 *
 * Output:
 * - Next story beat, dialogue, or narrative content
 *
 * Characteristics:
 * - Stateless: knows only what's injected into current context
 * - Unaware of scene transitions, character management, or background processes
 * - May introduce unnamed characters through narrative (triggers new character generation)
 */

import { BaseAgent, ollama } from "./baseAgent";
import { AssembledContext, HistoryExchange } from "../types";
import { formatContextForLLM } from "./contextAssembly";

// =============================================================================
// Main Thread Agent
// =============================================================================

export class MainThreadAgent extends BaseAgent {
  constructor(modelName: string = "gemma3:12b") {
    super(modelName);
  }

  /**
   * Generate the next story beat as a stream
   * This is the primary story generation method
   */
  async *generateStoryStream(
    context: AssembledContext,
    userInput: string,
  ): AsyncGenerator<string, void, unknown> {
    // Format context into LLM messages
    const messages = formatContextForLLM(context);

    // Add the user's new input
    if (userInput) {
      messages.push({
        role: "user",
        content: userInput,
      });
    }

    // Extract system messages
    const systemMessages = messages.filter((m) => m.role === "system");
    const conversationMessages = messages.filter((m) => m.role !== "system");

    // Combine system messages into one
    const systemPrompt = systemMessages.map((m) => m.content).join("\n\n");

    // Generate response
    const response = await ollama.chat({
      model: this.modelName,
      messages: [
        { role: "system", content: systemPrompt },
        ...conversationMessages.map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      ],
      stream: true,
      options: {
        num_ctx: 8192,
      },
    });

    for await (const chunk of response) {
      if (chunk.message?.content) {
        yield chunk.message.content;
      }
    }
  }

  /**
   * Generate a complete story response (non-streaming)
   */
  async generateStory(
    context: AssembledContext,
    userInput: string,
  ): Promise<string> {
    let result = "";
    for await (const chunk of this.generateStoryStream(context, userInput)) {
      result += chunk;
    }
    return result;
  }

  /**
   * Generate the opening scene for a new story
   */
  async *generateOpeningStream(
    worldSetup: string,
    systemPromptText: string,
  ): AsyncGenerator<string, void, unknown> {
    const systemPrompt = `${systemPromptText}

You are beginning a new story. The user will provide a setup describing the world, situation, and any initial characters. Generate an evocative opening scene that:
1. Establishes the setting and atmosphere
2. Introduces the starting situation
3. Provides a natural hook for the story to continue
4. If characters are mentioned, bring them to life through action or dialogue

Write in an engaging narrative style appropriate for the genre.`;

    const response = await ollama.chat({
      model: this.modelName,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: worldSetup },
      ],
      stream: true,
      options: {
        num_ctx: 8192,
      },
    });

    for await (const chunk of response) {
      if (chunk.message?.content) {
        yield chunk.message.content;
      }
    }
  }

  /**
   * Generate a complete opening scene (non-streaming)
   */
  async generateOpening(
    worldSetup: string,
    systemPromptText: string,
  ): Promise<string> {
    let result = "";
    for await (const chunk of this.generateOpeningStream(
      worldSetup,
      systemPromptText,
    )) {
      result += chunk;
    }
    return result;
  }
}

/**
 * Create a history exchange from the main thread response
 */
export function createAssistantExchange(content: string): HistoryExchange {
  return {
    role: "assistant",
    content,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Create a history exchange from user input
 */
export function createUserExchange(content: string): HistoryExchange {
  return {
    role: "user",
    content,
    timestamp: new Date().toISOString(),
  };
}
