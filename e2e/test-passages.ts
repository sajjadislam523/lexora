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

export async function removeTestPassages(sql: ReturnType<typeof postgres>) {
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
}
