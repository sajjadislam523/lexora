import type { TestProject } from "vitest/node";

import {
  type Learner,
  deleteLearners,
  prepareLocalDatabase,
  signUp,
  withDatabase,
} from "./learners";
import { removeTestPassages } from "./test-passages";
import { removeTestPrompts } from "./test-prompts";
import { removeTestQuestions } from "./test-questions";

/**
 * Two throwaway learners for the whole E2E run, signed up once over HTTP (sign-up is rate limited
 * to three a minute) and deleted afterwards. Tests read them with `inject("learners")`.
 */
export type { Learner };

declare module "vitest" {
  export interface ProvidedContext {
    learners: [Learner, Learner];
  }
}

prepareLocalDatabase("the E2E suite");

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default async function setup(project: TestProject) {
  // Left over from a run that was killed: a published one would make `content:import` refuse.
  await withDatabase(removeTestPrompts);
  await withDatabase(removeTestQuestions);
  await withDatabase(removeTestPassages);
  const learners: [Learner, Learner] = [
    await signUp(BASE_URL, "E2E Learner A"),
    await signUp(BASE_URL, "E2E Learner B"),
  ];
  project.provide("learners", learners);

  return () =>
    withDatabase(async (sql) => {
      await deleteLearners(sql, learners);
      await removeTestPrompts(sql);
      await removeTestQuestions(sql);
      await removeTestPassages(sql);
    });
}
