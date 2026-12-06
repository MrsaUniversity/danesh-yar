const PBKDF2_ITERATIONS = 210_000;
const CANARY_TEXT = "danesh-yar-journal-verified-v1";

function getSubtle(): SubtleCrypto {
  if (typeof globalThis.crypto?.subtle === "undefined") {
    throw new Error("WebCrypto API در این مرورگر در دسترس نیست.");
  }
  return globalThis.crypto.subtle;
}

function bytesToB64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]!);
  }
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== "undefined") {
    const buf = Buffer.from(b64, "base64");
    const ab = new ArrayBuffer(buf.length);
    new Uint8Array(ab).set(buf);
    return new Uint8Array(ab);
  }
  const bin = atob(b64);
  const ab = new ArrayBuffer(bin.length);
  const out = new Uint8Array(ab);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function generateSaltB64(): string {
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  return bytesToB64(salt);
}

export async function deriveJournalKey(pin: string, saltB64: string): Promise<CryptoKey> {
  const subtle = getSubtle();
  const rawPin = new TextEncoder().encode(pin);
  const baseKey = await subtle.importKey("raw", rawPin, "PBKDF2", false, ["deriveKey"]);
  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: b64ToBytes(saltB64),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptJournalPayload<T>(
  key: CryptoKey,
  payload: T
): Promise<{ ivB64: string; ciphertextB64: string }> {
  const subtle = getSubtle();
  const iv = new Uint8Array(new ArrayBuffer(12));
  globalThis.crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuffer = await subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  return {
    ivB64: bytesToB64(iv),
    ciphertextB64: bytesToB64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptJournalPayload<T>(
  key: CryptoKey,
  ivB64: string,
  ciphertextB64: string
): Promise<T> {
  const subtle = getSubtle();
  const plainBuffer = await subtle.decrypt(
    { name: "AES-GCM", iv: b64ToBytes(ivB64) },
    key,
    b64ToBytes(ciphertextB64)
  );
  const json = new TextDecoder().decode(plainBuffer);
  return JSON.parse(json) as T;
}

export async function createPinVerifier(
  key: CryptoKey
): Promise<{ ivB64: string; ciphertextB64: string }> {
  return encryptJournalPayload(key, { canary: CANARY_TEXT });
}

export async function verifyPinWithCanary(
  key: CryptoKey,
  verifier: { ivB64: string; ciphertextB64: string }
): Promise<boolean> {
  try {
    const res = await decryptJournalPayload<{ canary?: string }>(
      key,
      verifier.ivB64,
      verifier.ciphertextB64
    );
    return res.canary === CANARY_TEXT;
  } catch {
    return false;
  }
}
