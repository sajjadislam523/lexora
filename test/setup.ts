import { existsSync } from "node:fs";

import { guardLocalOnly } from "../scripts/database-target";

// Locally, integration tests use the development database from .env.local (Next's own loader
// skips .env.local when NODE_ENV=test). In CI the variables come from the workflow instead.
if (!process.env.DATABASE_URL && existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

// Tests create and drop databases and write fixtures: only ever against a local database (CI's
// service container is localhost). No override, not even LEXORA_ALLOW_REMOTE_DB (P14.1).
guardLocalOnly(process.env.DATABASE_URL, "the test suite");
