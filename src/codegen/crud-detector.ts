import type { Operation, OperationRegistry } from "../core/registry.js";

export interface CrudGroup {
  resource: string;
  basePath: string;
  list?: Operation;
  create?: Operation;
  read?: Operation;
  update?: Operation;
  delete?: Operation;
  extras: Operation[];
}

export function detectCrudGroups(registry: OperationRegistry): CrudGroup[] {
  const pathGroups = groupByBasePath(registry.operations);
  const groups: CrudGroup[] = [];

  for (const [basePath, ops] of pathGroups) {
    const group: CrudGroup = {
      resource: deriveResourceName(basePath),
      basePath,
      extras: [],
    };

    for (const op of ops) {
      const hasPathParam = hasItemPathParam(op.path, basePath);
      const method = op.method.toLowerCase();

      if (method === "get" && !hasPathParam) {
        group.list = op;
      } else if (method === "post" && !hasPathParam) {
        group.create = op;
      } else if (method === "get" && hasPathParam) {
        group.read = op;
      } else if ((method === "put" || method === "patch") && hasPathParam) {
        group.update = op;
      } else if (method === "delete" && hasPathParam) {
        group.delete = op;
      } else {
        group.extras.push(op);
      }
    }

    // Only include groups with at least 2 CRUD operations
    const crudOps = [group.list, group.create, group.read, group.update, group.delete].filter(Boolean);
    if (crudOps.length >= 2) {
      groups.push(group);
    }
  }

  return groups;
}

function groupByBasePath(operations: Operation[]): Map<string, Operation[]> {
  const groups = new Map<string, Operation[]>();

  for (const op of operations) {
    const basePath = getBasePath(op.path);
    const existing = groups.get(basePath) ?? [];
    existing.push(op);
    groups.set(basePath, existing);
  }

  return groups;
}

function getBasePath(path: string): string {
  // Strip trailing /{param} segments
  // /pets/{petId} → /pets
  // /pets/{petId}/toys/{toyId} → /pets/{petId}/toys
  const segments = path.split("/").filter(Boolean);

  // Walk backwards, stripping {param} segments from the end
  while (segments.length > 0 && segments[segments.length - 1]!.startsWith("{")) {
    segments.pop();
  }

  return "/" + segments.join("/");
}

function hasItemPathParam(fullPath: string, basePath: string): boolean {
  // Check if the path has a path parameter after the base path
  return fullPath.length > basePath.length && fullPath.includes("{");
}

export function deriveResourceName(basePath: string): string {
  // /pets → Pet
  // /user-accounts → UserAccount
  // /api/v1/pets → Pet (take last segment)
  const segments = basePath.split("/").filter(Boolean);
  const lastSegment = segments[segments.length - 1] ?? "Resource";

  // Convert to PascalCase singular
  const pascal = lastSegment
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join("");

  // Simple singularization: remove trailing 's' if the word is >3 chars
  if (pascal.length > 3 && pascal.endsWith("s") && !pascal.endsWith("ss")) {
    return pascal.slice(0, -1);
  }

  return pascal;
}
