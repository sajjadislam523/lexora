/**
 * Reading Writing pages in the E2E suite: what an attempt page's editor holds and says, and which
 * not-found answered. Its name doesn't end in `.e2e.ts`, so Vitest doesn't run it as a test file.
 */

// The Writing 404 (P9.10a) renders in the browser from Next's error shell, and its text goes out with
// every Writing page, so the HTML proves only which not-found answered: the Writing one sets the
// title, the global one doesn't. Chrome checks that it shows inside the shell.
export const WRITING_404_TITLE = "<title>Page not found · Lexora</title>";

/** What the editor holds. The text is in Next's page data too, so this reads only the field. */
export function editorText(html: string) {
  return html.match(/<textarea\b[^>]*>([\s\S]*?)<\/textarea>/)?.[1];
}

/** The line under the field that says whether the text is saved. */
export function saveStatus(html: string) {
  return html.match(/<p data-slot="save-status"[\s\S]*?<\/p>/)?.[0].replace(/<[^>]+>/g, "");
}

/** The word count beside the answer, as it reads. */
export function wordCount(html: string) {
  return html.match(/<p data-slot="word-count"[\s\S]*?<\/p>/)?.[0].replace(/<[^>]+>/g, "");
}
