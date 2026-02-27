import { validate, dereference } from "@readme/openapi-parser";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import YAML from "yaml";
import type { OpenAPI, OpenAPIV3, OpenAPIV3_1 } from "openapi-types";

export type ParsedApi = {
  raw: OpenAPIV3.Document | OpenAPIV3_1.Document;
  info: { title: string; version: string; description?: string };
  servers: Array<{ url: string; description?: string }>;
  paths: Record<string, OpenAPIV3.PathItemObject>;
  securitySchemes: Record<string, OpenAPIV3.SecuritySchemeObject>;
};

/**
 * Load and parse an OpenAPI spec from a file path or URL.
 * Supports OpenAPI 2.0/3.0/3.1, JSON and YAML.
 */
export async function parseSpec(specPath: string): Promise<ParsedApi> {
  let content: string;
  let resolved: OpenAPI.Document;

  if (specPath.startsWith("http://") || specPath.startsWith("https://")) {
    // Fetch from URL
    const response = await fetch(specPath);
    if (!response.ok) {
      throw new Error(
        `Failed to fetch spec from ${specPath}: ${response.status} ${response.statusText}`
      );
    }
    content = await response.text();
  } else {
    // Read from file
    const absolutePath = resolve(specPath);
    content = await readFile(absolutePath, "utf-8");
  }

  // Parse YAML/JSON
  let rawParsed: unknown;
  try {
    rawParsed = YAML.parse(content);
  } catch {
    rawParsed = JSON.parse(content);
  }

  // Validate and dereference $refs
  await validate(rawParsed as OpenAPI.Document);
  resolved = (await dereference(rawParsed as OpenAPI.Document)) as OpenAPI.Document;

  // We only support OpenAPI 3.x (convert 2.0 note)
  if ("swagger" in resolved) {
    throw new Error(
      "OpenAPI 2.0 (Swagger) specs must be converted to OpenAPI 3.x first. " +
        "Use https://converter.swagger.io to convert."
    );
  }

  const doc = resolved as OpenAPIV3.Document | OpenAPIV3_1.Document;

  // Extract security schemes
  const securitySchemes: Record<string, OpenAPIV3.SecuritySchemeObject> = {};
  const components = doc.components;
  if (components?.securitySchemes) {
    for (const [name, scheme] of Object.entries(components.securitySchemes)) {
      if (scheme && !("$ref" in scheme)) {
        securitySchemes[name] = scheme;
      }
    }
  }

  return {
    raw: doc,
    info: {
      title: doc.info.title,
      version: doc.info.version,
      description: doc.info.description,
    },
    servers: (doc.servers ?? []).map((s) => ({
      url: s.url,
      description: s.description,
    })),
    paths: (doc.paths ?? {}) as Record<string, OpenAPIV3.PathItemObject>,
    securitySchemes,
  };
}
