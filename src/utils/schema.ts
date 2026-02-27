import type { OpenAPIV3 } from "openapi-types";

export function flattenSchema(
  schema: OpenAPIV3.SchemaObject
): Record<string, { type: string; required: boolean; description?: string }> {
  const result: Record<
    string,
    { type: string; required: boolean; description?: string }
  > = {};

  if (schema.type === "object" && schema.properties) {
    const required = new Set(schema.required ?? []);
    for (const [name, propRaw] of Object.entries(schema.properties)) {
      const prop = propRaw as OpenAPIV3.SchemaObject;
      result[name] = {
        type: String(prop.type ?? "any"),
        required: required.has(name),
        description: prop.description,
      };
    }
  }

  return result;
}

export function schemaExample(schema: OpenAPIV3.SchemaObject): unknown {
  if (schema.example !== undefined) return schema.example;

  switch (schema.type) {
    case "string":
      return schema.enum?.[0] ?? "string";
    case "integer":
    case "number":
      return 0;
    case "boolean":
      return true;
    case "array":
      if (schema.items) {
        return [schemaExample(schema.items as OpenAPIV3.SchemaObject)];
      }
      return [];
    case "object":
      if (schema.properties) {
        const obj: Record<string, unknown> = {};
        for (const [name, propRaw] of Object.entries(schema.properties)) {
          obj[name] = schemaExample(propRaw as OpenAPIV3.SchemaObject);
        }
        return obj;
      }
      return {};
    default:
      return null;
  }
}
