import { describe, expect, it } from "vitest";

import { speakingAnswerFilesWith } from "../../../test/speaking-model-answer-fixture";

import { buildRows } from "./build";
import { formatIssue, validateContent } from "./validate";

type Data = Record<string, unknown>;

const P1 = "part-1-morning-routines-tea-first";
const P3 = "part-3-crowds-two-kinds";
const words = (count: number) => Array.from({ length: count }, (_, i) => `word${i}`).join(" ");

/** The issues in the model-answer files after `mutate` breaks something. */
function issuesAfter(mutate: Parameters<typeof speakingAnswerFilesWith>[0]) {
  const result = validateContent(speakingAnswerFilesWith(mutate));
  return result.issues
    .map(formatIssue)
    .filter((issue) => issue.startsWith("speaking/model-answers/"));
}

function copy(answers: Record<string, Data>, id: string, copyId: string, changes: Data = {}) {
  answers[copyId] = { ...structuredClone(answers[id]), id: copyId, ...changes };
}

describe("speaking model answers", () => {
  it("accepts both fixtures, and stores them without a band", () => {
    const result = validateContent(speakingAnswerFilesWith());
    expect(result.issues).toEqual([]);
    if (!result.ok) return;
    const rows = buildRows(result.content).speakingModelAnswers;
    expect(rows.map((row) => [row.id, row.questionId, row.status])).toEqual([
      [P1, "part-1-morning-routines", "published"],
      [P3, "part-3-crowds", "draft"],
    ]);
    expect(rows[0]!.content.split("\n\n")).toHaveLength(2);
    expect(rows[0]).toMatchObject({ reviewedBy: "owner", reviewedOn: "2026-12-28" });
    expect(rows[1]!.intro).toBeNull();
    expect(rows[0]).not.toHaveProperty("editorialBandLabel");
  });

  it("accepts a retired answer replaced by a published answer to the same part", () => {
    expect(
      issuesAfter((answers) =>
        copy(answers, P1, "part-1-morning-routines-old", { status: "retired", replaced_by: P1 }),
      ),
    ).toEqual([]);
  });

  it.each<[string, Parameters<typeof speakingAnswerFilesWith>[0], RegExp]>([
    ["a band", (a) => void (a[P1]!.estimated_band = 8), /estimated_band/],
    [
      "an unknown question",
      (a) => copy(a, P1, "part-1-nothing-a", { question: "part-1-nothing" }),
      /unknown speaking question "part-1-nothing"/,
    ],
    [
      "an ID without the question's",
      (a) => copy(a, P1, "part-1-other", {}),
      /must start with the question ID/,
    ],
    [
      "a draft question under a published answer",
      (a, q) => {
        q["part-1-morning-routines"]!.status = "draft";
      },
      /"part-1-morning-routines" is not published/,
    ],
    [
      "a retired question",
      (a, q) => {
        q["part-1-morning-routines"]!.status = "retired";
      },
      /"part-1-morning-routines" is retired/,
    ],
    [
      "no review when published",
      (a) => void (a[P1]!.review = { author: "claude" }),
      /need a reviewer and a review date/,
    ],
    ["an unknown source", (a) => void (a[P1]!.source = "nowhere"), /unknown source "nowhere"/],
    [
      "an unknown sense",
      (a) => void ((a[P1]!.annotations as Data[])[0]!.sense = "crucial.nothing"),
      /unknown sense "crucial.nothing"/,
    ],
    [
      "a phrase that isn't there",
      (a) => void ((a[P1]!.annotations as Data[])[0]!.phrase = "never said"),
      /doesn't occur in the answer/,
    ],
    [
      "a sense on a grammar note",
      (a) => void ((a[P1]!.annotations as Data[])[2]!.sense = "crucial.essential"),
      /only vocabulary and linking/,
    ],
    [
      "a replacement on a live answer",
      (a) => void (a[P1]!.replaced_by = P3),
      /only retired model answers/,
    ],
    [
      "a replacement that is a draft",
      (a) => copy(a, P1, "part-1-morning-routines-old", { status: "retired", replaced_by: P3 }),
      new RegExp(`"${P3}" is not published`),
    ],
    [
      "an unknown replacement",
      (a) =>
        copy(a, P1, "part-1-morning-routines-old", {
          status: "retired",
          replaced_by: "part-1-none",
        }),
      /unknown model answer "part-1-none"/,
    ],
    [
      "a replacement for another part",
      (a, q) => {
        q["part-3-crowds"]!.status = "published";
        q["part-3-crowds"]!.review = { author: "claude", reviewer: "owner", on: "2026-12-28" };
        a[P3]!.status = "published";
        a[P3]!.review = { author: "claude", reviewer: "owner", on: "2026-12-28" };
        copy(a, P1, "part-1-morning-routines-old", { status: "retired", replaced_by: P3 });
      },
      /answers a different part/,
    ],
    [
      "a source that isn't editorial",
      (a, _q, content) => {
        content.sources.push({
          id: "other-list",
          name: "An open word list",
          kind: "open_dataset",
          licence: "CC-BY-4.0",
          permitted_uses: ["frequency"],
          verified_on: "2026-12-01",
        });
        a[P1]!.source = "other-list";
      },
      /"other-list" is not editorial/,
    ],
  ])("rejects %s", (_, mutate, message) => {
    const issues = issuesAfter(mutate);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.join("\n")).toMatch(message);
  });

  it("keeps an answer to its part's length", () => {
    const withWords = (id: string, count: number) =>
      issuesAfter((answers) => {
        const quoted = (answers[id]!.annotations as { phrase: string }[]).map((a) => a.phrase);
        const used = quoted.join(" ").split(" ").length;
        const rest = words(count - used);
        const half = rest.split(" ");
        answers[id]!.paragraphs = [
          `${quoted.join(" ")} ${half.slice(0, 60).join(" ")}`,
          half.slice(60).join(" ") || undefined,
        ].filter(Boolean);
      });
    expect(withWords(P1, 40)).toEqual([]);
    expect(withWords(P1, 90)).toEqual([]);
    expect(withWords(P1, 39).join()).toMatch(
      /has 39 words; an answer to a Part 1 question has 40 to 90/,
    );
    expect(withWords(P1, 91).join()).toMatch(/has 91 words/);
    expect(withWords(P3, 89).join()).toMatch(/Part 3 question has 90 to 160/);
  });

  it("counts as correct text for the mistakes check", () => {
    const result = validateContent(
      speakingAnswerFilesWith((_answers, _questions, content) => {
        const sense = (content.items.crucial!.senses as Data[])[0]!;
        sense.mistakes = [
          {
            id: "kettle",
            wrong: "I put the kettle on.",
            right: "I switch the kettle on.",
            explanation: "Invented for this test.",
            type: "collocation",
            check: ["put the kettle on"],
          },
        ];
      }),
    );
    expect(result.issues.map(formatIssue).join("\n")).toMatch(
      /finds "put the kettle on" in correct text/,
    );
  });
});
