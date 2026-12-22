import { beforeAll, describe, expect, it } from "vitest";

import { buildRows } from "@/server/content/build";
import { findLinkers, type LinkerEntry } from "@/writing/analysis/linkers";
import { tokenise } from "@/writing/analysis/tokens";

import { MemoryLanguageRepository } from "./memory-language-repository";
import { loadPublishedContent } from "./published-content";

/** The draft analysis with the linkers Lexora really publishes (P10.2), rather than a few of them. */
describe("the published linkers", () => {
  let linkers: LinkerEntry[];
  const find = (text: string) => findLinkers(text, tokenise(text), linkers);

  beforeAll(async () => {
    const repository = new MemoryLanguageRepository(buildRows(await loadPublishedContent()));
    const hits = await repository.listLinkers();
    const forms = await repository.formsOfSenses(hits.map((hit) => hit.senseId));
    linkers = hits.map((hit) => ({
      ...hit,
      forms: forms.filter((form) => form.senseId === hit.senseId).map((form) => form.form),
    }));
  });

  it("are each found at the start of a sentence, in every form", () => {
    expect(linkers.length).toBeGreaterThan(30);
    for (const { senseId, forms } of linkers) {
      expect(forms.length, senseId).toBeGreaterThan(0);
      for (const form of forms) {
        const written = form[0]!.toUpperCase() + form.slice(1);
        const found = find(`It rose. ${written}, it fell.`);
        expect(
          found.map((finding) => [finding.senseId, finding.occurrences[0]!.text]),
          form,
        ).toEqual([[senseId, written]]);
      }
    }
  });

  it("include exactly five that no function groups, which sum up or restate", () => {
    const ungrouped = linkers.filter((linker) => linker.functions.length === 0);
    expect(ungrouped.map((linker) => linker.headword).sort()).toEqual([
      "in conclusion",
      "in other words",
      "overall",
      "to conclude",
      "to sum up",
    ]);
  });
});
