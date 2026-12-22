import "server-only";

/**
 * The request's JSON body, or undefined when it is larger than `maxBytes` or isn't JSON. No JSON
 * value is undefined, so a route's schema refuses both cases with its usual 400. Nothing past the
 * limit is kept, so an oversized body is never held in memory (P13.5); it is still read to its end,
 * because Node.js drops the connection of a request left half-read, and the client would get no
 * answer. Nothing about the body is logged.
 */
export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  if (!request.body) return undefined;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size <= maxBytes) text += decoder.decode(value, { stream: true });
  }
  if (size > maxBytes) return undefined;
  try {
    return JSON.parse(text + decoder.decode()) as unknown;
  } catch {
    return undefined;
  }
}
