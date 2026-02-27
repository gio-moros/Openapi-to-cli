import type { ParsedApi } from "../core/parser.js";
import type { OperationRegistry } from "../core/registry.js";
import type { OpenAPIV3 } from "openapi-types";

export interface MinifiedSpec {
  summary: string;
  schemas: string;
  tagChunks: TagChunk[];
}

export interface TagChunk {
  tag: string;
  operations: string;
  tokenEstimate: number;
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function minifySpec(
  api: ParsedApi,
  registry: OperationRegistry
): MinifiedSpec {
  const summary = buildSummary(api);
  const schemas = minifySchemas(api);
  const tagChunks = buildTagChunks(registry);

  return { summary, schemas, tagChunks };
}

function buildSummary(api: ParsedApi): string {
  const parts: string[] = [
    `API: ${api.info.title} v${api.info.version}`,
  ];

  if (api.info.description) {
    parts.push(`Description: ${truncate(api.info.description, 200)}`);
  }

  if (api.servers.length > 0) {
    parts.push(`Base URL: ${api.servers[0]!.url}`);
  }

  const schemes = Object.entries(api.securitySchemes);
  if (schemes.length > 0) {
    const authTypes = schemes.map(([name, s]) => `${name}(${s.type})`);
    parts.push(`Auth: ${authTypes.join(", ")}`);
  }

  return parts.join("\n");
}

function minifySchemas(api: ParsedApi): string {
  const schemas = api.raw.components?.schemas;
  if (!schemas) return "No schemas defined.";

  const compact: Record<string, unknown> = {};

  for (const [name, schemaRaw] of Object.entries(schemas)) {
    if (!schemaRaw || "$ref" in schemaRaw) continue;
    const schema = schemaRaw as OpenAPIV3.SchemaObject;
    compact[name] = compactSchema(schema);
  }

  return JSON.stringify(compact, null, 2);
}

function compactSchema(schema: OpenAPIV3.SchemaObject): unknown {
  if (schema.type === "object" && schema.properties) {
    const props: Record<string, string> = {};
    const required = new Set(schema.required ?? []);

    for (const [name, propRaw] of Object.entries(schema.properties)) {
      const prop = propRaw as OpenAPIV3.SchemaObject;
      const type = compactType(prop);
      const req = required.has(name) ? "" : "?";
      props[`${name}${req}`] = type;
    }
    return props;
  }

  if (schema.enum) {
    return `enum(${schema.enum.join("|")})`;
  }

  return compactType(schema);
}

function compactType(schema: OpenAPIV3.SchemaObject): string {
  if (schema.enum) {
    return `enum(${schema.enum.join("|")})`;
  }

  switch (schema.type) {
    case "array":
      if (schema.items) {
        const itemType = compactType(schema.items as OpenAPIV3.SchemaObject);
        return `${itemType}[]`;
      }
      return "any[]";
    case "object":
      if (schema.properties) {
        const fields = Object.entries(schema.properties)
          .slice(0, 5)
          .map(([k, v]) => `${k}:${compactType(v as OpenAPIV3.SchemaObject)}`)
          .join(",");
        const more = Object.keys(schema.properties).length > 5 ? ",..." : "";
        return `{${fields}${more}}`;
      }
      return "object";
    default:
      return String(schema.type ?? "any");
  }
}

function buildTagChunks(registry: OperationRegistry): TagChunk[] {
  const grouped = registry.groupByTag();
  const chunks: TagChunk[] = [];

  for (const [tag, ops] of Object.entries(grouped)) {
    const compactOps = ops.map((op) => ({
      id: op.operationId,
      method: op.method.toUpperCase(),
      path: op.path,
      summary: op.summary ? truncate(op.summary, 100) : undefined,
      params: op.parameters.map((p) => ({
        name: p.name,
        in: p.in,
        type: p.schema?.type ?? "string",
        required: p.required,
      })),
      body: op.requestBody
        ? {
            type: op.requestBody.contentType,
            required: op.requestBody.required,
          }
        : undefined,
      responses: op.responses
        ? Object.keys(op.responses).map((code) => code)
        : undefined,
    }));

    const json = JSON.stringify(compactOps, null, 2);
    chunks.push({
      tag,
      operations: json,
      tokenEstimate: estimateTokens(json),
    });
  }

  return chunks;
}

function truncate(s: string, maxLen: number): string {
  if (s.length <= maxLen) return s;
  return s.slice(0, maxLen - 3) + "...";
}
