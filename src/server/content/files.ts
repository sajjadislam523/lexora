import "server-only";

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/** One authored file, with its path relative to the content directory (`items/significant.yaml`). */
export type ContentFile = { path: string; source: string };

export const CONTENT_DIR = path.join(process.cwd(), "content");

/** Folders of one-file-per-record YAML, in the order they're read. A missing folder is empty. */
const CONTENT_FOLDERS = [
  "items",
  "intents",
  "writing/prompts",
  "writing/model-answers",
  "speaking/part-1",
  "speaking/part-2",
  "speaking/part-3",
  "speaking/model-answers",
  "reading",
  "reading/tests",
];

/**
 * Reads `sources.yaml`, then the YAML files of each folder in `CONTENT_FOLDERS` (`items/`,
 * `intents/`, `writing/prompts/`, `writing/model-answers/`, `speaking/part-{1,2,3}/`,
 * `speaking/model-answers/`, `reading/`, `reading/tests/`), in that folder order and sorted by name within each, so
 * validation and import see the same order on every machine. Paths always use `/`. Other files (README.md, SOURCES.md) are ignored.
 */
export async function readContentDir(dir = CONTENT_DIR): Promise<ContentFile[]> {
  const files: ContentFile[] = [];
  const read = async (relative: string) => {
    files.push({ path: relative, source: await readFile(path.join(dir, relative), "utf8") });
  };

  await read("sources.yaml");
  for (const folder of CONTENT_FOLDERS) {
    const entries = await readdir(path.join(dir, ...folder.split("/"))).catch(() => []);
    for (const name of entries.filter((entry) => entry.endsWith(".yaml")).sort()) {
      await read(`${folder}/${name}`);
    }
  }
  return files;
}
