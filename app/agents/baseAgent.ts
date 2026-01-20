/**
 * Base Agent Infrastructure for the Local AI Roleplaying System
 *
 * Provides a foundation for all specialized agents (Director, Character Update,
 * New Character Generation, Plot History Update, Main Thread).
 */

import { Ollama } from "ollama/browser";
import { ModelConfig, DEFAULT_MODEL_CONFIG } from "../types";

// Shared Ollama instance
const ollama = new Ollama({
  host: "http://127.0.0.1:11434",
});

export interface AgentModel {
  name: string;
}

export interface AgentResponse {
  content: string;
  raw?: unknown;
}

/**
 * Base class for all agents in the system
 */
export abstract class BaseAgent {
  protected modelName: string;

  constructor(modelName: string) {
    this.modelName = modelName;
  }

  /**
   * Set the model for this agent
   */
  setModel(modelName: string): void {
    this.modelName = modelName;
  }

  /**
   * Get available models from Ollama
   */
  async getAvailableModels(): Promise<AgentModel[]> {
    const response = await ollama.list();
    return response.models.map((model) => ({ name: model.name }));
  }

  /**
   * Generate a response using the agent's model
   * Streaming variant for progressive output
   */
  protected async *generateStream(
    systemPrompt: string,
    userPrompt: string,
  ): AsyncGenerator<string, void, unknown> {
    const response = await ollama.generate({
      model: this.modelName,
      system: systemPrompt,
      prompt: userPrompt || " ",
      stream: true,
      options: {
        num_ctx: 8192, // Reasonable context window
      },
    });

    for await (const chunk of response) {
      if (chunk.response) {
        yield chunk.response;
      }
    }
  }

  /**
   * Generate a complete response using the agent's model
   */
  protected async generate(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<string> {
    let result = "";
    for await (const chunk of this.generateStream(systemPrompt, userPrompt)) {
      result += chunk;
    }
    return result;
  }

  /**
   * Generate a JSON response with automatic parsing
   */
  protected async generateJson<T>(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<T | null> {
    const response = await this.generate(systemPrompt, userPrompt);
    return this.parseJsonResponse<T>(response);
  }

  /**
   * Parse JSON from a response that might contain markdown code blocks
   */
  protected parseJsonResponse<T>(response: string): T | null {
    try {
      // Try direct parsing first
      return JSON.parse(response) as T;
    } catch {
      // Try extracting from markdown code block
      const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        try {
          return JSON.parse(jsonMatch[1].trim()) as T;
        } catch {
          // Fall through
        }
      }

      // Try finding JSON object/array in the response
      const objectMatch = response.match(/\{[\s\S]*\}/);
      if (objectMatch) {
        try {
          return JSON.parse(objectMatch[0]) as T;
        } catch {
          // Fall through
        }
      }

      const arrayMatch = response.match(/\[[\s\S]*\]/);
      if (arrayMatch) {
        try {
          return JSON.parse(arrayMatch[0]) as T;
        } catch {
          // Fall through
        }
      }

      console.error("Failed to parse JSON response:", response);
      return null;
    }
  }

  /**
   * Chat-style generation for conversational responses
   */
  protected async *chatStream(
    systemPrompt: string,
    messages: { role: "user" | "assistant"; content: string }[],
  ): AsyncGenerator<string, void, unknown> {
    const response = await ollama.chat({
      model: this.modelName,
      messages: [{ role: "system", content: systemPrompt }, ...messages],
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
   * Complete chat-style generation
   */
  protected async chat(
    systemPrompt: string,
    messages: { role: "user" | "assistant"; content: string }[],
  ): Promise<string> {
    let result = "";
    for await (const chunk of this.chatStream(systemPrompt, messages)) {
      result += chunk;
    }
    return result;
  }
}

/**
 * Agent manager that creates and configures all agents with appropriate models
 */
export class AgentManager {
  private modelConfig: ModelConfig;
  private agents: Map<string, BaseAgent> = new Map();

  constructor(modelConfig?: Partial<ModelConfig>) {
    this.modelConfig = { ...DEFAULT_MODEL_CONFIG, ...modelConfig };
  }

  /**
   * Update model configuration
   */
  updateModelConfig(config: Partial<ModelConfig>): void {
    this.modelConfig = { ...this.modelConfig, ...config };
    // Update existing agents
    for (const [name, agent] of this.agents) {
      const modelKey = name as keyof ModelConfig;
      if (modelKey in this.modelConfig) {
        agent.setModel(this.modelConfig[modelKey]);
      }
    }
  }

  /**
   * Get model configuration
   */
  getModelConfig(): ModelConfig {
    return { ...this.modelConfig };
  }

  /**
   * Register an agent with a specific model type
   */
  registerAgent(name: keyof ModelConfig, agent: BaseAgent): void {
    agent.setModel(this.modelConfig[name]);
    this.agents.set(name, agent);
  }

  /**
   * Get a registered agent
   */
  getAgent<T extends BaseAgent>(name: keyof ModelConfig): T | undefined {
    return this.agents.get(name) as T | undefined;
  }
}

export { ollama };
