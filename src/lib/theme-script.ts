/** Where the browser keeps the learner's choice: "light" or "dark"; nothing means the device's. */
export const THEME_KEY = "lexora:theme";

/** Whether the device asks for a dark theme. */
export const DEVICE_DARK = "(prefers-color-scheme: dark)";

/**
 * Sets the theme before the first paint, so a page never flashes the wrong one. `ThemeScript`
 * puts it in the <head>, ahead of React, so it repeats the rule of `resolveTheme` (`theme.ts`); a test
 * checks that they agree. A constant: it holds nothing from the request or the learner.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}")}catch(e){}if(t==="dark"||t!=="light"&&matchMedia("${DEVICE_DARK}").matches)document.documentElement.classList.add("dark")`;

/**
 * The script's SHA-256, which lets the signed-in pages' Content-Security-Policy run this one inline
 * script without a nonce. Changing the script changes the hash; `theme.test.ts` prints the new one.
 */
export const THEME_SCRIPT_HASH = "sha256-KSXi7lf+lsfNUhfJzUrU4QTcIWT4rRIimkfgvKLrIzY=";

/**
 * Darkens the browser's own canvas until the stylesheet arrives: the shell Next.js sends for a 404
 * leaves that to React. It holds no colour of ours, and `screen` keeps printing light (`tokens.css`).
 */
export const THEME_STYLE = "@media screen{.dark{color-scheme:dark}}";
