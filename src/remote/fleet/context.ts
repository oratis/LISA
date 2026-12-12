import fs from "node:fs/promises";
import path from "node:path";
import { memoryFile } from "../../paths.js";
import { buildIndex, search } from "../../memory/vector.js";

/**
 * What LISA remembers about a project, for a task's instructions. It is shown
 * to the person in the task form before anything is sent, so they choose what
 * the agent (and its model provider) receives.
 *
 * Two sources: lines of Lisa's long-term memory that name the project, and a
 * few excerpts of past conversations about it.
 */
export async function projectContext(names: string[], limit = 8): Promise<string[]> {
  const words = [...new Set(names.map((n) => n.trim().toLowerCase()).filter((n) => n.length >= 3))];
  if (!words.length) return [];
  const notes: string[] = [];
  try {
    const text = await fs.readFile(memoryFile(), "utf8");
    for (const line of text.split("\n")) {
      const clean = line.replace(/^\s*[-*]\s*/, "").trim();
      if (clean && words.some((w) => clean.toLowerCase().includes(w)))
        notes.push(clean.slice(0, 300));
      if (notes.length >= limit) break;
    }
  } catch {
    /* no long-term memory yet */
  }
  if (notes.length < limit)
    try {
      const index = await buildIndex();
      for (const hit of search(index, words.join(" "), limit - notes.length))
        if (hit.excerpt?.trim()) notes.push(hit.excerpt.replace(/\s+/g, " ").trim().slice(0, 300));
    } catch {
      /* no session index */
    }
  return notes;
}
export function contextBlock(notes: string[]) {
  return notes.length
    ? "What LISA remembers about this project (use what applies):\n" +
        notes.map((n) => "- " + n).join("\n")
    : "";
}
export function projectNames(root: string, name: string) {
  return [name, path.basename(root)];
}
