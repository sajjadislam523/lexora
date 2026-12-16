import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

/** The editor's spell check and autocorrect choice: off until chosen, and kept in this browser. */
function withStorage(storage: Partial<Storage>) {
  vi.stubGlobal("window", { localStorage: storage });
}

let help: typeof import("@/features/writing/spelling-help");

// Loaded again each time, as a reload would: the module remembers a choice storage refused.
beforeEach(async () => {
  vi.resetModules();
  help = await import("@/features/writing/spelling-help");
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("spelling help", () => {
  it("is off until the learner turns it on, and remembers each choice after a reload", async () => {
    const store = new Map<string, string>();
    withStorage({
      setItem: (k, v) => void store.set(k, v),
      getItem: (k) => store.get(k) ?? null,
    });
    expect(help.readSpellingHelp()).toBe(false);
    for (const choice of [true, false]) {
      help.setSpellingHelp(choice);
      expect(help.readSpellingHelp()).toBe(choice);
      vi.resetModules();
      help = await import("@/features/writing/spelling-help");
      expect(help.readSpellingHelp()).toBe(choice);
    }
  });

  it.each(["", "true", "ON", "{}"])("reads %j, which it never stores, as off", (value) => {
    withStorage({ getItem: () => value });
    expect(help.readSpellingHelp()).toBe(false);
  });

  it("still switches when the browser refuses storage", () => {
    const refuse = () => {
      throw new Error("denied");
    };
    withStorage({ getItem: refuse, setItem: refuse });
    expect(help.readSpellingHelp()).toBe(false);
    help.setSpellingHelp(true);
    expect(help.readSpellingHelp()).toBe(true);
    help.setSpellingHelp(false);
    expect(help.readSpellingHelp()).toBe(false);
  });
});
