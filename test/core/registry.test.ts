import { describe, it, expect, beforeAll } from "vitest";
import { parseSpec } from "../../src/core/parser.js";
import { OperationRegistry } from "../../src/core/registry.js";
import { resolve } from "node:path";

const PETSTORE = resolve(import.meta.dirname, "../fixtures/petstore.yaml");
const ALPACA = resolve(import.meta.dirname, "../fixtures/alpaca-broker.json");

describe("OperationRegistry", () => {
  let registry: OperationRegistry;

  beforeAll(async () => {
    const api = await parseSpec(PETSTORE);
    registry = OperationRegistry.fromApi(api);
  });

  it("should extract all operations from petstore", () => {
    expect(registry.operations.length).toBe(5); // GET, POST /pets + GET, DELETE /pets/{petId} + GET /stores
  });

  it("should find operations by ID", () => {
    const op = registry.findById("listPets");
    expect(op).toBeDefined();
    expect(op?.method).toBe("get");
    expect(op?.path).toBe("/pets");
    expect(op?.summary).toBe("List all pets");
  });

  it("should find operations by path", () => {
    const op = registry.findByPath("GET", "/pets");
    expect(op).toBeDefined();
    expect(op?.operationId).toBe("listPets");
  });

  it("should extract parameters correctly", () => {
    const op = registry.findById("showPetById");
    expect(op).toBeDefined();
    expect(op?.parameters).toHaveLength(1);
    expect(op?.parameters[0]?.name).toBe("petId");
    expect(op?.parameters[0]?.in).toBe("path");
    expect(op?.parameters[0]?.required).toBe(true);
  });

  it("should extract request body", () => {
    const op = registry.findById("createPets");
    expect(op).toBeDefined();
    expect(op?.requestBody).toBeDefined();
    expect(op?.requestBody?.required).toBe(true);
    expect(op?.requestBody?.contentType).toBe("application/json");
  });

  it("should extract responses", () => {
    const op = registry.findById("listPets");
    expect(op).toBeDefined();
    expect(op?.responses.length).toBeGreaterThan(0);
    expect(op?.responses.some((r) => r.statusCode === "200")).toBe(true);
  });

  it("should group by tag", () => {
    const groups = registry.groupByTag();
    expect(groups).toHaveProperty("pets");
    expect(groups).toHaveProperty("stores");
    expect(groups["pets"]?.length).toBe(4);
    expect(groups["stores"]?.length).toBe(1);
  });

  it("should return all tags", () => {
    const tags = registry.tags();
    expect(tags).toContain("pets");
    expect(tags).toContain("stores");
  });

  it("should return all operation IDs for completion", () => {
    const ids = registry.operationIds();
    expect(ids).toContain("listPets");
    expect(ids).toContain("createPets");
    expect(ids).toContain("showPetById");
    expect(ids).toContain("deletePet");
    expect(ids).toContain("listStores");
  });

  it("should fuzzy search operations", () => {
    const results = registry.search("pet");
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r) => r.operationId === "listPets")).toBe(true);
  });

  it("should search by path", () => {
    const results = registry.search("/stores");
    expect(results).toHaveLength(1);
    expect(results[0]?.operationId).toBe("listStores");
  });
});

describe("OperationRegistry with Alpaca broker spec", () => {
  let registry: OperationRegistry;

  beforeAll(async () => {
    const api = await parseSpec(ALPACA);
    registry = OperationRegistry.fromApi(api);
  });

  it("should parse a large real-world spec", () => {
    expect(registry.operations.length).toBeGreaterThan(10);
  });

  it("should have meaningful operation IDs", () => {
    const ids = registry.operationIds();
    expect(ids.length).toBeGreaterThan(10);
    // All IDs should be non-empty strings
    for (const id of ids) {
      expect(id.length).toBeGreaterThan(0);
    }
  });

  it("should group by tags", () => {
    const tags = registry.tags();
    expect(tags.length).toBeGreaterThan(0);
  });
});
