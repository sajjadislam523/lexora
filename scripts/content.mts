/**
 * Content CLI (content/README.md):
 *
 *   pnpm content:check            validate content/ — no database needed (CI runs this)
 *   pnpm content:check --practice also list every review exercise, for the content review
 *   pnpm content:check --stats    also print exact counts of the published dataset
 *   pnpm content:import           validate, then import into DATABASE_URL in one transaction
 *   pnpm content:import --force   import even if the content is unchanged since the last release
 *
 * Runs under the `react-server` condition, like Next's server, so server-only modules load.
 */
import { execFileSync } from "node:child_process";

import nextEnv from "@next/env";

import { EXERCISE_HEADING } from "@/learning/exercise-text";
import { EXERCISE_TYPES, generateExercises } from "@/learning/exercises";
import { buildRows } from "@/server/content/build";
import { readContentDir } from "@/server/content/files";
import { importContent, UnsafeImportError } from "@/server/content/import";
import { practiceInventory, practiceMaterialFromContent } from "@/server/content/practice";
import { formatIssue, validateContent, type ValidatedContent } from "@/server/content/validate";
import { connect } from "@/server/db/connect";

import { ALLOW_REMOTE_DB, guardDatabaseTarget, RemoteDatabaseError } from "./database-target";

async function validate(): Promise<ValidatedContent | undefined> {
  const result = validateContent(await readContentDir());
  if (!result.ok) {
    for (const issue of result.issues) console.error(formatIssue(issue));
    const count = result.issues.length;
    console.error(`\n✗ ${count} content ${count === 1 ? "issue" : "issues"}`);
    return undefined;
  }
  const {
    items,
    intents,
    sources,
    writingPrompts,
    writingModelAnswers,
    speakingQuestions,
    speakingModelAnswers,
    readingPassages,
    readingTests,
  } = result.content;
  const senses = items.reduce((total, item) => total + item.senses.length, 0);
  console.log(
    `✓ content is valid: ${items.length} items, ${senses} senses, ${intents.length} intents, ${writingPrompts.length} writing prompts, ${writingModelAnswers.length} model answers, ${speakingQuestions.length} speaking questions, ${speakingModelAnswers.length} speaking model answers, ${readingPassages.length} reading passages, ${readingTests.length} reading tests, ${sources.length} sources`,
  );
  return result.content;
}

/**
 * What the content supports as review exercises (Phase 5): a summary line, a warning for any
 * sense with no exercise, and with `--practice` every exercise and the answers it accepts.
 */
function reportPractice(content: ValidatedContent) {
  const materials = practiceMaterialFromContent(buildRows(content));
  const inventory = practiceInventory(materials);
  const byType = EXERCISE_TYPES.map(
    (type) => `${inventory[type]} ${EXERCISE_HEADING[type].toLowerCase().replace(/\?$/, "")}`,
  );
  console.log(
    `✓ review exercises: ${inventory.total} (${byType.join(", ")}) for ${inventory.senses} senses`,
  );
  for (const senseId of inventory.withoutExercises) {
    console.warn(`  ⚠ ${senseId}: no review exercise (it reads as "no exercise yet")`);
  }
  if (!process.argv.includes("--practice")) return;
  for (const material of materials) {
    for (const { prompt, key } of generateExercises(material)) {
      const sentence = prompt.sentence
        ?.map((part) => (typeof part === "string" ? part : "___"))
        .join("");
      const options = prompt.options?.map((option) => `${option.id}) ${option.text}`).join("  |  ");
      const order =
        prompt.order &&
        `${prompt.order.before} [${prompt.order.words.join(" / ")}] ${prompt.order.after}`;
      const shown = [sentence ?? prompt.text ?? order, options].filter(Boolean).join("\n  ");
      const answers =
        key.kind === "typed"
          ? [
              `expected "${key.expected}"`,
              key.forms.length ? `forms ${key.forms.join(", ")}` : "",
              key.accepted.length ? `accepted ${key.accepted.join(", ")}` : "",
              key.mistakes.length ? `mistakes ${key.mistakes.map((m) => m.answer).join(", ")}` : "",
            ]
          : key.kind === "order"
            ? [`expected "${key.expected}"`]
            : [
                `correct ${key.correctOption}) "${key.expected}"`,
                ...key.wrong.map((w) => `${w.option}) ${w.mistakeId ?? "not an authored mistake"}`),
              ];
      console.log(`\n${prompt.id}\n  ${shown}\n  ${answers.filter(Boolean).join(" · ")}`);
    }
  }
}

/**
 * With `--stats`: exact counts of the published dataset (what learners can reach), for content
 * PRs. Retired senses and drafts are left out; relations are counted as authored (the importer
 * also writes each one's inverse).
 */
function reportStats(content: ValidatedContent) {
  const items = content.items.filter((item) => item.status === "published");
  const senses = items.flatMap((item) => item.senses.filter((sense) => !sense.retired));
  const sum = (count: (sense: (typeof senses)[number]) => number) =>
    senses.reduce((total, sense) => total + count(sense), 0);
  const tally = (values: string[]) => {
    const counts = new Map<string, number>();
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
    return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([k, n]) => `${k} ${n}`);
  };
  const prompts = content.writingPrompts.filter((prompt) => prompt.status === "published");
  const questions = content.speakingQuestions.filter((q) => q.status === "published");
  const taskOf = new Map(content.writingPrompts.map((p) => [p.id, p.task_type]));
  const answers = content.writingModelAnswers.filter((a) => a.status === "published");
  const partOf = new Map(content.speakingQuestions.map((q) => [q.id, q.part]));
  const speakingAnswers = content.speakingModelAnswers.filter((a) => a.status === "published");
  const examples = senses.flatMap((sense) => sense.examples);
  const accepted = examples.reduce(
    (n, e) => n + (e.practice?.accept?.length ?? 0) + (e.practice?.accept_preposition?.length ?? 0),
    0,
  );
  const lines = [
    `published items ${items.length}`,
    `senses ${senses.length}`,
    `examples ${examples.length}`,
    `collocations ${sum((s) => s.collocations.length)}`,
    `preposition patterns ${sum((s) => s.preposition_patterns.length)}`,
    `frames ${sum((s) => s.frames.length)}`,
    `mistakes ${sum((s) => s.mistakes.length)}`,
    `relations (authored) ${sum((s) => s.relations.length)}`,
    `accepted alternatives ${accepted}`,
    `intents ${content.intents.length}`,
    `items by kind: ${tally(items.map((item) => item.kind)).join(", ")}`,
    `senses by IELTS task: ${tally(senses.flatMap((s) => s.ielts.tasks)).join(", ")}`,
    `senses by function: ${tally(senses.flatMap((s) => s.functions ?? [])).join(", ")}`,
    `senses by topic: ${tally(senses.flatMap((s) => s.topics ?? [])).join(", ")}`,
    `writing prompts by task: ${tally(prompts.map((prompt) => prompt.task_type)).join(", ") || "none"}`,
    `writing prompts by essay type: ${tally(prompts.flatMap((p) => (p.task_type === "task_2" ? [p.essay_type] : []))).join(", ") || "none"}`,
    `model answers by task: ${tally(answers.map((a) => taskOf.get(a.prompt) ?? "unknown")).join(", ") || "none"}`,
    `speaking questions by part: ${tally(questions.map((q) => q.part)).join(", ") || "none"}`,
    `speaking model answers by part: ${tally(speakingAnswers.map((a) => partOf.get(a.question) ?? "unknown")).join(", ") || "none"}`,
  ];
  console.log(`\nPublished dataset\n${lines.map((line) => `  ${line}`).join("\n")}`);
}

async function check() {
  const content = await validate();
  if (!content) return 1;
  reportPractice(content);
  if (process.argv.includes("--stats")) reportStats(content);
  return 0;
}

async function importCommand() {
  const content = await validate();
  if (!content) return 1;

  // Read the remote override from the shell before any env file can supply it.
  const allowRemote = process.env[ALLOW_REMOTE_DB];
  nextEnv.loadEnvConfig(process.cwd());
  // Like migrations, imports use the direct (non-pooled) connection when one is configured.
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Copy .env.example to .env.local.");
    return 1;
  }
  // Local databases only, unless the shell names the remote host (scripts/database-target.ts).
  try {
    guardDatabaseTarget(url, "the content import", allowRemote);
  } catch (error) {
    if (!(error instanceof RemoteDatabaseError)) throw error;
    console.error(`✗ ${error.message}\n\nNothing was imported.`);
    return 1;
  }

  const db = connect(url, { max: 1 });
  try {
    const result = await importContent(db, content, {
      gitSha: gitSha(),
      force: process.argv.includes("--force"),
    });
    if (result.status === "unchanged") {
      console.log("✓ the database already has this content; nothing to import");
    } else {
      const counts = Object.entries(result.counts)
        .map(([name, count]) => `${count} ${name}`)
        .join(", ");
      console.log(`✓ imported release ${result.releaseId}: ${counts}`);
    }
    return 0;
  } catch (error) {
    if (error instanceof UnsafeImportError) {
      console.error(`✗ ${error.message}\n\nNothing was imported.`);
      return 1;
    }
    throw error;
  } finally {
    await db.$client.end();
  }
}

/** The commit the content came from, marked `-dirty` when content/ has uncommitted changes. */
function gitSha() {
  try {
    const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    const dirty = execFileSync("git", ["status", "--porcelain", "content"], { encoding: "utf8" });
    return dirty.trim() ? `${sha}-dirty` : sha;
  } catch {
    return undefined;
  }
}

const commands: Record<string, () => Promise<number>> = { check, import: importCommand };

const command = process.argv[2] ?? "";
const run = commands[command];
if (!run) {
  console.error(`Usage: pnpm content:<${Object.keys(commands).join("|")}>`);
  process.exit(2);
}
process.exit(await run());
