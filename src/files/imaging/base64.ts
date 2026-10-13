/**
 * Minimal base64 encoder for binary data. React Native's Hermes does not ship a
 * reliable `btoa`, so we encode directly — used to turn preview PNG bytes into a
 * `data:` URI for `expo-image`.
 */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function bytesToBase64(bytes: Uint8Array): string {
  let result = "";
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < len ? bytes[i + 1] : 0;
    const b2 = i + 2 < len ? bytes[i + 2] : 0;

    result += ALPHABET[b0 >> 2];
    result += ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)];
    result += i + 1 < len ? ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)] : "=";
    result += i + 2 < len ? ALPHABET[b2 & 0x3f] : "=";
  }
  return result;
}
