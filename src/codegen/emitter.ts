import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

export async function emitFile(
  filePath: string,
  content: string
): Promise<void> {
  const absPath = resolve(filePath);
  await mkdir(dirname(absPath), { recursive: true });
  await writeFile(absPath, content, "utf-8");
}
