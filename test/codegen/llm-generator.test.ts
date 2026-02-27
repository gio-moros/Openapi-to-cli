import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { resolve } from "node:path";
import { rm, stat, readFile } from "node:fs/promises";
import { parseSpec } from "../../src/core/parser.js";
import { OperationRegistry } from "../../src/core/registry.js";
import { getLanguage, listLanguages } from "../../src/codegen/languages.js";

const PETSTORE = resolve(import.meta.dirname, "../fixtures/petstore.yaml");
const OUTPUT_DIR = resolve(import.meta.dirname, "../fixtures/.test-llm-output");

describe("languages", () => {
  it("should have at least 10 languages defined", () => {
    expect(listLanguages().length).toBeGreaterThanOrEqual(10);
  });

  it("should include common languages", () => {
    const langs = listLanguages();
    for (const l of [
      "typescript",
      "python",
      "go",
      "rust",
      "java",
      "csharp",
      "ruby",
      "php",
    ]) {
      expect(langs, `should include ${l}`).toContain(l);
    }
  });

  it("should resolve valid language definitions", () => {
    const py = getLanguage("python");
    expect(py.name).toBe("Python");
    expect(py.fileExtension).toBe(".py");
    expect(py.httpLibrary).toBe("httpx");
    expect(py.namingConvention).toBe("snake_case");
  });

  it("should be case-insensitive", () => {
    expect(getLanguage("Python").id).toBe("python");
    expect(getLanguage("GO").id).toBe("go");
  });

  it("should throw on unknown language", () => {
    expect(() => getLanguage("brainfuck")).toThrow("Unknown language");
  });
});

describe("prompts", () => {
  it("should build types prompt with language info", async () => {
    const { buildTypesPrompt } = await import(
      "../../src/codegen/prompts.js"
    );
    const lang = getLanguage("python");
    const prompt = buildTypesPrompt(lang, '{ "Pet": { "id": "integer", "name": "string" } }');

    expect(prompt).toContain("Python");
    expect(prompt).toContain("snake_case");
    expect(prompt).toContain("Pydantic");
    expect(prompt).toContain("Pet");
  });

  it("should build client prompt with operation data", async () => {
    const { buildClientPrompt } = await import(
      "../../src/codegen/prompts.js"
    );
    const lang = getLanguage("go");
    const prompt = buildClientPrompt(
      lang,
      {
        summary: "Test API v1",
        schemas: "{}",
        tagChunks: [],
      },
      {
        tag: "pets",
        operations: '[{"id":"listPets","method":"GET","path":"/pets"}]',
        tokenEstimate: 50,
      }
    );

    expect(prompt).toContain("Go");
    expect(prompt).toContain("net/http");
    expect(prompt).toContain("context.Context");
    expect(prompt).toContain("pets");
  });

  it("should build config prompt with package info", async () => {
    const { buildConfigPrompt } = await import(
      "../../src/codegen/prompts.js"
    );
    const lang = getLanguage("rust");
    const prompt = buildConfigPrompt(lang, {
      title: "Petstore API",
      version: "1.0.0",
    });

    expect(prompt).toContain("Cargo.toml");
    expect(prompt).toContain("reqwest");
    expect(prompt).toContain("serde");
  });

  it("should include extra instructions when provided", async () => {
    const { buildClientPrompt } = await import(
      "../../src/codegen/prompts.js"
    );
    const lang = getLanguage("python");
    const prompt = buildClientPrompt(
      lang,
      { summary: "API", schemas: "{}", tagChunks: [] },
      { tag: "t", operations: "[]", tokenEstimate: 0 },
      ["Use aiohttp instead of httpx"]
    );

    expect(prompt).toContain("Use aiohttp instead of httpx");
  });
});

describe("spec minification integration", () => {
  it("should minify petstore spec for LLM consumption", async () => {
    const api = await parseSpec(PETSTORE);
    const registry = OperationRegistry.fromApi(api);
    const { minifySpec } = await import(
      "../../src/codegen/spec-minifier.js"
    );
    const minified = minifySpec(api, registry);

    // All operations should be represented
    const allOps = minified.tagChunks.flatMap((c) =>
      JSON.parse(c.operations)
    );
    expect(allOps.length).toBe(registry.operations.length);
  });
});
