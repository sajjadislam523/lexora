import { PROTECTED_ROUTES } from "./auth-constants";
import { THEME_SCRIPT_HASH } from "./theme-script";

/**
 * Lexora's Content-Security-Policy (P13.5). Everything a page loads comes from Lexora itself.
 *
 * - Signed-in pages are rendered for each request, so `src/proxy.ts` gives them a nonce: only the
 *   scripts Next.js marked with it, and what those load, can run. The one other script is the
 *   constant that sets the theme before the first paint (`theme-script.ts`), allowed by its hash.
 * - Public pages are static, so they can't carry a nonce, and Next.js needs inline scripts to hydrate
 *   them: they allow `'unsafe-inline'`. The account pages (sign-in and the rest) share their
 *   policy. They show nothing that another person wrote. Scripts from other origins, plugins,
 *   foreign forms and framing are still refused.
 * - Inline styles are allowed: the charts and Radix set them.
 */
export function contentSecurityPolicy({ nonce, dev = false }: { nonce?: string; dev?: boolean }) {
  // React's development build uses eval for its error overlay, and Vercel Analytics' debug script
  // comes from Vercel. Neither happens in production.
  const scripts = nonce
    ? `'self' 'nonce-${nonce}' '${THEME_SCRIPT_HASH}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`
    : `'self' 'unsafe-inline'${dev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}`;
  return [
    "default-src 'self'",
    `script-src ${scripts}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    // A learner's own recording is played from the browser's storage.
    "media-src 'self' blob:",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}

/** `next.config.ts` `source` for every path outside the signed-in areas, which the proxy answers. */
export const PUBLIC_PATHS_SOURCE = `/((?!(?:${PROTECTED_ROUTES.map((route) => route.slice(1)).join("|")})(?:/|$)).*)`;
