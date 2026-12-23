import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PROTECTED_ROUTES } from "../src/lib/auth-constants";
import { THEME_SCRIPT, THEME_SCRIPT_HASH } from "../src/lib/theme-script";
import { deleteLearners, type Learner, signUp, someIp, withDatabase } from "./learners";

/**
 * What every endpoint and page refuses, over HTTP (P13.5). The endpoints are found in
 * `src/app/api`, so a new one is checked without being added here: one that changes something must
 * refuse another site and a visitor, before it reads anything else. Each endpoint's own tests cover
 * ownership, its schema and its rate limit.
 */
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ORIGIN = new URL(BASE_URL).origin;
const SOME_ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const API = "src/app/api";

/** `/api/writing/attempts/<id>` for each route file, with the methods it exports. */
const endpoints = readdirSync(API, { recursive: true, encoding: "utf8" })
  .map((file) => file.replaceAll("\\", "/"))
  // Better Auth's own routes: e2e/auth-routes.e2e.ts and e2e/account-email.e2e.ts.
  .filter((file) => file.endsWith("/route.ts") && !file.startsWith("auth/"))
  .flatMap((file) => {
    const methods = [
      ...readFileSync(join(API, file), "utf8").matchAll(
        /export (?:(?:async )?function|const) (GET|POST|PUT|PATCH|DELETE)\b/g,
      ),
    ];
    // Never skip a file quietly because it exports its methods some other way.
    if (methods.length === 0) throw new Error(`No endpoint found in ${API}/${file}`);
    return methods.map(([, method]) => ({
      method: method!,
      path: `/api/${file.replace("/route.ts", "").replace(/\[\w+\]/g, SOME_ID)}`,
    }));
  });
const writes = endpoints.filter(({ method }) => method !== "GET");

// A learner of its own: each refusal counts towards its limits, which the other files' learners
// need for themselves.
let learner: Learner;
beforeAll(async () => {
  learner = await signUp(BASE_URL, "E2E Security", { clientAddress: someIp() });
});
afterAll(() => withDatabase((sql) => deleteLearners(sql, [learner])));

const send = (path: string, method: string, headers: Record<string, string>, body?: string) =>
  fetch(BASE_URL + path, { method, headers, body });

describe("every endpoint", () => {
  it("is found", () => {
    expect(writes.length).toBeGreaterThanOrEqual(10);
  });

  it.each(writes)("$method $path refuses a request from another site", async (endpoint) => {
    for (const origin of ["https://evil.example", "null"]) {
      const response = await send(endpoint.path, endpoint.method, {
        origin,
        cookie: learner.cookie,
      });
      expect(response.status, origin).toBe(403);
    }
  });

  it.each(endpoints)("$method $path refuses a visitor and a made-up session", async (endpoint) => {
    for (const cookie of ["", "lexora.session_token=made.up"]) {
      const response = await send(endpoint.path, endpoint.method, { origin: ORIGIN, cookie });
      expect(response.status, cookie).toBe(401);
      expect(response.headers.get("cache-control")).toContain("no-store");
    }
  });

  it.each(writes.filter(({ method, path }) => method !== "DELETE" && !path.includes("/bank/")))(
    "$method $path refuses a body that is too large, isn't JSON or has the wrong shape",
    async (endpoint) => {
      const bodies = [JSON.stringify({ text: "a".repeat(2_000_000) }), "{", "[]", '{"userId":"x"}'];
      for (const body of bodies) {
        const response = await send(
          endpoint.path,
          endpoint.method,
          { origin: ORIGIN, cookie: learner.cookie, "content-type": "application/json" },
          body,
        );
        expect(response.status, body.slice(0, 20)).toBe(400);
      }
    },
  );
});

describe("Content-Security-Policy", () => {
  const nonceOf = (policy: string | null) => /'nonce-([^']+)'/.exec(policy ?? "")?.[1];

  it("gives each signed-in page its own nonce, on every script but the theme's, 404s too", async () => {
    const seen = new Set<string>();
    const paths = [
      ...PROTECTED_ROUTES,
      ...PROTECTED_ROUTES.map((route) => `${route}/no-such-page`),
    ];
    for (const path of paths) {
      const response = await fetch(BASE_URL + path, { headers: { cookie: learner.cookie } });
      if (path.endsWith("/no-such-page")) expect(response.status, path).toBe(404);
      const policy = response.headers.get("content-security-policy");
      const nonce = nonceOf(policy);
      expect(nonce, path).toBeTruthy();
      expect(policy, path).not.toMatch(/script-src[^;]*unsafe/);
      seen.add(nonce!);
      const html = await response.text();
      // The theme script is allowed by its hash instead: exactly one, unchanged on its way here.
      // A 404's document is an empty shell that React fills in, and it carries the script too.
      const theme = `<script>${THEME_SCRIPT}</script>`;
      expect(html.split(theme).length - 1, path).toBe(1);
      expect(policy, path).toContain(`'${THEME_SCRIPT_HASH}'`);
      const scripts = html.replace(theme, "").match(/<script\b[^>]*>/g) ?? [];
      expect(scripts.length, path).toBeGreaterThan(0);
      for (const script of scripts) expect(script, path).toContain(`nonce="${nonce}"`);
    }
    expect(seen.size).toBe(paths.length);
  });

  it("covers public and account pages without a nonce, so public pages stay static", async () => {
    const paths = [
      ...["/", "/explore", "/language/significant", "/sign-in"],
      ...["/no-such-page", "/language/not-a-real-item"],
    ];
    for (const path of paths) {
      const response = await fetch(BASE_URL + path);
      const policy = response.headers.get("content-security-policy");
      expect(policy, path).toContain("default-src 'self'");
      expect(nonceOf(policy), path).toBeUndefined();
      expect(policy, path).not.toContain("sha256-");
      const html = await response.text();
      expect(html.split(`<script>${THEME_SCRIPT}</script>`).length - 1, path).toBe(1);
    }
    const cache = (await fetch(BASE_URL + "/")).headers.get("x-nextjs-cache");
    expect(cache).toMatch(/HIT|STALE|PRERENDER/);
  });
});
