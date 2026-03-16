import { describe, expect, it } from "vitest";

import viteConfig from "../vite.config";

describe("vite desktop build config", () => {
  it("uses relative asset paths for the packaged renderer", () => {
    expect(viteConfig.base).toBe("./");
  });

  it("keeps the renderer output in the dist directory", () => {
    expect(viteConfig.build?.outDir).toBe("dist");
  });
});
