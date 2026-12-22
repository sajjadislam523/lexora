import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/server/db/client";

import { auth } from "./auth";
import { getRequestSession } from "./session";

vi.mock("./auth", () => ({ auth: { api: { getSession: vi.fn() } } }));
vi.mock("@/server/db/client", () => ({ db: { execute: vi.fn() } }));

/** What a missing session means (P13.4): signed out, or a database that can't be reached. */
const request = (cookie = "") => new Request("http://localhost/", { headers: { cookie } });
const COOKIE = "lexora.session_token=token.signature";

beforeEach(() => {
  vi.mocked(auth.api.getSession)
    .mockReset()
    .mockResolvedValue(null as never);
  vi.mocked(db.execute)
    .mockReset()
    .mockResolvedValue([] as never);
});

describe("getRequestSession", () => {
  it("answers null for a visitor, without asking the database", async () => {
    expect(await getRequestSession(request())).toBeNull();
    expect(db.execute).not.toHaveBeenCalled();
  });

  it("answers null for a session that has ended", async () => {
    expect(await getRequestSession(request(COOKIE))).toBeNull();
    expect(db.execute).toHaveBeenCalledOnce();
  });

  it("throws when the session can't be read, instead of saying that it ended", async () => {
    vi.mocked(db.execute).mockRejectedValue(new Error("down"));
    await expect(getRequestSession(request(COOKIE))).rejects.toThrow("down");
  });

  it("asks nothing more for a valid session", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue({ user: { id: "learner" } } as never);
    expect(await getRequestSession(request(COOKIE))).toMatchObject({ user: { id: "learner" } });
    expect(db.execute).not.toHaveBeenCalled();
  });
});
