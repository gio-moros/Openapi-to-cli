import { describe, it, expect, beforeAll } from "vitest";
import { getFramework } from "../../src/codegen/frameworks.js";
import {
  buildFormComponentPrompt,
  buildDisplayComponentPrompt,
  buildApiHookPrompt,
  buildCrudPagePrompt,
  buildUiTypesPrompt,
} from "../../src/codegen/ui-prompts.js";
import type { UiOperationContext } from "../../src/codegen/ui-spec-minifier.js";
import type { CrudGroup } from "../../src/codegen/crud-detector.js";
import type { Operation } from "../../src/core/registry.js";

function makeOperation(overrides: Partial<Operation> = {}): Operation {
  return {
    operationId: "createPet",
    method: "post",
    path: "/pets",
    summary: "Create a pet",
    description: "Creates a new pet",
    tag: "pets",
    parameters: [],
    responses: [],
    security: [],
    deprecated: false,
    ...overrides,
  };
}

function makeContext(overrides: Partial<UiOperationContext> = {}): UiOperationContext {
  return {
    operation: makeOperation(),
    requestSchema: JSON.stringify({
      type: "object",
      properties: {
        name: { type: "string", required: true },
        tag: { type: "string", required: false },
      },
    }),
    responseSchema: null,
    pathParams: [],
    queryParams: [],
    ...overrides,
  };
}

describe("buildFormComponentPrompt", () => {
  it("should include framework name and form library", () => {
    const fw = getFramework("react");
    const ctx = makeContext();
    const prompt = buildFormComponentPrompt(fw, ctx, "{}");

    expect(prompt).toContain("React");
    expect(prompt).toContain("react-hook-form");
    expect(prompt).toContain("functional");
    expect(prompt).toContain("PascalCase");
  });

  it("should include request schema", () => {
    const fw = getFramework("react");
    const ctx = makeContext();
    const prompt = buildFormComponentPrompt(fw, ctx, "{}");

    expect(prompt).toContain("name");
    expect(prompt).toContain("tag");
  });

  it("should include Vue-specific instructions for Vue", () => {
    const fw = getFramework("vue");
    const ctx = makeContext();
    const prompt = buildFormComponentPrompt(fw, ctx, "{}");

    expect(prompt).toContain("Vue 3");
    expect(prompt).toContain("script setup");
    expect(prompt).toContain("Composition API");
  });

  it("should include Svelte-specific instructions for Svelte", () => {
    const fw = getFramework("svelte");
    const ctx = makeContext();
    const prompt = buildFormComponentPrompt(fw, ctx, "{}");

    expect(prompt).toContain("Svelte 5");
    expect(prompt).toContain("runes");
  });

  it("should include extra instructions when provided", () => {
    const fw = getFramework("react");
    const ctx = makeContext();
    const prompt = buildFormComponentPrompt(fw, ctx, "{}", [
      "Use shadcn/ui components",
    ]);

    expect(prompt).toContain("Use shadcn/ui components");
  });
});

describe("buildDisplayComponentPrompt", () => {
  it("should generate list prompt with table instructions", () => {
    const fw = getFramework("react");
    const ctx = makeContext({
      responseSchema: JSON.stringify({ type: "array", items: { type: "object" } }),
    });
    const prompt = buildDisplayComponentPrompt(fw, ctx, "list", "{}");

    expect(prompt).toContain("data table");
    expect(prompt).toContain("pagination");
  });

  it("should generate detail prompt with card instructions", () => {
    const fw = getFramework("react");
    const ctx = makeContext({
      responseSchema: JSON.stringify({ type: "object" }),
    });
    const prompt = buildDisplayComponentPrompt(fw, ctx, "detail", "{}");

    expect(prompt).toContain("card");
    expect(prompt).toContain("detail");
  });
});

describe("buildApiHookPrompt", () => {
  it("should include all operations for the resource", () => {
    const fw = getFramework("react");
    const contexts = [
      makeContext({ operation: makeOperation({ operationId: "listPets", method: "get", path: "/pets" }) }),
      makeContext({ operation: makeOperation({ operationId: "createPet", method: "post", path: "/pets" }) }),
    ];
    const prompt = buildApiHookPrompt(fw, contexts, "Pet", "{}");

    expect(prompt).toContain("listPets");
    expect(prompt).toContain("createPet");
    expect(prompt).toContain("hooks");
    expect(prompt).toContain("use");
  });

  it("should use composables terminology for Vue", () => {
    const fw = getFramework("vue");
    const contexts = [makeContext()];
    const prompt = buildApiHookPrompt(fw, contexts, "Pet", "{}");

    expect(prompt).toContain("composable");
  });
});

describe("buildCrudPagePrompt", () => {
  it("should reference all CRUD operations", () => {
    const fw = getFramework("react");
    const listOp = makeOperation({ operationId: "listPets", method: "get", path: "/pets" });
    const createOp = makeOperation({ operationId: "createPet", method: "post", path: "/pets" });
    const deleteOp = makeOperation({ operationId: "deletePet", method: "delete", path: "/pets/{petId}" });

    const group: CrudGroup = {
      resource: "Pet",
      basePath: "/pets",
      list: listOp,
      create: createOp,
      delete: deleteOp,
      extras: [],
    };

    const prompt = buildCrudPagePrompt(fw, group, [], "{}");

    expect(prompt).toContain("Pet");
    expect(prompt).toContain("CRUD");
    expect(prompt).toContain("List:");
    expect(prompt).toContain("Create:");
    expect(prompt).toContain("Delete:");
    expect(prompt).toContain("delete confirmation");
  });
});

describe("buildUiTypesPrompt", () => {
  it("should include framework name and TypeScript requirements", () => {
    const fw = getFramework("react");
    const prompt = buildUiTypesPrompt(fw, '{ "Pet": { "id": "integer", "name": "string" } }');

    expect(prompt).toContain("React");
    expect(prompt).toContain("TypeScript");
    expect(prompt).toContain("Pet");
  });
});
