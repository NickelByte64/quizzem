import { describe, expect, it } from "vitest";
import { TEAM_COLORS } from "@quizzem/shared";
import { onColor, textOn } from "./colors";

describe("text on team colors", () => {
  it("is white on the default team colors, except on yellow", () => {
    const dark = TEAM_COLORS.filter((c) => textOn(c) !== "#fff");
    expect(dark).toEqual(["#ca8a04"]);
  });

  it("is dark on light colors and white for anything it can't read", () => {
    expect(textOn("#ffffff")).toBe("#111");
    expect(textOn("#fde047")).toBe("#111");
    expect(textOn("#000")).toBe("#fff");
    expect(textOn("red")).toBe("#fff");
    expect(textOn(undefined)).toBe("#fff");
    expect(onColor("#ca8a04")).toEqual({ backgroundColor: "#ca8a04", color: "#111" });
  });
});
