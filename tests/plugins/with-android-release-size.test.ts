/* eslint-disable @typescript-eslint/no-require-imports */
const {
  applyGradleProperties,
  applyProguardRules,
  GRADLE_PROPERTIES,
  PROGUARD_MARKER,
} = require("../../plugins/with-android-release-size");

type Item = { type: string; key?: string; value?: string };

describe("with-android-release-size", () => {
  it("overrides template defaults in place and appends missing keys", () => {
    const items: Item[] = [
      { type: "comment", value: "template" },
      { type: "property", key: "expo.useLegacyPackaging", value: "false" },
      { type: "property", key: "org.gradle.jvmargs", value: "-Xmx2048m" },
    ];
    const out: Item[] = applyGradleProperties(items);

    const props = out.filter((i) => i.type === "property");
    for (const [key, value] of Object.entries(GRADLE_PROPERTIES)) {
      expect(props.filter((p) => p.key === key)).toEqual([{ type: "property", key, value }]);
    }
    // Existing keys keep their position rather than being re-appended.
    expect(out[1]).toMatchObject({ key: "expo.useLegacyPackaging", value: "true" });
    expect(out[0]).toEqual({ type: "comment", value: "template" });
  });

  it("does not mutate the input", () => {
    const items: Item[] = [{ type: "property", key: "expo.useLegacyPackaging", value: "false" }];
    applyGradleProperties(items);
    expect(items[0].value).toBe("false");
  });

  it("appends keep rules for reflection-reached native modules exactly once", () => {
    const template = "# react-native-reanimated\n-keep class com.swmansion.reanimated.** { *; }";
    const once: string = applyProguardRules(template);
    expect(once.startsWith(template)).toBe(true);
    for (const pkg of ["worklets", "reanimated", "gesturehandler"]) {
      expect(once).toContain(`-keep class com.swmansion.${pkg}.** { *; }`);
    }
    expect(once).toContain("-keep class com.reactnative.skia.** { *; }");
    expect(once).toContain("-keep class com.facebook.react.fabric.** { *; }");

    const twice: string = applyProguardRules(once);
    expect(twice).toBe(once);
    expect(twice.split(PROGUARD_MARKER)).toHaveLength(2);
  });

  it("handles a missing proguard file", () => {
    expect(applyProguardRules("")).toContain(PROGUARD_MARKER);
  });
});
