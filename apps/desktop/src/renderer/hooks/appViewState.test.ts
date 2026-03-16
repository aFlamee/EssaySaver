import { describe, expect, it } from "vitest";

import {
  resolveSelectedProjectId,
  resolveSettingsReturnView,
  resolveTransparencyReturnView,
} from "./appViewState";

describe("appViewState", () => {
  it("keeps the selected project when it still exists", () => {
    expect(
      resolveSelectedProjectId("project-2", [
        { project: { id: "project-1" } },
        { project: { id: "project-2" } },
      ] as Parameters<typeof resolveSelectedProjectId>[1]),
    ).toBe("project-2");
  });

  it("falls back to the first project when the current one disappears", () => {
    expect(
      resolveSelectedProjectId("missing", [
        { project: { id: "project-1" } },
        { project: { id: "project-2" } },
      ] as Parameters<typeof resolveSelectedProjectId>[1]),
    ).toBe("project-1");
  });

  it("returns list from settings when no project detail is available", () => {
    expect(resolveSettingsReturnView("detail", false)).toBe("list");
    expect(resolveSettingsReturnView("list", true)).toBe("list");
  });

  it("restores the previous transparency return view only for authenticated flows", () => {
    expect(resolveTransparencyReturnView(false, "detail")).toBe("list");
    expect(resolveTransparencyReturnView(true, "auth")).toBe("list");
    expect(resolveTransparencyReturnView(true, "settings")).toBe("settings");
  });
});
