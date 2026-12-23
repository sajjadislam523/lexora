#!/usr/bin/env bash
# Production database commands in one step: check, count, migrate, or import content into Neon.
#
#   bash scripts/production-db.sh status                 read-only: what production has, what's pending
#   bash scripts/production-db.sh counts                 read-only: how much learner data there is
#   bash scripts/production-db.sh migrate                apply the pending migrations
#   bash scripts/production-db.sh import                 import content/ (after migrating)
#   bash scripts/production-db.sh migrate --ref <ref>    use the code at <ref> (default: origin/main)
#
# Run it from Git Bash (or any Bash) in the repository. It
#   1. checks the code out at <ref> into a temporary folder next to the repository and installs it,
#      so your own working copy, its branch and its .env.local play no part;
#   2. asks once for Neon's direct connection string, hidden, never stored or written to history,
#      and fixes what Neon's Connect dialog adds (a `psql '…'` wrapper, `channel_binding=require`);
#   3. refuses a pooled string or any database other than `neondb` (LEXORA_PROD_DATABASE overrides);
#   4. shows production's applied and pending migrations; `status` stops here, and `counts` prints
#      its totals, in a read-only transaction, and stops;
#   5. asks you to type the database name;
#   6. runs `pnpm db:migrate` or `pnpm content:import` with LEXORA_ALLOW_REMOTE_DB set for that
#      command only (README → Local-database guard), shows the result, and removes the folder.
#
# Get the string from Neon → Connect: the production branch, database `neondb`, "Connection
# pooling" off. `migrate` and `import` only ever add to production: a migration either applies whole or not
# at all, and the import writes in one transaction (README → Production).
set -euo pipefail

usage() {
  sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
  exit "${1:-0}"
}

say() { printf '%s\n' "$*"; }
fail() {
  printf '✗ %s\n' "$*" >&2
  exit 1
}

command="${1:-}"
[[ "$command" == "-h" || "$command" == "--help" ]] && usage 0
[[ "$command" =~ ^(status|counts|migrate|import)$ ]] || usage 1
shift
ref="origin/main"
while (($#)); do
  case "$1" in
    --ref)
      [[ $# -ge 2 ]] || fail "--ref needs a git ref, such as origin/phase/16-name"
      ref="$2"
      shift 2
      ;;
    -h | --help) usage 0 ;;
    *) fail "Unknown option: $1" ;;
  esac
done
expected_db="${LEXORA_PROD_DATABASE:-neondb}"

root="$(git rev-parse --show-toplevel 2>/dev/null)" || fail "Run this inside the Lexora repository."
cd "$root"

# Node: use the one on PATH, else the newest Node 24 that nvm-windows installed (its `nvm use`
# needs admin rights, so Git Bash often has no node on PATH).
if ! command -v corepack >/dev/null 2>&1 && [[ -n "${NVM_HOME:-}" ]]; then
  nvm_home="$NVM_HOME"
  command -v cygpath >/dev/null 2>&1 && nvm_home="$(cygpath -u "$NVM_HOME")"
  newest="$(ls -d "$nvm_home"/v24.* 2>/dev/null | sort -V | tail -n 1 || true)"
  [[ -n "$newest" ]] && export PATH="$newest:$PATH"
fi
command -v corepack >/dev/null 2>&1 || fail "Node isn't on PATH. Add it first, e.g. export PATH=\"/c/nvm/v24.23.0:\$PATH\"."

say "→ Fetching origin…"
git fetch origin --quiet
commit="$(git rev-parse --verify --quiet "${ref}^{commit}")" || fail "No such git ref: $ref"
short="$(git rev-parse --short "$commit")"

work="$(dirname "$root")/lexora-prod-db"
[[ -e "$work" ]] && fail "$work already exists (left over from an earlier run?). Remove it with: git worktree remove --force \"$work\""

cleanup() {
  url=""
  if [[ -d "$work" ]]; then
    cd "$root"
    git worktree remove --force "$work" >/dev/null 2>&1 || rm -rf "$work"
    git worktree prune
  fi
}
trap cleanup EXIT
trap 'echo; fail "Stopped. Nothing more was sent to the database."' INT

say "→ Checking out $ref ($short) into $work…"
git worktree add --detach --quiet "$work" "$commit"
cd "$work"
say "→ Installing dependencies (about 30 seconds)…"
if ! install_log="$(corepack pnpm install --frozen-lockfile --prefer-offline 2>&1)"; then
  printf '%s\n' "$install_log" >&2
  fail "pnpm install failed."
fi

# The connection string: hidden, and only ever held in this script's memory.
say ""
say "Paste Neon's DIRECT connection string for the production branch, database \"$expected_db\""
say "(Neon → Connect, \"Connection pooling\" off). Nothing appears while you paste; then press Enter."
IFS= read -rs -p "> " url || true
say ""
url="${url//$'\r'/}"
url="$(printf '%s' "$url" | sed -E "s/^[[:space:]]*(psql[[:space:]]+)?['\"]?//; s/['\"]?[[:space:]]*$//")"
url="${url//channel_binding=require&/}"
url="${url//&channel_binding=require/}"
url="${url//\?channel_binding=require/}"
[[ "$url" =~ ^postgres(ql)?:// ]] || fail "That isn't a connection string (it should start with postgresql://). Nothing was sent."

rest="${url#*://}"
authority="${rest%%/*}"
hostport="${authority##*@}"
host="${hostport%%:*}"
db=""
[[ "$rest" == */* ]] && db="${rest#*/}" && db="${db%%\?*}"
[[ -n "$host" ]] || fail "No host in that connection string. Nothing was sent."
[[ "$host" == *-pooler.* ]] && fail "That's the pooled string ($host). In Neon's Connect dialog turn \"Connection pooling\" off and copy it again. Nothing was sent."
[[ "$db" == "$expected_db" ]] || fail "That string is for database \"${db:-none}\", not \"$expected_db\". Choose $expected_db in Neon's Connect dialog. Nothing was sent."

# Applied and pending migrations, read-only. Exit codes: 0 up to date, 10 pending, 3 production has
# migrations this code doesn't know (the code is older than production).
status() {
  PROD_DB_URL="$url" node --input-type=module -e '
    import { readFileSync } from "node:fs";
    import postgres from "postgres";
    const journal = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")).entries;
    const sql = postgres(process.env.PROD_DB_URL, { max: 1, connect_timeout: 30, onnotice: () => {} });
    try {
      const [{ ready }] = await sql`select to_regclass(${"drizzle.__drizzle_migrations"}) is not null as ready`;
      const rows = ready ? await sql`select created_at from drizzle.__drizzle_migrations` : [];
      const applied = rows.map((row) => Number(row.created_at));
      const newest = Math.max(0, ...applied);
      const tag = (when) => journal.find((entry) => entry.when === when)?.tag;
      const unknown = applied.filter((when) => !tag(when));
      const pending = journal.filter((entry) => entry.when > newest);
      console.log(`  Applied: ${applied.length} migrations, newest ${tag(newest) ?? (newest || "none")}`);
      if (pending.length) console.log(`  Pending: ${pending.map((entry) => entry.tag).join(", ")}`);
      else if (!unknown.length) console.log("  Pending: none, production is up to date with this code");
      if (unknown.length) {
        console.log(`  ✗ Production has ${unknown.length} migration(s) this code does not have: it is older than production.`);
        process.exitCode = 3;
      } else if (pending.length) process.exitCode = 10;
    } catch (error) {
      console.error(`  ✗ Could not read production: ${error.message}`);
      process.exitCode = 1;
    } finally {
      await sql.end({ timeout: 5 });
    }
  '
}

# Totals only, never a learner's own data. Compare them before and after a release: they stay the
# same or grow with use. The transaction is read-only, so Postgres itself refuses any write.
counts() {
  PROD_DB_URL="$url" node --input-type=module -e '
    import postgres from "postgres";
    const sql = postgres(process.env.PROD_DB_URL, { max: 1, connect_timeout: 30, onnotice: () => {} });
    try {
      const [row] = await sql.begin("read only", (tx) => tx`
        select now() as at,
          (select count(*)::int from users) as users,
          (select count(*)::int from saved_senses) as saved,
          (select count(*)::int from review_cards) as cards,
          (select count(*)::int from review_log) as answers,
          (select count(*)::int from writing_attempts) as writing,
          (select count(*)::int from speaking_attempts) as speaking,
          (select count(*)::int from drizzle.__drizzle_migrations) as migrations`);
      const line = (label, value) => console.log(`  ${label.padEnd(18)} ${String(value).padStart(8)}`);
      console.log(`  Counted at ${row.at.toISOString()}`);
      line("Learners", row.users);
      line("Saved meanings", row.saved);
      line("Review cards", row.cards);
      line("Review answers", row.answers);
      line("Writing attempts", row.writing);
      line("Speaking attempts", row.speaking);
      line("Migrations", row.migrations);
    } catch (error) {
      console.error(`  ✗ Could not count: ${error.message}`);
      process.exitCode = 1;
    } finally {
      await sql.end({ timeout: 5 });
    }
  '
}

say "→ Production: $host (database \"$db\"), code: $ref ($short)"
set +e
status
state=$?
set -e
((state == 1)) && fail "Nothing was changed."
# Counting needs no matching code, so an older --ref is fine for it.
if [[ "$command" == "counts" ]]; then
  say ""
  say "→ Learner data (totals only, read-only):"
  counts || fail "Nothing was changed."
  exit 0
fi
((state == 3)) && fail "Use a newer --ref. Nothing was changed."

case "$command" in
  status)
    exit 0
    ;;
  migrate)
    ((state == 0)) && {
      say "✓ Nothing to migrate."
      exit 0
    }
    action="apply the pending migrations above"
    ;;
  import)
    ((state == 10)) && fail "Production is missing migrations from this code. Run: bash scripts/production-db.sh migrate${ref:+ --ref $ref}"
    [[ -z "$(git status --porcelain -- content)" ]] || fail "content/ isn't clean in $work."
    action="import content/ from $short"
    ;;
esac

say ""
read -r -p "This will $action on \"$db\" at $host. Type $expected_db to go ahead: " answer
[[ "$answer" == "$expected_db" ]] || fail "Not confirmed. Nothing was changed."

run_remote() {
  LEXORA_ALLOW_REMOTE_DB="$host" DATABASE_URL_UNPOOLED="$url" DATABASE_URL="$url" corepack pnpm "$@"
}

say ""
if [[ "$command" == "migrate" ]]; then
  run_remote db:migrate
  say ""
  say "→ Production now:"
  status || true
else
  run_remote content:import
fi
say ""
say "✓ Done. The temporary folder is removed and the connection string is gone with this script."
