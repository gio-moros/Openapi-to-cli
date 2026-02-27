import { describe, it, expect, beforeAll } from "vitest";
import { parseSpec } from "../../src/core/parser.js";
import { OperationRegistry } from "../../src/core/registry.js";
import {
  minifySpec,
  estimateTokens,
} from "../../src/codegen/spec-minifier.js";
import { resolve } from "node:path";

const PETSTORE = resolve(import.meta.dirname, "../fixtures/petstore.yaml");
const ALPACA = resolve(import.meta.dirname, "../fixtures/alpaca-broker.json");

describe("estimateTokens", () => {
  it("should estimate tokens from text length", () => {
    expect(estimateTokens("hello world")).toBe(3); // 11 chars / 4
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("a".repeat(100))).toBe(25);
  });
});

describe("minifySpec - petstore", () => {
  let minified: ReturnType<typeof minifySpec>;

  beforeAll(async () => {
    const api = await parseSpec(PETSTORE);
    const registry = OperationRegistry.fromApi(api);
    minified = minifySpec(api, registry);
  });

  it("should produce a summary with API info", () => {
    expect(minified.summary).toContain("Swagger Petstore");
    expect(minified.summary).toContain("1.0.0");
  });

  it("should produce schemas", () => {
    expect(minified.schemas).toContain("Pet");
    expect(minified.schemas.length).toBeGreaterThan(0);
  });

  it("should produce tag chunks", () => {
    expect(minified.tagChunks.length).toBeGreaterThan(0);
    const tags = minified.tagChunks.map((c) => c.tag);
    expect(tags).toContain("pets");
  });

  it("should have token estimates for chunks", () => {
    for (const chunk of minified.tagChunks) {
      expect(chunk.tokenEstimate).toBeGreaterThan(0);
    }
  });

  it("should include operation details in chunks", () => {
    const petsChunk = minified.tagChunks.find((c) => c.tag === "pets");
    expect(petsChunk).toBeDefined();
    expect(petsChunk!.operations).toContain("listPets");
    expect(petsChunk!.operations).toContain("GET");
  });
});

describe("minifySpec - alpaca (large spec)", () => {
  let minified: ReturnType<typeof minifySpec>;

  beforeAll(async () => {
    const api = await parseSpec(ALPACA);
    const registry = OperationRegistry.fromApi(api);
    minified = minifySpec(api, registry);
  });

  it("should have multiple tag chunks", () => {
    expect(minified.tagChunks.length).toBeGreaterThan(5);
  });

  it("should produce significantly smaller output than raw spec", () => {
    const totalMinifiedSize =
      minified.summary.length +
      minified.schemas.length +
      minified.tagChunks.reduce((sum, c) => sum + c.operations.length, 0);

    // Should be significantly smaller than the original 473KB
    expect(totalMinifiedSize).toBeLessThan(473000);
  });

  it("should have reasonable token estimates", () => {
    const totalTokens = minified.tagChunks.reduce(
      (sum, c) => sum + c.tokenEstimate,
      0
    );
    // Should be less than 500K tokens for the operations part
    expect(totalTokens).toBeLessThan(500000);
    expect(totalTokens).toBeGreaterThan(100);
  });
});
