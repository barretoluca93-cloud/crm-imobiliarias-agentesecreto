import { describe, expect, it } from "vitest";
import { brandCssVars, readableTextOn } from "@/lib/branding";

describe("brand colors", () => {
  it("uses white text on dark colors and dark text on light colors", () => {
    expect(readableTextOn("#0a2a66")).toBe("#ffffff");
    expect(readableTextOn("#ffd400")).toBe("#111111");
  });
  it("keeps the default look when no valid main color was chosen", () => {
    expect(brandCssVars(null, "#ff0000")).toEqual({});
    expect(brandCssVars("blue", null)).toEqual({});
  });
  it("applies the main color to buttons and the accent color to the menu", () => {
    const vars = brandCssVars("#0a2a66", "#ff6600");
    expect(vars["--primary"]).toBe("#0a2a66");
    expect(vars["--sidebar-primary"]).toBe("#ff6600");
  });
});
