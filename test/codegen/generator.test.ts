import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { parseSpec } from "../../src/core/parser.js";
import { OperationRegistry } from "../../src/core/registry.js";
import { generateClient } from "../../src/codegen/generator.js";
import { resolve } from "node:path";
import { readFile, rm, stat } from "node:fs/promises";

const PETSTORE = resolve(import.meta.dirname, "../fixtures/petstore.yaml");
const OUTPUT_DIR = resolve(import.meta.dirname, "../fixtures/.test-output");

describe("generateClient", () => {
  let api: Awaited<ReturnType<typeof parseSpec>>;
  let registry: OperationRegistry;

  beforeAll(async () => {
    api = await parseSpec(PETSTORE);
    registry = OperationRegistry.fromApi(api);
  });

  afterAll(async () => {
    // Clean up generated files
    await rm(OUTPUT_DIR, { recursive: true, force: true });
  });

  it("should generate TypeScript client files", async () => {
    await generateClient(api, registry, OUTPUT_DIR, "typescript");

    // Check files exist
    const files = ["types.ts", "client.ts", "index.ts", "package.json"];
    for (const file of files) {
      const filePath = resolve(OUTPUT_DIR, file);
      const exists = await stat(filePath)
        .then(() => true)
        .catch(() => false);
      expect(exists, `${file} should exist`).toBe(true);
    }
  });

  it("should generate valid TypeScript types", async () => {
    await generateClient(api, registry, OUTPUT_DIR, "typescript");
    const types = await readFile(resolve(OUTPUT_DIR, "types.ts"), "utf-8");

    expect(types).toContain("export interface Pet");
    expect(types).toContain("id");
    expect(types).toContain("name");
    expect(types).toContain("number"); // id type
    expect(types).toContain("string"); // name type
  });

  it("should generate a client class with methods", async () => {
    await generateClient(api, registry, OUTPUT_DIR, "typescript");
    const client = await readFile(resolve(OUTPUT_DIR, "client.ts"), "utf-8");

    expect(client).toContain("export class ApiClient");
    expect(client).toContain("listPets");
    expect(client).toContain("createPets");
    expect(client).toContain("showPetById");
    expect(client).toContain("deletePet");
    expect(client).toContain("listStores");
    expect(client).toContain("GET");
    expect(client).toContain("POST");
    expect(client).toContain("DELETE");
  });

  it("should generate correct package.json", async () => {
    await generateClient(api, registry, OUTPUT_DIR, "typescript");
    const pkg = JSON.parse(
      await readFile(resolve(OUTPUT_DIR, "package.json"), "utf-8")
    );

    expect(pkg.name).toBe("swagger-petstore-client");
    expect(pkg.version).toBe("1.0.0");
    expect(pkg.type).toBe("module");
  });

  it("should throw when no LLM provider for non-typescript languages", async () => {
    await expect(
      generateClient(api, registry, OUTPUT_DIR, "python")
    ).rejects.toThrow("No LLM provider available");
  });

  it("should throw on truly unknown language", async () => {
    await expect(
      generateClient(api, registry, OUTPUT_DIR, "brainfuck")
    ).rejects.toThrow("Unknown language");
  });
});
