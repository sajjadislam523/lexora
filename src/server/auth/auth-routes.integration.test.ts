import { randomBytes, randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { clearEmailsTo } from "../../../test/outbox";

/**
 * The Better Auth routes Lexora uses, over HTTP through Better Auth's real handler against
 * PostgreSQL: disabling the unused social and linked-account routes (DISABLED_AUTH_PATHS) must
 * leave every one of them answering as before. Skipped when no database is configured.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
const ORIGIN = new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").origin;

describe.skipIf(!hasDatabase)("Better Auth routes Lexora uses, over HTTP", () => {
  let mod: {
    auth: typeof import("@/server/auth/auth").auth;
    db: typeof import("@/server/db/client").db;
    schema: typeof import("@/server/db/schema");
  };
  const email = `it-routes-${randomUUID()}@lexora.test`;
  const password = randomBytes(12).toString("hex");

  beforeAll(async () => {
    mod = {
      auth: (await import("@/server/auth/auth")).auth,
      db: (await import("@/server/db/client")).db,
      schema: await import("@/server/db/schema"),
    };
  });

  afterAll(async () => {
    if (!mod) return;
    await mod.db.delete(mod.schema.users).where(eq(mod.schema.users.email, email));
    await clearEmailsTo(email);
    await mod.db.$client.end();
  });

  function call(path: string, init: { method?: string; body?: unknown; cookie?: string } = {}) {
    const method = init.method ?? (init.body === undefined ? "GET" : "POST");
    return mod.auth.handler(
      new Request(`${ORIGIN}/api/auth${path}`, {
        method,
        headers: {
          origin: ORIGIN,
          ...(init.body !== undefined && { "content-type": "application/json" }),
          ...(init.cookie && { cookie: init.cookie }),
        },
        ...(init.body !== undefined && { body: JSON.stringify(init.body) }),
      }),
    );
  }

  /** The session cookie a response set, as a request `cookie` header. */
  function sessionCookie(response: Response) {
    const cookie = response.headers
      .getSetCookie()
      .map((header) => header.split(";")[0]!)
      .find((pair) => /session_token=/.test(pair));
    expect(cookie).toBeDefined();
    return cookie!;
  }

  async function sessionUser(cookie: string) {
    const response = await call("/get-session", { cookie });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { user?: { email: string; name: string } } | null;
    return body?.user ?? null;
  }

  it("signs up, reads the session, updates the name and lists the account", async () => {
    const signUp = await call("/sign-up/email", {
      body: { name: "Route Learner", email, password },
    });
    expect(signUp.status).toBe(200);
    const cookie = sessionCookie(signUp);

    expect((await sessionUser(cookie))?.email).toBe(email);

    const update = await call("/update-user", { body: { name: "Renamed Learner" }, cookie });
    expect(update.status).toBe(200);
    expect((await sessionUser(cookie))?.name).toBe("Renamed Learner");

    const accounts = await call("/list-accounts", { cookie });
    expect(accounts.status).toBe(200);
    const rows = (await accounts.json()) as { providerId: string }[];
    expect(rows.map((row) => row.providerId)).toEqual(["credential"]);

    const sessions = await call("/list-sessions", { cookie });
    expect(sessions.status).toBe(200);
  });

  it("signs out, then signs in again with email and password", async () => {
    const signIn = await call("/sign-in/email", { body: { email, password } });
    expect(signIn.status).toBe(200);
    const cookie = sessionCookie(signIn);
    expect((await sessionUser(cookie))?.email).toBe(email);

    const signOut = await call("/sign-out", { body: {}, cookie });
    expect(signOut.status).toBe(200);
    expect(await sessionUser(cookie)).toBeNull();

    const wrong = await call("/sign-in/email", { body: { email, password: `wrong-${password}` } });
    expect(wrong.status).toBe(401);
  });

  it("still serves email verification and password reset", async () => {
    const signIn = await call("/sign-in/email", { body: { email, password } });
    const cookie = sessionCookie(signIn);

    const resend = await call("/send-verification-email", { body: { email }, cookie });
    expect(resend.status).toBe(200);

    const verify = await call("/verify-email?token=not-a-token");
    expect(verify.status).toBe(401);

    const request = await call("/request-password-reset", {
      body: { email, redirectTo: `${ORIGIN}/reset-password` },
    });
    expect(request.status).toBe(200);

    const reset = await call("/reset-password", {
      body: { token: "not-a-token", newPassword: randomBytes(12).toString("hex") },
    });
    expect(reset.status).toBe(400);
    expect(await reset.text()).toMatch(/INVALID_TOKEN|invalid token/i);

    await call("/sign-out", { body: {}, cookie });
  });

  it("reads the body of a route that is not disabled (the counter in the disabled-route test works)", async () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ email: "not-an-email" }));
    let reads = 0;
    const body = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          reads += 1;
          controller.enqueue(bytes);
          controller.close();
        },
      },
      { highWaterMark: 0 },
    );
    const response = await mod.auth.handler(
      new Request(`${ORIGIN}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN },
        body,
        duplex: "half",
      } as RequestInit),
    );
    expect(response.status).toBe(400);
    expect(reads).toBeGreaterThan(0);
  });
});
