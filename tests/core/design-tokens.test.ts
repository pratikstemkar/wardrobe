import {
  hexToChannels,
  layout,
  paletteCssVars,
  palettes,
  themeVarsFor,
  type Palette,
} from "@/theme/tokens";

const paletteKeys = Object.keys(paletteCssVars) as (keyof Palette)[];

describe("design tokens", () => {
  it("defines the same colour keys for light and dark", () => {
    expect(Object.keys(palettes.light).sort()).toEqual(
      Object.keys(palettes.dark).sort(),
    );
  });

  it("gives every palette entry a CSS variable mapping", () => {
    for (const key of Object.keys(palettes.light)) {
      expect(paletteCssVars[key as keyof Palette]).toBeDefined();
    }
  });

  it("uses six-digit hex values", () => {
    for (const scheme of ["light", "dark"] as const) {
      for (const key of paletteKeys) {
        expect(palettes[scheme][key]).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
    }
  });

  it("converts hex colours to space separated RGB channels", () => {
    expect(hexToChannels("#121110")).toBe("18 17 16");
    expect(hexToChannels("#FFFFFF")).toBe("255 255 255");
    expect(hexToChannels("#FAF7F2")).toBe("250 247 242");
  });

  it("rejects malformed hex colours", () => {
    expect(() => hexToChannels("#12345")).toThrow();
    expect(() => hexToChannels("#gggggg")).toThrow();
  });

  it("derives CSS variables that match the palette for both schemes", () => {
    for (const scheme of ["light", "dark"] as const) {
      const vars = themeVarsFor(scheme);
      for (const key of paletteKeys) {
        expect(vars[paletteCssVars[key]]).toBe(hexToChannels(palettes[scheme][key]));
      }
    }
  });

  it("exposes positive tab-bar layout metrics", () => {
    expect(layout.tabBarHeight).toBeGreaterThan(0);
    expect(layout.tabBarMargin).toBeGreaterThanOrEqual(0);
  });
});
