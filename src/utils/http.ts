export function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: Record<string, string>,
  queryParams: Record<string, string>
): string {
  let url = `${baseUrl}${path}`;

  // Substitute path parameters
  for (const [name, value] of Object.entries(pathParams)) {
    url = url.replace(`{${name}}`, encodeURIComponent(value));
  }

  // Add query parameters
  const queryParts: string[] = [];
  for (const [name, value] of Object.entries(queryParams)) {
    queryParts.push(
      `${encodeURIComponent(name)}=${encodeURIComponent(value)}`
    );
  }
  if (queryParts.length > 0) {
    url += `?${queryParts.join("&")}`;
  }

  return url;
}

export function parseContentType(
  header: string | null
): "json" | "text" | "binary" {
  if (!header) return "text";
  if (header.includes("json")) return "json";
  if (header.includes("text")) return "text";
  return "binary";
}
