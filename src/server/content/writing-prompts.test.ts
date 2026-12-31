import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { ESSAY_TYPE_INSTRUCTIONS, ESSAY_TYPES } from "@/writing/schema/vocabulary";

import { fixtureContent, toFiles } from "../../../test/content-fixture";
import {
  filesWith,
  promptFiles,
  writingPromptFixtures,
} from "../../../test/writing-prompt-fixture";

import type { ContentFile } from "./files";
import { formatIssue, validateContent } from "./validate";

type Data = Record<string, unknown>;
type Prompts = Record<string, Data>;

function messages(files: ContentFile[]) {
  const result = validateContent(files);
  return result.ok ? [] : result.issues.map(formatIssue);
}

/** Breaks the prompt fixtures with `mutate` and returns the issues it causes. */
function issuesAfter(mutate: (prompts: Prompts) => void) {
  return messages(filesWith((prompts) => mutate(prompts)));
}

const visual = (prompts: Prompts, id: string) => prompts[id]!.visual as Data;
const words = (count: number) => Array.from({ length: count }, () => "word").join(" ");

const LINE = "task-1-commuting-linton";
const BAR = "task-1-library-visits";
const PIE = "task-1-household-energy";
const TABLE = "task-1-museum-visitors";
const PROCESS = "task-1-glass-recycling";
const TASK_2 = "task-2-remote-work";

describe("writing prompts", () => {
  describe("essay types", () => {
    it.each(ESSAY_TYPES)("accepts %s with its standard instruction", (type) => {
      const issues = issuesAfter((prompts) => {
        prompts[TASK_2]!.essay_type = type;
        prompts[TASK_2]!.instructions = ESSAY_TYPE_INSTRUCTIONS[type];
      });
      expect(issues).toEqual([]);
    });

    it("requires a known type on Task 2", () => {
      for (const type of [undefined, "argument"]) {
        const issues = issuesAfter((prompts) => {
          if (type) prompts[TASK_2]!.essay_type = type;
          else delete prompts[TASK_2]!.essay_type;
        });
        expect(issues).toEqual([expect.stringMatching(/task-2-remote-work\.yaml.* essay_type:/)]);
      }
    });

    it("refuses a type on Task 1", () => {
      const issues = issuesAfter((prompts) => {
        prompts[LINE]!.essay_type = "opinion";
      });
      expect(issues).toEqual([expect.stringMatching(/commuting-linton\.yaml.*essay_type/)]);
    });

    it("refuses another type's instruction, and a changed one", () => {
      const { benefits_drawbacks: own, opinion } = ESSAY_TYPE_INSTRUCTIONS;
      for (const instructions of [opinion, own.replace("clearly", "plainly")]) {
        const issues = issuesAfter((prompts) => {
          prompts[TASK_2]!.instructions = instructions;
        });
        expect(issues).toEqual([
          expect.stringMatching(
            /instructions: must be the standard instruction for essay type "benefits_drawbacks"/,
          ),
        ]);
      }
    });

    it("documents every instruction as it is checked", () => {
      const readme = readFileSync("content/README.md", "utf8");
      for (const type of ESSAY_TYPES) {
        expect(readme).toContain(`(\`${type}\`): "${ESSAY_TYPE_INSTRUCTIONS[type]}"`);
      }
    });
  });

  describe("valid content", () => {
    it("accepts every fixture, sorted by ID, with the task defaults applied", () => {
      const result = validateContent(filesWith());
      expect(result.issues).toEqual([]);
      if (!result.ok) return;
      const prompts = result.content.writingPrompts;
      expect(prompts.map((prompt) => prompt.id)).toEqual([
        "task-1-commuting-linton",
        "task-1-glass-recycling",
        "task-1-household-energy",
        "task-1-library-visits",
        "task-1-museum-visitors",
        "task-2-remote-work",
      ]);
      const byId = new Map(prompts.map((prompt) => [prompt.id, prompt]));
      expect(byId.get(LINE)).toMatchObject({ minimum_words: 150, suggested_minutes: 20 });
      expect(byId.get(TASK_2)).toMatchObject({ minimum_words: 250, suggested_minutes: 40 });
    });

    it("applies the visual defaults", () => {
      const result = validateContent(
        filesWith((prompts) => {
          delete visual(prompts, BAR).orientation;
          delete visual(prompts, PROCESS).cycle;
        }),
      );
      expect(result.issues).toEqual([]);
      if (!result.ok) return;
      const visuals = new Map(
        result.content.writingPrompts.flatMap((prompt) =>
          prompt.task_type === "task_1" ? [[prompt.id, prompt.visual] as const] : [],
        ),
      );
      expect(visuals.get(BAR)).toMatchObject({ orientation: "vertical" });
      expect(visuals.get(PROCESS)).toMatchObject({ cycle: false });
    });

    it("returns no prompts when there are no prompt files", () => {
      const result = validateContent(toFiles(fixtureContent()));
      expect(result.ok && result.content.writingPrompts).toEqual([]);
    });

    it("reads labels written as bare numbers as strings", () => {
      const result = validateContent(filesWith());
      if (!result.ok) throw new Error(result.issues.map(formatIssue).join("\n"));
      const prompts = new Map(result.content.writingPrompts.map((p) => [p.id, p]));
      const line = prompts.get(LINE);
      const table = prompts.get(TABLE);
      expect(
        line?.task_type === "task_1" && line.visual.kind === "line" && line.visual,
      ).toMatchObject({ category_axis: { categories: ["2000", "2005", "2010", "2015", "2020"] } });
      expect(
        table?.task_type === "task_1" && table.visual.kind === "table" && table.visual,
      ).toMatchObject({ columns: ["2010", "2015", "2020"] });
    });

    it("accepts a draft without a reviewer", () => {
      expect(
        issuesAfter((prompts) => {
          prompts[TASK_2]!.status = "draft";
          prompts[TASK_2]!.review = { author: "claude" };
        }),
      ).toEqual([]);
    });

    it("accepts a retired prompt replaced by a published prompt of the same task", () => {
      expect(
        issuesAfter((prompts) => {
          prompts["task-2-old-remote-work"] = {
            ...prompts[TASK_2],
            id: "task-2-old-remote-work",
            status: "retired",
            replaced_by: TASK_2,
          };
        }),
      ).toEqual([]);
    });
  });

  describe("one file at a time", () => {
    it("rejects misspelt fields", () => {
      const issues = issuesAfter((prompts) => {
        prompts[TASK_2]!.instruction = "typo";
      });
      expect(issues).toEqual([
        expect.stringMatching(/task-2-remote-work\.yaml:\d+: .*instruction/),
      ]);
    });

    it("rejects a visual on a Task 2 prompt", () => {
      const issues = issuesAfter((prompts) => {
        prompts[TASK_2]!.visual = visual(prompts, LINE);
      });
      expect(issues).toEqual([expect.stringMatching(/task-2-remote-work\.yaml:\d+: .*visual/)]);
    });

    it("requires a visual on a Task 1 prompt", () => {
      const issues = issuesAfter((prompts) => {
        delete prompts[LINE]!.visual;
      });
      expect(issues).toEqual([expect.stringMatching(/task-1-commuting-linton\.yaml:\d+ visual:/)]);
    });

    it("names the file, line and field of an unknown topic", () => {
      const files = filesWith();
      const file = files.find((f) => f.path === `writing/prompts/${TASK_2}.yaml`)!;
      file.source = file.source.replace("topic: work", "topic: sport");
      const line = file.source.split("\n").findIndex((l) => l.includes("topic: sport")) + 1;
      expect(messages(files)).toEqual([
        expect.stringContaining(`writing/prompts/${TASK_2}.yaml:${line} topic:`),
      ]);
    });

    it.each([
      ["status", "pending"],
      ["difficulty", "expert"],
    ])("rejects an unknown %s", (field, value) => {
      const issues = issuesAfter((prompts) => {
        prompts[TASK_2]![field] = value;
      });
      expect(issues).toEqual([expect.stringMatching(new RegExp(`\\.yaml:\\d+ ${field}:`))]);
    });

    it("rejects a visual of a kind that is not in the format", () => {
      const issues = issuesAfter((prompts) => {
        visual(prompts, LINE).kind = "photo";
      });
      expect(issues).toEqual([expect.stringMatching(/commuting-linton\.yaml:\d+ visual\.kind:/)]);
    });

    it("requires the ID prefix of the prompt's task", () => {
      const issues = issuesAfter((prompts) => {
        prompts[TASK_2]!.task_type = "task_1";
        prompts[TASK_2]!.visual = visual(prompts, LINE);
        delete prompts[TASK_2]!.essay_type;
      });
      expect(issues).toEqual([
        expect.stringMatching(
          /task-2-remote-work\.yaml:\d+ id: must start with "task-1-" for a Task 1 prompt/,
        ),
      ]);
    });

    it("requires kebab-case IDs", () => {
      const issues = issuesAfter((prompts) => {
        prompts[TASK_2]!.id = "Task_2_Remote";
      });
      expect(issues).toContainEqual(expect.stringMatching(/\.yaml:\d+ id: must be lower-case/));
    });

    it("rejects a word minimum outside its range", () => {
      const issues = issuesAfter((prompts) => {
        prompts[TASK_2]!.minimum_words = 0;
      });
      expect(issues).toEqual([
        expect.stringMatching(/\.yaml:\d+ minimum_words: must be between 50 and 500/),
      ]);
    });

    it("rejects a prompt longer than the limit", () => {
      const issues = issuesAfter((prompts) => {
        prompts[TASK_2]!.prompt = words(121);
      });
      expect(issues).toEqual([
        expect.stringMatching(/\.yaml:\d+ prompt: must be at most 120 words/),
      ]);
    });

    describe("line and bar charts", () => {
      it("needs one value per category in every series", () => {
        const issues = issuesAfter((prompts) => {
          ((visual(prompts, LINE).series as Data[])[1]!.values as number[]).pop();
        });
        expect(issues).toEqual([
          expect.stringMatching(
            /visual\.series\[1\]\.values: has 4 values; the category axis has 5 categories/,
          ),
        ]);
      });

      it("rejects a duplicate series ID", () => {
        const issues = issuesAfter((prompts) => {
          (visual(prompts, BAR).series as Data[])[1]!.id = "y2010";
        });
        expect(issues).toEqual([
          expect.stringMatching(/visual\.series\[1\]\.id: duplicate series id "y2010"/),
        ]);
      });

      it("rejects a duplicate category", () => {
        const issues = issuesAfter((prompts) => {
          const axis = visual(prompts, BAR).category_axis as { categories: string[] };
          axis.categories[3] = "northgate";
        });
        expect(issues).toEqual([
          expect.stringMatching(/visual\.category_axis\.categories\[3\]: duplicate category/),
        ]);
      });

      it("rejects a value outside the value axis", () => {
        const issues = issuesAfter((prompts) => {
          ((visual(prompts, LINE).series as Data[])[0]!.values as number[])[0] = 61;
        });
        expect(issues).toEqual([
          expect.stringMatching(/visual\.series\[0\]\.values\[0\]: 61 is outside the value axis/),
        ]);
      });

      it("requires min below max", () => {
        const issues = issuesAfter((prompts) => {
          (visual(prompts, LINE).value_axis as Data).min = 60;
        });
        expect(issues).toContainEqual(
          expect.stringMatching(/visual\.value_axis\.max: must be above min/),
        );
      });

      it("rejects too few categories", () => {
        const issues = issuesAfter((prompts) => {
          (visual(prompts, BAR).category_axis as Data).categories = ["Northgate"];
        });
        expect(issues).toContainEqual(
          expect.stringMatching(/categories: needs at least 2 categories/),
        );
      });
    });

    describe("pie charts", () => {
      it("needs percentages that sum to 100", () => {
        const issues = issuesAfter((prompts) => {
          (visual(prompts, PIE).charts as Data[])[0]!.values = [45, 47, 5];
        });
        expect(issues).toEqual([
          expect.stringMatching(/visual\.charts\[0\]\.values: percentages sum to 97, not 100/),
        ]);
      });

      it("accepts rounded figures within half a percent", () => {
        expect(
          issuesAfter((prompts) => {
            (visual(prompts, PIE).charts as Data[])[0]!.values = [33.3, 33.3, 33.3];
          }),
        ).toEqual([]);
      });

      it("rejects a negative value", () => {
        const issues = issuesAfter((prompts) => {
          (visual(prompts, PIE).charts as Data[])[0]!.values = [-5, 100, 5];
        });
        expect(issues).toEqual([
          expect.stringMatching(/visual\.charts\[0\]\.values\[0\]: must not be negative/),
        ]);
      });

      it("needs one value per segment", () => {
        const issues = issuesAfter((prompts) => {
          (visual(prompts, PIE).charts as Data[])[1]!.values = [45, 55];
        });
        expect(issues).toEqual([
          expect.stringMatching(/visual\.charts\[1\]\.values: has 2 values; there are 3 segments/),
        ]);
      });
    });

    describe("tables", () => {
      it("needs one cell per column", () => {
        const issues = issuesAfter((prompts) => {
          (visual(prompts, TABLE).rows as Data[])[2]!.values = [65, 80];
        });
        expect(issues).toEqual([
          expect.stringMatching(/visual\.rows\[2\]\.values: has 2 cells; the table has 3 columns/),
        ]);
      });

      it("rejects a duplicate row label", () => {
        const issues = issuesAfter((prompts) => {
          (visual(prompts, TABLE).rows as Data[])[1]!.label = "City Museum";
        });
        expect(issues).toEqual([
          expect.stringMatching(/visual\.rows\[1\]\.label: duplicate row label "City Museum"/),
        ]);
      });
    });

    describe("process diagrams", () => {
      it("needs at least three stages", () => {
        const issues = issuesAfter((prompts) => {
          const process = visual(prompts, PROCESS);
          process.stages = (process.stages as Data[]).slice(0, 2);
        });
        expect(issues).toEqual([expect.stringMatching(/visual\.stages: needs at least 3 stages/)]);
      });

      it("rejects a duplicate stage ID", () => {
        const issues = issuesAfter((prompts) => {
          (visual(prompts, PROCESS).stages as Data[])[2]!.id = "sort";
        });
        expect(issues).toEqual([
          expect.stringMatching(/visual\.stages\[2\]\.id: duplicate stage id "sort"/),
        ]);
      });
    });

    describe("text alternative", () => {
      it("is required", () => {
        const issues = issuesAfter((prompts) => {
          delete visual(prompts, PROCESS).text_alternative;
        });
        expect(issues).toEqual([expect.stringMatching(/visual\.text_alternative:/)]);
      });

      it("is at most 120 words", () => {
        expect(
          issuesAfter((prompts) => {
            visual(prompts, PIE).text_alternative = words(120);
          }),
        ).toEqual([]);
        expect(
          issuesAfter((prompts) => {
            visual(prompts, PIE).text_alternative = words(121);
          }),
        ).toEqual([expect.stringMatching(/visual\.text_alternative: must be at most 120 words/)]);
      });
    });

    it("reports a YAML syntax error with its line", () => {
      const files = filesWith();
      const file = files.find((f) => f.path === `writing/prompts/${TASK_2}.yaml`)!;
      file.source += "broken: [unclosed\n";
      expect(messages(files)).toEqual([
        expect.stringMatching(/writing\/prompts\/task-2-remote-work\.yaml:\d+: invalid YAML/),
      ]);
    });

    it("rejects files it doesn't know", () => {
      const files = [...filesWith(), { path: "writing/notes/x.yaml", source: "id: x\n" }];
      expect(messages(files)).toEqual([
        "writing/notes/x.yaml:1: unexpected file: content is sources.yaml, items/, intents/, writing/prompts/, writing/model-answers/, speaking/part-{1,2,3}/, speaking/model-answers/, reading/ and reading/tests/",
      ]);
    });
  });

  describe("across files", () => {
    it("requires the ID to match the file name", () => {
      const files = promptFiles({ "task-2-other": writingPromptFixtures()[TASK_2]! });
      expect(messages([...toFiles(fixtureContent()), ...files])).toEqual([
        expect.stringMatching(
          /writing\/prompts\/task-2-other\.yaml:\d+ id: must match the file name: "task-2-other"/,
        ),
      ]);
    });

    it("rejects an unknown source", () => {
      const issues = issuesAfter((prompts) => {
        prompts[TASK_2]!.source = "nowhere";
      });
      expect(issues).toEqual([
        expect.stringMatching(/\.yaml:\d+ source: unknown source "nowhere"/),
      ]);
    });

    it("requires an editorial source: prompts are original", () => {
      const issues = messages(
        filesWith((prompts, content) => {
          content.sources.push({
            id: "word-list",
            name: "An open word list",
            kind: "open_dataset",
            licence: "CC-BY-4.0",
            permitted_uses: ["frequency"],
            verified_on: "2026-12-01",
          });
          prompts[TASK_2]!.source = "word-list";
        }),
      );
      expect(issues).toEqual([
        expect.stringMatching(
          /\.yaml:\d+ source: writing prompts are original: source "word-list" is not editorial/,
        ),
      ]);
    });

    it("requires a reviewer and a review date before publishing", () => {
      const issues = issuesAfter((prompts) => {
        prompts[TASK_2]!.review = { author: "claude" };
      });
      expect(issues).toEqual([
        expect.stringMatching(
          /\.yaml:\d+ review: published prompts need a reviewer and a review date/,
        ),
      ]);
    });

    describe("replacements", () => {
      const retire = (prompts: Prompts, replacedBy: string, status = "retired") => {
        prompts["task-2-old-remote-work"] = {
          ...prompts[TASK_2],
          id: "task-2-old-remote-work",
          title: "Working from home (old)",
          status,
          replaced_by: replacedBy,
        };
      };

      it("are only for retired prompts", () => {
        const issues = issuesAfter((prompts) => retire(prompts, TASK_2, "draft"));
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: only retired prompts have a replacement/),
        ]);
      });

      it("must name a known prompt", () => {
        const issues = issuesAfter((prompts) => retire(prompts, "task-2-missing"));
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: unknown prompt "task-2-missing"/),
        ]);
      });

      it("must name a published prompt", () => {
        const issues = issuesAfter((prompts) => {
          prompts[TASK_2]!.status = "draft";
          retire(prompts, TASK_2);
        });
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: "task-2-remote-work" is not published/),
        ]);
      });

      it("must name a prompt of the same task", () => {
        const issues = issuesAfter((prompts) => retire(prompts, LINE));
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: "task-1-commuting-linton" is a different task/),
        ]);
      });
    });

    it("rejects a title already used by another live prompt, ignoring case", () => {
      const issues = issuesAfter((prompts) => {
        prompts[BAR]!.title = "HOW PEOPLE COMMUTE IN LINTON";
      });
      expect(issues).toEqual([
        expect.stringMatching(
          /task-1-library-visits\.yaml:\d+ title: title "HOW PEOPLE COMMUTE IN LINTON" is already used by "task-1-commuting-linton"/,
        ),
      ]);
    });

    it("rejects the same prompt twice", () => {
      const files = filesWith();
      const file = files.find((f) => f.path === `writing/prompts/${TASK_2}.yaml`)!;
      expect(messages([...files, { ...file }])).toEqual([
        expect.stringMatching(/\.yaml:\d+ id: duplicate writing prompt "task-2-remote-work"/),
      ]);
    });
  });
});
