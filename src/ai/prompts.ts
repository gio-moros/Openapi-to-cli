import type { Operation } from "../core/registry.js";

export function buildOperationSummary(
  operations: Operation[]
): string {
  return JSON.stringify(
    operations.map((op) => ({
      id: op.operationId,
      method: op.method.toUpperCase(),
      path: op.path,
      summary: op.summary,
      tag: op.tag,
      params: op.parameters.map((p) => ({
        name: p.name,
        in: p.in,
        required: p.required,
        type: p.schema?.type,
      })),
      hasBody: !!op.requestBody,
      bodyRequired: op.requestBody?.required,
    })),
    null,
    2
  );
}

export const ENDPOINT_FINDER_SYSTEM = `You are an API routing assistant. Given a user's natural language query and a list of API operations, your job is to:
1. Identify the best matching API operation
2. Extract any parameter values mentioned in the query
3. Return structured JSON

Always respond with valid JSON in this format:
{
  "operationId": "string or null",
  "confidence": 0.0-1.0,
  "params": { "paramName": "extractedValue" },
  "explanation": "brief reason"
}`;
