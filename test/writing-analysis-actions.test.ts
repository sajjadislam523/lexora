import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AnalysisResults } from "@/components/analysis/analysis-results";
import { fieldText, isOutOfDate, selectInField } from "@/components/analysis/show-place";
import { findingKeys, withoutDismissed, type WritingAnalysis } from "@/writing/analysis/results";
import { findRepetition } from "@/writing/analysis/repetition";
import { tokenise } from "@/writing/analysis/tokens";

/** What a learner can do with a finding (P10.5b): show it in the answer, or dismiss it. */
const TEXT = "🎉 Traffic grows. Traffic slows.\nTraffic stops, 👍🏽 traffic.";
const [traffic] = findRepetition(TEXT, tokenise(TEXT), new Map());
const FOUND: WritingAnalysis = {
  mistakes: [
    {
      id: "traffic.jam:to",
      wrong: "Traffic to grows.",
      right: "Traffic grows.",
      explanation: "No preposition.",
      headword: "jam",
      href: "/language/traffic",
      occurrences: traffic!.occurrences.slice(0, 1),
    },
  ],
  linkers: [
    {
      senseId: "traffic.contrast",
      headword: "traffic",
      function: null,
      occurrences: traffic!.occurrences,
      overused: true,
      suggestions: [],
    },
  ],
  repeated: [{ ...traffic!, suggestions: [] }],
};
/** A text field as far as selecting goes. Its value can't be set. */
const fieldWith = (value: string) => ({
  get value() {
    return value;
  },
  setSelectionRange: vi.fn<(start: number, end: number) => void>(),
  focus: vi.fn<() => void>(),
});

describe("showing a place in the draft", () => {
  it("selects exactly the words found, also after an emoji, and focuses the field", () => {
    const field = fieldWith(TEXT);
    for (const place of traffic!.occurrences) {
      expect(selectInField(field, place)).toBe(true);
      const [start, end] = field.setSelectionRange.mock.lastCall!;
      expect(TEXT.slice(start, end)).toBe(place.text);
    }
    expect(field.focus).toHaveBeenCalledTimes(4);
  });

  it("selects nothing once other words are there", () => {
    const field = fieldWith(`New. ${TEXT}`);
    expect(selectInField(field, traffic!.occurrences[0]!)).toBe(false);
    expect(field.setSelectionRange).not.toHaveBeenCalled();
    expect(field.focus).not.toHaveBeenCalled();
    expect(selectInField(null, traffic!.occurrences[0]!)).toBe(false);
  });

  it("knows when the answer has changed since the check, and when it is back as it was", () => {
    expect(isOutOfDate(TEXT, TEXT)).toBe(false);
    expect(isOutOfDate(TEXT, `${TEXT} `)).toBe(true);
    expect(isOutOfDate(TEXT, null)).toBe(false);
  });

  it("counts line breaks as a field does", () => {
    expect(fieldText("a\r\nb\rc\nd")).toBe("a\nb\nc\nd");
  });

  it("is offered for each place, and not while the answer has changed", () => {
    const render = (onShow?: () => void) =>
      renderToStaticMarkup(
        createElement(AnalysisResults, { text: TEXT, analysis: FOUND, onShow, onDismiss() {} }),
      );
    expect(render(() => {}).match(/>Show in draft</g)).toHaveLength(9);
    expect(render(() => {})).toContain(" “traffic”, 2 of 4");
    expect(render()).not.toContain("Show in draft");
    expect(render()).toContain("Dismiss");
  });
});

describe("dismissing", () => {
  const [linker] = FOUND.linkers;
  const [word] = FOUND.repeated;

  it("hides that finding only, also in the next check", () => {
    expect(findingKeys(linker!)).not.toEqual(findingKeys(word!));
    const dismissed = new Set(findingKeys(word!));
    expect(withoutDismissed(FOUND, dismissed)).toEqual({ ...FOUND, repeated: [], hidden: 1 });
    // Another check finds the same word in other places.
    const next = { ...FOUND, repeated: [{ ...word!, occurrences: word!.occurrences.slice(1) }] };
    expect(withoutDismissed(next, dismissed).hidden).toBe(1);
    expect(withoutDismissed(FOUND, new Set())).toEqual({ ...FOUND, hidden: 0 });
  });

  it("hides a mistake without hiding the same words elsewhere", () => {
    const dismissed = new Set(findingKeys(FOUND.mistakes[0]!));
    expect(withoutDismissed(FOUND, dismissed)).toEqual({ ...FOUND, mistakes: [], hidden: 1 });
  });

  it("holds when an edit makes another form of the word the most used", () => {
    const check = (text: string): WritingAnalysis => ({
      mistakes: [],
      linkers: [],
      repeated: findRepetition(text, tokenise(text), new Map()).map((finding) => ({
        ...finding,
        suggestions: [],
      })),
    });
    const before = check("Job. Job. Job. Jobs. Jobs.");
    const after = check("Job. Job. Job. Jobs. Jobs. Jobs. Jobs.");
    expect([before, after].map(({ repeated }) => repeated[0]!.label)).toEqual(["job", "jobs"]);
    const dismissed = new Set(findingKeys(before.repeated[0]!));
    expect(withoutDismissed(after, dismissed)).toMatchObject({ repeated: [], hidden: 1 });
  });

  it("says that something is hidden, with a way back", () => {
    const html = renderToStaticMarkup(
      createElement(AnalysisResults, {
        text: TEXT,
        analysis: FOUND,
        dismissed: new Set(findingKeys(word!)),
        onRestore() {},
      }),
    );
    expect(html).toContain("You’ve dismissed everything found here.");
    expect(html).toContain("1 dismissed for this visit");
    expect(html).toContain(">Show dismissed</button>");
    expect(html).toContain("Lexora has no alternative");
  });
});
