import { createHash } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { contentSecurityPolicy } from "./content-security-policy";
import { THEME_KEY, THEME_SCRIPT, THEME_SCRIPT_HASH, THEME_STYLE } from "./theme-script";

/** A page: its stored choice (or storage that refuses), its device setting and its <html> class. */
function page({ stored, device }: { stored: string | null | "refused"; device: boolean }) {
  const classes = new Set<string>();
  let value = stored;
  const storage = () => {
    if (stored === "refused") throw new Error("SecurityError");
  };
  const localStorage = {
    getItem: (key: string) => (storage(), key === THEME_KEY ? value : null),
    setItem: (_key: string, next: string) => (storage(), void (value = next)),
    removeItem: () => (storage(), void (value = null)),
  };
  const events = new EventTarget();
  const media = Object.assign(new EventTarget(), { matches: device });
  const matchMedia = () => media;
  const document = {
    documentElement: {
      classList: {
        add: (name: string) => void classes.add(name),
        toggle: (name: string, on: boolean) => void (on ? classes.add(name) : classes.delete(name)),
      },
    },
  };
  return {
    globals: { localStorage, matchMedia, document },
    window: Object.assign(events, { localStorage, matchMedia }),
    media,
    dark: () => classes.has("dark"),
    stored: () => value,
    otherTab(next: string | null, key: string | null = THEME_KEY) {
      value = next;
      events.dispatchEvent(Object.assign(new Event("storage"), { key }));
    },
  };
}

type Page = ReturnType<typeof page>;

async function themeOn(on: Page) {
  vi.resetModules();
  vi.stubGlobal("window", on.window);
  vi.stubGlobal("document", on.globals.document);
  return import("./theme");
}

afterEach(() => vi.unstubAllGlobals());

const CASES = ([null, "light", "dark", "sepia", "refused"] as const).flatMap((stored) =>
  [true, false].map((device) => ({ stored, device })),
);

describe("the theme before the first paint", () => {
  it.each(CASES)("stored $stored, device dark $device: as the app decides", async (given) => {
    const first = page(given);
    new Function(...Object.keys(first.globals), THEME_SCRIPT)(...Object.values(first.globals));
    const later = page(given);
    (await themeOn(later)).applyTheme();
    const expected = given.stored === "dark" || (given.stored !== "light" && given.device);
    expect([first.dark(), later.dark()]).toEqual([expected, expected]);
  });

  it("is a script the signed-in policy allows by its hash, and only there", () => {
    const hash = `sha256-${createHash("sha256").update(THEME_SCRIPT).digest("base64")}`;
    expect(THEME_SCRIPT_HASH).toBe(hash);
    expect(contentSecurityPolicy({ nonce: "abc" })).toContain(`'${hash}'`);
    // A hash would make the browser ignore 'unsafe-inline', which Next.js needs on static pages.
    expect(contentSecurityPolicy({})).not.toContain("sha256-");
  });
});

describe("the canvas before the stylesheet", () => {
  it("is darkened only in the dark theme and only on a screen, so printing stays light", () => {
    expect(THEME_STYLE).toBe("@media screen{.dark{color-scheme:dark}}");
  });
});

describe("choosing a theme", () => {
  it("applies and keeps each choice; matching the device keeps nothing", async () => {
    const on = page({ stored: null, device: false });
    const theme = await themeOn(on);
    theme.chooseTheme("dark");
    expect([on.dark(), on.stored(), theme.readThemeChoice()]).toEqual([true, "dark", "dark"]);
    theme.chooseTheme("light");
    expect([on.dark(), on.stored()]).toEqual([false, "light"]);
    theme.chooseTheme("device");
    expect([on.dark(), on.stored(), theme.readThemeChoice()]).toEqual([false, null, "device"]);
  });

  it("still applies on this page when the browser refuses storage", async () => {
    const on = page({ stored: "refused", device: false });
    const theme = await themeOn(on);
    theme.chooseTheme("dark");
    expect([on.dark(), theme.readThemeChoice()]).toEqual([true, "dark"]);
  });

  it("follows the device only while matching it", async () => {
    const on = page({ stored: null, device: false });
    const theme = await themeOn(on);
    theme.followTheme();
    on.media.matches = true;
    on.media.dispatchEvent(new Event("change"));
    expect(on.dark()).toBe(true);
    theme.chooseTheme("light");
    on.media.dispatchEvent(new Event("change"));
    expect(on.dark()).toBe(false);
  });

  it("catches up when the Back button brings the page back", async () => {
    const on = page({ stored: "light", device: false });
    (await themeOn(on)).followTheme();
    on.window.localStorage.setItem(THEME_KEY, "dark");
    on.window.dispatchEvent(new Event("pageshow"));
    expect(on.dark()).toBe(true);
  });

  it("follows other tabs, cleared storage too, until stopped", async () => {
    const on = page({ stored: null, device: false });
    const stop = (await themeOn(on)).followTheme();
    on.otherTab("dark");
    expect(on.dark()).toBe(true);
    on.otherTab(null, null);
    expect(on.dark()).toBe(false);
    on.otherTab("dark", "something-else");
    expect(on.dark()).toBe(false);
    stop();
    on.otherTab("dark");
    expect(on.dark()).toBe(false);
  });
});
