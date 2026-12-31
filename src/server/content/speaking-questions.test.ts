import { describe, expect, it } from "vitest";

import { fixtureContent, toFiles } from "../../../test/content-fixture";
import {
  questionFiles,
  questionPath,
  speakingFilesWith,
  speakingQuestionFixtures,
} from "../../../test/speaking-question-fixture";

import type { ContentFile } from "./files";
import { formatIssue, validateContent } from "./validate";

type Data = Record<string, unknown>;
type Questions = Record<string, Data>;

function messages(files: ContentFile[]) {
  const result = validateContent(files);
  return result.ok ? [] : result.issues.map(formatIssue);
}

/** Breaks the question fixtures with `mutate` and returns the issues it causes. */
function issuesAfter(mutate: (questions: Questions) => void) {
  return messages(speakingFilesWith((questions) => mutate(questions)));
}

const words = (count: number) => Array.from({ length: count }, (_, i) => `word${i}`).join(" ");

const P1 = "part-1-morning-routines";
const P1_DRAFT = "part-1-bus-and-train";
const P2 = "part-2-useful-skill";
const P2_DRAFT = "part-2-busy-place";
const P3 = "part-3-practical-learning";
const P3_DRAFT = "part-3-crowds";

/** Adds a retired copy of `id`, under a new ID with the same part prefix. */
function retiredCopy(questions: Questions, id: string, changes: Data = {}) {
  const copy = id.replace(/^(part-\d-)/, "$1old-");
  questions[copy] = {
    ...questions[id],
    id: copy,
    status: "retired",
    question: `${questions[id]!.question as string} (old)`,
    ...changes,
  };
  return copy;
}

describe("speaking questions", () => {
  describe("valid content", () => {
    it("accepts every fixture, sorted by ID, with each part's timings", () => {
      const result = validateContent(speakingFilesWith());
      expect(result.issues).toEqual([]);
      if (!result.ok) return;
      const questions = result.content.speakingQuestions;
      expect(questions.map((q) => q.id)).toEqual([
        "part-1-bus-and-train",
        "part-1-morning-routines",
        "part-2-busy-place",
        "part-2-useful-skill",
        "part-3-crowds",
        "part-3-practical-learning",
      ]);
      const byId = new Map(questions.map((q) => [q.id, q]));
      expect(byId.get(P1)).toMatchObject({ speaking_seconds: 30 });
      expect(byId.get(P1_DRAFT)).toMatchObject({ speaking_seconds: 45, follow_ups: [] });
      expect(byId.get(P2)).toMatchObject({ preparation_seconds: 60, speaking_seconds: 120 });
      expect(byId.get(P3_DRAFT)).toMatchObject({ speaking_seconds: 60, follow_ups: [] });
    });

    it("returns no questions when there are no question files", () => {
      const result = validateContent(toFiles(fixtureContent()));
      expect(result.ok && result.content.speakingQuestions).toEqual([]);
    });

    it("accepts a draft without a reviewer, linked to a draft card", () => {
      expect(
        issuesAfter((questions) => {
          questions[P3]!.status = "draft";
          questions[P3]!.review = { author: "claude" };
          questions[P3]!.related_question = P2_DRAFT;
        }),
      ).toEqual([]);
    });

    it("accepts a retired question replaced by a published question of the same part", () => {
      expect(
        issuesAfter((questions) => void retiredCopy(questions, P1, { replaced_by: P1 })),
      ).toEqual([]);
    });

    it("keeps a retired Part 3 question's link to a retired card", () => {
      expect(
        issuesAfter((questions) => {
          const card = retiredCopy(questions, P2);
          retiredCopy(questions, P3, { related_question: card });
        }),
      ).toEqual([]);
    });

    it("allows a retired question to share a live question's text", () => {
      expect(
        issuesAfter((questions) => {
          retiredCopy(questions, P1, { question: questions[P1]!.question });
        }),
      ).toEqual([]);
    });
  });

  describe("one file at a time", () => {
    it("rejects misspelt fields", () => {
      const issues = issuesAfter((questions) => {
        questions[P1]!.follow_up = ["typo"];
      });
      expect(issues).toEqual([expect.stringMatching(/morning-routines\.yaml:\d+: .*follow_up/)]);
    });

    it.each([
      [P1, "cue_card_points", ["a", "b", "c"]],
      [P3, "cue_card_points", ["a", "b", "c"]],
      [P1, "preparation_seconds", 60],
      [P2, "related_question", P2_DRAFT],
    ])("rejects fields of another part: %s with %s", (id, field, value) => {
      const issues = issuesAfter((questions) => {
        questions[id]![field] = value;
      });
      expect(issues).toEqual([expect.stringMatching(new RegExp(`${id}\\.yaml:\\d+: .*${field}`))]);
    });

    describe("cue cards", () => {
      it("need cue-card points", () => {
        const issues = issuesAfter((questions) => {
          delete questions[P2]!.cue_card_points;
        });
        expect(issues).toEqual([expect.stringMatching(/useful-skill\.yaml:\d+ cue_card_points:/)]);
      });

      it.each([
        [2, /needs at least 3 points/],
        [6, /must have at most 5 points/],
      ])("reject %i points", (count, message) => {
        const issues = issuesAfter((questions) => {
          questions[P2]!.cue_card_points = Array.from({ length: count }, (_, i) => `point ${i}`);
        });
        expect(issues).toEqual([expect.stringMatching(message)]);
      });

      it("reject a repeated point, ignoring case", () => {
        const issues = issuesAfter((questions) => {
          (questions[P2]!.cue_card_points as string[])[3] = "What the skill is";
        });
        expect(issues).toEqual([
          expect.stringMatching(/cue_card_points\[3\]: duplicate point "What the skill is"/),
        ]);
      });

      it("reject a point longer than 15 words", () => {
        const issues = issuesAfter((questions) => {
          (questions[P2]!.cue_card_points as string[])[0] = words(16);
        });
        expect(issues).toEqual([
          expect.stringMatching(/cue_card_points\[0\]: must be at most 15 words/),
        ]);
      });
    });

    describe("Part 3 links", () => {
      it("are required", () => {
        const issues = issuesAfter((questions) => {
          delete questions[P3_DRAFT]!.related_question;
        });
        expect(issues).toEqual([
          expect.stringMatching(/part-3-crowds\.yaml:\d+ related_question:/),
        ]);
      });

      it("must name a Part 2 card", () => {
        const issues = issuesAfter((questions) => {
          questions[P3_DRAFT]!.related_question = P1;
        });
        expect(issues).toEqual([
          expect.stringMatching(/related_question: must be a Part 2 card ID \(part-2-…\)/),
        ]);
      });
    });

    it("requires the ID prefix of the question's part", () => {
      const issues = issuesAfter((questions) => {
        questions[P2]!.id = "part-1-useful-skill";
      });
      expect(issues).toContainEqual(
        expect.stringMatching(/id: must start with "part-2-" for a Part 2 card/),
      );
    });

    it("requires kebab-case IDs", () => {
      const issues = issuesAfter((questions) => {
        questions[P1]!.id = "Part_1_Morning";
      });
      expect(issues).toContainEqual(expect.stringMatching(/id: must be lower-case kebab-case/));
    });

    it("names the file, line and field of an unknown topic", () => {
      const files = speakingFilesWith();
      const file = files.find((f) => f.path === questionPath(P1))!;
      file.source = file.source.replace("topic: health", "topic: sport");
      const line = file.source.split("\n").findIndex((l) => l.includes("topic: sport")) + 1;
      expect(messages(files)).toEqual([
        expect.stringContaining(`speaking/part-1/${P1}.yaml:${line} topic:`),
      ]);
    });

    it("rejects an unknown part", () => {
      const issues = issuesAfter((questions) => {
        questions[P1]!.part = "part_4";
      });
      expect(issues).toEqual([expect.stringMatching(/morning-routines\.yaml:\d+ part:/)]);
    });

    it.each([10, 200, 30.5])("rejects speaking_seconds of %s", (seconds) => {
      const issues = issuesAfter((questions) => {
        questions[P1]!.speaking_seconds = seconds;
      });
      expect(issues).toEqual([expect.stringMatching(/\.yaml:\d+ speaking_seconds: must be/)]);
    });

    it("rejects too little preparation time", () => {
      const issues = issuesAfter((questions) => {
        questions[P2]!.preparation_seconds = 20;
      });
      expect(issues).toEqual([
        expect.stringMatching(/preparation_seconds: must be between 30 and 120/),
      ]);
    });

    it("rejects a question longer than 40 words", () => {
      const issues = issuesAfter((questions) => {
        questions[P1]!.question = words(41);
      });
      expect(issues).toEqual([expect.stringMatching(/question: must be at most 40 words/)]);
    });

    describe("follow-ups", () => {
      it("are at most 30 words", () => {
        const issues = issuesAfter((questions) => {
          questions[P1]!.follow_ups = [words(31)];
        });
        expect(issues).toEqual([
          expect.stringMatching(/follow_ups\[0\]: must be at most 30 words/),
        ]);
      });

      it("are at most four", () => {
        const issues = issuesAfter((questions) => {
          questions[P1]!.follow_ups = ["One?", "Two?", "Three?", "Four?", "Five?"];
        });
        expect(issues).toEqual([
          expect.stringMatching(/follow_ups: must have at most 4 follow-ups/),
        ]);
      });

      it("don't repeat each other", () => {
        const issues = issuesAfter((questions) => {
          questions[P1]!.follow_ups = ["Why?", "why?"];
        });
        expect(issues).toEqual([expect.stringMatching(/follow_ups\[1\]: duplicate follow-up/)]);
      });

      it("don't repeat the main question", () => {
        const issues = issuesAfter((questions) => {
          questions[P1]!.follow_ups = ["what is the first thing you usually do after you wake up?"];
        });
        expect(issues).toEqual([
          expect.stringMatching(/follow_ups\[0\]: repeats the main question/),
        ]);
      });
    });

    it("reports a YAML syntax error with its line", () => {
      const files = speakingFilesWith();
      const file = files.find((f) => f.path === questionPath(P1))!;
      file.source += "broken: [unclosed\n";
      expect(messages(files)).toEqual([
        expect.stringMatching(/speaking\/part-1\/part-1-morning-routines\.yaml:\d+: invalid YAML/),
      ]);
    });

    it("rejects files outside the part folders", () => {
      const files = [
        ...speakingFilesWith(),
        { path: "speaking/questions/x.yaml", source: "id: x\n" },
      ];
      expect(messages(files)).toEqual([
        "speaking/questions/x.yaml:1: unexpected file: content is sources.yaml, items/, intents/, writing/prompts/, writing/model-answers/, speaking/part-{1,2,3}/, speaking/model-answers/, reading/ and reading/tests/",
      ]);
    });
  });

  describe("across files", () => {
    it("requires the ID to match the file name", () => {
      const files = [
        ...toFiles(fixtureContent()),
        {
          ...questionFiles({ [P1]: speakingQuestionFixtures()[P1]! })[0]!,
          path: "speaking/part-1/part-1-other.yaml",
        },
      ];
      expect(messages(files)).toEqual([
        expect.stringMatching(
          /part-1-other\.yaml:\d+ id: must match the file name: "part-1-other"/,
        ),
      ]);
    });

    it("requires the part to match the folder", () => {
      const files = speakingFilesWith();
      const file = files.find((f) => f.path === questionPath(P2_DRAFT))!;
      file.path = `speaking/part-1/${P2_DRAFT}.yaml`;
      expect(messages(files)).toEqual([
        expect.stringMatching(
          /speaking\/part-1\/part-2-busy-place\.yaml:\d+ part: part_2 belongs in speaking\/part-2\/, not speaking\/part-1\//,
        ),
      ]);
    });

    it("rejects an unknown source", () => {
      const issues = issuesAfter((questions) => {
        questions[P1]!.source = "nowhere";
      });
      expect(issues).toEqual([expect.stringMatching(/source: unknown source "nowhere"/)]);
    });

    it("requires an editorial source: questions are original", () => {
      const issues = messages(
        speakingFilesWith((questions, content) => {
          content.sources.push({
            id: "word-list",
            name: "An open word list",
            kind: "open_dataset",
            licence: "CC-BY-4.0",
            permitted_uses: ["frequency"],
            verified_on: "2026-12-01",
          });
          questions[P1]!.source = "word-list";
        }),
      );
      expect(issues).toEqual([
        expect.stringMatching(
          /source: speaking questions are original: source "word-list" is not editorial/,
        ),
      ]);
    });

    it("requires a reviewer and a review date before publishing", () => {
      const issues = issuesAfter((questions) => {
        questions[P1]!.review = { author: "claude" };
      });
      expect(issues).toEqual([
        expect.stringMatching(/review: published questions need a reviewer and a review date/),
      ]);
    });

    describe("replacements", () => {
      it("are only for retired questions", () => {
        const issues = issuesAfter((questions) => {
          retiredCopy(questions, P1, { status: "draft", replaced_by: P1 });
        });
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: only retired questions have a replacement/),
        ]);
      });

      it("must name a known question", () => {
        const issues = issuesAfter((questions) => {
          retiredCopy(questions, P1, { replaced_by: "part-1-missing" });
        });
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: unknown question "part-1-missing"/),
        ]);
      });

      it("must name a published question", () => {
        const issues = issuesAfter((questions) => {
          retiredCopy(questions, P1, { replaced_by: P1_DRAFT });
        });
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: "part-1-bus-and-train" is not published/),
        ]);
      });

      it("must name a question of the same part", () => {
        const issues = issuesAfter((questions) => {
          retiredCopy(questions, P1, { replaced_by: P2 });
        });
        expect(issues).toEqual([
          expect.stringMatching(/replaced_by: "part-2-useful-skill" is a different part/),
        ]);
      });
    });

    describe("Part 3 links", () => {
      it("must name a known card", () => {
        const issues = issuesAfter((questions) => {
          questions[P3_DRAFT]!.related_question = "part-2-missing";
        });
        expect(issues).toEqual([
          expect.stringMatching(/related_question: unknown Part 2 card "part-2-missing"/),
        ]);
      });

      it.each([
        ["a draft", P3_DRAFT],
        ["a published", P3],
      ])("can't follow a retired card from %s question", (_, id) => {
        const issues = issuesAfter((questions) => {
          const card = retiredCopy(questions, P2);
          questions[id]!.related_question = card;
        });
        expect(issues).toEqual([
          expect.stringMatching(/related_question: "part-2-old-useful-skill" is retired/),
        ]);
      });

      it("must name a published card from a published question", () => {
        const issues = issuesAfter((questions) => {
          questions[P3]!.related_question = P2_DRAFT;
        });
        expect(issues).toEqual([
          expect.stringMatching(/related_question: "part-2-busy-place" is not published/),
        ]);
      });
    });

    it("rejects the same question twice, ignoring case and punctuation", () => {
      const issues = issuesAfter((questions) => {
        questions[P1_DRAFT]!.question = "what is the first thing you usually do after you wake up";
      });
      expect(issues).toEqual([
        expect.stringMatching(
          /part-1-bus-and-train\.yaml:\d+ question: same question as "part-1-morning-routines"/,
        ),
      ]);
    });

    it("rejects the same file twice", () => {
      const files = speakingFilesWith();
      const file = files.find((f) => f.path === questionPath(P1))!;
      expect(messages([...files, { ...file }])).toEqual([
        expect.stringMatching(/id: duplicate speaking question "part-1-morning-routines"/),
      ]);
    });
  });
});
