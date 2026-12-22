/**
 * Recordings kept in this browser (P11.6a, SPEC S3): IndexedDB, under the random key the attempt
 * saves. Nothing here reaches a server. Kept as bytes and a type rather than a `Blob`, which some
 * versions of Safari can't store. No function throws: a private window, a full disk or cleared
 * browser data are answers.
 */
const DATABASE = "lexora-speaking";
const STORE = "recordings";
/** Opening can stall, for example while the browser clears data. */
const OPEN_TIMEOUT_MS = 10_000;

type StoredRecording = { data: ArrayBuffer; type: string };

export type StoreResult = "stored" | "full" | "unavailable";
export type ReadResult =
  | { status: "found"; blob: Blob }
  /** Never here, or cleared since: another browser or device, or deleted browser data. */
  | { status: "missing" }
  | { status: "unavailable" };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    const timeout = setTimeout(() => {
      request.onsuccess = () => request.result.close();
      reject(new DOMException("The database didn't open", "TimeoutError"));
    }, OPEN_TIMEOUT_MS);
    request.onsuccess = () => {
      clearTimeout(timeout);
      resolve(request.result);
    };
    request.onerror = () => {
      clearTimeout(timeout);
      reject(request.error);
    };
  });
}

/** Runs one request, and answers once its transaction is complete: only then is a write kept. */
async function run<T>(
  mode: IDBTransactionMode,
  ask: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = ask(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      // A full disk often shows only here, not on the request.
      transaction.onabort = () => reject(transaction.error ?? request.error);
    });
  } finally {
    database.close();
  }
}

/** Keeps a recording. Storing it again under its own key changes nothing. */
export async function storeAudio(key: string, blob: Blob): Promise<StoreResult> {
  try {
    const recording: StoredRecording = { data: await blob.arrayBuffer(), type: blob.type };
    await run("readwrite", (store) => store.put(recording, key));
    return "stored";
  } catch (error) {
    return (error as { name?: unknown } | null)?.name === "QuotaExceededError"
      ? "full"
      : "unavailable";
  }
}

export async function readAudio(key: string): Promise<ReadResult> {
  try {
    const found = (await run("readonly", (store) => store.get(key))) as StoredRecording | undefined;
    if (!found) return { status: "missing" };
    return { status: "found", blob: new Blob([found.data], { type: found.type }) };
  } catch {
    return { status: "unavailable" };
  }
}

/** Removes a recording. One that isn't here, or can't be reached, changes nothing. */
export async function removeAudio(key: string): Promise<void> {
  try {
    await run("readwrite", (store) => store.delete(key));
  } catch {
    // Without its attempt, nothing points to it any more.
  }
}
