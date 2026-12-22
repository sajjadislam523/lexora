import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { signOutAndLeave } from "@/lib/sign-out";

vi.mock("@/lib/auth-client", () => ({ authClient: { signOut: vi.fn() } }));

const steps: string[] = [];
let page: EventTarget;
/** The browser starts to leave. With unsaved text, the draft keeper asks for its question. */
function leave(unsaved: boolean) {
  const keeper = (event: Event) => event.preventDefault();
  if (unsaved) page.addEventListener("beforeunload", keeper, { once: true });
  page.dispatchEvent(new Event("beforeunload", { cancelable: true }));
}
/** Says whether the control can be used again. */
function signOut() {
  const left = { back: false };
  void signOutAndLeave().then(() => (left.back = true));
  return left;
}

beforeEach(() => {
  steps.length = 0;
  vi.useFakeTimers();
  page = Object.assign(new EventTarget(), {
    location: { replace: (url: string) => void steps.push(url) },
  });
  vi.stubGlobal("window", page);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Loading a page again is what clears the drafts and pages this tab holds in memory. */
describe("signing out", () => {
  it("ends the session first, then loads the sign-in page from the server", async () => {
    // Takes a while: leaving before the answer could cancel the request.
    vi.mocked(authClient.signOut).mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      steps.push("signed out");
    });
    const left = signOutAndLeave();
    await vi.runAllTimersAsync();
    await left;
    expect(steps).toEqual(["signed out", "/sign-in?reason=signed-out"]);
  });

  it("leaves even when the request failed", async () => {
    vi.mocked(authClient.signOut).mockRejectedValue(new TypeError("Failed to fetch"));
    const left = signOutAndLeave();
    await vi.runAllTimersAsync();
    await left;
    expect(steps).toEqual(["/sign-in?reason=signed-out"]);
  });

  it("gives the control back when the browser asked and the learner stayed", async () => {
    vi.mocked(authClient.signOut).mockResolvedValue(null as never);
    const left = signOut();
    await vi.advanceTimersByTimeAsync(0);
    leave(true);
    await vi.advanceTimersByTimeAsync(1_900);
    expect(left.back).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(left.back).toBe(true);
  });

  it("goes on signing out while a slow page loads, unless the loading was stopped", async () => {
    vi.mocked(authClient.signOut).mockResolvedValue(null as never);
    const left = signOut();
    await vi.advanceTimersByTimeAsync(0);
    leave(false);
    await vi.advanceTimersByTimeAsync(19_900);
    expect(left.back).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(left.back).toBe(true);
  });
});
