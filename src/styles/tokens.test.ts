import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * The colour tokens of both themes (docs/DESIGN.md §3): the dark theme gives every token the light
 * one has, and every pair the interface uses meets WCAG 2.1 AA in both: 4.5:1 for text, 3:1 for
 * form edges, focus rings, icons and chart marks.
 */
const css = readFileSync(path.join(import.meta.dirname, "tokens.css"), "utf8");

function tokensOf(selector: string) {
  const start = css.indexOf(`${selector} {\n`);
  expect(start, selector).toBeGreaterThan(-1);
  const body = css.slice(start, css.indexOf("}", start));
  return new Map([...body.matchAll(/--([a-z0-9-]+): ([^;]+);/g)].map(([, name, v]) => [name!, v!]));
}

const light = tokensOf(":root");
const themes = { light, dark: tokensOf(".dark") };

type Rgb = [number, number, number];

function rgb(value: string): Rgb {
  expect(value).toMatch(/^#[0-9a-f]{6}$/);
  return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)) as Rgb;
}

/** `name` or `name/40` (the token at 40%, as in `bg-primary/88`), drawn over the surfaces after it. */
function colour(tokens: Map<string, string>, [top, ...below]: string[]): Rgb {
  const [name, alpha] = top!.split("/");
  const front = rgb(tokens.get(name!) ?? `no --${name}`);
  if (!alpha) return front;
  const back = colour(tokens, below);
  return front.map((v, i) => v * (+alpha / 100) + back[i]! * (1 - +alpha / 100)) as Rgb;
}

function luminance(colour: Rgb) {
  const [r, g, b] = colour.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(tokens: Map<string, string>, front: string, back: string[]) {
  const [low, high] = [
    luminance(colour(tokens, [front, ...back])),
    luminance(colour(tokens, back)),
  ].sort((a, b) => a - b) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

const CATEGORIES = [...light.keys()].flatMap((name) => /^cat-(\w+)$/.exec(name)?.[1] ?? []);
const SURFACES = ["background", "card", "popover", "sidebar", "muted", "accent"];
const SOFTS = ["ink-soft", "success-soft", "warning-soft", "danger-soft", "info-soft"];
const TINTS = CATEGORIES.map((name) => `cat-${name}-soft`);
/** Areas on a Task 1 map, with their names on them. */
const MAPS = ["map-green", "map-water", "map-road"];
const CHARTS = [1, 2, 3, 4, 5, 6].map((n) => `chart-${n}`);

/** [what is drawn, the surfaces it is drawn on]. A surface may be a stack: "danger/15 popover". */
const TEXT: [string, string[]][] = [
  ["foreground", [...SURFACES, "highlight", ...SOFTS, ...TINTS, ...MAPS]],
  ["muted-foreground", [...SURFACES, "highlight", ...SOFTS, ...TINTS]],
  ["subtle-foreground", SURFACES],
  ["card-foreground", ["card"]],
  ["popover-foreground", ["popover"]],
  ["secondary-foreground", ["secondary"]],
  ["accent-foreground", ["accent"]],
  ["highlight-foreground", ["highlight"]],
  ["ink", [...SURFACES, "info-soft", "danger-soft"]],
  ["ink-strong", ["ink-soft", "accent", "card", "background"]],
  ["ink-foreground", ["ink", "ink-strong", "ink-strong/90 background"]],
  ["success", ["success-soft", "card", "background"]],
  ["warning", ["warning-soft", "card", "background"]],
  ["danger", ["danger-soft", "card", "background", "danger/15 popover", "danger/20 popover"]],
  ["info", ["info-soft"]],
  ["destructive", ["popover", "destructive/10 popover"]],
  ["primary-foreground", ["primary", "primary/88 background", "primary/80 highlight"]],
  // The count in a pressed filter chip, and "due" on Start review.
  ["primary-foreground/75", ["primary", "primary/88 background"]],
  // Tooltips.
  ["background", ["foreground"]],
  ...CATEGORIES.map((name): [string, string[]] => [`cat-${name}`, [`cat-${name}-soft`]]),
];

const MARKS: [string, string[]][] = [
  ["input", ["card", "background", "sidebar", "muted"]],
  ["ring", [...SURFACES, "highlight"]],
  ["ink", ["ink-soft", "muted", "border-strong"]],
  ["success", ["card", "success-soft"]],
  ["danger", ["card", "danger-soft"]],
  ["highlight-foreground", ["card"]],
  ...CATEGORIES.map((name): [string, string[]] => [
    `cat-${name}`,
    ["card", "background", "accent"],
  ]),
  ...CHARTS.map((name): [string, string[]] => [name, ["card", "background", "muted"]]),
];

const pairs = (list: [string, string[]][], min: number) =>
  list.flatMap(([front, backs]) => backs.map((back) => [front, back, min] as const));

describe("colour tokens", () => {
  it("have a value in both themes, except durations", () => {
    const names = [...light.keys()].filter((name) => !name.startsWith("duration-"));
    expect([...themes.dark.keys()].sort()).toEqual(names.sort());
    expect(CATEGORIES).toHaveLength(7);
  });

  it("keep paper light: the dark theme is for screens", () => {
    expect(css).toMatch(/@media screen \{\n {2}\.dark \{/);
  });

  for (const [theme, tokens] of Object.entries(themes)) {
    it.each([...pairs(TEXT, 4.5), ...pairs(MARKS, 3)])(
      `${theme}: %s on %s is at least %s:1`,
      (front, back, min) => {
        expect(contrast(tokens, front, back.split(" "))).toBeGreaterThanOrEqual(min);
      },
    );
  }
});

it("leaves the theme to the tokens: no component uses `dark:`", () => {
  const src = path.join(import.meta.dirname, "..");
  const using = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx"))
    .filter((file) => /[\s"'`:]dark:[^\s]/.test(readFileSync(path.join(src, file), "utf8")));
  expect(using).toEqual([]);
});
