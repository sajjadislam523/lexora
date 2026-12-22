import { describe, expect, it } from "vitest";

import { readJsonBody } from "./json-body";

const post = (body?: BodyInit) =>
  new Request("http://localhost/", { method: "POST", body, duplex: "half" } as RequestInit);

describe("readJsonBody", () => {
  it("reads JSON up to the limit, in bytes", async () => {
    expect(await readJsonBody(post('{"a":"é"}'), 10)).toEqual({ a: "é" });
    expect(await readJsonBody(post('{"a":"é"}'), 9)).toBeUndefined();
  });

  it("reads a character split between two chunks", async () => {
    const bytes = new TextEncoder().encode('"é"');
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, 2));
        controller.enqueue(bytes.slice(2));
        controller.close();
      },
    });
    expect(await readJsonBody(post(body), 100)).toBe("é");
  });

  it("reads a body that is too large to its end, so the client gets the refusal", async () => {
    let left = 20;
    const body = new ReadableStream({
      pull(controller) {
        if (left-- > 0) controller.enqueue(new Uint8Array(1_000));
        else controller.close();
      },
    });
    expect(await readJsonBody(post(body), 5_000)).toBeUndefined();
    expect(left).toBe(-1);
  });

  it("answers undefined for no body, or one that isn't JSON", async () => {
    expect(await readJsonBody(post(), 10)).toBeUndefined();
    expect(await readJsonBody(post("{"), 10)).toBeUndefined();
  });
});
