/**
 * The local-database guard for developer tooling: migrations (drizzle.config.ts), the content
 * import (scripts/content.mts), the integration tests (test/setup.ts) and the E2E setups
 * (e2e/global-setup.ts and e2e/browser/global-setup.ts, through e2e/learners.ts), and the
 * temporary test databases and their sweep (test/temp-database.ts, test/global-setup.ts). They read
 * `.env.local`, which can hold a remote connection string, so each one calls one of the guards
 * below before it touches the database:
 *
 * - a local database (localhost, 127.0.0.1, ::1 or a Unix socket) is allowed — the Docker
 *   database from docker-compose.yml, and CI's service container;
 * - anything else is refused. Migrations and the content import, which production needs, accept
 *   `LEXORA_ALLOW_REMOTE_DB` set in the shell to that exact hostname for this one command
 *   ({@link guardDatabaseTarget}); the override is read before any env file is loaded, so it
 *   can't be left in `.env.local`, and `CI` grants nothing. The tests and the E2E setups accept no
 *   override at all ({@link guardLocalOnly}): they create and drop databases and write fixtures,
 *   so a shell left with the override set after a production step must not reach production
 *   (Phase 14, after test databases were found on the production server).
 *
 * Messages name the host and database only, never the user or password. Plain TypeScript with
 * no imports, so drizzle-kit, tsx and Vitest can all load it.
 */

export const ALLOW_REMOTE_DB = "LEXORA_ALLOW_REMOTE_DB";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

export type DatabaseTarget = {
  /** Hostname, without credentials or port; `(unix socket)` or `(unreadable)` when there's none. */
  host: string;
  /** The database name from the URL path. */
  database: string;
  local: boolean;
};

/**
 * Where a connection string points, without its credentials. Unreadable URLs are not local.
 *
 * The host is found the way postgres.js finds it: several comma-separated hosts after the first
 * `@` (decoded, which the WHATWG parser reads differently), else the URL's own host, else
 * `PGHOST` when the URL names none (P14.2); none at all means a Unix socket or localhost. A
 * `?host=` value never replaces that host (postgres.js only passes it to the server as a
 * setting), but it must be local too, so it can't make a remote URL look local. Several hosts,
 * comma-separated, are local only if every one is; an absolute path is a Unix socket.
 */
export function databaseTarget(
  url: string,
  pgHost: string | undefined = process.env.PGHOST,
): DatabaseTarget {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { host: "(unreadable)", database: "", local: false };
  }
  let database: string;
  try {
    database = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  } catch {
    return { host: "(unreadable)", database: "", local: false };
  }
  // postgres.js takes the text after the first `@`, decoded; with a comma, those are the hosts
  // (each without its port), whatever the WHATWG parser makes of the URL.
  const authority = url.slice(url.indexOf("://") + 3).split(/[?/]/)[0] ?? "";
  let afterAt: string;
  try {
    afterAt = decodeURIComponent(authority.slice(authority.indexOf("@") + 1));
  } catch {
    return { host: "(unreadable)", database, local: false };
  }
  const multihost = afterAt.includes(",")
    ? afterAt
        .split(",")
        .map((each) => each.split(":")[0] ?? "")
        .join(",")
    : "";
  const connected = multihost || parsed.hostname || pgHost || "";
  const hosts = [connected, parsed.searchParams.get("host") ?? ""]
    .flatMap((value) => value.split(","))
    .map((each) => each.trim().replace(/^\[|\]$/g, ""))
    .filter(Boolean);
  const remote = hosts.find(
    (each) => !each.startsWith("/") && !LOCAL_HOSTS.has(each.toLowerCase()),
  );
  if (remote) return { host: remote, database, local: false };
  const host = connected.replace(/^\[|\]$/g, "");
  if (!host || host.startsWith("/")) return { host: "(unix socket)", database, local: true };
  return { host, database, local: true };
}

export class RemoteDatabaseError extends Error {
  override name = "RemoteDatabaseError";
}

const where = (target: DatabaseTarget) =>
  `${target.host}${target.database ? ` (database “${target.database}”)` : ""}`;

const POINT_LOCAL =
  "Point DATABASE_URL in .env.local at the Docker database (postgres://lexora@localhost:5432/lexora).";

/**
 * Refuses `operation` against any non-local database, with no override (P14.1): for the test
 * suite and the E2E setups, which never need production. `LEXORA_ALLOW_REMOTE_DB` changes
 * nothing here. No URL: nothing to guard.
 */
export function guardLocalOnly(
  url: string | undefined,
  operation: string,
): DatabaseTarget | undefined {
  if (!url) return undefined;
  const target = databaseTarget(url);
  if (target.local) return target;
  throw new RemoteDatabaseError(
    [
      `Refusing to run ${operation} against ${where(target)}: it isn't a local database.`,
      POINT_LOCAL,
      `${ALLOW_REMOTE_DB} doesn't apply: ${operation} only ever runs against a local database.`,
    ].join("\n"),
  );
}

/**
 * Refuses `operation` against a non-local database unless `allowRemote` (the value of
 * `LEXORA_ALLOW_REMOTE_DB`, read before env files were loaded) is exactly its hostname, in which
 * case it warns loudly and allows it. No URL: nothing to guard.
 */
export function guardDatabaseTarget(
  url: string | undefined,
  operation: string,
  allowRemote: string | undefined,
  warn: (message: string) => void = console.warn,
): DatabaseTarget | undefined {
  if (!url) return undefined;
  const target = databaseTarget(url);
  if (target.local) return target;

  if (allowRemote !== undefined && allowRemote.trim().toLowerCase() === target.host.toLowerCase()) {
    warn(
      [
        "",
        "  ⚠  REMOTE DATABASE — the local-database guard was bypassed on purpose.",
        `  ⚠  ${operation} is running against ${where(target)},`,
        `  ⚠  because ${ALLOW_REMOTE_DB} names this host.`,
        "",
      ].join("\n"),
    );
    return target;
  }

  throw new RemoteDatabaseError(
    [
      `Refusing to run ${operation} against ${where(target)}: it isn't a local database.`,
      POINT_LOCAL,
      `To target this remote database deliberately, run the command with ${ALLOW_REMOTE_DB}=${target.host} set in the shell.`,
    ].join("\n"),
  );
}
