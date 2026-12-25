// Regenerates src/server/db/schema/auth.ts from the Better Auth config.
// The Better Auth CLI cannot load modules that import "server-only", so this script
// comments those imports out during the run and restores them, also when the CLI fails. If you stop
// it with Ctrl+C, restore src/server with git.
import { execFileSync } from "node:child_process";
import { globSync, readFileSync, writeFileSync } from "node:fs";

import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const marker = 'import "server-only";';
const disabled = '// auth:generate import "server-only";';
// Every server module, so that a new import in the auth config can't break this script.
const originals = new Map(
  globSync("src/server/**/*.ts")
    .map((file) => [file, readFileSync(file, "utf8")])
    .filter(([, source]) => source.includes(marker)),
);
// The CLI is released with better-auth, so it runs at the installed version.
const { version } = JSON.parse(readFileSync("node_modules/better-auth/package.json", "utf8"));
const header = readFileSync("src/server/db/schema/auth.ts", "utf8").split("*/")[0] + "*/\n";

try {
  for (const [file, source] of originals) writeFileSync(file, source.replace(marker, disabled));
  execFileSync(
    "pnpm",
    [
      "dlx",
      `auth@${version}`,
      "generate",
      "--config",
      "src/server/auth/auth.ts",
      "--output",
      "src/server/db/schema/auth.ts",
      "--yes",
    ],
    { stdio: "inherit" },
  );
  const generated = readFileSync("src/server/db/schema/auth.ts", "utf8");
  if (!generated.startsWith("/**"))
    writeFileSync("src/server/db/schema/auth.ts", header + generated);
} finally {
  for (const [file, source] of originals) writeFileSync(file, source);
}
