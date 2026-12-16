import "server-only";

/**
 * The request's JSON body, or undefined when it is larger than `maxBytes` or isn't JSON. No JSON
 * value is undefined, so a route's schema refuses both cases with its usual 400. Nothing about the
 * body is logged.
 */
export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
