import { describe, expect, it } from "vitest";

import { applyThemeToStyleTarget, getThemeCssVariables } from "./applyTheme";

describe("applyTheme", () => {
  it("maps a theme seed to the renderer css variables", () => {
    const themeCssVariables = getThemeCssVariables({
      accent: "#84a8ff",
      background: "#101522",
      surface: "#182033",
      surfaceContrast: 70,
    });

    expect(themeCssVariables["--color-bg"]).toBe("#101522");
    expect(themeCssVariables["--color-surface"]).toContain("rgba(");
    expect(themeCssVariables["--color-accent"]).toBe("#84a8ff");
    expect(themeCssVariables["--color-text"]).toMatch(/^#[0-9a-f]{6}$/);
    expect(themeCssVariables["--color-focus-ring"]).toContain("rgba(");
    expect(themeCssVariables["--color-danger-text-mid"]).toMatch(/^#[0-9a-f]{6}$/);
    expect(themeCssVariables["--color-danger-text-muted"]).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("applies the derived variables to a style target immediately", () => {
    const assignments = new Map<string, string>();

    applyThemeToStyleTarget(
      {
        accent: "#7cb26a",
        background: "#111715",
        surface: "#1b2621",
        surfaceContrast: 20,
      },
      {
        setProperty: (property, value) => {
          assignments.set(property, value);
        },
      },
    );

    expect(assignments.get("--color-bg")).toBe("#111715");
    expect(assignments.get("--color-accent")).toBe("#7cb26a");
    expect(assignments.get("--color-line")).toContain("rgba(");
    expect(assignments.get("--color-danger-text-mid")).toMatch(/^#[0-9a-f]{6}$/);
    expect(assignments.get("--color-danger-text-muted")).toMatch(/^#[0-9a-f]{6}$/);
  });
});
