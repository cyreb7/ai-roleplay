import { Ollama } from "ollama/browser";
import { Message } from "ollama";

const ollama = new Ollama({
  host: "http://127.0.0.1:11434",
});

const KEEP_ALIVE = 60 * 60; // 1 hour

export interface AiModel {
  name: string;
}

export async function getAllModels(): Promise<AiModel[]> {
  const response = await ollama.list();
  console.debug("Models", response);
  return response.models.map((model) => ({ name: model.name }));
}

/**
 * Stream a chat completion, invoking onUpdate with the accumulated text after
 * each token. Returns the final text.
 */
export async function streamChat(
  model: string,
  messages: Message[],
  onUpdate: (text: string) => void,
): Promise<string> {
  console.debug("Streaming chat...", { model, messages });

  const response = await ollama.chat({
    model,
    messages,
    stream: true,
    keep_alive: KEEP_ALIVE,
  });

  let text = "";
  for await (const part of response) {
    text += part.message.content;
    onUpdate(text);
  }

  return text;
}

/** Run a chat completion and return the full response text. */
export async function chatText(
  model: string,
  messages: Message[],
): Promise<string> {
  console.debug("Generating text...", { model, messages });

  const response = await ollama.chat({
    model,
    messages,
    stream: false,
    keep_alive: KEEP_ALIVE,
  });

  console.debug("Generated text", response);
  return response.message.content;
}

/**
 * Run a chat completion constrained to a JSON schema (Ollama structured
 * outputs) and return the parsed object.
 */
export async function chatJson<T>(
  model: string,
  messages: Message[],
  schema: object,
): Promise<T> {
  console.debug("Generating structured output...", { model, messages });

  const response = await ollama.chat({
    model,
    messages,
    stream: false,
    format: schema,
    keep_alive: KEEP_ALIVE,
  });

  console.debug("Generated structured output", response);
  return JSON.parse(response.message.content) as T;
}
