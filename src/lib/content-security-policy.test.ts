import { describe, expect, it } from "vitest";

import { PROTECTED_ROUTES } from "./auth-constants";
import { contentSecurityPolicy, PUBLIC_PATHS_SOURCE } from "./content-security-policy";
import { THEME_SCRIPT_HASH } from "./theme-script";

describe("contentSecurityPolicy", () => {
  it("runs only the theme script and the scripts with the page's nonce, and what they load, in signed-in areas", () => {
    const policy = contentSecurityPolicy({ nonce: "abc" });
    expect(policy).toContain(
      `script-src 'self' 'nonce-abc' '${THEME_SCRIPT_HASH}' 'strict-dynamic';`,
    );
  });

  it("loads nothing from another origin and never uses eval in production", () => {
    for (const policy of [contentSecurityPolicy({}), contentSecurityPolicy({ nonce: "abc" })]) {
      expect(policy).not.toMatch(/https?:|unsafe-eval|\*/);
      for (const rule of ["object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'"]) {
        expect(policy).toContain(rule);
      }
    }
  });

  it("gives the static policy to every path outside the signed-in areas, and only those", () => {
    const source = new RegExp(`^${PUBLIC_PATHS_SOURCE}$`);
    for (const route of PROTECTED_ROUTES) {
      expect(source.test(route), route).toBe(false);
      expect(source.test(`${route}/anything`), route).toBe(false);
    }
    for (const path of ["/", "/explore", "/language/home", "/sign-in", "/homework", "/api/x"]) {
      expect(source.test(path), path).toBe(true);
    }
  });
});
