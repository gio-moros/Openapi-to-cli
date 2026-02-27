import type { FrameworkDefinition } from "./frameworks.js";
import type { UiOperationContext } from "./ui-spec-minifier.js";
import type { CrudGroup } from "./crud-detector.js";

export function buildFormComponentPrompt(
  fw: FrameworkDefinition,
  ctx: UiOperationContext,
  schemas: string,
  extraInstructions?: string[]
): string {
  const op = ctx.operation;
  const instructions = extraInstructions?.length
    ? `\n## Custom Instructions\n${extraInstructions.join("\n\n")}\n`
    : "";

  return `You are an expert ${fw.name} developer. Generate a form component for the "${op.summary || op.operationId}" API operation (${op.method.toUpperCase()} ${op.path}).

## Framework
- Framework: ${fw.name}
- Component pattern: ${fw.componentPattern}
- Form library: ${fw.formLibrary}
- Styling: ${fw.uiLibrary}
- TypeScript: ${fw.supportsTypeScript}
- State management: ${fw.stateManagement}

## Request Body Schema
${ctx.requestSchema ?? "No request body (use query parameters for the form)"}

## Path Parameters
${JSON.stringify(ctx.pathParams, null, 2)}

## Query Parameters
${JSON.stringify(ctx.queryParams, null, 2)}

## Requirements
- Generate a complete, functional ${fw.name} form component
- Include form validation based on required fields and schema constraints
- Use ${fw.formLibrary === "native" ? "native form handling" : fw.formLibrary} for form state
- Handle loading, error, and success states
- Use ${fw.namingConvention} for the component name
- Include TypeScript types for form data
- Assume an API hook/function exists to call the endpoint (import it)
- Use ${fw.uiLibrary} for styling
${fw.id === "react" ? "- Use React.useState for local state\n- Export as a named export" : ""}
${fw.id === "vue" ? "- Use <script setup lang=\"ts\"> with Composition API\n- Use defineProps/defineEmits" : ""}
${fw.id === "svelte" ? "- Use Svelte 5 runes ($state, $derived, $effect)\n- Use <script lang=\"ts\">" : ""}
${instructions}
## Available Types
${schemas.slice(0, 2000)}

## Output
Output ONLY the component code. No markdown fences, no explanations.`;
}

export function buildDisplayComponentPrompt(
  fw: FrameworkDefinition,
  ctx: UiOperationContext,
  displayType: "list" | "detail",
  schemas: string,
  extraInstructions?: string[]
): string {
  const op = ctx.operation;
  const instructions = extraInstructions?.length
    ? `\n## Custom Instructions\n${extraInstructions.join("\n\n")}\n`
    : "";

  const displayDescription = displayType === "list"
    ? "a data table/list component that displays multiple items"
    : "a detail/card component that displays a single item";

  return `You are an expert ${fw.name} developer. Generate ${displayDescription} for the "${op.summary || op.operationId}" API response (${op.method.toUpperCase()} ${op.path}).

## Framework
- Framework: ${fw.name}
- Component pattern: ${fw.componentPattern}
- Styling: ${fw.uiLibrary}
- TypeScript: ${fw.supportsTypeScript}

## Response Schema
${ctx.responseSchema ?? "No response schema available — generate a generic display"}

## Display Type: ${displayType}
${displayType === "list" ? `- Render a data table with sortable columns
- Include pagination or "load more" support
- Show a loading skeleton while data is fetching
- Handle empty state` : `- Render a card/detail view showing all fields
- Format dates, numbers, and enums nicely
- Handle missing/null values gracefully`}

## Requirements
- Generate a complete, functional ${fw.name} component
- Accept data as a prop (typed with TypeScript)
- Use ${fw.uiLibrary} for styling
- Include loading and empty states
- Use ${fw.namingConvention} for the component name
${fw.id === "react" ? "- Export as a named export\n- Use React.FC or function component" : ""}
${fw.id === "vue" ? "- Use <script setup lang=\"ts\">\n- Use defineProps for typed props" : ""}
${fw.id === "svelte" ? "- Use Svelte 5 runes\n- Use $props() for typed props" : ""}
${instructions}
## Available Types
${schemas.slice(0, 2000)}

## Output
Output ONLY the component code. No markdown fences, no explanations.`;
}

export function buildApiHookPrompt(
  fw: FrameworkDefinition,
  operations: UiOperationContext[],
  resourceName: string,
  schemas: string
): string {
  const opDescriptions = operations.map((ctx) => {
    const op = ctx.operation;
    return {
      operationId: op.operationId,
      method: op.method.toUpperCase(),
      path: op.path,
      summary: op.summary,
      pathParams: ctx.pathParams,
      queryParams: ctx.queryParams,
      hasBody: !!ctx.requestSchema,
      responseType: ctx.responseSchema ? "typed" : "unknown",
    };
  });

  return `You are an expert ${fw.name} developer. Generate API ${fw.httpApproach === "fetch+hooks" ? "hooks" : fw.httpApproach === "composables" ? "composables" : "functions"} for the "${resourceName}" resource operations.

## Framework
- Framework: ${fw.name}
- HTTP approach: ${fw.httpApproach}
- State management: ${fw.stateManagement}
- TypeScript: ${fw.supportsTypeScript}

## Operations
${JSON.stringify(opDescriptions, null, 2)}

## Requirements
- Generate one ${fw.httpApproach === "fetch+hooks" ? "custom hook" : fw.httpApproach === "composables" ? "composable" : "function"} per operation
- Use native fetch() for HTTP requests
- Accept a base URL parameter (default to a sensible value)
- Include proper TypeScript types for parameters and return values
- Handle loading, error, and data states
- Support configurable headers (for auth tokens)
${fw.id === "react" ? "- Use React hooks (useState, useEffect, useCallback)\n- Name hooks with 'use' prefix (e.g., useListPets)\n- Return { data, loading, error, execute/refetch }" : ""}
${fw.id === "vue" ? "- Use Vue composables with ref() and computed()\n- Name composables with 'use' prefix\n- Return reactive refs { data, loading, error, execute }" : ""}
${fw.id === "svelte" ? "- Use Svelte stores or runes-based state\n- Return objects with $state properties" : ""}

## Available Types
${schemas.slice(0, 2000)}

## Output
Output ONLY the code. No markdown fences, no explanations.`;
}

export function buildCrudPagePrompt(
  fw: FrameworkDefinition,
  group: CrudGroup,
  contexts: UiOperationContext[],
  schemas: string,
  extraInstructions?: string[]
): string {
  const instructions = extraInstructions?.length
    ? `\n## Custom Instructions\n${extraInstructions.join("\n\n")}\n`
    : "";

  const crudOps = [];
  if (group.list) crudOps.push(`List: ${group.list.method.toUpperCase()} ${group.list.path}`);
  if (group.create) crudOps.push(`Create: ${group.create.method.toUpperCase()} ${group.create.path}`);
  if (group.read) crudOps.push(`Read: ${group.read.method.toUpperCase()} ${group.read.path}`);
  if (group.update) crudOps.push(`Update: ${group.update.method.toUpperCase()} ${group.update.path}`);
  if (group.delete) crudOps.push(`Delete: ${group.delete.method.toUpperCase()} ${group.delete.path}`);

  return `You are an expert ${fw.name} developer. Generate a full CRUD page component for the "${group.resource}" resource that combines list, form, and detail views.

## Framework
- Framework: ${fw.name}
- Component pattern: ${fw.componentPattern}
- State management: ${fw.stateManagement}
- Styling: ${fw.uiLibrary}
- TypeScript: ${fw.supportsTypeScript}

## Resource: ${group.resource}
Base path: ${group.basePath}
Available operations:
${crudOps.join("\n")}

## Requirements
- Create a single page component that manages the full CRUD lifecycle
- Import and compose the existing components:
  - ${group.resource}List (for displaying the list)
  - ${group.resource}Form (for create/edit)
  - ${group.resource}Detail (for viewing a single item, if read operation exists)
  - use${group.resource}s hook/composable (for API calls)
- Implement view state: "list" | "create" | "edit" | "detail"
- List view: show the data table, with "Create New" button
- Create view: show the form, navigate back to list on success
- Detail view: show detail card with "Edit" and "Delete" buttons (if those operations exist)
- Edit view: show the form pre-filled with existing data
${group.delete ? `- Include a delete confirmation dialog/modal` : ""}
- Handle navigation between views via local state (no router required)
- Include proper error handling and loading states
${fw.id === "react" ? "- Use useState for view state management\n- Export as a named export" : ""}
${fw.id === "vue" ? "- Use <script setup lang=\"ts\">\n- Use ref() for view state" : ""}
${fw.id === "svelte" ? "- Use Svelte 5 runes for state\n- Use {#if} blocks for conditional rendering" : ""}
${instructions}
## Available Types
${schemas.slice(0, 2000)}

## Output
Output ONLY the component code. No markdown fences, no explanations.`;
}

export function buildUiTypesPrompt(
  fw: FrameworkDefinition,
  schemas: string
): string {
  return `You are an expert TypeScript developer. Generate TypeScript type/interface definitions for use in ${fw.name} UI components from the following API schemas.

## Requirements
- Generate TypeScript interfaces for all schemas
- Use proper TypeScript conventions (PascalCase for types)
- Include JSDoc comments where schema descriptions exist
- Mark optional fields with ?
- Map API types correctly: string→string, integer→number, boolean→boolean, array→T[]
- Export all types

## Schemas
${schemas}

## Output
Output ONLY the TypeScript code. No markdown fences, no explanations.`;
}
