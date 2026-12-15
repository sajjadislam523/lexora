import type postgres from "postgres";

/**
 * Writing prompts that the E2E suite adds have IDs starting `e2e-`, which no authored prompt can
 * have. This removes them all, with any attempts on them first (a prompt with attempts can't be
 * deleted). The suite calls it before and after every run: if `pnpm content:import` refuses
 * because of a leftover published `e2e-` prompt, running the suite again clears it.
 */
export async function removeTestPrompts(sql: ReturnType<typeof postgres>) {
  await sql`delete from writing_attempts where prompt_id like 'e2e-%'`;
  await sql`delete from writing_prompts where id like 'e2e-%'`;
}
