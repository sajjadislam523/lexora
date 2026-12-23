import { describe, expect, it } from "vitest";

import { buildRows } from "@/server/content/build";
import { practiceMaterialFromContent } from "@/server/content/practice";
import { formatIssue, validateContent } from "@/server/content/validate";

import { fixtureContent, sense, toFiles, type FixtureContent } from "./content-fixture";

/**
 * The register partners in practice material (Phase 15 §2.3), from built content: only authored
 * `more_formal` relations and the importer's `more_natural` inverses, only to published senses of
 * published items. The database read gives the same (test/practice-material.integration.test.ts).
 */
function materials(
  mutate: (content: FixtureContent) => void,
  mutateRows: (rows: ReturnType<typeof buildRows>) => void = () => {},
) {
  const content = fixtureContent();
  mutate(content);
  const result = validateContent(toFiles(content));
  if (!result.ok) throw new Error(result.issues.map(formatIssue).join("\n"));
  const rows = buildRows(result.content);
  mutateRows(rows);
  return practiceMaterialFromContent(rows);
}

const NOTE = '"Crucial" is the more formal choice in an essay.';
const formal = (content: FixtureContent) => {
  sense(content, "important").relations = [
    { type: "more_formal", to: "crucial.essential", weight: 2, note: NOTE },
  ];
};
const registerOf = (all: ReturnType<typeof materials>, senseId: string) =>
  all.find((m) => m.senseId === senseId)?.register;

describe("register partners", () => {
  it("come from an authored more_formal relation, on both senses", () => {
    const all = materials(formal);
    expect(registerOf(all, "important.main")).toEqual([
      { senseId: "crucial.essential", term: "crucial", partnerIsFormal: true, note: NOTE },
    ]);
    expect(registerOf(all, "crucial.essential")).toEqual([
      { senseId: "important.main", term: "important", partnerIsFormal: false, note: NOTE },
    ]);
  });

  it("don't come from any other relation", () => {
    // The fixture's own relation is `stronger`.
    const all = materials(() => {});
    expect(all.every((m) => m.register.length === 0)).toBe(true);
  });

  // The validator refuses a relation to a sense that isn't published, but an item can be made a
  // draft after the relation was imported; the database read filters the same way.
  it("leave out a partner whose item or sense isn't published", () => {
    const draftItem = materials(formal, (rows) => {
      rows.items.find((i) => i.id === "crucial")!.status = "draft";
    });
    expect(registerOf(draftItem, "important.main")).toEqual([]);
    const retiredSense = materials(formal, (rows) => {
      rows.senses.find((s) => s.id === "crucial.essential")!.status = "retired";
    });
    expect(registerOf(retiredSense, "important.main")).toEqual([]);
  });
});
