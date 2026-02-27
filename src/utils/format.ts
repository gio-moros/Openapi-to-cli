export function colorizeJson(json: string): string {
  return json
    .replace(/"([^"]+)":/g, (_, key) => `\x1b[36m"${key}"\x1b[0m:`)
    .replace(/: "([^"]*)"/g, (_, val) => `: \x1b[32m"${val}"\x1b[0m`)
    .replace(/: (\d+\.?\d*)/g, (_, num) => `: \x1b[33m${num}\x1b[0m`)
    .replace(/: (true|false)/g, (_, bool) => `: \x1b[35m${bool}\x1b[0m`)
    .replace(/: (null)/g, `: \x1b[2mnull\x1b[0m`);
}

export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + "...";
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}
