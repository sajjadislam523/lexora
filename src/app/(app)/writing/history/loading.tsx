import { WritingHistorySkeleton } from "@/features/writing/writing-history";

/**
 * The history's skeleton while it is read (P9.10b). Safe here, because the history never answers
 * 404 or redirects, and the (app) layout's session check runs above this boundary, so an ended
 * session still gets a 307 before anything streams. There is none above the prompt and attempt
 * pages, whose 404 would be sent as a 200, or above the libraries, whose 307 would become a
 * redirect inside a 200: test/writing-route-states.test.ts enforces it.
 */
export default function WritingHistoryLoading() {
  return <WritingHistorySkeleton />;
}
