import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";

import { generateExercises, type PracticeMaterial } from "@/learning/exercises";
import { assemblePracticeMaterial } from "@/server/content/practice";
import type { Database } from "@/server/db/client";
import { examples, languageItems, mistakes, prepositionPatterns, senses } from "@/server/db/schema";

/**
 * The practice material of these senses (src/learning/exercises.ts), read from the imported
 * language tables: four statements whatever the number of senses. Only published senses of
 * published items; others (and unknown IDs) are left out. Language data only, no user data.
 */
export async function loadPracticeMaterial(
  db: Database,
  senseIds: readonly string[],
): Promise<PracticeMaterial[]> {
  if (senseIds.length === 0) return [];
  const ids = [...new Set(senseIds)];
  const [senseRows, exampleRows, patternRows, mistakeRows] = await Promise.all([
    db
      .select({
        id: senses.id,
        itemId: senses.itemId,
        label: senses.label,
        definition: senses.definition,
        position: senses.position,
        status: senses.status,
        kind: languageItems.kind,
        headword: languageItems.headword,
        itemStatus: languageItems.status,
        forms: sql<
          string[]
        >`coalesce((select array_agg(f.form) from item_forms f where f.item_id = ${senses.itemId}), '{}')`,
        liveSenses: sql<number>`(select count(*)::int from senses s2 where s2.item_id = ${senses.itemId} and s2.status = 'published')`,
        // Phase 15's register exercise: partners that are published senses of published items.
        register: sql<
          { toSenseId: string; type: string; note: string | null; toHeadword: string }[]
        >`
          coalesce((
            select json_agg(json_build_object('toSenseId', r.to_sense_id, 'type', r.type,
                                              'note', r.note, 'toHeadword', i2.headword))
            from relations r
              join senses s3 on s3.id = r.to_sense_id and s3.status = 'published'
              join language_items i2 on i2.id = s3.item_id and i2.status = 'published'
            where r.from_sense_id = ${senses.id} and r.type in ('more_formal', 'more_natural')
          ), '[]'::json)`,
      })
      .from(senses)
      .innerJoin(languageItems, eq(languageItems.id, senses.itemId))
      .where(
        and(
          inArray(senses.id, ids),
          eq(senses.status, "published"),
          eq(languageItems.status, "published"),
        ),
      ),
    db.select().from(examples).where(inArray(examples.senseId, ids)),
    db.select().from(prepositionPatterns).where(inArray(prepositionPatterns.senseId, ids)),
    db.select().from(mistakes).where(inArray(mistakes.senseId, ids)),
  ]);

  return assemblePracticeMaterial(
    {
      items: senseRows.map((r) => ({
        id: r.itemId,
        kind: r.kind,
        headword: r.headword,
        status: r.itemStatus,
      })),
      liveSensesPerItem: new Map(senseRows.map((r) => [r.itemId, r.liveSenses])),
      senses: senseRows,
      // One list per item, however many of its senses were asked for.
      forms: [...new Map(senseRows.map((r) => [r.itemId, r.forms])).entries()].flatMap(
        ([itemId, forms]) => forms.map((form) => ({ itemId, form })),
      ),
      examples: exampleRows,
      patterns: patternRows,
      mistakes: mistakeRows,
      register: senseRows.flatMap((r) =>
        r.register.map((relation) => ({ fromSenseId: r.id, ...relation })),
      ),
    },
    senseIds,
  );
}

/**
 * How many of these senses Practice can offer, from the `has_exercise` flag the importer stores
 * (read along with the senses, so this reads nothing more). A sense imported before the flag
 * existed (null) is checked against its practice material instead, so the count is right before
 * the next import too: the material read, only for such senses. Pass each sense once.
 */
export async function countWithExercises(
  db: Database,
  senses: readonly { senseId: string; hasExercise: boolean | null }[],
): Promise<number> {
  const unknown = senses.filter((s) => s.hasExercise === null).map((s) => s.senseId);
  const checked = (await loadPracticeMaterial(db, unknown)).filter(
    (material) => generateExercises(material).length > 0,
  ).length;
  return senses.filter((s) => s.hasExercise === true).length + checked;
}

/** What naming a recurring mistake needs: the sense's term, page and authored mistakes. */
export type MistakeNotes = Pick<PracticeMaterial, "senseId" | "term" | "mistakes"> & {
  slug: string;
  label: string | null;
};

/**
 * The term, language page (item slug and sense label) and authored mistakes of these senses, in
 * authored order: what Home shows for a recurring mistake, without the rest of the practice
 * material. Published senses of published items only; one statement.
 */
export async function loadMistakeNotes(
  db: Database,
  senseIds: readonly string[],
): Promise<MistakeNotes[]> {
  if (senseIds.length === 0) return [];
  return db
    .select({
      senseId: senses.id,
      term: languageItems.headword,
      slug: languageItems.slug,
      label: senses.label,
      mistakes: sql<PracticeMaterial["mistakes"]>`coalesce((
        select json_agg(json_build_object('id', m.id, 'wrong', m.wrong, 'right', m."right",
                                          'type', m.type, 'explanation', m.explanation)
                        order by m.position)
        from mistakes m where m.sense_id = ${senses.id}), '[]'::json)`,
    })
    .from(senses)
    .innerJoin(languageItems, eq(languageItems.id, senses.itemId))
    .where(
      and(
        inArray(senses.id, [...new Set(senseIds)]),
        eq(senses.status, "published"),
        eq(languageItems.status, "published"),
      ),
    );
}

export type SenseNotes = { senseId: string; slug: string; label: string | null; bestWhen: string };

/**
 * What review feedback adds to the practice material: the item's slug (for the language page
 * link) and the sense's authored best-when. Published senses only; one statement.
 */
export async function loadSenseNotes(
  db: Database,
  senseIds: readonly string[],
): Promise<SenseNotes[]> {
  if (senseIds.length === 0) return [];
  return db
    .select({
      senseId: senses.id,
      slug: languageItems.slug,
      label: senses.label,
      bestWhen: senses.bestWhen,
    })
    .from(senses)
    .innerJoin(languageItems, eq(languageItems.id, senses.itemId))
    .where(
      and(
        inArray(senses.id, [...new Set(senseIds)]),
        eq(senses.status, "published"),
        eq(languageItems.status, "published"),
      ),
    );
}
