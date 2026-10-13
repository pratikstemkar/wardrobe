import {
  PALETTES,
  PALETTE_IDS,
  PALETTE_LIST,
  DEFAULT_PALETTE_ID,
  isPaletteId,
  paletteColors,
  paletteTheme,
  type PaletteId,
} from "@/theme/palettes";
import {
  hexToChannels,
  layout,
  paletteCssVars,
  themeVarsFor,
  type Palette,
} from "@/theme/tokens";

const paletteKeys = Object.keys(paletteCssVars) as (keyof Palette)[];

describe("design tokens", () => {
  it("gives every palette the same colour keys", () => {
    for (const id of PALETTE_IDS) {
      expect(Object.keys(PALETTES[id].colors).sort()).toEqual([...paletteKeys].sort());
    }
  });

  it("maps every palette entry to a CSS variable", () => {
    for (const key of paletteKeys) {
      expect(paletteCssVars[key]).toBeDefined();
    }
  });

  it("uses six-digit hex values everywhere", () => {
    for (const id of PALETTE_IDS) {
      for (const key of paletteKeys) {
        expect(PALETTES[id].colors[key]).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
    }
  });

  it("lists each palette once, in id order, with a valid default", () => {
    expect(PALETTE_LIST.map((theme) => theme.id)).toEqual([...PALETTE_IDS]);
    expect(new Set(PALETTE_IDS).size).toBe(PALETTE_IDS.length);
    expect(isPaletteId(DEFAULT_PALETTE_ID)).toBe(true);
    for (const theme of PALETTE_LIST) {
      expect(["light", "dark"]).toContain(theme.appearance);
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

  it("derives CSS variables that match each palette", () => {
    for (const id of PALETTE_IDS) {
      const vars = themeVarsFor(PALETTES[id].colors);
      for (const key of paletteKeys) {
        expect(vars[paletteCssVars[key]]).toBe(hexToChannels(PALETTES[id].colors[key]));
      }
    }
  });

  it("falls back to the default palette for unknown ids", () => {
    expect(paletteTheme("nope" as PaletteId).id).toBe(DEFAULT_PALETTE_ID);
    expect(paletteTheme(null).id).toBe(DEFAULT_PALETTE_ID);
    expect(paletteColors("nope" as PaletteId)).toEqual(PALETTES[DEFAULT_PALETTE_ID].colors);
  });

  it("exposes positive tab-bar layout metrics", () => {
    expect(layout.tabBarHeight).toBeGreaterThan(0);
    expect(layout.tabBarMargin).toBeGreaterThanOrEqual(0);
  });
});
