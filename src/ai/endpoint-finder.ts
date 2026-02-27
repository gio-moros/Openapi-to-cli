import type { CommandContext, CommandOutput } from "../commands/registry.js";
import { getDefaultProvider } from "./providers/index.js";

export async function findEndpoint(
  query: string,
  ctx: CommandContext
): Promise<CommandOutput[]> {
  const provider = getDefaultProvider();

  if (provider) {
    return findWithLlm(query, ctx, provider);
  }

  // Fallback to fuzzy search
  const results = ctx.registry.search(query);
  if (results.length === 0) {
    return [
      {
        type: "info",
        content: `No endpoints matching "${query}".`,
      },
    ];
  }

  const lines = [`Found ${results.length} matching endpoint(s):\n`];
  for (const op of results.slice(0, 8)) {
    lines.push(
      `  ${op.method.toUpperCase().padEnd(7)} ${op.path.padEnd(40)} ${op.summary || op.operationId}`
    );
  }
  return [{ type: "text", content: lines.join("\n") }];
}

async function findWithLlm(
  query: string,
  ctx: CommandContext,
  provider: import("./types.js").LlmProvider
): Promise<CommandOutput[]> {
  const opSummary = ctx.registry.operations.map((op) => ({
    id: op.operationId,
    method: op.method.toUpperCase(),
    path: op.path,
    summary: op.summary,
    params: op.parameters.map((p) => ({
      name: p.name,
      in: p.in,
      required: p.required,
      type: p.schema?.type,
    })),
    hasBody: !!op.requestBody,
  }));

  const systemPrompt = `You are an API assistant. Given a list of API operations and a user query, identify the best matching operation and extract any parameter values from the query.

Available operations:
${JSON.stringify(opSummary, null, 2)}

Respond with a JSON object:
{
  "operationId": "the matching operation ID",
  "confidence": 0.0-1.0,
  "params": { "paramName": "value", ... },
  "explanation": "Brief explanation of the match"
}

If no good match exists, respond with:
{ "operationId": null, "confidence": 0, "explanation": "reason" }`;

  const responseText = await provider.complete([
    { role: "system", content: systemPrompt },
    { role: "user", content: query },
  ], { maxTokens: 1024 });

  try {
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return [{ type: "text", content: responseText }];
    }

    const result = JSON.parse(jsonMatch[0]) as {
      operationId: string | null;
      confidence: number;
      params: Record<string, string>;
      explanation: string;
    };

    if (!result.operationId || result.confidence < 0.3) {
      return [
        {
          type: "info",
          content: `No confident match found.\n${result.explanation}\n\nTry /list to see all available endpoints.`,
        },
      ];
    }

    const op = ctx.registry.findById(result.operationId);
    if (!op) {
      return [
        {
          type: "error",
          content: `AI suggested "${result.operationId}" but it was not found in the spec.`,
        },
      ];
    }

    const lines = [
      `\x1b[1mMatched:\x1b[0m ${op.method.toUpperCase()} ${op.path}`,
      `\x1b[2m${result.explanation}\x1b[0m`,
      `\x1b[2mConfidence: ${Math.round(result.confidence * 100)}%\x1b[0m`,
    ];

    if (Object.keys(result.params).length > 0) {
      lines.push(`\n\x1b[1mExtracted parameters:\x1b[0m`);
      for (const [k, v] of Object.entries(result.params)) {
        lines.push(`  --${k} ${v}`);
      }
    }

    const callCmd = `/call ${result.operationId}${Object.entries(result.params).map(([k, v]) => ` --${k} ${v}`).join("")}`;
    lines.push(`\n\x1b[2mRun:\x1b[0m ${callCmd}`);

    return [{ type: "text", content: lines.join("\n") }];
  } catch {
    return [{ type: "text", content: responseText }];
  }
}
