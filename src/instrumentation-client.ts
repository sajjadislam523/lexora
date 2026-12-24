import { config } from "zod/v4/core";

/**
 * Runs in the browser before any page's code (Next.js file convention).
 *
 * Zod compiles faster object parsers when the browser allows `eval`, and finds out by trying it.
 * Lexora's Content-Security-Policy never allows it, so each try was refused and reported in the
 * console (P18.1). Schemas test for it when they are created, so this has to run first.
 */
config({ jitless: true });
