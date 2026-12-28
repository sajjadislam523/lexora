import type postgres from "postgres";

/**
 * Speaking questions the E2E suites add (P11.10), as `test-prompts.ts` does for Writing: IDs start
 * `e2e-`, which no authored question can have. Both global setups remove them before and after a
 * run, so a run that was killed never leaves a published one, which would make `content:import`
 * refuse. The text is plain ASCII, so a test can look for it as it is written here.
 */
export const TEST_CARD = {
  id: "e2e-part-2-card",
  question: "E2E card: describe a quiet place in your town.",
  points: ["E2E where it is", "E2E when you go there", "E2E why you like it"],
};

/** The card's published model answer (Phase 28). */
export const TEST_ANSWER = "E2E model answer: a small park behind the library.";

export async function removeTestQuestions(sql: ReturnType<typeof postgres>) {
  await sql`delete from speaking_attempts where question_id like 'e2e-%'`;
  await sql`delete from speaking_model_answers where question_id like 'e2e-%'`;
  await sql`delete from speaking_questions where id like 'e2e-%'`;
}

/** Adds the published card and its model answer. Remove them with `removeTestQuestions`. */
export async function addTestQuestions(sql: ReturnType<typeof postgres>) {
  await sql`insert into speaking_questions
    (id, part, topic, difficulty, question, cue_card_points, follow_up_questions,
     preparation_seconds, speaking_seconds, status, source_id, authored_by)
    values (${TEST_CARD.id}, 'part_2', 'cities', 'intermediate', ${TEST_CARD.question},
            ${TEST_CARD.points}, ${[] as string[]}, 60, 120, 'published', 'lexora-editorial',
            'e2e')`;
  await sql`insert into speaking_model_answers
    (id, question_id, content, annotations, status, source_id, authored_by)
    values (${`${TEST_CARD.id}-answer`}, ${TEST_CARD.id}, ${TEST_ANSWER}, '[]'::jsonb, 'published',
            'lexora-editorial', 'e2e')`;
}
