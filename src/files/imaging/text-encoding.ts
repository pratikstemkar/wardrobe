/**
 * Minimal UTF-8 `TextEncoder` / `TextDecoder` polyfill.
 *
 * `fast-png` depends on `iobuffer`, whose module body executes
 * `new TextEncoder()` immediately. Expo installs a global `TextDecoder` (winter
 * runtime) but not `TextEncoder`, and Hermes does not provide one, so importing
 * `fast-png` would otherwise throw on device. This module is imported before
 * `fast-png` (see `expo-image-editor.ts`) and is a no-op when the globals exist.
 */

export class SimpleTextEncoder {
  encode(input = ""): Uint8Array {
    const str = String(input);
    const bytes: number[] = [];
    for (let i = 0; i < str.length; i += 1) {
      const code = str.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        const low = str.charCodeAt(i + 1);
        const codePoint = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
        i += 1;
        bytes.push(
          0xf0 | (codePoint >> 18),
          0x80 | ((codePoint >> 12) & 0x3f),
          0x80 | ((codePoint >> 6) & 0x3f),
          0x80 | (codePoint & 0x3f),
        );
      } else {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }
    return Uint8Array.from(bytes);
  }
}

export class SimpleTextDecoder {
  readonly encoding: string;

  constructor(encoding = "utf-8") {
    this.encoding = encoding.toLowerCase();
  }

  decode(input?: ArrayLike<number> & { buffer?: ArrayBufferLike }): string {
    if (!input) return "";
    const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input as ArrayLike<number>);

    if (this.encoding === "latin1" || this.encoding === "iso-8859-1") {
      let out = "";
      for (let i = 0; i < bytes.length; i += 1) out += String.fromCharCode(bytes[i]);
      return out;
    }

    let out = "";
    for (let i = 0; i < bytes.length; ) {
      const b = bytes[i];
      i += 1;
      if (b < 0x80) {
        out += String.fromCharCode(b);
      } else if (b >= 0xc0 && b < 0xe0) {
        out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i] & 0x3f));
        i += 1;
      } else if (b >= 0xe0 && b < 0xf0) {
        out += String.fromCharCode(
          ((b & 0x0f) << 12) | ((bytes[i] & 0x3f) << 6) | (bytes[i + 1] & 0x3f),
        );
        i += 2;
      } else {
        const codePoint =
          ((b & 0x07) << 18) |
          ((bytes[i] & 0x3f) << 12) |
          ((bytes[i + 1] & 0x3f) << 6) |
          (bytes[i + 2] & 0x3f);
        i += 3;
        const adjusted = codePoint - 0x10000;
        out += String.fromCharCode(0xd800 + (adjusted >> 10), 0xdc00 + (adjusted & 0x3ff));
      }
    }
    return out;
  }
}

/** Minimal interface both our decoder and the runtime's satisfy. */
export interface DecoderLike {
  decode(input?: ArrayLike<number> & { buffer?: ArrayBufferLike }): string;
}

type DecoderConstructor = new (encoding?: string, options?: unknown) => DecoderLike;

const SAFE_DECODER_MARKER = Symbol.for("wardrobe.safeTextDecoder");

/** True when `target` is (or wraps) a decoder we installed. */
function isSafeDecoder(value: unknown): boolean {
  return Boolean(
    value && (value as Record<PropertyKey, unknown>)[SAFE_DECODER_MARKER],
  );
}

/**
 * Ensures `globalThis.TextEncoder`/`TextDecoder` exist **and** that the decoder
 * accepts the labels `fast-png` uses (`latin1` for PNG tEXt chunks). Expo's
 * winter runtime installs a UTF-8-only `TextDecoder` that throws a `RangeError`
 * on `new TextDecoder('latin1')`, so we wrap it: native handling for the
 * encodings it supports, our fallback for the rest. Idempotent.
 */
export function ensureTextEncoding(): void {
  const target = globalThis as unknown as {
    TextEncoder?: unknown;
    TextDecoder?: DecoderConstructor;
  };

  if (typeof target.TextEncoder === "undefined") {
    target.TextEncoder = SimpleTextEncoder;
  }

  const NativeDecoder = target.TextDecoder;
  if (!NativeDecoder) {
    target.TextDecoder = SimpleTextDecoder;
    return;
  }
  if (isSafeDecoder(NativeDecoder)) return; // already wrapped

  const Native = NativeDecoder;
  const SafeTextDecoder: DecoderConstructor = class implements DecoderLike {
    private readonly delegate: DecoderLike;
    constructor(encoding?: string, options?: unknown) {
      try {
        this.delegate = new Native(encoding, options);
      } catch {
        this.delegate = new SimpleTextDecoder(encoding);
      }
    }
    decode(input?: ArrayLike<number> & { buffer?: ArrayBufferLike }): string {
      return this.delegate.decode(input);
    }
  };
  Object.defineProperty(SafeTextDecoder, SAFE_DECODER_MARKER, { value: true });
  target.TextDecoder = SafeTextDecoder;
}
