import type { OpenAPIV3 } from "openapi-types";
import type { ParsedApi } from "./parser.js";

export interface Parameter {
  name: string;
  in: "path" | "query" | "header" | "cookie";
  required: boolean;
  description?: string;
  schema?: OpenAPIV3.SchemaObject;
  example?: unknown;
}

export interface RequestBody {
  required: boolean;
  description?: string;
  contentType: string;
  schema?: OpenAPIV3.SchemaObject;
}

export interface ResponseInfo {
  statusCode: string;
  description: string;
  schema?: OpenAPIV3.SchemaObject;
}

export interface Operation {
  operationId: string;
  method: string;
  path: string;
  summary: string;
  description: string;
  tag: string;
  parameters: Parameter[];
  requestBody?: RequestBody;
  responses: ResponseInfo[];
  security: OpenAPIV3.SecurityRequirementObject[];
  deprecated: boolean;
}

const HTTP_METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "head",
  "options",
  "trace",
] as const;

export class OperationRegistry {
  readonly operations: Operation[];
  private byId: Map<string, Operation>;
  private byPath: Map<string, Operation[]>;

  constructor(operations: Operation[]) {
    this.operations = operations;
    this.byId = new Map();
    this.byPath = new Map();

    for (const op of operations) {
      this.byId.set(op.operationId, op);
      const key = `${op.method.toUpperCase()} ${op.path}`;
      const existing = this.byPath.get(key) ?? [];
      existing.push(op);
      this.byPath.set(key, existing);
    }
  }

  static fromApi(api: ParsedApi): OperationRegistry {
    const operations: Operation[] = [];

    for (const [path, pathItem] of Object.entries(api.paths)) {
      if (!pathItem) continue;

      // Collect path-level parameters
      const pathParams = extractParameters(
        (pathItem.parameters as OpenAPIV3.ParameterObject[] | undefined) ?? []
      );

      for (const method of HTTP_METHODS) {
        const operation = pathItem[method];
        if (!operation) continue;

        const op = operation as OpenAPIV3.OperationObject;

        // Merge path-level params with operation-level params
        const opParams = extractParameters(
          (op.parameters as OpenAPIV3.ParameterObject[] | undefined) ?? []
        );
        const mergedParams = mergeParameters(pathParams, opParams);

        // Generate operation ID if missing
        const operationId =
          op.operationId ?? generateOperationId(method, path);

        // Extract request body
        let requestBody: RequestBody | undefined;
        if (op.requestBody && !("$ref" in op.requestBody)) {
          const body = op.requestBody;
          const contentType = Object.keys(body.content ?? {})[0] ?? "application/json";
          const mediaType = body.content?.[contentType];
          requestBody = {
            required: body.required ?? false,
            description: body.description,
            contentType,
            schema: mediaType?.schema as OpenAPIV3.SchemaObject | undefined,
          };
        }

        // Extract responses
        const responses: ResponseInfo[] = [];
        for (const [statusCode, resp] of Object.entries(op.responses ?? {})) {
          if ("$ref" in resp) continue;
          const response = resp as OpenAPIV3.ResponseObject;
          const contentType = Object.keys(response.content ?? {})[0];
          const schema = contentType
            ? (response.content?.[contentType]?.schema as OpenAPIV3.SchemaObject | undefined)
            : undefined;
          responses.push({
            statusCode,
            description: response.description,
            schema,
          });
        }

        operations.push({
          operationId,
          method,
          path,
          summary: op.summary ?? "",
          description: op.description ?? "",
          tag: op.tags?.[0] ?? "default",
          parameters: mergedParams,
          requestBody,
          responses,
          security: op.security ?? [],
          deprecated: op.deprecated ?? false,
        });
      }
    }

    return new OperationRegistry(operations);
  }

  /** Find an operation by its ID */
  findById(operationId: string): Operation | undefined {
    return this.byId.get(operationId);
  }

  /** Find operations by method and path */
  findByPath(method: string, path: string): Operation | undefined {
    const key = `${method.toUpperCase()} ${path}`;
    return this.byPath.get(key)?.[0];
  }

  /** Fuzzy search operations by query string */
  search(query: string): Operation[] {
    const q = query.toLowerCase();
    return this.operations.filter(
      (op) =>
        op.operationId.toLowerCase().includes(q) ||
        op.summary.toLowerCase().includes(q) ||
        op.path.toLowerCase().includes(q) ||
        op.description.toLowerCase().includes(q)
    );
  }

  /** Group operations by their tag */
  groupByTag(): Record<string, Operation[]> {
    const groups: Record<string, Operation[]> = {};
    for (const op of this.operations) {
      const tag = op.tag;
      if (!groups[tag]) groups[tag] = [];
      groups[tag]!.push(op);
    }
    return groups;
  }

  /** Get all unique tags */
  tags(): string[] {
    return [...new Set(this.operations.map((op) => op.tag))];
  }

  /** Get all operation IDs (for tab completion) */
  operationIds(): string[] {
    return this.operations.map((op) => op.operationId);
  }
}

function extractParameters(params: OpenAPIV3.ParameterObject[]): Parameter[] {
  return params.map((p) => ({
    name: p.name,
    in: p.in as Parameter["in"],
    required: p.required ?? false,
    description: p.description,
    schema: p.schema as OpenAPIV3.SchemaObject | undefined,
    example: p.example,
  }));
}

function mergeParameters(
  pathParams: Parameter[],
  opParams: Parameter[]
): Parameter[] {
  // Operation params override path params with the same name+in
  const map = new Map<string, Parameter>();
  for (const p of pathParams) {
    map.set(`${p.in}:${p.name}`, p);
  }
  for (const p of opParams) {
    map.set(`${p.in}:${p.name}`, p);
  }
  return [...map.values()];
}

function generateOperationId(method: string, path: string): string {
  // /pets/{petId} → getPetsPetId
  const parts = path
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      const clean = segment.replace(/[{}]/g, "");
      return clean.charAt(0).toUpperCase() + clean.slice(1);
    });
  return method + parts.join("");
}
