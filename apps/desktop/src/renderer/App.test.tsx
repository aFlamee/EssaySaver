import { renderToStaticMarkup } from "react-dom/server";

import { beforeEach, describe, expect, it } from "vitest";

import { App } from "./App";
import { resetRendererStore } from "./shared/state/appStore";

describe("App", () => {
  beforeEach(() => {
    resetRendererStore();
  });

  it("renders a neutral bootstrap shell before persisted state has loaded", () => {
    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain('aria-busy="true"');
    expect(markup).not.toContain("EssaySaver einrichten");
    expect(markup).not.toContain("Set up EssaySaver");
  });
});
