import { describe, it, expect } from "vitest";
import { parseSpec } from "../../src/core/parser.js";
import { resolve } from "node:path";

const PETSTORE = resolve(import.meta.dirname, "../fixtures/petstore.yaml");
const ALPACA = resolve(import.meta.dirname, "../fixtures/alpaca-broker.json");

describe("parseSpec", () => {
  it("should parse a YAML OpenAPI spec", async () => {
    const api = await parseSpec(PETSTORE);

    expect(api.info.title).toBe("Swagger Petstore");
    expect(api.info.version).toBe("1.0.0");
    expect(api.servers).toHaveLength(1);
    expect(api.servers[0]?.url).toBe("https://petstore.swagger.io/v2");
  });

  it("should extract paths from petstore spec", async () => {
    const api = await parseSpec(PETSTORE);
    const paths = Object.keys(api.paths);

    expect(paths).toContain("/pets");
    expect(paths).toContain("/pets/{petId}");
    expect(paths).toContain("/stores");
  });

  it("should extract security schemes", async () => {
    const api = await parseSpec(PETSTORE);

    expect(api.securitySchemes).toHaveProperty("api_key");
    expect(api.securitySchemes).toHaveProperty("bearer");
    expect(api.securitySchemes["api_key"]?.type).toBe("apiKey");
    expect(api.securitySchemes["bearer"]?.type).toBe("http");
  });

  it("should parse Alpaca broker JSON spec", async () => {
    const api = await parseSpec(ALPACA);

    expect(api.info.title).toBeTruthy();
    expect(Object.keys(api.paths).length).toBeGreaterThan(0);
    expect(api.servers.length).toBeGreaterThan(0);
  });

  it("should throw on non-existent file", async () => {
    await expect(parseSpec("/does/not/exist.yaml")).rejects.toThrow();
  });
});
