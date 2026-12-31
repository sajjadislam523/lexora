import type postgres from "postgres";

/**
 * A Reading passage the E2E suites add (P31.5), as `test-prompts.ts` does for Writing: its ID starts
 * `e2e-`, which no authored passage's can. Both global setups remove it before and after a run.
 */
const EVIDENCE = ["E2E the lamp was lit at dusk", "E2E the keeper kept a dog", "E2E blue paint"];

export const TEST_PASSAGE = {
  id: "e2e-reading-passage",
  title: "E2E passage: the harbour lamp",
  text: `In the harbour ${EVIDENCE[0]}. For company ${EVIDENCE[1]}. The door had ${EVIDENCE[2]}. The town relied on it.`,
  minutes: 20,
  evidence: EVIDENCE,
  /** A useful expression, shown only after checking: "rely on" is published language. */
  expression: { phrase: "relied on", sense: "rely-on.depend" },
  /** Each reason is in the answer key only. */
  reasons: ["E2E reason one.", "E2E reason two.", "E2E reason three."],
  /** One question of each type, answered right. */
  right: { lamp: "true", pet: "b", door: "blue" },
};

const [lamp, pet, door] = [0, 1, 2].map((i) => ({
  reason: TEST_PASSAGE.reasons[i],
  evidence: EVIDENCE[i],
}));
const GROUPS = [
  {
    type: "true_false_not_given",
    questions: [{ ...lamp, id: "lamp", statement: "E2E the lamp was lit.", answer: "true" }],
  },
  {
    type: "multiple_choice",
    questions: [
      {
        ...pet,
        id: "pet",
        question: "E2E which animal did the keeper have?",
        options: { a: "a cat", b: "a dog", c: "a bird", d: "a horse" },
        answer: "b",
      },
    ],
  },
  {
    type: "sentence_completion",
    max_words: 1,
    questions: [{ ...door, id: "door", sentence: "E2E the door was ___.", accept: ["blue"] }],
  },
];

/** One question or more of each type from Phase 34, in paragraphs with letters. */
export const NEWER_PASSAGE = {
  id: "e2e-reading-newer",
  title: "E2E passage: the harbour argued",
  paragraphs: [
    "E2E boats came every morning. They carried grey stone and left before noon.",
    "E2E storms closed the road twice. Nobody should build so close to the sea again.",
    "E2E today the pier is a museum, and visitors arrive by train from the city.",
  ],
  reason: "E2E newer reason.",
};

const newer = (evidence: string) => ({ reason: NEWER_PASSAGE.reason, evidence });
const NEWER_GROUPS = [
  {
    type: "matching_headings",
    headings: [
      "The weather and its consequences for everyone who lived near the water",
      "A daily trade",
      "A war",
      "A new use",
      "The price of fish",
    ],
    questions: [
      { ...newer("E2E boats came every morning."), id: "head-a", paragraph: "a", answer: "ii" },
      { ...newer("E2E storms closed the road twice."), id: "head-b", paragraph: "b", answer: "i" },
      { ...newer("the pier is a museum"), id: "head-c", paragraph: "c", answer: "iv" },
    ],
  },
  {
    type: "matching_information",
    questions: [
      { ...newer("grey stone"), id: "info", statement: "what the boats carried", answer: "a" },
    ],
  },
  {
    type: "yes_no_not_given",
    questions: [
      {
        ...newer("Nobody should build so close to the sea again."),
        id: "view",
        statement: "It is wise to build beside the sea.",
        answer: "no",
      },
    ],
  },
  {
    type: "summary_completion",
    max_words: 2,
    title: "E2E the harbour then and now",
    text: "Boats brought ___ in the morning. Storms closed the ___ twice, and today visitors come by ___.",
    questions: [
      { ...newer("They carried grey stone"), id: "sum-stone", accept: ["grey stone"] },
      { ...newer("E2E storms closed the road"), id: "sum-road", accept: ["road"] },
      { ...newer("arrive by train"), id: "sum-train", accept: ["train"] },
    ],
  },
];

/**
 * A full practice (Phase 35) of three short passages, with 14 questions. The first two have the
 * same question IDs, which real passages may have too.
 */
export const TEST_SITTING = {
  id: "e2e-reading-test",
  title: "E2E full practice",
  passages: [1, 2, 3].map((n) => ({
    id: `e2e-reading-part-${n}`,
    title: `E2E part ${n}`,
  })),
};

export async function removeTestPassages(sql: ReturnType<typeof postgres>) {
  await sql`delete from reading_sittings where test_id like 'e2e-%'`;
  await sql`delete from reading_tests where id like 'e2e-%'`;
  await sql`delete from reading_attempts where passage_id like 'e2e-%'`;
  await sql`delete from reading_passages where id like 'e2e-%'`;
}

/** Adds the published passage. Remove it with `removeTestPassages`. */
export async function addTestPassages(sql: ReturnType<typeof postgres>) {
  await sql`insert into reading_passages
    (id, title, summary, topic, difficulty, paragraphs, question_groups, expressions, suggested_minutes, status,
     source_id, authored_by)
    values (${TEST_PASSAGE.id}, ${TEST_PASSAGE.title}, 'E2E summary.', 'transport', 'intermediate',
            ${[TEST_PASSAGE.text]}, ${sql.json(GROUPS)}, ${sql.json([TEST_PASSAGE.expression])}, ${TEST_PASSAGE.minutes}, 'published', 'lexora-editorial',
            'e2e')`;
  await sql`insert into reading_passages
    (id, title, summary, topic, difficulty, paragraphs, question_groups, suggested_minutes, status, source_id,
     authored_by)
    values (${NEWER_PASSAGE.id}, ${NEWER_PASSAGE.title}, 'E2E summary.', 'transport', 'advanced',
            ${NEWER_PASSAGE.paragraphs}, ${sql.json(NEWER_GROUPS)}, 20, 'published', 'lexora-editorial', 'e2e')`;
  for (const [i, { id, title }] of TEST_SITTING.passages.entries()) {
    const last = i === 2;
    await sql`insert into reading_passages
      (id, title, summary, topic, difficulty, paragraphs, question_groups, suggested_minutes, status, source_id,
       authored_by)
      values (${id}, ${title}, 'E2E summary.', 'transport', 'intermediate',
              ${last ? NEWER_PASSAGE.paragraphs : [TEST_PASSAGE.text]}, ${sql.json(last ? NEWER_GROUPS : GROUPS)}, 20,
              'published', 'lexora-editorial', 'e2e')`;
  }
  await sql`insert into reading_tests (id, title, passage_ids, status)
    values (${TEST_SITTING.id}, ${TEST_SITTING.title}, ${TEST_SITTING.passages.map(({ id }) => id)}, 'published')`;
}
