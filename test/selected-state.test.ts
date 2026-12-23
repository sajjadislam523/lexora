import { Home } from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ChoiceOption, type ChoiceState } from "@/components/lexora/choice-option";
import { FilterChip, FilterChipLink } from "@/components/lexora/filter-chip";
import { NavItem } from "@/components/lexora/nav-item";
import { TooltipProvider } from "@/components/ui/tooltip";

// P17.1: every control that can be selected, pressed or current shows it with more than colour
// (docs/DESIGN.md §12). These check the marks the components draw; the browser spec checks them
// as they are painted.

const TICK = "lucide-check";
const DOT = "lucide-circle-dot";

const chip = (pressed: boolean, category?: "collocation") =>
  renderToStaticMarkup(createElement(FilterChip, { pressed, category }, "Collocations"));

const chipLink = (current: boolean) =>
  renderToStaticMarkup(createElement(FilterChipLink, { href: "/bank", current }, "Due"));

const choice = (state: ChoiceState) =>
  renderToStaticMarkup(createElement(ChoiceOption, { state }, "in terms of"));

const navItem = (props: { active: boolean; collapsed: boolean }) =>
  renderToStaticMarkup(
    createElement(
      TooltipProvider,
      null,
      createElement(NavItem, { href: "/home", label: "Home", icon: Home, ...props }),
    ),
  );

describe("FilterChip", () => {
  it("shows a tick only when pressed", () => {
    expect(chip(true)).toContain(TICK);
    expect(chip(false)).not.toContain(TICK);
  });

  it("shows the category dot until pressed, then the tick in its place", () => {
    const off = chip(false, "collocation");
    const on = chip(true, "collocation");
    expect(off).toContain("rounded-full");
    expect(off).not.toContain(TICK);
    expect(on).toContain(TICK);
    expect(on).not.toMatch(/<span aria-hidden="true" class="size-1\.5 rounded-full/);
  });
});

describe("FilterChipLink", () => {
  it("shows a tick and aria-current only on the current link", () => {
    expect(chipLink(true)).toContain(TICK);
    expect(chipLink(true)).toContain('aria-current="page"');
    expect(chipLink(false)).not.toContain(TICK);
    expect(chipLink(false)).not.toContain("aria-current");
  });
});

describe("ChoiceOption", () => {
  it("marks a chosen answer with a dot and hidden text, not a tick", () => {
    const html = choice("selected");
    expect(html).toContain(DOT);
    expect(html).toContain("Your choice");
    expect(html).not.toContain("lucide-circle-check");
  });

  it("has no mark when idle", () => {
    const html = choice("idle");
    expect(html).not.toContain(DOT);
    expect(html).not.toContain("Your choice");
  });

  it("keeps the tick for verdicts", () => {
    const html = choice("correct");
    expect(html).toContain("lucide-circle-check");
    expect(html).not.toContain(DOT);
  });
});

describe("NavItem", () => {
  it("adds the ink bar to the active item in the icon rail only", () => {
    expect(navItem({ active: true, collapsed: true })).toContain("before:bg-ink");
    expect(navItem({ active: false, collapsed: true })).not.toContain("before:bg-ink");
    expect(navItem({ active: true, collapsed: false })).not.toContain("before:bg-ink");
  });
});
