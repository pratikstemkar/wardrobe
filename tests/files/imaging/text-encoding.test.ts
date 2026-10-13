import {
  ensureTextEncoding,
  SimpleTextDecoder,
  SimpleTextEncoder,
} from "@/files/imaging/text-encoding";

describe("text encoding polyfill", () => {
  it("round-trips UTF-8 including multibyte characters", () => {
    const encoder = new SimpleTextEncoder();
    const decoder = new SimpleTextDecoder("utf-8");
    const samples = ["hello", "héllo wörld", "日本語", "emoji 😀!", "a"];
    for (const sample of samples) {
      expect(decoder.decode(encoder.encode(sample))).toBe(sample);
    }
  });

  it("decodes latin1 one byte per character", () => {
    const decoder = new SimpleTextDecoder("latin1");
    expect(decoder.decode(Uint8Array.from([0x48, 0xe9, 0x21]))).toBe("Hé!");
  });

  it("returns an empty string for empty input", () => {
    expect(new SimpleTextDecoder().decode()).toBe("");
  });

  it("installs the globals only when missing (idempotent)", () => {
    const target = globalThis as unknown as Record<string, unknown>;
    const originalEncoder = target.TextEncoder;
    const originalDecoder = target.TextDecoder;
    try {
      target.TextEncoder = undefined;
      target.TextDecoder = undefined;
      ensureTextEncoding();
      expect(target.TextEncoder).toBe(SimpleTextEncoder);
      expect(target.TextDecoder).toBe(SimpleTextDecoder);
    } finally {
      target.TextEncoder = originalEncoder;
      target.TextDecoder = originalDecoder;
    }
  });

  it("wraps a UTF-8-only TextDecoder so latin1 no longer throws", () => {
    const target = globalThis as unknown as Record<string, unknown>;
    const originalDecoder = target.TextDecoder;
    try {
      // Mimic Expo's winter TextDecoder: it rejects non-UTF-8 labels.
      class Utf8OnlyDecoder {
        decode(input?: ArrayLike<number>): string {
          return new SimpleTextDecoder("utf-8").decode(input);
        }
        constructor(encoding = "utf-8") {
          if (!String(encoding).toLowerCase().startsWith("utf")) {
            throw new RangeError(`Unknown encoding: ${encoding}`);
          }
        }
      }
      target.TextDecoder = Utf8OnlyDecoder as unknown;

      ensureTextEncoding();

      // The runtime decoder still handles utf-8…
      const utf8 = new (target.TextDecoder as new (e?: string) => { decode(i?: ArrayLike<number>): string })(
        "utf-8",
      );
      expect(utf8.decode(new SimpleTextEncoder().encode("héllo"))).toBe("héllo");
      // …and latin1 now falls back to our decoder instead of throwing.
      const latin1 = new (target.TextDecoder as new (e?: string) => { decode(i?: ArrayLike<number>): string })(
        "latin1",
      );
      expect(latin1.decode(Uint8Array.from([0x48, 0xe9]))).toBe("Hé");
    } finally {
      target.TextDecoder = originalDecoder;
    }
  });
});
