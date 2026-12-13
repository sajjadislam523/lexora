#!/usr/bin/env node
// Builds a message for you to paste into ChatGPT, which can't see your repo.
//   node .devloop/bundle.mjs ask    [--copy]   instructions come from .devloop/question.md
//   node .devloop/bundle.mjs review [--copy]   review the uncommitted changes against .devloop/task.md
// Writes .devloop/gpt-request.md; --copy also puts it on the clipboard.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { platform } from "node:os";

const mode = process.argv[2];
const copy = process.argv.includes("--copy");
if (!["ask", "review"].includes(mode)) {
  console.error("Usage: node .devloop/bundle.mjs <ask|review> [--copy]");
  process.exit(1);
}

const MAX_DIFF = 30000; // characters of diff
const MAX_SPEC = 20000; // characters of SPEC
const MAX_FILES = 300; // file paths listed

const read = (p, fallback = "(missing)") =>
  existsSync(p) ? readFileSync(p, "utf8").trim() : fallback;
const sh = (cmd) => {
  try {
    return execSync(cmd, { encoding: "utf8", maxBuffer: 50 * 1024 * 1024 }).trim();
  } catch {
    return "";
  }
};
const cut = (s, n, label) =>
  s.length > n ? s.slice(0, n) + `\n... [${label} cut at ${n} characters]` : s;
const tail = (s, lines) => s.split("\n").slice(-lines).join("\n");

const instructions =
  mode === "ask" ? read(".devloop/question.md", "") : read(".devloop/prompts/review.md");
if (!instructions) {
  console.error("Write your question to .devloop/question.md first.");
  process.exit(1);
}

const files = sh("git ls-files").split("\n").filter(Boolean);
const fileList =
  files.slice(0, MAX_FILES).join("\n") +
  (files.length > MAX_FILES ? `\n... and ${files.length - MAX_FILES} more` : "");

let out = `<instructions>\n${instructions}\n</instructions>\n\n<project_context>
## .devloop/SPEC.md
${cut(read(".devloop/SPEC.md", "(none yet)"), MAX_SPEC, "spec")}

## ROADMAP.md ([x] = done)
${read(".devloop/ROADMAP.md", "(none yet)")}

## DECISIONS.md (changes made to the plan)
${read(".devloop/DECISIONS.md", "(none)")}

## WORKFLOW.md (project rules and workflow)
${read(".devloop/WORKFLOW.md", "(none)")}

## package.json
${read("package.json", "(none)")}

## Files in the repo
${fileList || "(empty repo)"}

## Recent commits
${sh("git log --oneline -15") || "(none)"}
</project_context>
`;

if (mode === "review") {
  sh("git add -A -N"); // so new files appear in the diff
  out += `
<task>
${read(".devloop/task.md")}
</task>

<verify_log>
${tail(read(".devloop/verify.log", "(not run)"), 60)}
</verify_log>

<diff>
${cut(sh("git diff") || "(no changes)", MAX_DIFF, "diff")}
</diff>
`;
}

writeFileSync(".devloop/gpt-request.md", out, "utf8");
console.log(`Wrote .devloop/gpt-request.md (${out.length} characters)`);

if (copy) {
  const os = platform();
  const cmd =
    os === "win32"
      ? `powershell -NoProfile -Command "Get-Content -Raw -Encoding UTF8 .devloop/gpt-request.md | Set-Clipboard"`
      : os === "darwin"
        ? "pbcopy < .devloop/gpt-request.md"
        : "xclip -selection clipboard < .devloop/gpt-request.md";
  try {
    execSync(cmd, { stdio: "ignore" });
    console.log("Copied to clipboard.");
  } catch {
    console.log("Could not copy to clipboard: open .devloop/gpt-request.md and copy it by hand.");
    process.exitCode = 2;
  }
}
