import type postgres from "postgres";

/**
 * Writing prompts that the E2E suite adds have IDs starting `e2e-`, which no authored prompt can
 * have. `removeTestPrompts` removes them all, with any attempts on them first (a prompt with attempts
 * can't be deleted). The global setup calls it before and after every run, and so do the files that
 * add prompts: if `pnpm content:import` refuses because of a leftover published `e2e-` prompt,
 * running the suite again clears it.
 *
 * `TEST_PROMPTS` is one published Task 1 prompt with a chart and one published Task 2 prompt, for
 * tests that walk a learner through the Writing Lab (P9.11) and for the browser tests that reuse
 * them (P9.12a). A file that needs them adds them with `addTestPrompts` in its `beforeAll` and
 * removes them with `removeTestPrompts`: they aren't added once for the whole run, because other
 * files remove every `e2e-` prompt before and after themselves. The text is plain ASCII, so a test
 * can look for it in a page as it is written here.
 */
export const TEST_PROMPTS = {
  task1: {
    id: "e2e-task-1",
    taskType: "task_1",
    essayType: null,
    title: "E2E Task 1 chart",
    question: "E2E question: the graph gives the average wait at city clinics from 2010 to 2020.",
    minimumWords: 150,
    suggestedMinutes: 20,
    chartTitle: "E2E average clinic waits, 2010 to 2020",
  },
  task2: {
    id: "e2e-task-2",
    taskType: "task_2",
    essayType: "opinion",
    title: "E2E Task 2 essay",
    question: "E2E question: more people now work from home. Is this a good change for them?",
    minimumWords: 250,
    suggestedMinutes: 40,
  },
} as const;

/** A complete line graph, so a Task 1 page can draw it. */
const TEST_CHART = {
  kind: "line",
  title: TEST_PROMPTS.task1.chartTitle,
  text_alternative: "Average waits fell from 30 minutes in 2010 to 12 minutes in 2020.",
  category_axis: { label: "Year", categories: ["2010", "2015", "2020"] },
  value_axis: { label: "Average wait", unit: "minutes" },
  series: [{ id: "clinics", label: "City clinics", values: [30, 21, 12] }],
};

export async function removeTestPrompts(sql: ReturnType<typeof postgres>) {
  await sql`delete from writing_attempts where prompt_id like 'e2e-%'`;
  await sql`delete from writing_model_answers where prompt_id like 'e2e-%'`;
  await sql`delete from writing_prompts where id like 'e2e-%'`;
}

/** Every test prompt's published model answer (P10.10). Its own words, as it appears in the page. */
export const TEST_MODEL_ANSWER = {
  intro: "E2E introduction to the model answer.",
  text: "E2E model answer: one clear sentence.",
};

/**
 * Adds `TEST_PROMPTS`, both published and each with a published model answer. Remove them with
 * `removeTestPrompts`.
 */
export async function addTestPrompts(sql: ReturnType<typeof postgres>) {
  for (const prompt of [TEST_PROMPTS.task1, TEST_PROMPTS.task2]) {
    const visual = prompt.taskType === "task_1" ? sql.json(TEST_CHART) : null;
    await sql`insert into writing_prompts
      (id, task_type, essay_type, title, prompt, instructions, topic, difficulty, minimum_words,
       suggested_minutes, visual, status, source_id, authored_by)
      values (${prompt.id}, ${prompt.taskType}, ${prompt.essayType}, ${prompt.title}, ${prompt.question},
              'Instructions', ${prompt.taskType === "task_1" ? "health" : "work"}, 'intermediate',
              ${prompt.minimumWords}, ${prompt.suggestedMinutes}, ${visual}, 'published',
              'lexora-editorial', 'e2e')`;
    await sql`insert into writing_model_answers
      (id, prompt_id, content, intro, annotations, editorial_band_label, status, source_id,
       authored_by)
      values (${`${prompt.id}-answer`}, ${prompt.id}, ${TEST_MODEL_ANSWER.text},
              ${TEST_MODEL_ANSWER.intro}, ${sql.json([])}, 7.5, 'published', 'lexora-editorial',
              'e2e')`;
  }
}
