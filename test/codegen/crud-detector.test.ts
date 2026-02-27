import { describe, it, expect, beforeAll } from "vitest";
import { parseSpec } from "../../src/core/parser.js";
import { OperationRegistry } from "../../src/core/registry.js";
import {
  detectCrudGroups,
  deriveResourceName,
} from "../../src/codegen/crud-detector.js";
import { resolve } from "node:path";

const PETSTORE = resolve(import.meta.dirname, "../fixtures/petstore.yaml");
const ALPACA = resolve(import.meta.dirname, "../fixtures/alpaca-broker.json");

describe("deriveResourceName", () => {
  it("should derive PascalCase singular from path", () => {
    expect(deriveResourceName("/pets")).toBe("Pet");
    expect(deriveResourceName("/stores")).toBe("Store");
  });

  it("should handle hyphenated paths", () => {
    expect(deriveResourceName("/user-accounts")).toBe("UserAccount");
    expect(deriveResourceName("/order-items")).toBe("OrderItem");
  });

  it("should handle nested paths", () => {
    expect(deriveResourceName("/api/v1/pets")).toBe("Pet");
    expect(deriveResourceName("/admin/users")).toBe("User");
  });

  it("should handle single-segment paths", () => {
    expect(deriveResourceName("/pets")).toBe("Pet");
  });

  it("should not over-singularize short words", () => {
    expect(deriveResourceName("/bus")).toBe("Bus");
    expect(deriveResourceName("/gas")).toBe("Gas");
  });
});

describe("detectCrudGroups - petstore", () => {
  let groups: ReturnType<typeof detectCrudGroups>;

  beforeAll(async () => {
    const api = await parseSpec(PETSTORE);
    const registry = OperationRegistry.fromApi(api);
    groups = detectCrudGroups(registry);
  });

  it("should detect a Pet CRUD group", () => {
    const petGroup = groups.find((g) => g.resource === "Pet");
    expect(petGroup).toBeDefined();
  });

  it("should identify Pet list operation", () => {
    const petGroup = groups.find((g) => g.resource === "Pet")!;
    expect(petGroup.list).toBeDefined();
    expect(petGroup.list!.operationId).toBe("listPets");
    expect(petGroup.list!.method).toBe("get");
  });

  it("should identify Pet create operation", () => {
    const petGroup = groups.find((g) => g.resource === "Pet")!;
    expect(petGroup.create).toBeDefined();
    expect(petGroup.create!.operationId).toBe("createPets");
  });

  it("should identify Pet read operation", () => {
    const petGroup = groups.find((g) => g.resource === "Pet")!;
    expect(petGroup.read).toBeDefined();
    expect(petGroup.read!.operationId).toBe("showPetById");
  });

  it("should identify Pet delete operation", () => {
    const petGroup = groups.find((g) => g.resource === "Pet")!;
    expect(petGroup.delete).toBeDefined();
    expect(petGroup.delete!.operationId).toBe("deletePet");
  });

  it("should not have a Pet update operation (petstore doesn't define one)", () => {
    const petGroup = groups.find((g) => g.resource === "Pet")!;
    expect(petGroup.update).toBeUndefined();
  });

  it("should set correct basePath", () => {
    const petGroup = groups.find((g) => g.resource === "Pet")!;
    expect(petGroup.basePath).toBe("/pets");
  });

  it("should not include stores as CRUD (only 1 operation: list)", () => {
    const storeGroup = groups.find((g) => g.resource === "Store");
    // Stores only has a GET /stores (list), which is only 1 CRUD op — not enough
    expect(storeGroup).toBeUndefined();
  });
});

describe("detectCrudGroups - alpaca (large spec)", () => {
  let groups: ReturnType<typeof detectCrudGroups>;

  beforeAll(async () => {
    const api = await parseSpec(ALPACA);
    const registry = OperationRegistry.fromApi(api);
    groups = detectCrudGroups(registry);
  });

  it("should detect multiple CRUD groups in a large spec", () => {
    expect(groups.length).toBeGreaterThan(0);
  });

  it("should have resource names for all groups", () => {
    for (const group of groups) {
      expect(group.resource).toBeTruthy();
      expect(group.basePath).toBeTruthy();
    }
  });

  it("each CRUD group should have at least 2 operations", () => {
    for (const group of groups) {
      const ops = [group.list, group.create, group.read, group.update, group.delete].filter(Boolean);
      expect(ops.length).toBeGreaterThanOrEqual(2);
    }
  });
});
