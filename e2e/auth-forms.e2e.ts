import { describe, expect, inject, it } from "vitest";

/**
 * The account forms as a real server sends them, before the browser runs any script. A form the
 * browser sends by itself would otherwise put the email and password in the address.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

describe("account and Settings forms before the page is ready", () => {
  it.each(["/sign-in", "/sign-up", "/forgot-password", "/reset-password"])(
    "%s sends its form by POST, and only once the page is ready",
    async (path) => {
      const html = await (await fetch(`${BASE_URL}${path}`)).text();
      const form = html.match(/<form[^>]*>/g) ?? [];
      expect(form).toHaveLength(1);
      expect(form[0]).toMatch(/ method="post"/);
      const submit = html.match(/<button[^>]*type="submit"[^>]*>/g) ?? [];
      expect(submit).toHaveLength(1);
      expect(submit[0]).toMatch(/ disabled=""/);
    },
  );

  it.each(["/sign-in?next=%2Fhome", "/sign-up", "/forgot-password", "/reset-password"])(
    "answers a form the browser sent to %s with the page again, without the values",
    async (path) => {
      const response = await fetch(`${BASE_URL}${path}`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ email: "nobody@lexora.test", password: "not-a-password-1" }),
        redirect: "manual",
      });
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toMatch(/<form[^>]* method="post"/);
      expect(html).not.toContain("nobody@lexora.test");
      expect(html).not.toContain("not-a-password-1");
    },
  );

  it("sends the Settings forms by POST, so a learner's details stay out of the address", async () => {
    const [learner] = inject("learners");
    const html = await (
      await fetch(`${BASE_URL}/settings`, { headers: { cookie: learner.cookie } })
    ).text();
    const forms = html.match(/<form[^>]*>/g) ?? [];
    expect(forms.length).toBeGreaterThanOrEqual(2);
    for (const form of forms) expect(form).toMatch(/ method="post"/);
  });
});
