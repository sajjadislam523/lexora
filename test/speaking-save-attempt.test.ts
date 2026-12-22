import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { deleteAttempt, saveAttempt, updateAttempt } from "@/features/speaking/attempt-requests";
import { readAudio, removeAudio, storeAudio } from "@/features/speaking/audio-store";

/**
 * Saving an answer from the browser (P11.6a, P11.7b): the recording is kept first, and the server is
 * asked only once it is. The database here answers as IndexedDB does when it can't be used; keeping
 * and reading a real recording is a browser test (P11.10).
 */
const KEY = "0f8fad5b-d9cb-469f-a165-70867728950e";
const recording = { key: KEY, blob: new Blob(["abc"], { type: "audio/mp4" }), seconds: 12 };
const fields = { ratings: null, notes: "Slower.", transcript: "I went." };
let order: string[];
let respond: () => Promise<Response>;

/** The least of IndexedDB the store uses. `failure` is the error a write ends with. */
function fakeIndexedDb(failure?: string) {
  const kept = new Map<string, unknown>();
  const later = (run: () => void) => queueMicrotask(run);
  const database = {
    close: () => {},
    transaction: () => {
      const transaction: Record<string, unknown> = { error: null };
      const answer = (work: () => unknown) => {
        const request: Record<string, unknown> = {};
        later(() => {
          if (failure) {
            transaction.error = new DOMException("no", failure);
            (transaction.onabort as () => void)();
            return;
          }
          request.result = work();
          (transaction.oncomplete as () => void)();
        });
        return request;
      };
      transaction.objectStore = () => ({
        put: (value: unknown, key: string) =>
          answer(() => {
            order.push("stored");
            kept.set(key, value);
          }),
        get: (key: string) => answer(() => kept.get(key)),
        delete: (key: string) => answer(() => kept.delete(key)),
      });
      return transaction;
    },
  };
  return {
    open: () => {
      const request: Record<string, unknown> = { result: database };
      later(() => (request.onsuccess as () => void)());
      return request;
    },
  };
}

beforeEach(() => {
  order = [];
  respond = async () => Response.json({ id: "attempt" }, { status: 201 });
  vi.stubGlobal("indexedDB", fakeIndexedDb());
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      order.push("sent");
      return respond();
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const sentBody = () => JSON.parse(vi.mocked(fetch).mock.calls[0]![1]!.body as string) as unknown;

describe("saving an answer", () => {
  it("keeps the recording first, then sends only its key and length", async () => {
    expect(await saveAttempt("q", recording, fields)).toEqual({ ok: true, id: "attempt" });
    expect(order).toEqual(["stored", "sent"]);
    expect(sentBody()).toEqual({
      questionId: "q",
      durationSeconds: 12,
      audio: { audioStorageType: "indexeddb", audioStorageKey: KEY },
      ...fields,
    });
    const read = await readAudio(KEY);
    expect(read).toMatchObject({ status: "found" });
    expect(await (read as { blob: Blob }).blob.text()).toBe("abc");
    expect((read as { blob: Blob }).blob.type).toBe("audio/mp4");
  });

  it("saves without a recording", async () => {
    await saveAttempt("q", null, fields);
    expect(order).toEqual(["sent"]);
    expect(sentBody()).toMatchObject({ durationSeconds: 0, audio: null });
  });

  it.each([
    ["QuotaExceededError", "full"],
    ["InvalidStateError", "unavailable"],
  ])("sends nothing when the browser answers %s", async (failure, storage) => {
    vi.stubGlobal("indexedDB", fakeIndexedDb(failure));
    expect(await saveAttempt("q", recording, fields)).toEqual({ ok: false, storage });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("treats a browser without IndexedDB as unable to keep recordings", async () => {
    vi.stubGlobal("indexedDB", undefined);
    expect(await storeAudio(KEY, recording.blob)).toBe("unavailable");
    expect(await readAudio(KEY)).toEqual({ status: "unavailable" });
    await expect(removeAudio(KEY)).resolves.toBeUndefined();
  });

  it.each([
    [401, { error: "unauthenticated" }, { signedOut: true }],
    [429, { error: "rate_limited" }, { error: expect.stringContaining("a little fast") }],
    [404, { error: "not_found" }, { error: expect.stringContaining("no longer available") }],
    [503, { error: "unavailable" }, { error: expect.stringContaining("try again") }],
    [200, { id: "a Wi-Fi sign-in page" }, { error: expect.stringContaining("try again") }],
  ])("says what a %i means, and keeps the recording", async (status, body, expected) => {
    respond = async () => Response.json(body, { status });
    expect(await saveAttempt("q", recording, fields)).toMatchObject({ ok: false, ...expected });
    expect(await readAudio(KEY)).toMatchObject({ status: "found" });
  });

  it("fails without throwing when no answer comes", async () => {
    respond = () => Promise.reject(new TypeError("offline"));
    expect(await saveAttempt("q", recording, fields)).toMatchObject({ ok: false });
  });

  it("no longer has a recording once it is removed", async () => {
    await storeAudio(KEY, recording.blob);
    await removeAudio(KEY);
    expect(await readAudio(KEY)).toEqual({ status: "missing" });
  });
});

describe("changing and deleting an attempt", () => {
  const attempt = { id: "a", audioStorageKey: KEY };

  it("counts a change as saved only on the server's own answer", async () => {
    respond = async () => Response.json({ id: "a" });
    expect(await updateAttempt("a", fields)).toEqual({ ok: true });
    respond = async () => Response.json({ hello: "Wi-Fi" });
    expect(await updateAttempt("a", fields)).toMatchObject({ ok: false });
  });

  it.each([
    [200, { deleted: true }, "missing"],
    [404, { error: "not_found" }, "missing"],
    [404, {}, "found"],
    [401, { error: "unauthenticated" }, "found"],
    [503, { error: "unavailable" }, "found"],
  ])("after a %i %j, the recording is %s", async (status, body, kept) => {
    await storeAudio(KEY, recording.blob);
    respond = async () => Response.json(body, { status });
    expect(await deleteAttempt(attempt)).toMatchObject({ ok: kept === "missing" });
    expect(await readAudio(KEY)).toMatchObject({ status: kept });
  });
});
