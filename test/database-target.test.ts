import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ALLOW_REMOTE_DB,
  databaseTarget,
  guardDatabaseTarget,
  guardLocalOnly,
  RemoteDatabaseError,
} from "../scripts/database-target";

/**
 * The local-database guard (scripts/database-target.ts). Nothing here connects to a database:
 * the remote hosts are fake, and the commands below refuse before opening a connection — the
 * remote host is on the reserved `.invalid` domain (RFC 6761), so even a broken guard couldn't
 * reach a real server.
 */
const SECRET = "s3cret-pw";
const NEON = `postgres://neondb_owner:${SECRET}@ep-example-host-a1b2c3d4-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require`;
const FAKE_REMOTE = `postgres://owner:${SECRET}@remote-db.invalid:5432/neondb`;

const allowed = (url: string, override?: string) =>
  guardDatabaseTarget(url, "a test", override, () => {});

describe("databaseTarget", () => {
  it.each([
    "postgres://lexora@localhost:5432/lexora",
    "postgresql://lexora:pw@127.0.0.1:5432/lexora",
    "postgres://lexora@[::1]:5432/lexora",
    "postgres://LOCALHOST/lexora",
    "postgres:///lexora?host=/var/run/postgresql",
  ])("treats %s as local", (url) => {
    expect(databaseTarget(url, "").local).toBe(true);
  });

  it.each([
    NEON,
    "postgres://lexora@db.example.com:5432/lexora",
    "postgres://lexora@localhost.evil.example/lexora",
    "postgres://lexora@127.0.0.1.nip.io/lexora",
    "postgres://lexora@10.0.0.5/lexora",
    "postgres://lexora@localhost/lexora?host=db.example.com",
    // postgres.js connects to the URL's host; `?host=` doesn't replace it.
    "postgres://lexora@remote-db.invalid/lexora?host=localhost",
    "postgres://lexora@remote-db.invalid/lexora?host=/var/run/postgresql",
    // postgres.js reads several hosts after the first `@`; the WHATWG parser, after the last.
    "postgres://x:pw@remote-db.invalid,@localhost/lexora",
    "postgres://lexora@localhost%2Cremote-db.invalid/lexora",
    "not a url",
    "postgres://lexora@localhost/%",
  ])("treats %s as remote", (url) => {
    expect(databaseTarget(url, "").local).toBe(false);
  });

  it("names the host and database without credentials", () => {
    expect(databaseTarget(NEON)).toEqual({
      host: "ep-example-host-a1b2c3d4-pooler.us-east-1.aws.neon.tech",
      database: "neondb",
      local: false,
    });
  });

  it("allows the CI database from the workflow", () => {
    const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
    const url = /DATABASE_URL:\s*(\S+)/.exec(workflow)?.[1];
    expect(url).toBeDefined();
    expect(databaseTarget(url!).local).toBe(true);
  });
});

describe("databaseTarget with PGHOST (P14.2)", () => {
  it("uses PGHOST when the URL names no host, as postgres.js does", () => {
    expect(databaseTarget("postgres:///lexora", "remote-db.invalid")).toEqual({
      host: "remote-db.invalid",
      database: "lexora",
      local: false,
    });
    expect(databaseTarget("postgres:///lexora", "localhost")).toMatchObject({ local: true });
    expect(databaseTarget("postgres:///lexora", "/var/run/postgresql")).toMatchObject({
      local: true,
    });
    expect(databaseTarget("postgres:///lexora", "")).toMatchObject({ local: true });
  });

  it("doesn't let `?host=` stand in for a remote PGHOST", () => {
    expect(
      databaseTarget("postgres:///lexora?host=/var/run/postgresql", "remote-db.invalid"),
    ).toMatchObject({ host: "remote-db.invalid", local: false });
    expect(databaseTarget("postgres:///lexora?host=localhost", "remote-db.invalid")).toMatchObject({
      local: false,
    });
  });

  it("ignores PGHOST when the URL names a host", () => {
    expect(databaseTarget("postgres://lexora@localhost/lexora", "remote-db.invalid")).toMatchObject(
      { host: "localhost", local: true },
    );
  });

  it("is local only if every one of several hosts is", () => {
    expect(databaseTarget("postgres:///lexora", "localhost,127.0.0.1")).toMatchObject({
      local: true,
    });
    expect(databaseTarget("postgres:///lexora", "localhost,remote-db.invalid")).toMatchObject({
      local: false,
    });
  });
});

describe("guardDatabaseTarget", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows a local database and does nothing without a URL", () => {
    expect(allowed("postgres://lexora@localhost:5432/lexora")).toMatchObject({ local: true });
    expect(allowed("postgres://lexora@127.0.0.1:5432/lexora")).toMatchObject({ local: true });
    expect(guardDatabaseTarget(undefined, "a test", undefined)).toBeUndefined();
  });

  it("refuses a remote database by default, naming only its host", () => {
    expect(() => allowed(NEON)).toThrow(RemoteDatabaseError);
    try {
      allowed(NEON);
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain("ep-example-host-a1b2c3d4-pooler.us-east-1.aws.neon.tech");
      expect(message).toContain(ALLOW_REMOTE_DB);
      expect(message).not.toContain(SECRET);
      expect(message).not.toContain("neondb_owner");
    }
  });

  it("refuses an unreadable URL without echoing it", () => {
    expect(() => allowed(`postgres://u:${SECRET}@exa mple`)).toThrow(RemoteDatabaseError);
    expect(() => allowed(`postgres://u:${SECRET}@exa mple`)).not.toThrow(SECRET);
  });

  it("allows a remote database only when the override names that exact host, and warns", () => {
    const warn = vi.fn();
    const host = "ep-example-host-a1b2c3d4-pooler.us-east-1.aws.neon.tech";
    expect(guardDatabaseTarget(NEON, "a test", host, warn)).toMatchObject({ host, local: false });
    expect(warn).toHaveBeenCalledOnce();
    const message = warn.mock.calls[0]![0] as string;
    expect(message).toContain("REMOTE DATABASE");
    expect(message).toContain(host);
    expect(message).not.toContain(SECRET);
  });

  it.each(["1", "true", "yes", "other-host.neon.tech", "neon.tech", ""])(
    "refuses a remote database when the override is %j",
    (override) => {
      expect(() => allowed(NEON, override)).toThrow(RemoteDatabaseError);
    },
  );

  it("isn't bypassed by CI", () => {
    vi.stubEnv("CI", "true");
    vi.stubEnv("GITHUB_ACTIONS", "true");
    expect(() => allowed(NEON)).toThrow(RemoteDatabaseError);
  });
});

describe("guardLocalOnly (P14.1)", () => {
  const HOST = "ep-example-host-a1b2c3d4-pooler.us-east-1.aws.neon.tech";
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows a local database and does nothing without a URL", () => {
    expect(guardLocalOnly("postgres://lexora@localhost:5432/lexora", "a test")).toMatchObject({
      local: true,
    });
    expect(guardLocalOnly("postgres://lexora@[::1]:5432/lexora", "a test")).toMatchObject({
      local: true,
    });
    expect(guardLocalOnly(undefined, "a test")).toBeUndefined();
  });

  it("refuses a remote database even when the shell's override names that exact host", () => {
    vi.stubEnv(ALLOW_REMOTE_DB, HOST);
    expect(() => guardLocalOnly(NEON, "the test suite")).toThrow(RemoteDatabaseError);
    try {
      guardLocalOnly(NEON, "the test suite");
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain(`Refusing to run the test suite against ${HOST}`);
      expect(message).toContain(`${ALLOW_REMOTE_DB} doesn't apply`);
      expect(message).not.toContain(SECRET);
      expect(message).not.toContain("neondb_owner");
    }
  });

  it("refuses an unreadable URL without echoing it", () => {
    const url = `postgres://u:${SECRET}@exa mple`;
    expect(() => guardLocalOnly(url, "a test")).toThrow(RemoteDatabaseError);
    expect(() => guardLocalOnly(url, "a test")).not.toThrow(SECRET);
  });
});

/**
 * The real commands, with a fake remote DATABASE_URL in the environment (it takes precedence over
 * .env.local in every loader) and no override. Each must refuse before connecting.
 */
describe("the guarded commands refuse a remote database", () => {
  const env = () => {
    const { [ALLOW_REMOTE_DB]: _override, ...rest } = process.env;
    return { ...rest, DATABASE_URL: FAKE_REMOTE, DATABASE_URL_UNPOOLED: FAKE_REMOTE };
  };
  const refused = (command: string, args: string[]) => {
    try {
      execFileSync(command, args, { env: env(), encoding: "utf8", stdio: "pipe", timeout: 60_000 });
    } catch (error) {
      const { status, stdout, stderr } = error as {
        status: number;
        stdout: string;
        stderr: string;
      };
      return { status, output: `${stdout}${stderr}` };
    }
    throw new Error(`${command} ${args.join(" ")} ran against a remote database`);
  };

  it.each([
    ["drizzle-kit migrate", "pnpm", ["exec", "drizzle-kit", "migrate"]],
    ["content:import", "pnpm", ["content:import"]],
    [
      "the test suite (test/setup.ts)",
      "pnpm",
      ["exec", "vitest", "run", "src/language/normalise.test.ts"],
    ],
  ])(
    "%s",
    (_, command, args) => {
      const { status, output } = refused(command, args as string[]);
      expect(status).not.toBe(0);
      expect(output).toContain("Refusing to run");
      expect(output).toContain("remote-db.invalid");
      expect(output).not.toContain(SECRET);
    },
    90_000,
  );

  // A shell left with the override set after a production step (P14.1).
  it("the test suite, even with the override naming the remote host", () => {
    let result: { status: number; output: string } | undefined;
    try {
      execFileSync("pnpm", ["exec", "vitest", "run", "src/language/normalise.test.ts"], {
        env: { ...env(), [ALLOW_REMOTE_DB]: "remote-db.invalid" },
        encoding: "utf8",
        stdio: "pipe",
        timeout: 60_000,
      });
    } catch (error) {
      const { status, stdout, stderr } = error as {
        status: number;
        stdout: string;
        stderr: string;
      };
      result = { status, output: `${stdout}${stderr}` };
    }
    expect(result, "the test suite ran against a remote database").toBeDefined();
    expect(result!.status).not.toBe(0);
    expect(result!.output).toContain("Refusing to run the test suite");
    expect(result!.output).toContain(`${ALLOW_REMOTE_DB} doesn't apply`);
    expect(result!.output).not.toContain(SECRET);
  }, 90_000);
});
