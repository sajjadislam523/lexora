import { describe, expect, it } from "vitest";

import { resolveBreadcrumb } from "@/components/shell/navigation";

describe("the top bar's breadcrumb", () => {
  it("shows a prompt library inside the Writing Lab", () => {
    expect(resolveBreadcrumb("/writing/task-1")).toMatchObject({
      parent: { href: "/writing", label: "Writing Lab" },
      label: "Task 1",
    });
    expect(resolveBreadcrumb("/writing/task-2").label).toBe("Task 2");
  });

  it("shows any prompt's page inside the Writing Lab", () => {
    expect(resolveBreadcrumb("/writing/prompts/task-1-clinics")).toMatchObject({
      parent: { href: "/writing", label: "Writing Lab" },
      label: "Prompt",
    });
    expect(resolveBreadcrumb("/writing/prompts")).toEqual({ label: "Writing Lab" });
  });

  it("shows a destination on its own", () => {
    expect(resolveBreadcrumb("/writing")).toEqual({ label: "Writing Lab" });
    expect(resolveBreadcrumb("/bank")).toEqual({ label: "Language bank" });
  });
});
