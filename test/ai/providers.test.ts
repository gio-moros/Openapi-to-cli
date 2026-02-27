import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  parseModelString,
  listAvailableProviders,
  createProvider,
  getDefaultProvider,
} from "../../src/ai/providers/index.js";

describe("parseModelString", () => {
  it("should parse provider/model string", () => {
    const config = parseModelString("anthropic/claude-sonnet-4-20250514");
    expect(config.provider).toBe("anthropic");
    expect(config.model).toBe("claude-sonnet-4-20250514");
  });

  it("should parse provider-only string with default model", () => {
    const config = parseModelString("openai");
    expect(config.provider).toBe("openai");
    expect(config.model).toBe("gpt-4o");
  });

  it("should parse anthropic with default model", () => {
    const config = parseModelString("anthropic");
    expect(config.provider).toBe("anthropic");
    expect(config.model).toBe("claude-sonnet-4-20250514");
  });

  it("should parse gemini with default model", () => {
    const config = parseModelString("gemini");
    expect(config.provider).toBe("gemini");
    expect(config.model).toBe("gemini-2.0-flash");
  });

  it("should handle model strings with multiple slashes", () => {
    const config = parseModelString("openrouter/anthropic/claude-sonnet-4-20250514");
    expect(config.provider).toBe("openrouter");
    expect(config.model).toBe("anthropic/claude-sonnet-4-20250514");
  });
});

describe("listAvailableProviders", () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of [
      "ANTHROPIC_API_KEY",
      "OPENAI_API_KEY",
      "GEMINI_API_KEY",
      "OPENROUTER_API_KEY",
    ]) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value !== undefined) {
        process.env[key] = value;
      } else {
        delete process.env[key];
      }
    }
  });

  it("should include ollama by default", () => {
    const providers = listAvailableProviders();
    expect(providers).toContain("ollama");
  });

  it("should include anthropic when env var is set", () => {
    process.env["ANTHROPIC_API_KEY"] = "test-key";
    const providers = listAvailableProviders();
    expect(providers).toContain("anthropic");
  });

  it("should not include openai without env var", () => {
    const providers = listAvailableProviders();
    expect(providers).not.toContain("openai");
  });
});

describe("createProvider", () => {
  it("should create an Anthropic provider", () => {
    const provider = createProvider({
      provider: "anthropic",
      model: "claude-sonnet-4-20250514",
      apiKey: "test-key",
    });
    expect(provider.name).toBe("anthropic");
  });

  it("should create an OpenAI provider", () => {
    const provider = createProvider({
      provider: "openai",
      model: "gpt-4o",
      apiKey: "test-key",
    });
    expect(provider.name).toBe("openai");
  });

  it("should create a Gemini provider", () => {
    const provider = createProvider({
      provider: "gemini",
      model: "gemini-2.0-flash",
      apiKey: "test-key",
    });
    expect(provider.name).toBe("gemini");
  });

  it("should create an Ollama provider", () => {
    const provider = createProvider({
      provider: "ollama",
      model: "llama3.1",
    });
    expect(provider.name).toBe("ollama");
  });

  it("should throw on unknown provider", () => {
    expect(() =>
      createProvider({ provider: "unknown", model: "test" })
    ).toThrow("Unknown provider");
  });
});

describe("getDefaultProvider", () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of [
      "ANTHROPIC_API_KEY",
      "OPENAI_API_KEY",
      "GEMINI_API_KEY",
      "OPENROUTER_API_KEY",
    ]) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value !== undefined) {
        process.env[key] = value;
      } else {
        delete process.env[key];
      }
    }
  });

  it("should return null when no API keys are set", () => {
    const provider = getDefaultProvider();
    expect(provider).toBeNull();
  });

  it("should prefer anthropic when available", () => {
    process.env["ANTHROPIC_API_KEY"] = "test-key";
    process.env["OPENAI_API_KEY"] = "test-key";
    const provider = getDefaultProvider();
    expect(provider?.name).toBe("anthropic");
  });
});
