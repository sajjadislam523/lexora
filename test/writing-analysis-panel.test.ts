import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TranscriptCheck } from "@/features/speaking/transcript-check";
import { AnalysisPanel } from "@/features/writing/analysis-panel";
import { AnalysisResults, foundText, timesText } from "@/components/analysis/analysis-results";
import { analyzeText } from "@/components/analysis/analyze-text";
import type { WritingAnalysis } from "@/writing/analysis/results";

/** The attempt page's writing check (P10.5a): what the learner is told, and how findings read. */
const NOTHING: WritingAnalysis = { mistakes: [], linkers: [], repeated: [] };
const TEXT =
  "However, sleep matters. However, sleep helps. However, sleep heals. Sleep. In addition, go.";
const place = (word: string, nth = 0) => {
  let start = -1;
  for (let i = 0; i <= nth; i++) start = TEXT.indexOf(word, start + 1);
  return { start, end: start + word.length, text: word };
};
const FOUND: WritingAnalysis = {
  mistakes: [
    {
      id: "sleep.rest:heals",
      wrong: "Sleep is heals.",
      right: "Sleep heals.",
      explanation: "One verb is enough.",
      headword: "rest",
      href: "/language/rest",
      occurrences: [place("sleep heals")],
    },
  ],
  linkers: [
    {
      senseId: "however.contrast",
      headword: "however",
      function: "contrast",
      occurrences: [0, 1, 2].map((nth) => place("However", nth)),
      overused: true,
      suggestions: [
        {
          senseId: "nevertheless.contrast",
          term: "nevertheless",
          href: "/language/nevertheless",
          relation: "more_formal",
          note: "Suits a formal essay.",
        },
      ],
    },
    {
      senseId: "in-addition.add",
      headword: "in addition",
      function: "addition",
      occurrences: [place("In addition")],
      overused: false,
      suggestions: [],
    },
  ],
  repeated: [
    {
      kind: "word",
      label: "sleep",
      forms: ["sleep"],
      occurrences: [place("sleep"), place("sleep", 1), place("sleep", 2), place("Sleep")],
      suggestions: [],
    },
  ],
};

describe("asking for a check", () => {
  let respond: () => Response | Promise<Response>;
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => respond()),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends the text exactly as given, and gives back the findings", async () => {
    respond = () => Response.json(FOUND);
    expect(await analyzeText(" A “text”\n", "writing")).toEqual({ ok: true, analysis: FOUND });
    const [url, init] = vi.mocked(fetch).mock.calls[0]!;
    expect(url).toBe("/api/writing/analyze");
    expect(JSON.parse(init?.body as string)).toEqual({ text: " A “text”\n" });
  });

  it.each([
    ["a session that ended", 401, "Your session ended. Sign in to continue."],
    [
      "too many checks",
      429,
      "You’ve checked your answers many times in the last minute. Try again in a moment.",
    ],
    ["an outage", 503, "Couldn’t check your writing. Your answer isn’t affected: try again."],
  ])("explains %s", async (_, status, error) => {
    respond = () => Response.json({ error: "x" }, { status });
    expect(await analyzeText("text", "writing")).toMatchObject({ ok: false, error });
  });

  it("fails calmly on no answer, or one that isn't ours", async () => {
    respond = () => Promise.reject(new TypeError("network"));
    expect((await analyzeText("text", "writing")).ok).toBe(false);
    for (const body of [
      null,
      {},
      { linkers: [], repeated: [] },
      { mistakes: [], linkers: [], repeated: "many" },
      { mistakes: [], linkers: [{}], repeated: [] },
      { mistakes: [{}], linkers: [], repeated: [] },
    ]) {
      respond = () => Response.json(body);
      expect((await analyzeText("text", "writing")).ok).toBe(false);
    }
    respond = () => new Response("<html>Sign in to the Wi-Fi</html>");
    expect((await analyzeText("text", "writing")).ok).toBe(false);
  });
});

describe("the transcript check", () => {
  const html = renderToStaticMarkup(
    createElement(TranscriptCheck, {
      transcript: "I depend of it",
      field: { current: null },
      saving: false,
    }),
  );

  it("waits to be asked, and says what speech changes", () => {
    expect(html).toContain(">Check my transcript</button>");
    expect(html).toContain("it never changes your transcript");
    expect(html).toContain("It finds more if you add full stops and commas.");
    expect(html).toContain("may also have misheard you");
    expect(html).toContain("Checking sends the transcript to Lexora, which doesn’t store it.");
    expect(html).not.toContain("Common mistakes</h3>");
  });

  it("names the transcript when a check fails", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ error: "x" }, { status: 503 }));
    expect(await analyzeText("text", "transcript")).toMatchObject({
      error: "Couldn’t check your transcript. Your answer isn’t affected: try again.",
    });
    vi.unstubAllGlobals();
  });
});

describe("the panel", () => {
  it("waits to be asked, and says it changes nothing", () => {
    const html = renderToStaticMarkup(
      createElement(AnalysisPanel, { attemptId: "a", finishedText: null }),
    );
    expect(html).toContain(">Check my writing</button>");
    expect(html).toContain("it never changes your answer");
    expect(html).toContain(
      '<p role="status" class="type-label text-foreground empty:sr-only"></p>',
    );
    expect(html).not.toContain("Linking words</h3>");
  });
});

describe("what was found", () => {
  const html = renderToStaticMarkup(
    createElement(AnalysisResults, { text: TEXT, analysis: FOUND }),
  );
  const finding = (term: string) =>
    html.match(/<details[\s\S]*?<\/details>/g)!.find((part) => part.includes(`>${term}</span>`))!;

  it("opens each mistake with the authored correction, the reason and the word's page", () => {
    const mistake = finding("sleep heals");
    expect(mistake).toMatch(/^<details open=""/);
    expect(mistake).toContain("found once");
    expect(mistake).toMatch(/Instead of <\/span>Sleep is heals\./);
    expect(mistake).toMatch(/use <\/span>Sleep heals\./);
    expect(mistake).toContain("One verb is enough.");
    expect(mistake).toMatch(/<a href="\/language\/rest" target="_blank" rel="noopener"/);
    expect(html).toContain("Lexora checks only for mistakes it knows");
    expect(mistake).not.toContain("Preposition:");
  });

  it("names the right preposition when the check knows how the word is used", () => {
    const mistakes = [{ ...FOUND.mistakes[0]!, usage: "depend on + noun" }];
    const shown = renderToStaticMarkup(
      createElement(AnalysisResults, { text: TEXT, analysis: { ...FOUND, mistakes } }),
    );
    expect(shown).toMatch(/Preposition: <span[^>]*>depend on \+ noun<\/span>/);
  });

  it("groups linkers by what they do, and opens one used often, saying so in words", () => {
    expect(html).toMatch(/Contrast<\/h4>[\s\S]*Adding a point<\/h4>/);
    expect(finding("however")).toMatch(/^<details open=""/);
    expect(finding("however")).toContain("used 3 times");
    expect(finding("however")).toContain("another linking word may read better in places");
    expect(finding("in addition")).toMatch(/^<details class/);
    expect(finding("in addition")).toContain("used once");
  });

  it("marks each place in its own words", () => {
    const marks = [...finding("sleep").matchAll(/<mark[^>]*>(.*?)<\/mark>/g)].map((m) => m[1]);
    expect(marks).toEqual(["sleep", "sleep", "sleep", "Sleep"]);
  });

  it("links each suggestion in a new tab with how it differs, or says there is none", () => {
    expect(finding("however")).toMatch(
      /<a href="\/language\/nevertheless" target="_blank" rel="noopener"/,
    );
    expect(finding("however")).toContain("More formal than “however”");
    expect(finding("however")).toContain("Suits a formal essay.");
    expect(finding("sleep")).toContain("Lexora has no alternative for this one yet.");
  });

  it("says that repeating the topic's words is often right", () => {
    expect(html).toContain("Repeating the words of your topic is often right");
  });

  it("says so when there is nothing", () => {
    const empty = renderToStaticMarkup(
      createElement(AnalysisResults, { text: "Hi.", analysis: NOTHING }),
    );
    expect(empty).toContain("Lexora found no linking words in your answer.");
    expect(empty).toContain(
      "Apart from linking words and everyday words like “the”, no word is used 4 times or more, and no phrase 3 times or more.",
    );
  });

  it("is announced in one line", () => {
    expect(foundText(FOUND)).toBe(
      "Checked: 1 common mistake, 2 linking words and 1 repeated word or phrase.",
    );
    expect(foundText(NOTHING)).toBe(
      "Checked: no common mistakes, no linking words and no repeated words or phrases.",
    );
    expect([1, 2, 3].map(timesText)).toEqual(["once", "twice", "3 times"]);
  });
});
