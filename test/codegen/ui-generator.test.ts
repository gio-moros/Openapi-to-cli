import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { parseSpec } from "../../src/core/parser.js";
import { OperationRegistry } from "../../src/core/registry.js";
import { generateUi } from "../../src/codegen/ui-generator.js";
import { detectCrudGroups } from "../../src/codegen/crud-detector.js";
import { minifySpecForUi } from "../../src/codegen/ui-spec-minifier.js";
import { resolve } from "node:path";
import { rm } from "node:fs/promises";

const PETSTORE = resolve(import.meta.dirname, "../fixtures/petstore.yaml");
const OUTPUT_DIR = resolve(import.meta.dirname, "../fixtures/.test-ui-output");

describe("generateUi", () => {
  let api: Awaited<ReturnType<typeof parseSpec>>;
  let registry: OperationRegistry;

  beforeAll(async () => {
    api = await parseSpec(PETSTORE);
    registry = OperationRegistry.fromApi(api);
  });

  afterAll(async () => {
    await rm(OUTPUT_DIR, { recursive: true, force: true });
  });

  it("should throw when no LLM provider is available", async () => {
    await expect(
      generateUi(api, registry, OUTPUT_DIR, { framework: "react" })
    ).rejects.toThrow("No LLM provider available");
  });

  it("should throw on unknown framework", async () => {
    await expect(
      generateUi(api, registry, OUTPUT_DIR, { framework: "angular" })
    ).rejects.toThrow("Unknown framework");
  });
});

describe("CRUD + minification pipeline", () => {
  let api: Awaited<ReturnType<typeof parseSpec>>;
  let registry: OperationRegistry;

  beforeAll(async () => {
    api = await parseSpec(PETSTORE);
    registry = OperationRegistry.fromApi(api);
  });

  it("should detect CRUD groups and create UI minified spec", () => {
    const groups = detectCrudGroups(registry);
    const minified = minifySpecForUi(api, groups, registry.operations);

    // Should have at least the Pet CRUD group
    expect(minified.crudGroups.length).toBeGreaterThan(0);
    expect(minified.crudGroups.find((g) => g.resource === "Pet")).toBeDefined();

    // Should have operation contexts for all operations
    expect(minified.operationContexts.length).toBe(registry.operations.length);

    // Should have summary info
    expect(minified.summary).toContain("Swagger Petstore");

    // Should have schemas
    expect(minified.schemas).toContain("Pet");
  });

  it("should include request schemas for POST operations", () => {
    const groups = detectCrudGroups(registry);
    const minified = minifySpecForUi(api, groups, registry.operations);

    const createPetCtx = minified.operationContexts.find(
      (ctx) => ctx.operation.operationId === "createPets"
    );
    expect(createPetCtx).toBeDefined();
    expect(createPetCtx!.requestSchema).toBeTruthy();
    expect(createPetCtx!.requestSchema).toContain("name");
  });

  it("should include response schemas for GET operations", () => {
    const groups = detectCrudGroups(registry);
    const minified = minifySpecForUi(api, groups, registry.operations);

    const listPetsCtx = minified.operationContexts.find(
      (ctx) => ctx.operation.operationId === "listPets"
    );
    expect(listPetsCtx).toBeDefined();
    expect(listPetsCtx!.responseSchema).toBeTruthy();
  });

  it("should include path params for operations with path parameters", () => {
    const groups = detectCrudGroups(registry);
    const minified = minifySpecForUi(api, groups, registry.operations);

    const showPetCtx = minified.operationContexts.find(
      (ctx) => ctx.operation.operationId === "showPetById"
    );
    expect(showPetCtx).toBeDefined();
    expect(showPetCtx!.pathParams.length).toBeGreaterThan(0);
    expect(showPetCtx!.pathParams[0]!.name).toBe("petId");
  });
});
