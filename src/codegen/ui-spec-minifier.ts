import type { ParsedApi } from "../core/parser.js";
import type { Operation, OperationRegistry } from "../core/registry.js";
import type { OpenAPIV3 } from "openapi-types";
import type { CrudGroup } from "./crud-detector.js";
import { estimateTokens } from "./spec-minifier.js";

export interface UiOperationContext {
  operation: Operation;
  requestSchema: string | null;
  responseSchema: string | null;
  pathParams: Array<{ name: string; type: string; required: boolean }>;
  queryParams: Array<{ name: string; type: string; required: boolean; description?: string }>;
}

export interface UiMinifiedSpec {
  summary: string;
  schemas: string;
  crudGroups: CrudGroup[];
  operationContexts: UiOperationContext[];
}

export function minifySpecForUi(
  api: ParsedApi,
  crudGroups: CrudGroup[],
  operations: Operation[]
): UiMinifiedSpec {
  const summary = buildSummary(api);
  const schemas = minifySchemas(api);
  const operationContexts = operations.map((op) => buildOperationContext(op));

  return { summary, schemas, crudGroups, operationContexts };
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

  const result: Record<string, unknown> = {};

  for (const [name, schemaRaw] of Object.entries(schemas)) {
    if (!schemaRaw || "$ref" in schemaRaw) continue;
    const schema = schemaRaw as OpenAPIV3.SchemaObject;

    // For UI generation, keep full schema detail (needed for form generation)
    if (schema.type === "object" && schema.properties) {
      const props: Record<string, unknown> = {};
      const required = new Set(schema.required ?? []);

      for (const [propName, propRaw] of Object.entries(schema.properties)) {
        const prop = propRaw as OpenAPIV3.SchemaObject;
        props[propName] = {
          type: prop.type ?? "string",
          required: required.has(propName),
          ...(prop.description ? { description: prop.description } : {}),
          ...(prop.enum ? { enum: prop.enum } : {}),
          ...(prop.minimum !== undefined ? { minimum: prop.minimum } : {}),
          ...(prop.maximum !== undefined ? { maximum: prop.maximum } : {}),
          ...(prop.minLength !== undefined ? { minLength: prop.minLength } : {}),
          ...(prop.maxLength !== undefined ? { maxLength: prop.maxLength } : {}),
          ...(prop.pattern ? { pattern: prop.pattern } : {}),
          ...(prop.format ? { format: prop.format } : {}),
          ...(prop.default !== undefined ? { default: prop.default } : {}),
          ...("items" in prop && prop.items ? { items: compactType(prop.items as OpenAPIV3.SchemaObject) } : {}),
        };
      }
      result[name] = props;
    } else if (schema.enum) {
      result[name] = { type: "enum", values: schema.enum };
    } else {
      result[name] = { type: schema.type ?? "unknown" };
    }
  }

  // If schema text is too large, compress it
  const full = JSON.stringify(result, null, 2);
  if (estimateTokens(full) > 8000) {
    return JSON.stringify(result);
  }
  return full;
}

function buildOperationContext(op: Operation): UiOperationContext {
  return {
    operation: op,
    requestSchema: op.requestBody?.schema
      ? JSON.stringify(expandSchema(op.requestBody.schema), null, 2)
      : null,
    responseSchema: getResponseSchema(op),
    pathParams: op.parameters
      .filter((p) => p.in === "path")
      .map((p) => ({
        name: p.name,
        type: p.schema?.type ?? "string",
        required: p.required,
      })),
    queryParams: op.parameters
      .filter((p) => p.in === "query")
      .map((p) => ({
        name: p.name,
        type: p.schema?.type ?? "string",
        required: p.required,
        description: p.description,
      })),
  };
}

function getResponseSchema(op: Operation): string | null {
  // Find the primary success response (200 or 201)
  const successResponse =
    op.responses.find((r) => r.statusCode === "200") ??
    op.responses.find((r) => r.statusCode === "201") ??
    op.responses.find((r) => r.statusCode.startsWith("2"));

  if (!successResponse?.schema) return null;

  return JSON.stringify(expandSchema(successResponse.schema), null, 2);
}

function expandSchema(schema: OpenAPIV3.SchemaObject): unknown {
  if (schema.type === "object" && schema.properties) {
    const props: Record<string, unknown> = {};
    const required = new Set(schema.required ?? []);

    for (const [name, propRaw] of Object.entries(schema.properties)) {
      const prop = propRaw as OpenAPIV3.SchemaObject;
      props[name] = {
        type: prop.type ?? "string",
        required: required.has(name),
        ...(prop.description ? { description: prop.description } : {}),
        ...(prop.enum ? { enum: prop.enum } : {}),
        ...(prop.format ? { format: prop.format } : {}),
        ...(prop.minimum !== undefined ? { min: prop.minimum } : {}),
        ...(prop.maximum !== undefined ? { max: prop.maximum } : {}),
        ...(prop.minLength !== undefined ? { minLength: prop.minLength } : {}),
        ...(prop.maxLength !== undefined ? { maxLength: prop.maxLength } : {}),
        ...(prop.pattern ? { pattern: prop.pattern } : {}),
      };
    }
    return { type: "object", properties: props };
  }

  if (schema.type === "array" && schema.items) {
    return {
      type: "array",
      items: expandSchema(schema.items as OpenAPIV3.SchemaObject),
    };
  }

  return { type: schema.type ?? "unknown" };
}

function compactType(schema: OpenAPIV3.SchemaObject): string {
  if (schema.enum) return `enum(${schema.enum.join("|")})`;
  if (schema.type === "array" && schema.items) {
    return `${compactType(schema.items as OpenAPIV3.SchemaObject)}[]`;
  }
  return String(schema.type ?? "any");
}

function truncate(s: string, maxLen: number): string {
  if (s.length <= maxLen) return s;
  return s.slice(0, maxLen - 3) + "...";
}
