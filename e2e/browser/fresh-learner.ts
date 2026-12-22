import { test as base, expect } from "@playwright/test";

import {
  type Learner,
  deleteLearners,
  prepareLocalDatabase,
  signUp,
  someIp,
  storageStateFor,
  withDatabase,
} from "../learners";

/**
 * `test` for the Writing journeys (P9.12b): each test signs up a learner of its own, from an address
 * of its own (sign-up allows three a minute per address), signed in through its storage state, and
 * deleted afterwards with its attempts. One shared learner wouldn't do: one journey signs out, which
 * ends the session for every page that shares it; the start button's journey needs a prompt with
 * no unfinished attempt; and the smoke test's learner must keep "No attempts yet". With a learner
 * each, every test passes alone and in any order.
 *
 * Any uncaught error in a page fails the test. The callbacks' second parameter is named `provide`:
 * the React hooks lint rule treats every call to a function named `use` as a hook.
 */
export const test = base.extend<{ learner: Learner; pageErrors: void }>({
  learner: async ({ baseURL }, provide) => {
    prepareLocalDatabase("the browser tests");
    if (!baseURL) throw new Error("playwright.config.ts must set baseURL.");
    // Without it the learner couldn't be deleted afterwards.
    if (!process.env.DATABASE_URL) {
      throw new Error("The browser tests need DATABASE_URL: the database the server uses.");
    }
    const learner = await signUp(baseURL, "E2E Browser Writer", { clientAddress: someIp() });
    try {
      await provide(learner);
    } finally {
      await withDatabase((sql) => deleteLearners(sql, [learner]));
    }
  },
  // Replaces the config's state file, which belongs to the smoke test's learner.
  storageState: async ({ learner, baseURL }, provide) => {
    await provide(storageStateFor(learner, baseURL!));
  },
  pageErrors: [
    async ({ page }, provide) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`${error.name}: ${error.message}`));
      await provide();
      // A request a test still holds would otherwise fail as the page closes.
      if (!page.isClosed()) await page.unrouteAll({ behavior: "ignoreErrors" });
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
