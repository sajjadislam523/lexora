import "server-only";

import { LineCounter, parseDocument, type Document } from "yaml";
import type { z } from "zod";

import { normaliseTerm } from "@/language/normalise";
import {
  intentSchema,
  itemSchema,
  sourcesFileSchema,
  type IntentFile,
  type ItemFile,
  type SenseFile,
  type SourceFile,
} from "@/language/schema/content";
import {
  RELATION_TYPES_NEEDING_NOTE,
  type ItemKind,
  type SourceUse,
} from "@/language/schema/vocabulary";

import {
  EXERCISE_TYPES,
  generateExercises,
  ORDER_RULE,
  type PracticeMaterial,
} from "@/learning/exercises";
import { normaliseAnswer } from "@/learning/answers";
import type { PracticeBlank } from "@/language/schema/vocabulary";
import {
  passageWords,
  readingPassageSchema,
  readingTestSchema,
  type ReadingPassageFile,
  type ReadingTestFile,
} from "@/reading/schema/content";
import { countQuestions } from "@/reading/questions";
import { READING_DIFFICULTIES, TEST_QUESTIONS, TEST_WORDS } from "@/reading/schema/vocabulary";
import { speakingQuestionSchema, type SpeakingQuestionFile } from "@/speaking/schema/content";
import {
  speakingModelAnswerSchema,
  type SpeakingModelAnswerFile,
} from "@/speaking/schema/model-answers";
import { SPEAKING_MODEL_ANSWER_WORDS, SPEAKING_PART_DEFAULTS } from "@/speaking/schema/vocabulary";
import { findMistakes, parsePattern } from "@/writing/analysis/mistakes";
import { tokenise } from "@/writing/analysis/tokens";
import { writingPromptSchema, type WritingPromptFile } from "@/writing/schema/content";
import {
  writingModelAnswerSchema,
  type WritingModelAnswerFile,
} from "@/writing/schema/model-answers";
import { MODEL_ANSWER_LIMITS } from "@/writing/schema/vocabulary";
import { countWords } from "@/writing/word-count";

import { buildRows } from "./build";
import type { ContentFile } from "./files";
import { practiceMaterialFromContent } from "./practice";

/**
 * Validates authored content in two stages (content/README.md → Validation):
 *
 * 1. Each file is parsed as YAML and checked against its Zod schema.
 * 2. Integrity rules run across all files: references resolve, IDs are unique, highlights occur
 *    in their text, relations aren't duplicated, and the automated quality checklist passes.
 *
 * Every issue names the file, line and field, e.g.
 * `items/significant.yaml:41 senses[0].relations[2].to: unknown sense "considerable.size"`.
 * Pure: no database and no file system, so it runs in CI and in unit tests alike.
 */

export type ContentIssue = { file: string; line?: number; path: string; message: string };

export type ValidatedContent = {
  sources: SourceFile[];
  items: ItemFile[];
  intents: IntentFile[];
  /** Validated from P8.3; imported from P8.10a. */
  writingPrompts: WritingPromptFile[];
  /** Validated from P8.5; imported from P8.10a. */
  writingModelAnswers: WritingModelAnswerFile[];
  /** Validated from P8.4; imported from P8.10b. */
  speakingQuestions: SpeakingQuestionFile[];
  /** Phase 28. */
  speakingModelAnswers: SpeakingModelAnswerFile[];
  /** Phase 31. */
  readingPassages: ReadingPassageFile[];
  /** Phase 35. */
  readingTests: ReadingTestFile[];
};

export type ValidationResult =
  { ok: true; content: ValidatedContent; issues: [] } | { ok: false; issues: ContentIssue[] };

type Path = (string | number)[];

/** Definitions longer than this are rewritten, not trimmed (quality checklist). */
export const MAX_DEFINITION_WORDS = 25;
export const MIN_EXAMPLES_PER_SENSE = 2;

/** Kinds whose senses must relate to other language; patterns are valuable on their own. */
const KINDS_NEEDING_RELATIONS = new Set<ItemKind>([
  "word",
  "phrase",
  "collocation",
  "linker",
  "functional_expression",
]);

export function formatIssue(issue: ContentIssue) {
  const where = issue.line ? `${issue.file}:${issue.line}` : issue.file;
  return issue.path ? `${where} ${issue.path}: ${issue.message}` : `${where}: ${issue.message}`;
}

function formatPath(path: Path) {
  return path
    .map((part, index) =>
      typeof part === "number" ? `[${part}]` : index === 0 ? part : `.${part}`,
    )
    .join("");
}

/** A parsed file plus what's needed to point issues at a line. */
class SourceMap {
  constructor(
    readonly file: string,
    private readonly document: Document,
    private readonly lines: LineCounter,
  ) {}

  /** The line of the deepest node on `path` that exists. */
  lineOf(path: Path): number | undefined {
    for (let depth = path.length; depth >= 0; depth--) {
      const node = this.document.getIn(path.slice(0, depth), true) as
        { range?: [number, number, number] } | undefined;
      if (node?.range) return this.lines.linePos(node.range[0]).line;
    }
    return undefined;
  }
}

class Issues {
  readonly list: ContentIssue[] = [];

  add(map: SourceMap, path: Path, message: string) {
    this.list.push({ file: map.file, line: map.lineOf(path), path: formatPath(path), message });
  }
}

export function validateContent(files: readonly ContentFile[]): ValidationResult {
  const issues = new Issues();
  const sources: { data: SourceFile[]; map: SourceMap }[] = [];
  const items: { data: ItemFile; map: SourceMap }[] = [];
  const intents: { data: IntentFile; map: SourceMap }[] = [];
  const writingPrompts: { data: WritingPromptFile; map: SourceMap }[] = [];
  const writingModelAnswers: { data: WritingModelAnswerFile; map: SourceMap }[] = [];
  const speakingQuestions: { data: SpeakingQuestionFile; map: SourceMap }[] = [];
  const speakingModelAnswers: { data: SpeakingModelAnswerFile; map: SourceMap }[] = [];
  const readingPassages: { data: ReadingPassageFile; map: SourceMap }[] = [];
  const readingTests: { data: ReadingTestFile; map: SourceMap }[] = [];

  // Stage 1: YAML syntax and per-file schema.
  for (const file of files) {
    const lines = new LineCounter();
    const document = parseDocument(file.source, { lineCounter: lines, prettyErrors: false });
    const map = new SourceMap(file.path, document, lines);
    if (document.errors.length > 0) {
      for (const error of document.errors) {
        issues.list.push({
          file: file.path,
          line: lines.linePos(error.pos[0]).line,
          path: "",
          message: `invalid YAML: ${error.message.split("\n")[0]}`,
        });
      }
      continue;
    }

    const folder = file.path.slice(0, file.path.lastIndexOf("/"));
    const schema = schemaFor(file.path);
    if (!schema) {
      issues.add(
        map,
        [],
        "unexpected file: content is sources.yaml, items/, intents/, writing/prompts/, writing/model-answers/, speaking/part-{1,2,3}/, speaking/model-answers/, reading/ and reading/tests/",
      );
      continue;
    }

    const parsed = schema.safeParse(document.toJS());
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        issues.add(map, issue.path as Path, issue.message);
      }
      continue;
    }

    if (file.path === "sources.yaml") {
      sources.push({ data: parsed.data as SourceFile[], map });
    } else {
      const data = parsed.data as
        | ItemFile
        | IntentFile
        | WritingPromptFile
        | WritingModelAnswerFile
        | SpeakingQuestionFile
        | SpeakingModelAnswerFile
        | ReadingPassageFile
        | ReadingTestFile;
      const expected = file.path.slice(folder.length + 1, -".yaml".length);
      if (data.id !== expected) {
        issues.add(map, ["id"], `must match the file name: "${expected}"`);
      }
      if (folder === "items") items.push({ data: data as ItemFile, map });
      else if (folder === "intents") intents.push({ data: data as IntentFile, map });
      else if (folder === "writing/prompts") {
        writingPrompts.push({ data: data as WritingPromptFile, map });
      } else if (folder === "writing/model-answers") {
        writingModelAnswers.push({ data: data as WritingModelAnswerFile, map });
      } else if (folder === "speaking/model-answers") {
        speakingModelAnswers.push({ data: data as SpeakingModelAnswerFile, map });
      } else if (folder === "reading") {
        readingPassages.push({ data: data as ReadingPassageFile, map });
      } else if (folder === "reading/tests") {
        readingTests.push({ data: data as ReadingTestFile, map });
      } else {
        const question = data as SpeakingQuestionFile;
        const home = SPEAKING_PART_DEFAULTS[question.part].folder;
        if (folder !== home) {
          issues.add(map, ["part"], `${question.part} belongs in ${home}/, not ${folder}/`);
        }
        speakingQuestions.push({ data: question, map });
      }
    }
  }

  if (sources.length === 0 && !files.some((file) => file.path === "sources.yaml")) {
    issues.list.push({
      file: "sources.yaml",
      path: "",
      message: "missing: every item needs a source",
    });
  }

  // Stage 2 runs only when every file passed stage 1, so its messages are never knock-on errors
  // (a reference to an item whose file didn't parse would otherwise look unknown).
  if (issues.list.length > 0) return { ok: false, issues: sortIssues(issues.list) };

  checkIntegrity(
    {
      sources: sources.flatMap((entry) =>
        entry.data.map((data, index) => ({ data, map: entry.map, index })),
      ),
      items,
      intents,
      writingPrompts,
      writingModelAnswers,
      speakingQuestions,
      speakingModelAnswers,
      readingPassages,
      readingTests,
    },
    issues,
  );

  if (issues.list.length > 0) {
    return { ok: false, issues: sortIssues(issues.list) };
  }

  // Stage 3: the writing check finds each mistake it names, and none in correct text.
  checkMistakePatterns(
    { items, writingPrompts, modelAnswers: [...writingModelAnswers, ...speakingModelAnswers] },
    issues,
  );

  // And review-exercise data (`practice` on examples) agrees with what the examples make.
  checkPractice(
    sources.flatMap((entry) => entry.data),
    items,
    issues,
  );
  if (issues.list.length > 0) {
    return { ok: false, issues: sortIssues(issues.list) };
  }
  return {
    ok: true,
    issues: [],
    content: {
      sources: sources.flatMap((entry) => entry.data),
      items: items.map((entry) => entry.data).sort(byId),
      intents: intents.map((entry) => entry.data).sort(byId),
      writingPrompts: writingPrompts.map((entry) => entry.data).sort(byId),
      writingModelAnswers: writingModelAnswers.map((entry) => entry.data).sort(byId),
      speakingQuestions: speakingQuestions.map((entry) => entry.data).sort(byId),
      speakingModelAnswers: speakingModelAnswers.map((entry) => entry.data).sort(byId),
      readingPassages: readingPassages.map((entry) => entry.data).sort(byId),
      readingTests: readingTests.map((entry) => entry.data).sort(byId),
    },
  };
}

function byId(a: { id: string }, b: { id: string }) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function schemaFor(path: string): z.ZodType | undefined {
  if (path === "sources.yaml") return sourcesFileSchema;
  if (/^items\/[^/]+\.yaml$/.test(path)) return itemSchema;
  if (/^intents\/[^/]+\.yaml$/.test(path)) return intentSchema;
  if (/^writing\/prompts\/[^/]+\.yaml$/.test(path)) return writingPromptSchema;
  if (/^writing\/model-answers\/[^/]+\.yaml$/.test(path)) return writingModelAnswerSchema;
  if (/^speaking\/model-answers\/[^/]+\.yaml$/.test(path)) return speakingModelAnswerSchema;
  if (/^reading\/[^/]+\.yaml$/.test(path)) return readingPassageSchema;
  if (/^reading\/tests\/[^/]+\.yaml$/.test(path)) return readingTestSchema;
  if (/^speaking\/part-[123]\/[^/]+\.yaml$/.test(path)) return speakingQuestionSchema;
  return undefined;
}

function sortIssues(list: ContentIssue[]) {
  return list.sort(
    (a, b) =>
      a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0) || a.path.localeCompare(b.path),
  );
}

// ── Integrity rules ────────────────────────────────────────────────────────────────────────

type Entry<T> = { data: T; map: SourceMap };

function checkIntegrity(
  content: {
    sources: (Entry<SourceFile> & { index: number })[];
    items: Entry<ItemFile>[];
    intents: Entry<IntentFile>[];
    writingPrompts: Entry<WritingPromptFile>[];
    writingModelAnswers: Entry<WritingModelAnswerFile>[];
    speakingQuestions: Entry<SpeakingQuestionFile>[];
    speakingModelAnswers: Entry<SpeakingModelAnswerFile>[];
    readingPassages: Entry<ReadingPassageFile>[];
    readingTests: Entry<ReadingTestFile>[];
  },
  issues: Issues,
) {
  const sources = new Map<string, SourceFile>();
  for (const { data, map, index } of content.sources) {
    if (sources.has(data.id)) issues.add(map, [index, "id"], `duplicate source "${data.id}"`);
    sources.set(data.id, data);
    if (data.kind !== "editorial" && !data.verified_on) {
      issues.add(map, [index, "verified_on"], "required: record when the licence was checked");
    }
  }

  const items = new Map(content.items.map((entry) => [entry.data.id, entry]));
  const sensesById = new Map<string, { item: ItemFile; sense: SenseFile }>();
  for (const { data: item } of content.items) {
    for (const sense of item.senses) sensesById.set(`${item.id}.${sense.key}`, { item, sense });
  }

  const usSpellings = content.items.flatMap(({ data }) =>
    data.forms.filter((form) => form.region === "us").map((form) => normaliseTerm(form.form)),
  );

  checkSlugs(content.items, issues);

  // Every authored relation, for duplicate detection and the "has a relation" rule.
  const relationPairs = new Map<string, string>();
  const related = new Set<string>();

  for (const { data: item, map } of content.items) {
    const published = item.status === "published";
    const itemSource = sources.get(item.source);
    const needSource = (use: SourceUse, path: Path, sourceId = item.source) => {
      const source = sources.get(sourceId);
      if (source && !source.permitted_uses.includes(use)) {
        issues.add(map, path, `source "${sourceId}" doesn't permit ${use}`);
      }
    };

    if (!itemSource) issues.add(map, ["source"], `unknown source "${item.source}"`);
    for (const [index, id] of (item.informed_by ?? []).entries()) {
      const source = sources.get(id);
      if (!source) issues.add(map, ["informed_by", index], `unknown source "${id}"`);
      else if (!source.permitted_uses.some((use) => use === "frequency" || use === "candidates")) {
        issues.add(
          map,
          ["informed_by", index],
          `source "${id}" permits neither frequency nor candidates`,
        );
      }
    }

    // Review and lifecycle.
    if (published && (!item.review.reviewer || !item.review.on)) {
      issues.add(map, ["review"], "published items need a reviewer and a review date");
    }
    if (item.replaced_by !== undefined) {
      if (item.status !== "retired") {
        issues.add(map, ["replaced_by"], "only retired items have a replacement");
      } else {
        const replacement = items.get(item.replaced_by)?.data;
        if (!replacement) issues.add(map, ["replaced_by"], `unknown item "${item.replaced_by}"`);
        else if (replacement.status !== "published") {
          issues.add(map, ["replaced_by"], `"${item.replaced_by}" is not published`);
        }
      }
    }

    // Forms: one default, British or neutral; at least one lemma; no duplicates.
    const flagged = item.forms.filter((form) => form.default);
    if (flagged.length > 1) issues.add(map, ["forms"], "only one form can be the default");
    if (!item.forms.some((form) => form.type === "lemma")) {
      issues.add(map, ["forms"], "needs a lemma form");
    }
    const defaultForm = flagged[0] ?? item.forms.find((form) => form.type === "lemma");
    if (defaultForm?.region === "us") {
      issues.add(map, ["forms"], "the default form must be British or neutral, not US");
    }
    const seenForms = new Set<string>();
    for (const [index, form] of item.forms.entries()) {
      const normalised = normaliseTerm(form.form);
      if (seenForms.has(normalised))
        issues.add(map, ["forms", index, "form"], `duplicate form "${form.form}"`);
      seenForms.add(normalised);
    }

    // Senses.
    const senseKeys = new Set<string>();
    if (item.status !== "retired" && !item.senses.some((sense) => !sense.retired)) {
      issues.add(map, ["senses"], "needs at least one sense that isn't retired");
    }

    for (const [s, sense] of item.senses.entries()) {
      const at = (...path: Path): Path => ["senses", s, ...path];
      const senseId = `${item.id}.${sense.key}`;
      // Drafts get every quality check, so content is complete before it's reviewed; only the
      // review itself and links to published content are specific to published items.
      const checked = item.status !== "retired" && !sense.retired;
      const live = published && !sense.retired;
      if (senseKeys.has(sense.key))
        issues.add(map, at("key"), `duplicate sense key "${sense.key}"`);
      senseKeys.add(sense.key);

      if (sense.replaced_by !== undefined) {
        const target = sensesById.get(sense.replaced_by);
        if (!sense.retired)
          issues.add(map, at("replaced_by"), "only retired senses have a replacement");
        else if (!target)
          issues.add(map, at("replaced_by"), `unknown sense "${sense.replaced_by}"`);
        else if (target.sense.retired || target.item.status !== "published") {
          issues.add(map, at("replaced_by"), `"${sense.replaced_by}" is not published`);
        }
      }

      // Definition: short and not circular.
      const definitionWords = sense.definition.split(/\s+/).length;
      if (definitionWords > MAX_DEFINITION_WORDS) {
        issues.add(
          map,
          at("definition"),
          `${definitionWords} words; keep it to ${MAX_DEFINITION_WORDS} or fewer`,
        );
      }
      if (containsPhrase(normaliseTerm(sense.definition), normaliseTerm(item.headword))) {
        issues.add(map, at("definition"), `mustn't contain the headword "${item.headword}"`);
      }

      // Kind-specific requirements.
      if (sense.linker && item.kind !== "linker") {
        issues.add(map, at("linker"), "only linkers have linker details");
      }
      if (checked && item.kind === "linker" && !sense.linker) {
        issues.add(map, at("linker"), "linkers need connects, positions and punctuation");
      }
      if (
        checked &&
        item.kind === "preposition_pattern" &&
        sense.preposition_patterns.length === 0
      ) {
        issues.add(
          map,
          at("preposition_patterns"),
          "a preposition pattern item needs at least one pattern",
        );
      }
      if (checked && item.kind === "sentence_pattern" && sense.frames.length === 0) {
        issues.add(map, at("frames"), "a sentence pattern item needs at least one frame");
      }

      // Local child IDs are unique across the sense (`<sense>:<id>` is their global ID).
      const childIds = new Map<string, string>();
      const claim = (kind: string, id: string, path: Path) => {
        const previous = childIds.get(id);
        if (previous)
          issues.add(map, path, `ID "${id}" is already used by a ${previous} in this sense`);
        childIds.set(id, kind);
      };
      sense.examples.forEach((example, i) => claim("example", example.id, at("examples", i, "id")));
      sense.collocations.forEach((row, i) =>
        claim("collocation", row.id, at("collocations", i, "id")),
      );
      sense.preposition_patterns.forEach((row, i) =>
        claim("preposition pattern", row.id, at("preposition_patterns", i, "id")),
      );
      sense.frames.forEach((row, i) => claim("frame", row.id, at("frames", i, "id")));
      sense.mistakes.forEach((row, i) => claim("mistake", row.id, at("mistakes", i, "id")));

      // Examples.
      if (checked && sense.examples.length < MIN_EXAMPLES_PER_SENSE) {
        issues.add(map, at("examples"), `needs at least ${MIN_EXAMPLES_PER_SENSE} examples`);
      }
      if (
        checked &&
        sense.skills.includes("speaking") &&
        !sense.examples.some((e) => e.skill === "speaking")
      ) {
        issues.add(map, at("examples"), "is used in speaking, so it needs a speaking example");
      }
      for (const [e, example] of sense.examples.entries()) {
        const highlights = Array.isArray(example.highlight)
          ? example.highlight
          : [example.highlight];
        for (const [h, highlight] of highlights.entries()) {
          if (!example.text.toLowerCase().includes(highlight.toLowerCase())) {
            const path = Array.isArray(example.highlight)
              ? at("examples", e, "highlight", h)
              : at("examples", e, "highlight");
            issues.add(map, path, `"${highlight}" doesn't occur in the example text`);
          }
        }
        if (example.collocation && !sense.collocations.some((c) => c.id === example.collocation)) {
          issues.add(
            map,
            at("examples", e, "collocation"),
            `no collocation "${example.collocation}" in this sense`,
          );
        }
        if (example.pattern && !sense.preposition_patterns.some((p) => p.id === example.pattern)) {
          issues.add(
            map,
            at("examples", e, "pattern"),
            `no preposition pattern "${example.pattern}" in this sense`,
          );
        }
        if (example.source) {
          if (!sources.has(example.source)) {
            issues.add(map, at("examples", e, "source"), `unknown source "${example.source}"`);
          } else needSource("examples", at("examples", e, "source"), example.source);
        } else {
          needSource("examples", at("examples", e));
        }
      }

      // Collocations.
      for (const [c, collocation] of sense.collocations.entries()) {
        if (collocation.item && !items.has(collocation.item)) {
          issues.add(map, at("collocations", c, "item"), `unknown item "${collocation.item}"`);
        }
      }

      // Preposition patterns contain their base and preposition.
      for (const [p, row] of sense.preposition_patterns.entries()) {
        const pattern = normaliseTerm(row.pattern);
        if (!containsPhrase(pattern, normaliseTerm(row.base))) {
          issues.add(
            map,
            at("preposition_patterns", p, "pattern"),
            `must contain the base "${row.base}"`,
          );
        }
        if (!containsPhrase(pattern, normaliseTerm(row.preposition))) {
          issues.add(
            map,
            at("preposition_patterns", p, "pattern"),
            `must contain the preposition "${row.preposition}"`,
          );
        }
        if (row.mistake && !sense.mistakes.some((m) => m.id === row.mistake)) {
          issues.add(
            map,
            at("preposition_patterns", p, "mistake"),
            `no mistake "${row.mistake}" in this sense`,
          );
        }
      }

      // Frames: at least one literal part, at most one head.
      for (const [f, frame] of sense.frames.entries()) {
        const literal = frame.parts.filter((part) => "text" in part);
        if (literal.length === 0)
          issues.add(map, at("frames", f, "parts"), "needs at least one text part");
        if (literal.filter((part) => "head" in part && part.head).length > 1) {
          issues.add(map, at("frames", f, "parts"), "only one part can be the head");
        }
      }

      // Mistakes: wrong and right differ; American spelling is never a mistake.
      if (sense.mistakes.length > 0) needSource("mistakes", at("mistakes"));
      for (const [m, mistake] of sense.mistakes.entries()) {
        const wrong = normaliseTerm(mistake.wrong);
        // Punctuation mistakes differ only in punctuation, which normalising removes.
        const same =
          mistake.type === "punctuation"
            ? mistake.wrong === mistake.right
            : wrong === normaliseTerm(mistake.right);
        if (same) {
          issues.add(map, at("mistakes", m, "right"), "is the same as the wrong form");
        }
        const spelling = usSpellings.find((form) => containsPhrase(wrong, form));
        if (spelling) {
          issues.add(
            map,
            at("mistakes", m, "wrong"),
            `contains the US spelling "${spelling}", which is not a mistake`,
          );
        }
      }

      // Relations: targets exist, notes where required, no self or duplicate relations.
      if (sense.relations.length > 0) needSource("relations", at("relations"));
      for (const [r, relation] of sense.relations.entries()) {
        const path = at("relations", r);
        const target = sensesById.get(relation.to);
        related.add(senseId);
        if (relation.to === senseId) {
          issues.add(map, [...path, "to"], "a sense can't relate to itself");
          continue;
        }
        if (!target) {
          issues.add(map, [...path, "to"], `unknown sense "${relation.to}"`);
          continue;
        }
        if (live && (target.item.status !== "published" || target.sense.retired)) {
          issues.add(map, [...path, "to"], `"${relation.to}" is not published`);
        }
        if (RELATION_TYPES_NEEDING_NOTE.has(relation.type) && !relation.note) {
          issues.add(
            map,
            [...path, "note"],
            `required for ${relation.type} relations: explain the difference`,
          );
        }
        const pair = [senseId, relation.to].sort().join(" ↔ ");
        const key = `${relation.type}:${pair}`;
        const previous = relationPairs.get(key);
        if (previous) {
          issues.add(
            map,
            path,
            `${relation.type} relation ${pair} is already declared in ${previous}`,
          );
        }
        relationPairs.set(key, `${map.file}:${map.lineOf(path) ?? "?"}`);
        related.add(relation.to);
      }

      // Provenance of the prose fields.
      needSource("definitions", at("definition"));
      needSource("notes", at("best_when"));
    }
  }

  // Every sense of a relational kind relates to something, unless it says why not.
  for (const { data: item, map } of content.items) {
    if (item.status === "retired" || !KINDS_NEEDING_RELATIONS.has(item.kind)) continue;
    for (const [s, sense] of item.senses.entries()) {
      const senseId = `${item.id}.${sense.key}`;
      if (sense.retired || sense.standalone || related.has(senseId)) continue;
      issues.add(
        map,
        ["senses", s],
        "needs at least one relation, or `standalone` with the reason",
      );
    }
  }

  checkIntents(content.intents, sensesById, issues);
  checkWritingPrompts(content.writingPrompts, sources, issues);
  checkSpeakingQuestions(content.speakingQuestions, sources, issues);
  checkReadingPassages(content.readingPassages, sensesById, sources, issues);
  checkReadingTests(content.readingTests, content.readingPassages, issues);
  checkWritingModelAnswers(
    content.writingModelAnswers,
    content.writingPrompts.map((entry) => entry.data),
    sensesById,
    sources,
    issues,
  );
  checkSpeakingModelAnswers(
    content.speakingModelAnswers,
    content.speakingQuestions.map((entry) => entry.data),
    sensesById,
    sources,
    issues,
  );
}

/**
 * Writing model answers across files (content/README.md → Writing model answers): unique IDs, an
 * editorial source (answers are original), a review before publishing, a prompt the answer can
 * be shown with, a length that fits that prompt, senses a learner can reach, and replacements
 * that are published answers to the same task. Drafts get every check except the review;
 * retired answers keep their links.
 */
function checkWritingModelAnswers(
  answers: Entry<WritingModelAnswerFile>[],
  prompts: WritingPromptFile[],
  sensesById: Map<string, { item: ItemFile; sense: SenseFile }>,
  sources: Map<string, SourceFile>,
  issues: Issues,
) {
  const promptsById = new Map(prompts.map((prompt) => [prompt.id, prompt]));
  const answersById = new Map<string, WritingModelAnswerFile>();
  for (const { data, map } of answers) {
    if (answersById.has(data.id)) issues.add(map, ["id"], `duplicate model answer "${data.id}"`);
    answersById.set(data.id, data);
  }

  for (const { data: answer, map } of answers) {
    const live = answer.status !== "retired";
    const published = answer.status === "published";

    const source = sources.get(answer.source);
    if (!source) issues.add(map, ["source"], `unknown source "${answer.source}"`);
    else if (source.kind !== "editorial") {
      issues.add(
        map,
        ["source"],
        `model answers are original: source "${answer.source}" is not editorial`,
      );
    }

    if (published && (!answer.review.reviewer || !answer.review.on)) {
      issues.add(map, ["review"], "published model answers need a reviewer and a review date");
    }

    const prompt = promptsById.get(answer.prompt);
    if (!prompt) {
      issues.add(map, ["prompt"], `unknown writing prompt "${answer.prompt}"`);
    } else if (live && prompt.status === "retired") {
      issues.add(map, ["prompt"], `"${answer.prompt}" is retired`);
    } else if (published && prompt.status !== "published") {
      issues.add(map, ["prompt"], `"${answer.prompt}" is not published`);
    }

    // A model answer shows what a good response to its prompt looks like, so it keeps to the
    // prompt's length: at least the minimum, and not far beyond it. The intro isn't counted. The
    // words are counted as a learner's are.
    if (prompt && live) {
      const words = answer.paragraphs.reduce((total, p) => total + countWords(p), 0);
      const maximum = prompt.minimum_words + MODEL_ANSWER_LIMITS.wordsOverMinimum;
      if (words < prompt.minimum_words) {
        issues.add(
          map,
          ["paragraphs"],
          `has ${words} words; the prompt asks for at least ${prompt.minimum_words}`,
        );
      } else if (words > maximum) {
        issues.add(
          map,
          ["paragraphs"],
          `has ${words} words; keep it to ${maximum} or fewer for this prompt`,
        );
      }
    }

    checkAnnotationSenses(answer, map, sensesById, issues);

    if (answer.replaced_by !== undefined) {
      const replacement = answersById.get(answer.replaced_by);
      const replacementPrompt = replacement && promptsById.get(replacement.prompt);
      if (answer.status !== "retired") {
        issues.add(map, ["replaced_by"], "only retired model answers have a replacement");
      } else if (!replacement) {
        issues.add(map, ["replaced_by"], `unknown model answer "${answer.replaced_by}"`);
      } else if (replacement.status !== "published") {
        issues.add(map, ["replaced_by"], `"${answer.replaced_by}" is not published`);
      } else if (prompt && replacementPrompt && prompt.task_type !== replacementPrompt.task_type) {
        issues.add(map, ["replaced_by"], `"${answer.replaced_by}" answers a different task`);
      }
    }
  }
}

/** The senses a model answer's notes link must exist, and be reachable when the answer is. */
function checkAnnotationSenses(
  answer: Pick<WritingModelAnswerFile, "status" | "annotations">,
  map: SourceMap,
  sensesById: Map<string, { item: ItemFile; sense: SenseFile }>,
  issues: Issues,
) {
  for (const [i, annotation] of answer.annotations.entries()) {
    if (annotation.sense === undefined) continue;
    const path = ["annotations", i, "sense"];
    checkSenseLink(annotation.sense, path, answer.status, map, sensesById, issues);
  }
}

/** A linked sense exists, and is reachable when the content that links it is. */
function checkSenseLink(
  sense: string,
  path: Path,
  status: ItemFile["status"],
  map: SourceMap,
  sensesById: Map<string, { item: ItemFile; sense: SenseFile }>,
  issues: Issues,
) {
  const target = sensesById.get(sense);
  if (!target) issues.add(map, path, `unknown sense "${sense}"`);
  else if (status !== "retired" && (target.item.status === "retired" || target.sense.retired)) {
    issues.add(map, path, `"${sense}" is retired`);
  } else if (status === "published" && target.item.status !== "published") {
    issues.add(map, path, `"${sense}" is not published`);
  }
}

/**
 * Speaking model answers across files (content/README.md → Speaking model answers): the Writing
 * rules, with a length that fits the speaking time of the question's part.
 */
function checkSpeakingModelAnswers(
  answers: Entry<SpeakingModelAnswerFile>[],
  questions: SpeakingQuestionFile[],
  sensesById: Map<string, { item: ItemFile; sense: SenseFile }>,
  sources: Map<string, SourceFile>,
  issues: Issues,
) {
  const questionsById = new Map(questions.map((question) => [question.id, question]));
  const answersById = new Map(answers.map(({ data }) => [data.id, data]));

  for (const { data: answer, map } of answers) {
    const live = answer.status !== "retired";
    const published = answer.status === "published";

    const source = sources.get(answer.source);
    if (!source) issues.add(map, ["source"], `unknown source "${answer.source}"`);
    else if (source.kind !== "editorial") {
      issues.add(
        map,
        ["source"],
        `model answers are original: source "${answer.source}" is not editorial`,
      );
    }

    if (published && (!answer.review.reviewer || !answer.review.on)) {
      issues.add(map, ["review"], "published model answers need a reviewer and a review date");
    }

    const question = questionsById.get(answer.question);
    if (!question) {
      issues.add(map, ["question"], `unknown speaking question "${answer.question}"`);
    } else if (live && question.status === "retired") {
      issues.add(map, ["question"], `"${answer.question}" is retired`);
    } else if (published && question.status !== "published") {
      issues.add(map, ["question"], `"${answer.question}" is not published`);
    }

    if (question && live) {
      const words = answer.paragraphs.reduce((total, p) => total + countWords(p), 0);
      const [minimum, maximum] = SPEAKING_MODEL_ANSWER_WORDS[question.part];
      if (words < minimum || words > maximum) {
        const { label } = SPEAKING_PART_DEFAULTS[question.part];
        issues.add(
          map,
          ["paragraphs"],
          `has ${words} words; an answer to a ${label} has ${minimum} to ${maximum}`,
        );
      }
    }

    checkAnnotationSenses(answer, map, sensesById, issues);

    if (answer.replaced_by !== undefined) {
      const replacement = answersById.get(answer.replaced_by);
      const replacementPart = replacement && questionsById.get(replacement.question)?.part;
      if (live) {
        issues.add(map, ["replaced_by"], "only retired model answers have a replacement");
      } else if (!replacement) {
        issues.add(map, ["replaced_by"], `unknown model answer "${answer.replaced_by}"`);
      } else if (replacement.status !== "published") {
        issues.add(map, ["replaced_by"], `"${answer.replaced_by}" is not published`);
      } else if (question && replacementPart && question.part !== replacementPart) {
        issues.add(map, ["replaced_by"], `"${answer.replaced_by}" answers a different part`);
      }
    }
  }
}

/**
 * Writing prompts across files (content/README.md → Writing prompts): unique IDs and titles, an
 * editorial source (prompts are original, never adapted from published tests), a review before
 * publishing, and replacements that are published prompts of the same task. Drafts get every
 * check except the review, like items.
 */
function checkWritingPrompts(
  prompts: Entry<WritingPromptFile>[],
  sources: Map<string, SourceFile>,
  issues: Issues,
) {
  const promptsById = new Map<string, WritingPromptFile>();
  for (const { data, map } of prompts) {
    if (promptsById.has(data.id)) issues.add(map, ["id"], `duplicate writing prompt "${data.id}"`);
    promptsById.set(data.id, data);
  }

  const titles = new Map<string, string>();
  for (const { data: prompt, map } of prompts) {
    const source = sources.get(prompt.source);
    if (!source) issues.add(map, ["source"], `unknown source "${prompt.source}"`);
    else if (source.kind !== "editorial") {
      issues.add(
        map,
        ["source"],
        `writing prompts are original: source "${prompt.source}" is not editorial`,
      );
    }

    if (prompt.status === "published" && (!prompt.review.reviewer || !prompt.review.on)) {
      issues.add(map, ["review"], "published prompts need a reviewer and a review date");
    }

    if (prompt.replaced_by !== undefined) {
      const replacement = promptsById.get(prompt.replaced_by);
      if (prompt.status !== "retired") {
        issues.add(map, ["replaced_by"], "only retired prompts have a replacement");
      } else if (!replacement) {
        issues.add(map, ["replaced_by"], `unknown prompt "${prompt.replaced_by}"`);
      } else if (replacement.status !== "published") {
        issues.add(map, ["replaced_by"], `"${prompt.replaced_by}" is not published`);
      } else if (replacement.task_type !== prompt.task_type) {
        issues.add(map, ["replaced_by"], `"${prompt.replaced_by}" is a different task`);
      }
    }

    // Two live prompts with the same title would be indistinguishable in a prompt list.
    if (prompt.status !== "retired") {
      const title = normaliseTerm(prompt.title);
      const owner = titles.get(title);
      if (owner && owner !== prompt.id) {
        issues.add(map, ["title"], `title "${prompt.title}" is already used by "${owner}"`);
      }
      if (!owner) titles.set(title, prompt.id);
    }
  }
}

/**
 * Speaking questions across files (content/README.md → Speaking questions): unique IDs, an
 * editorial source (questions are original), a review before publishing, replacements that are
 * published questions of the same part, Part 3 questions that follow on from a Part 2 card a
 * learner can reach, and no question asked twice. Drafts get every check except the review.
 */
function checkSpeakingQuestions(
  questions: Entry<SpeakingQuestionFile>[],
  sources: Map<string, SourceFile>,
  issues: Issues,
) {
  const questionsById = new Map<string, SpeakingQuestionFile>();
  for (const { data, map } of questions) {
    if (questionsById.has(data.id)) {
      issues.add(map, ["id"], `duplicate speaking question "${data.id}"`);
    }
    questionsById.set(data.id, data);
  }

  const texts = new Map<string, string>();
  for (const { data: question, map } of questions) {
    const source = sources.get(question.source);
    if (!source) issues.add(map, ["source"], `unknown source "${question.source}"`);
    else if (source.kind !== "editorial") {
      issues.add(
        map,
        ["source"],
        `speaking questions are original: source "${question.source}" is not editorial`,
      );
    }

    if (question.status === "published" && (!question.review.reviewer || !question.review.on)) {
      issues.add(map, ["review"], "published questions need a reviewer and a review date");
    }

    if (question.replaced_by !== undefined) {
      const replacement = questionsById.get(question.replaced_by);
      if (question.status !== "retired") {
        issues.add(map, ["replaced_by"], "only retired questions have a replacement");
      } else if (!replacement) {
        issues.add(map, ["replaced_by"], `unknown question "${question.replaced_by}"`);
      } else if (replacement.status !== "published") {
        issues.add(map, ["replaced_by"], `"${question.replaced_by}" is not published`);
      } else if (replacement.part !== question.part) {
        issues.add(map, ["replaced_by"], `"${question.replaced_by}" is a different part`);
      }
    }

    // A Part 3 discussion follows on from its card, so the card must be reachable when it is.
    // Retired questions keep their link, like any reference to retired content.
    if (question.part === "part_3") {
      const card = questionsById.get(question.related_question);
      const at = ["related_question"];
      if (!card || card.part !== "part_2") {
        issues.add(map, at, `unknown Part 2 card "${question.related_question}"`);
      } else if (question.status !== "retired" && card.status === "retired") {
        issues.add(map, at, `"${question.related_question}" is retired`);
      } else if (question.status === "published" && card.status !== "published") {
        issues.add(map, at, `"${question.related_question}" is not published`);
      }
    }

    // The same question twice, even in different parts, would repeat itself in practice.
    // Compared without case, punctuation or question marks (`normaliseTerm` keeps "?").
    if (question.status !== "retired") {
      const normalised = normaliseTerm(question.question).replace(/\?/g, "").trim();
      const owner = texts.get(normalised);
      if (owner && owner !== question.id) {
        issues.add(map, ["question"], `same question as "${owner}"`);
      }
      if (!owner) texts.set(normalised, question.id);
    }
  }
}

/**
 * Reading passages across files (content/README.md → Reading passages): unique IDs and titles, an
 * editorial source (passages are original), a review before publishing, and replacements that are
 * published. Drafts get every check except the review.
 */
function checkReadingPassages(
  passages: Entry<ReadingPassageFile>[],
  sensesById: Map<string, { item: ItemFile; sense: SenseFile }>,
  sources: Map<string, SourceFile>,
  issues: Issues,
) {
  const byPassageId = new Map(passages.map(({ data }) => [data.id, data]));
  const titles = new Map<string, string>();
  for (const { data: passage, map } of passages) {
    const source = sources.get(passage.source);
    if (!source) issues.add(map, ["source"], `unknown source "${passage.source}"`);
    else if (source.kind !== "editorial") {
      issues.add(
        map,
        ["source"],
        `reading passages are original: source "${passage.source}" is not editorial`,
      );
    }

    if (passage.status === "published" && (!passage.review.reviewer || !passage.review.on)) {
      issues.add(map, ["review"], "published passages need a reviewer and a review date");
    }

    for (const [i, { phrase, sense }] of (passage.expressions ?? []).entries()) {
      checkSenseLink(sense, ["expressions", i, "sense"], passage.status, map, sensesById, issues);
      const item = sensesById.get(sense)?.item;
      const words = normaliseTerm(phrase);
      if (item && !item.forms.some(({ form }) => containsPhrase(words, normaliseTerm(form)))) {
        issues.add(map, ["expressions", i, "phrase"], `has no form of "${item.headword}"`);
      }
    }

    if (passage.replaced_by !== undefined) {
      const replacement = byPassageId.get(passage.replaced_by);
      if (passage.status !== "retired") {
        issues.add(map, ["replaced_by"], "only retired passages have a replacement");
      } else if (!replacement) {
        issues.add(map, ["replaced_by"], `unknown passage "${passage.replaced_by}"`);
      } else if (replacement.status !== "published") {
        issues.add(map, ["replaced_by"], `"${passage.replaced_by}" is not published`);
      }
    }

    if (passage.status !== "retired") {
      const title = normaliseTerm(passage.title);
      const owner = titles.get(title);
      if (owner) issues.add(map, ["title"], `same title as "${owner}"`);
      else titles.set(title, passage.id);
    }
  }
}

/**
 * Full practices (content/README.md → Full practice): three known passages, each in one test only,
 * from the easiest, that together have the real test's length and 40 questions. A published test
 * has published passages.
 */
function checkReadingTests(
  tests: Entry<ReadingTestFile>[],
  passages: Entry<ReadingPassageFile>[],
  issues: Issues,
) {
  const byPassageId = new Map(passages.map(({ data }) => [data.id, data]));
  const owners = new Map<string, string>();
  for (const { data: test, map } of tests) {
    const found: ReadingPassageFile[] = [];
    for (const [i, id] of test.passages.entries()) {
      const at = ["passages", i];
      const owner = owners.get(id);
      if (owner) issues.add(map, at, `"${id}" is already in "${owner}"`);
      owners.set(id, test.id);
      const passage = byPassageId.get(id);
      if (!passage) {
        issues.add(map, at, `unknown passage "${id}"`);
        continue;
      }
      found.push(passage);
      if (test.status === "published" && passage.status !== "published") {
        issues.add(map, at, `"${id}" is not published`);
      }
    }
    if (found.length !== test.passages.length) continue;

    const words = found.reduce((n, passage) => n + passageWords(passage), 0);
    if (words < TEST_WORDS[0] || words > TEST_WORDS[1]) {
      issues.add(
        map,
        ["passages"],
        `have ${words} words together; a test has ${TEST_WORDS.join(" to ")}`,
      );
    }
    const questions = found.reduce((n, { groups }) => n + countQuestions(groups), 0);
    if (questions !== TEST_QUESTIONS) {
      issues.add(
        map,
        ["passages"],
        `have ${questions} questions together; a test has ${TEST_QUESTIONS}`,
      );
    }
    const levels = found.map(({ difficulty }) => READING_DIFFICULTIES.indexOf(difficulty));
    if (levels.some((level, i) => i > 0 && level < levels[i - 1]!)) {
      issues.add(map, ["passages"], "get easier: put them in order, from the easiest");
    }
  }
}

function checkSlugs(items: Entry<ItemFile>[], issues: Issues) {
  const owners = new Map<string, string>();
  for (const { data: item, map } of items) {
    const slug = item.slug ?? item.id;
    const claim = (value: string, path: Path) => {
      const owner = owners.get(value);
      if (owner && owner !== item.id)
        issues.add(map, path, `slug "${value}" is already used by "${owner}"`);
      else if (owner === item.id) issues.add(map, path, `slug "${value}" is listed twice`);
      owners.set(value, item.id);
    };
    claim(slug, item.slug ? ["slug"] : ["id"]);
    for (const [index, previous] of (item.previous_slugs ?? []).entries()) {
      claim(previous, ["previous_slugs", index]);
    }
  }
}

function checkIntents(
  intents: Entry<IntentFile>[],
  sensesById: Map<string, { item: ItemFile; sense: SenseFile }>,
  issues: Issues,
) {
  const triggers = new Map<string, string>();
  for (const { data: intent, map } of intents) {
    for (const [t, trigger] of intent.triggers.entries()) {
      const normalised = normaliseTerm(trigger);
      const owner = triggers.get(normalised);
      if (owner) issues.add(map, ["triggers", t], `trigger "${trigger}" also selects "${owner}"`);
      triggers.set(normalised, intent.id);
    }
    const senses = new Set<string>();
    for (const [g, group] of intent.groups.entries()) {
      for (const [e, entry] of group.entries.entries()) {
        const path: Path = ["groups", g, "entries", e, "sense"];
        const target = sensesById.get(entry.sense);
        if (!target) issues.add(map, path, `unknown sense "${entry.sense}"`);
        // Draft entries wait for review: the engine shows only published senses.
        else if (target.item.status === "retired" || target.sense.retired) {
          issues.add(map, path, `"${entry.sense}" is retired`);
        }
        if (senses.has(entry.sense))
          issues.add(map, path, `"${entry.sense}" is already listed in this intent`);
        senses.add(entry.sense);
      }
    }
  }
}

/** Whole-word containment of normalised text: "responsible for" contains "for", not "or". */
function containsPhrase(haystack: string, needle: string) {
  return needle.length > 0 && ` ${haystack} `.includes(` ${needle} `);
}

/**
 * `check` on a mistake must find the mistake's own wrong sentence and nothing in text Lexora
 * publishes as correct (Phase 21). Passing isn't proof: a person still has to try to write a
 * correct sentence that holds the words.
 */
function checkMistakePatterns(
  content: {
    items: Entry<ItemFile>[];
    writingPrompts: Entry<WritingPromptFile>[];
    /** Both labs'. */
    modelAnswers: Entry<{ paragraphs: string[] }>[];
  },
  issues: Issues,
) {
  const checked = new Map<string, { patterns: string[]; map: SourceMap; path: Path }>();
  for (const { data: item, map } of content.items) {
    for (const [s, sense] of item.senses.entries()) {
      for (const [m, mistake] of sense.mistakes.entries()) {
        if (!mistake.check) continue;
        const path = ["senses", s, "mistakes", m, "check"];
        for (const [p, pattern] of mistake.check.entries()) {
          if (parsePattern(pattern)) continue;
          issues.add(map, [...path, p], `"${pattern}" must be lower-case words, "/" or "#"`);
        }
        const id = `${item.id}.${sense.key}#${mistake.id}`;
        checked.set(id, { patterns: mistake.check, map, path });
        const own = findMistakes(mistake.wrong, tokenise(mistake.wrong), [
          { id, patterns: mistake.check },
        ]);
        // A fragment ("responsible of") may lack the words around it that make a pattern safe.
        const sentence = /[.!?]$/.test(mistake.wrong);
        if (sentence && own.length === 0)
          issues.add(map, path, "doesn't find this mistake's own wrong form");
      }
    }
  }

  const correct = [
    ...content.items.flatMap(({ data }) =>
      data.senses.flatMap((sense) => [
        ...sense.mistakes.map((mistake) => mistake.right),
        ...sense.examples.map((example) => example.text),
        ...sense.collocations.map((collocation) => collocation.phrase),
      ]),
    ),
    ...content.writingPrompts.map(({ data }) => data.prompt),
    ...content.modelAnswers.flatMap(({ data }) => data.paragraphs),
  ];
  const all = [...checked].map(([id, { patterns }]) => ({ id, patterns }));
  for (const text of correct) {
    for (const { id, occurrences } of findMistakes(text, tokenise(text), all)) {
      const { map, path } = checked.get(id)!;
      issues.add(map, path, `finds "${occurrences[0]!.text}" in correct text: "${text}"`);
    }
  }
}

/**
 * `practice` on an example must describe a blank the example makes, and mustn't contradict the
 * content (specification §13): `accept` and `accept_preposition` only where that blank exists,
 * never repeating its expected answer or an authored wrong answer; `exclude` only for a blank the
 * example would otherwise make; `order` only words the exercise can show. Checked with the generator itself, on published senses.
 */
function checkPractice(sources: SourceFile[], items: Entry<ItemFile>[], issues: Issues) {
  for (const { data: item, map } of items) {
    if (!item.senses.some((sense) => sense.examples.some((example) => example.practice))) continue;
    const materials = practiceMaterialFromContent(
      buildRows({
        sources,
        items: [item],
        intents: [],
        writingPrompts: [],
        writingModelAnswers: [],
        speakingQuestions: [],
        speakingModelAnswers: [],
        readingPassages: [],
        readingTests: [],
      }),
    );
    for (const [s, sense] of item.senses.entries()) {
      const material = materials.find((m) => m.senseId === `${item.id}.${sense.key}`);
      for (const [e, example] of sense.examples.entries()) {
        const practice = example.practice;
        if (!practice || !material) continue;
        const at = (...path: Path): Path => ["senses", s, "examples", e, "practice", ...path];
        const id = `${material.senseId}:${example.id}`;
        // What the example makes with no practice data of its own.
        const plain: PracticeMaterial = {
          ...material,
          examples: material.examples
            .filter((x) => x.id === id)
            .map((x) => ({ ...x, accept: [], acceptPreposition: [], exclude: [] })),
        };
        // Every type, the rotation's or not: `exclude` can name the choose-the-word blanks too.
        const made = generateExercises(plain, 0, EXERCISE_TYPES);
        const blank = (type: PracticeBlank) => made.find((x) => x.prompt.type === type)?.key;

        for (const [field, type, values] of [
          ["accept", "term", practice.accept],
          ["accept_preposition", "preposition", practice.accept_preposition],
        ] as const) {
          if (!values) continue;
          const key = blank(type);
          if (!key || key.kind !== "typed") {
            issues.add(map, at(field), `this example makes no ${type} blank`);
            continue;
          }
          if (practice.exclude?.includes(type)) {
            issues.add(map, at(field), `has no effect: the ${type} blank is excluded`);
            continue;
          }
          for (const [i, value] of values.entries()) {
            const answer = normaliseAnswer(value);
            if (answer === normaliseAnswer(key.expected)) {
              issues.add(map, at(field, i), `"${value}" is already the expected answer`);
            } else if (key.mistakes.some((m) => m.answer === answer)) {
              issues.add(map, at(field, i), `"${value}" is an authored mistake for this blank`);
            }
          }
        }
        for (const [i, type] of (practice.exclude ?? []).entries()) {
          if (!blank(type))
            issues.add(map, at("exclude", i), `this example makes no ${type} blank`);
        }
        if (practice.order && !made.some((x) => x.prompt.type === "word_order")) {
          issues.add(map, at("order"), `can't be put in order: ${ORDER_RULE}`);
        }
      }
    }
  }
}
