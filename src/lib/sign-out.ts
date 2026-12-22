import { authClient } from "./auth-client";

/** Long enough for the browser to start leaving, if the learner chose that. */
const ASKED_MS = 2_000;
/** Long enough for a slow connection to load the page. After that, loading was probably stopped. */
const LOADING_MS = 20_000;

/**
 * Signs out and loads the sign-in page from the server. A change of page inside Lexora would leave
 * what this tab holds in memory, such as Writing drafts and visited pages, to whoever uses the
 * browser next. If the request fails, the server decides: the sign-in page sends a learner who is
 * still signed in to Home.
 *
 * The browser asks first when a draft is unsaved, and the learner may choose to stay. Then this
 * resolves, so that the control can be used again.
 */
export async function signOutAndLeave() {
  await authClient.signOut().catch(() => null);
  await new Promise<void>((resolve) => {
    const asks = (event: Event) => {
      // Once every listener has run. The browser's question stops the clock until it's answered.
      setTimeout(() => {
        if (event.defaultPrevented) setTimeout(resolve, ASKED_MS);
      });
    };
    window.addEventListener("beforeunload", asks, { once: true });
    setTimeout(() => {
      window.removeEventListener("beforeunload", asks);
      resolve();
    }, LOADING_MS);
    window.location.replace("/sign-in?reason=signed-out");
  });
}
