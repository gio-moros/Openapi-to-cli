import { describe, it, expect } from "vitest";
import {
  getFramework,
  listFrameworks,
  FRAMEWORKS,
} from "../../src/codegen/frameworks.js";

describe("frameworks", () => {
  it("should have at least 3 frameworks defined", () => {
    expect(listFrameworks().length).toBeGreaterThanOrEqual(3);
  });

  it("should include react, vue, and svelte", () => {
    const fws = listFrameworks();
    expect(fws).toContain("react");
    expect(fws).toContain("vue");
    expect(fws).toContain("svelte");
  });

  it("should resolve React framework with correct properties", () => {
    const react = getFramework("react");
    expect(react.name).toBe("React");
    expect(react.fileExtension).toBe(".tsx");
    expect(react.componentPattern).toBe("functional");
    expect(react.stateManagement).toBe("hooks");
    expect(react.formLibrary).toBe("react-hook-form");
    expect(react.supportsTypeScript).toBe(true);
  });

  it("should resolve Vue framework with correct properties", () => {
    const vue = getFramework("vue");
    expect(vue.name).toBe("Vue 3");
    expect(vue.fileExtension).toBe(".vue");
    expect(vue.componentPattern).toBe("sfc");
    expect(vue.stateManagement).toBe("composition-api");
    expect(vue.formLibrary).toBe("vee-validate");
  });

  it("should resolve Svelte framework with correct properties", () => {
    const svelte = getFramework("svelte");
    expect(svelte.name).toBe("Svelte 5");
    expect(svelte.fileExtension).toBe(".svelte");
    expect(svelte.componentPattern).toBe("runes");
    expect(svelte.stateManagement).toBe("runes");
  });

  it("should be case-insensitive", () => {
    expect(getFramework("React").id).toBe("react");
    expect(getFramework("VUE").id).toBe("vue");
    expect(getFramework("Svelte").id).toBe("svelte");
  });

  it("should throw on unknown framework", () => {
    expect(() => getFramework("angular")).toThrow("Unknown framework");
    expect(() => getFramework("jquery")).toThrow("Unknown framework");
  });

  it("should list available frameworks in error message", () => {
    try {
      getFramework("unknown");
    } catch (e) {
      expect((e as Error).message).toContain("react");
      expect((e as Error).message).toContain("vue");
      expect((e as Error).message).toContain("svelte");
    }
  });

  it("should have all frameworks with packageFiles", () => {
    for (const fw of Object.values(FRAMEWORKS)) {
      expect(fw.packageFiles.length).toBeGreaterThan(0);
    }
  });
});
