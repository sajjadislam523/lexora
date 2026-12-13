import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import { readContentDir } from "./files";

const roots: string[] = [];

async function tree(files: string[]) {
  const root = await mkdtemp(path.join(os.tmpdir(), "lexora-content-"));
  roots.push(root);
  for (const file of files) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), `# ${file}\n`);
  }
  return root;
}

afterAll(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

describe("readContentDir", () => {
  it("reads sources, items, intents and writing prompts in a stable order", async () => {
    const root = await tree([
      "sources.yaml",
      "README.md",
      "items/a.yaml",
      "intents/b.yaml",
      "writing/prompts/task-2-b.yaml",
      "writing/prompts/task-1-a.yaml",
      "writing/prompts/notes.md",
    ]);
    const files = await readContentDir(root);
    expect(files.map((file) => file.path)).toEqual([
      "sources.yaml",
      "items/a.yaml",
      "intents/b.yaml",
      "writing/prompts/task-1-a.yaml",
      "writing/prompts/task-2-b.yaml",
    ]);
    expect(files[3]!.source).toBe("# writing/prompts/task-1-a.yaml\n");
  });

  it("reads a tree without writing prompts", async () => {
    const root = await tree(["sources.yaml", "items/a.yaml"]);
    expect((await readContentDir(root)).map((file) => file.path)).toEqual([
      "sources.yaml",
      "items/a.yaml",
    ]);
  });
});
