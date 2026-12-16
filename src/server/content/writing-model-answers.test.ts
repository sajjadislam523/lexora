import { describe, expect, it } from "vitest";

import { fixtureContent, sense, toFiles } from "../../../test/content-fixture";
import {
  answerFiles,
  answerFilesWith,
  modelAnswerFixtures,
} from "../../../test/writing-model-answer-fixture";
import { promptFiles, writingPromptFixtures } from "../../../test/writing-prompt-fixture";

import { locateAnnotations } from "@/writing/schema/model-answers";

import type { ContentFile } from "./files";
import { formatIssue, validateContent } from "./validate";

type Data = Record<string, unknown>;
type Answers = Record<string, Data>;
type Prompts = Record<string, Data>;
type Annotation = { id: string; phrase: string; kind: string; note: string; sense?: string };

function messages(files: ContentFile[]) {
  const result = validateContent(files);
  return result.ok ? [] : result.issues.map(formatIssue);
}

/** Breaks the fixtures with `mutate` and returns the issues it causes. */
function issuesAfter(mutate: Parameters<typeof answerFilesWith>[0]) {
  return messages(answerFilesWith(mutate));
}

/** Only the issues reported in model-answer files (other fixtures may react to a change too). */
function answerIssuesAfter(mutate: Parameters<typeof answerFilesWith>[0]) {
  return issuesAfter(mutate).filter((issue) => issue.startsWith("writing/model-answers/"));
}

const T2 = "task-2-remote-work-balanced-view";
const T1 = "task-1-commuting-linton-overview";
const annotations = (answers: Answers, id: string) => answers[id]!.annotations as Annotation[];
const paragraphs = (answers: Answers, id: string) => answers[id]!.paragraphs as string[];
const words = (count: number) => Array.from({ length: count }, (_, i) => `word${i}`).join(" ");

/** Adds a copy of `id` under `copyId`, answering `prompt`. */
function copyAnswer(answers: Answers, id: string, copyId: string, changes: Data = {}) {
  answers[copyId] = { ...structuredClone(answers[id]), id: copyId, ...changes };
}

describe("writing model answers", () => {
  describe("valid content", () => {
    it("accepts both fixtures, sorted by ID", () => {
      const result = validateContent(answerFilesWith());
      expect(result.issues).toEqual([]);
      expect(result.ok && result.content.writingModelAnswers.map((a) => a.id)).toEqual([T1, T2]);
    });

    it("returns no answers when there are no answer files", () => {
      const files = [...toFiles(fixtureContent()), ...promptFiles(writingPromptFixtures())];
      const result = validateContent(files);
      expect(result.ok && result.content.writingModelAnswers).toEqual([]);
    });

    it("lets a draft answer follow a draft prompt and link a sense of a draft item", () => {
      const issues = answerIssuesAfter((answers, _, content) => {
        content.items.crucial!.status = "draft";
        copyAnswer(answers, T1, "task-1-glass-recycling-draft", {
          prompt: "task-1-glass-recycling",
        });
        copyAnswer(answers, T2, "task-2-remote-work-draft", {
          status: "draft",
          review: { author: "claude" },
        });
        // The published original would rightly reject the draft sense; this test is about drafts.
        delete answers[T2];
      });
      expect(issues).toEqual([]);
    });

    it("accepts a retired answer replaced by a published answer to the same task", () => {
      expect(
        issuesAfter((answers) => {
          copyAnswer(answers, T2, "task-2-remote-work-old", {
            status: "retired",
            replaced_by: T2,
          });
        }),
      ).toEqual([]);
    });

    it("lets a retired answer keep its link to a retired prompt", () => {
      expect(
        issuesAfter((answers, prompts) => {
          prompts["task-1-glass-recycling"]!.status = "retired";
          copyAnswer(answers, T1, "task-1-glass-recycling-old", {
            prompt: "task-1-glass-recycling",
            status: "retired",
          });
        }),
      ).toEqual([]);
    });
  });

  describe("one file at a time", () => {
    it("rejects misspelt fields", () => {
      const issues = issuesAfter((answers) => {
        answers[T2]!.paragraph = ["typo"];
      });
      expect(issues).toEqual([expect.stringMatching(/balanced-view\.yaml:\d+: .*paragraph/)]);
    });

    it("names the file, line and field of an issue", () => {
      const files = answerFilesWith();
      const file = files.find((f) => f.path === `writing/model-answers/${T2}.yaml`)!;
      file.source = file.source.replace("kind: grammar", "kind: spelling");
      const line = file.source.split("\n").findIndex((l) => l.includes("kind: spelling")) + 1;
      expect(messages(files)).toEqual([
        expect.stringContaining(`writing/model-answers/${T2}.yaml:${line} annotations[3].kind:`),
      ]);
    });

    it("requires the prompt ID as the answer ID's prefix", () => {
      const files = answerFilesWith();
      const file = files.find((f) => f.path === `writing/model-answers/${T1}.yaml`)!;
      file.source = file.source.replace(`id: ${T1}`, "id: commuting-overview");
      file.path = "writing/model-answers/commuting-overview.yaml";
      expect(messages(files)).toEqual([
        expect.stringMatching(/id: must start with the prompt ID: "task-1-commuting-linton-…"/),
      ]);
    });

    it("requires a writing prompt ID", () => {
      const issues = issuesAfter((answers) => {
        answers[T1]!.prompt = "commuting-linton";
      });
      expect(issues).toContainEqual(
        expect.stringMatching(/prompt: must be a writing prompt ID \(task-1-… or task-2-…\)/),
      );
    });

    it("needs at least three paragraphs", () => {
      const issues = issuesAfter((answers) => {
        answers[T2]!.paragraphs = paragraphs(answers, T2).slice(0, 2);
      });
      expect(issues).toContainEqual(
        expect.stringMatching(/paragraphs: needs at least 3 paragraphs/),
      );
    });

    it("rejects a paragraph longer than 160 words", () => {
      const issues = issuesAfter((answers) => {
        paragraphs(answers, T2)[0] = words(161);
      });
      expect(issues).toContainEqual(
        expect.stringMatching(/paragraphs\[0\]: must be at most 160 words/),
      );
    });

    it("needs at least three annotations", () => {
      const issues = issuesAfter((answers) => {
        answers[T1]!.annotations = annotations(answers, T1).slice(0, 2);
      });
      expect(issues).toEqual([expect.stringMatching(/annotations: needs at least 3 annotations/)]);
    });

    it("rejects a repeated annotation ID", () => {
      const issues = issuesAfter((answers) => {
        annotations(answers, T1)[1]!.id = "overview";
      });
      expect(issues).toEqual([
        expect.stringMatching(/annotations\[1\]\.id: duplicate annotation id "overview"/),
      ]);
    });

    describe("phrases", () => {
      it.each([
        ["missing", "working from the office"],
        ["in the wrong case", "remained Remarkably stable"],
        ["only part of a word", "declin"],
      ])("reject a phrase that is %s", (_, phrase) => {
        const issues = issuesAfter((answers) => {
          annotations(answers, T1)[2]!.phrase = phrase;
        });
        expect(issues).toEqual([
          expect.stringMatching(
            /annotations\[2\]\.phrase: ".*" doesn't occur in the answer \(exact case, whole words\)/,
          ),
        ]);
      });

      it("reject a phrase that occurs more than once", () => {
        const issues = issuesAfter((answers) => {
          annotations(answers, T1)[2]!.phrase = "commuters";
        });
        expect(issues).toEqual([
          expect.stringMatching(
            /annotations\[2\]\.phrase: "commuters" occurs 3 times; quote enough words to make it unique/,
          ),
        ]);
      });

      it("reject overlapping annotations", () => {
        const issues = issuesAfter((answers) => {
          annotations(answers, T1)[2]!.phrase = "car use declined";
        });
        expect(issues).toEqual([
          expect.stringMatching(/annotations\[2\]\.phrase: overlaps annotation "overview"/),
        ]);
      });
    });

    it("links senses only from vocabulary and linking annotations", () => {
      const issues = issuesAfter((answers) => {
        annotations(answers, T2)[3]!.sense = "important.main";
      });
      expect(issues).toEqual([
        expect.stringMatching(
          /annotations\[3\]\.sense: only vocabulary and linking annotations link to a sense/,
        ),
      ]);
    });

    it("rejects a malformed sense ID", () => {
      const issues = issuesAfter((answers) => {
        annotations(answers, T2)[1]!.sense = "important";
      });
      expect(issues).toEqual([
        expect.stringMatching(/annotations\[1\]\.sense: must be a sense ID/),
      ]);
    });

    it.each([9.5, 5, "Band 8"])("rejects an estimated band of %s", (band) => {
      const issues = issuesAfter((answers) => {
        answers[T2]!.estimated_band = band;
      });
      expect(issues).toEqual([
        expect.stringMatching(/estimated_band: must be one of 6, 6\.5, 7, 7\.5, 8, 8\.5, 9/),
      ]);
    });

    it("rejects a note longer than 40 words", () => {
      const issues = issuesAfter((answers) => {
        annotations(answers, T2)[0]!.note = words(41);
      });
      expect(issues).toEqual([
        expect.stringMatching(/annotations\[0\]\.note: must be at most 40 words/),
      ]);
    });
  });

  describe("across files", () => {
    it("requires the ID to match the file name", () => {
      const files = [
        ...toFiles(fixtureContent()),
        ...promptFiles(writingPromptFixtures()),
        {
          ...answerFiles({ [T2]: modelAnswerFixtures()[T2]! })[0]!,
          path: "writing/model-answers/task-2-remote-work-other.yaml",
        },
      ];
      expect(messages(files)).toEqual([
        expect.stringMatching(/id: must match the file name: "task-2-remote-work-other"/),
      ]);
    });

    it("rejects an unknown prompt", () => {
      const issues = issuesAfter((answers) => {
        copyAnswer(answers, T1, "task-1-missing-chart-overview", {
          prompt: "task-1-missing-chart",
        });
      });
      expect(issues).toEqual([
        expect.stringMatching(
          /task-1-missing-chart-overview\.yaml:\d+ prompt: unknown writing prompt "task-1-missing-chart"/,
        ),
      ]);
    });

    it("can't follow a retired prompt while the answer is live", () => {
      const issues = issuesAfter((answers, prompts) => {
        prompts["task-1-glass-recycling"]!.status = "retired";
        copyAnswer(answers, T1, "task-1-glass-recycling-draft", {
          prompt: "task-1-glass-recycling",
        });
      });
      expect(issues).toEqual([
        expect.stringMatching(/prompt: "task-1-glass-recycling" is retired/),
      ]);
    });

    it("needs a published prompt for a published answer", () => {
      const issues = issuesAfter((answers, prompts) => {
        prompts["task-2-remote-work"]!.status = "draft";
      });
      expect(issues).toEqual([
        expect.stringMatching(
          /balanced-view\.yaml:\d+ prompt: "task-2-remote-work" is not published/,
        ),
      ]);
    });

    describe("length", () => {
      it("is at least the prompt's minimum", () => {
        const issues = issuesAfter((_, prompts: Prompts) => {
          prompts["task-2-remote-work"]!.minimum_words = 400;
        });
        expect(issues).toEqual([
          expect.stringMatching(/paragraphs: has 257 words; the prompt asks for at least 400/),
        ]);
      });

      it("is counted as a learner's answer is, so a lone dash is no word", () => {
        const issues = issuesAfter((answers, prompts: Prompts) => {
          prompts["task-2-remote-work"]!.minimum_words = 258;
          const paragraphs = answers[T2]!.paragraphs as string[];
          paragraphs[0] = `${paragraphs[0]} –`;
        });
        expect(issues).toEqual([
          expect.stringMatching(/paragraphs: has 257 words; the prompt asks for at least 258/),
        ]);
      });

      it("is at most 100 words over it", () => {
        const issues = issuesAfter((_, prompts: Prompts) => {
          prompts["task-2-remote-work"]!.minimum_words = 150;
        });
        expect(issues).toEqual([
          expect.stringMatching(
            /paragraphs: has 257 words; keep it to 250 or fewer for this prompt/,
          ),
        ]);
      });
    });

    describe("sense links", () => {
      it("must name a known sense", () => {
        const issues = issuesAfter((answers) => {
          annotations(answers, T2)[4]!.sense = "important.nope";
        });
        expect(issues).toEqual([
          expect.stringMatching(/annotations\[4\]\.sense: unknown sense "important.nope"/),
        ]);
      });

      it("must be published for a published answer", () => {
        const issues = answerIssuesAfter((_, __, content) => {
          content.items.crucial!.status = "draft";
        });
        expect(issues).toEqual([
          expect.stringMatching(/annotations\[1\]\.sense: "crucial.essential" is not published/),
        ]);
      });

      it("can't be retired while the answer is live", () => {
        const issues = answerIssuesAfter((_, __, content) => {
          sense(content, "important").retired = true;
        });
        expect(issues).toEqual([
          expect.stringMatching(/annotations\[4\]\.sense: "important.main" is retired/),
        ]);
      });
    });

    it("rejects an unknown source", () => {
      const issues = issuesAfter((answers) => {
        answers[T2]!.source = "nowhere";
      });
      expect(issues).toEqual([expect.stringMatching(/source: unknown source "nowhere"/)]);
    });

    it("requires an editorial source: model answers are original", () => {
      const issues = issuesAfter((answers, _, content) => {
        content.sources.push({
          id: "word-list",
          name: "An open word list",
          kind: "open_dataset",
          licence: "CC-BY-4.0",
          permitted_uses: ["frequency"],
          verified_on: "2026-12-01",
        });
        answers[T2]!.source = "word-list";
      });
      expect(issues).toEqual([
        expect.stringMatching(
          /source: model answers are original: source "word-list" is not editorial/,
        ),
      ]);
    });

    it("requires a reviewer and a review date before publishing", () => {
      const issues = issuesAfter((answers) => {
        answers[T2]!.review = { author: "claude" };
      });
      expect(issues).toEqual([
        expect.stringMatching(/review: published model answers need a reviewer and a review date/),
      ]);
    });

    describe("replacements", () => {
      it("are only for retired answers", () => {
        const issues = issuesAfter((answers) => {
          copyAnswer(answers, T2, "task-2-remote-work-old", {
            status: "draft",
            review: { author: "claude" },
            replaced_by: T2,
          });
        });
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: only retired model answers have a replacement/),
        ]);
      });

      it("must name a known answer", () => {
        const issues = issuesAfter((answers) => {
          copyAnswer(answers, T2, "task-2-remote-work-old", {
            status: "retired",
            replaced_by: "task-2-remote-work-missing",
          });
        });
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: unknown model answer "task-2-remote-work-missing"/),
        ]);
      });

      it("must name a published answer", () => {
        const issues = issuesAfter((answers) => {
          copyAnswer(answers, T1, "task-1-commuting-linton-old", {
            status: "retired",
            replaced_by: T1,
          });
        });
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: "task-1-commuting-linton-overview" is not published/),
        ]);
      });

      it("must answer the same task", () => {
        const issues = issuesAfter((answers) => {
          copyAnswer(answers, T1, "task-1-commuting-linton-old", {
            status: "retired",
            replaced_by: T2,
          });
        });
        expect(issues).toEqual([
          expect.stringMatching(
            /replaced_by: "task-2-remote-work-balanced-view" answers a different task/,
          ),
        ]);
      });
    });

    it("rejects the same file twice", () => {
      const files = answerFilesWith();
      const file = files.find((f) => f.path === `writing/model-answers/${T2}.yaml`)!;
      expect(messages([...files, { ...file }])).toEqual([
        expect.stringMatching(/id: duplicate model answer "task-2-remote-work-balanced-view"/),
      ]);
    });
  });

  describe("locateAnnotations", () => {
    const text = ["Prices rose. The rise was sharp.", "Rise again, then a rise."];

    it("returns the paragraph and character offsets of a unique whole-word phrase", () => {
      expect(locateAnnotations(text, [{ phrase: "The rise" }, { phrase: "Rise again" }])).toEqual([
        { status: "found", span: { paragraph: 0, start: 13, end: 21 } },
        { status: "found", span: { paragraph: 1, start: 0, end: 10 } },
      ]);
    });

    it("matches whole words with exact case only", () => {
      expect(locateAnnotations(text, [{ phrase: "rise" }, { phrase: "ris" }])).toEqual([
        { status: "repeated", count: 2 },
        { status: "missing" },
      ]);
    });
  });
});
