/**
 * Mock for Ollama client used in tests
 */

export const mockOllamaResponse = {
  chat: jest.fn(),
  generate: jest.fn(),
  list: jest.fn(),
};

// Mock streaming response helper
export function createMockStreamResponse(content: string) {
  const chunks = content.split(" ").map((word, i, arr) => ({
    message: { content: word + (i < arr.length - 1 ? " " : "") },
    done: i === arr.length - 1,
  }));

  return {
    [Symbol.asyncIterator]: async function* () {
      for (const chunk of chunks) {
        yield chunk;
      }
    },
  };
}

// Mock generate response helper
export function createMockGenerateResponse(content: string) {
  const chunks = content.split(" ").map((word, i, arr) => ({
    response: word + (i < arr.length - 1 ? " " : ""),
    done: i === arr.length - 1,
  }));

  return {
    [Symbol.asyncIterator]: async function* () {
      for (const chunk of chunks) {
        yield chunk;
      }
    },
  };
}

// Mock model list response
export function createMockModelList(models: string[]) {
  return {
    models: models.map((name) => ({ name })),
  };
}

// Setup default mocks
export function setupOllamaMocks() {
  mockOllamaResponse.list.mockResolvedValue(
    createMockModelList(["gemma3:4b", "gemma3:12b", "llama3:8b"]),
  );

  mockOllamaResponse.chat.mockImplementation(() =>
    Promise.resolve(createMockStreamResponse("This is a test response.")),
  );

  mockOllamaResponse.generate.mockImplementation(() =>
    Promise.resolve(createMockGenerateResponse("Generated content here.")),
  );
}

// Reset all mocks
export function resetOllamaMocks() {
  mockOllamaResponse.chat.mockReset();
  mockOllamaResponse.generate.mockReset();
  mockOllamaResponse.list.mockReset();
}

// Mock the ollama module
jest.mock("ollama/browser", () => ({
  Ollama: jest.fn().mockImplementation(() => mockOllamaResponse),
}));
