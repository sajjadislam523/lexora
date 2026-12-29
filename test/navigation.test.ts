import { describe, expect, it } from "vitest";

import { resolveBreadcrumb } from "@/components/shell/navigation";

describe("the top bar's breadcrumb", () => {
  it("shows a prompt library inside the Writing Lab", () => {
    expect(resolveBreadcrumb("/writing/task-1")).toMatchObject({
      parent: { href: "/writing", label: "Writing Lab" },
      label: "Task 1",
    });
    expect(resolveBreadcrumb("/writing/task-2").label).toBe("Task 2");
    expect(resolveBreadcrumb("/writing/history")).toMatchObject({
      parent: { href: "/writing", label: "Writing Lab" },
      label: "History",
    });
  });

  it("shows any prompt's page inside the Writing Lab", () => {
    expect(resolveBreadcrumb("/writing/prompts/task-1-clinics")).toMatchObject({
      parent: { href: "/writing", label: "Writing Lab" },
      label: "Prompt",
    });
    expect(resolveBreadcrumb("/writing/prompts")).toEqual({ label: "Writing Lab" });
  });

  it("shows an attempt's page inside the Writing Lab", () => {
    expect(
      resolveBreadcrumb("/writing/attempts/0f8fad5b-d9cb-469f-a165-70867728950e"),
    ).toMatchObject({ parent: { href: "/writing" }, label: "Attempt" });
  });

  it("shows a question library inside the Speaking Lab", () => {
    expect(resolveBreadcrumb("/speaking/part-2")).toMatchObject({
      parent: { href: "/speaking", label: "Speaking Lab" },
      label: "Part 2",
    });
  });

  it("shows a passage's page inside the Reading Lab", () => {
    expect(resolveBreadcrumb("/reading/passages/reading-harbour")).toMatchObject({
      parent: { href: "/reading", label: "Reading Lab" },
      label: "Passage",
    });
    expect(resolveBreadcrumb("/reading/attempts/x").label).toBe("Attempt");
  });

  it("shows a destination on its own", () => {
    expect(resolveBreadcrumb("/writing")).toEqual({ label: "Writing Lab" });
    expect(resolveBreadcrumb("/bank")).toEqual({ label: "Language bank" });
  });
});
