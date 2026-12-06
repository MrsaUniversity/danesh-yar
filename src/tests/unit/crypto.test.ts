// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  createPinVerifier,
  decryptJournalPayload,
  deriveJournalKey,
  encryptJournalPayload,
  generateSaltB64,
  verifyPinWithCanary,
} from "@/core/crypto/journalCrypto";

describe("Journal AES-GCM Client-Side Encryption", () => {
  it("encrypts and decrypts payloads with PBKDF2-derived key and rejects wrong PIN", async () => {
    const salt = generateSaltB64();
    const rightKey = await deriveJournalKey("4321", salt);
    const wrongKey = await deriveJournalKey("9999", salt);

    const verifier = await createPinVerifier(rightKey);
    expect(await verifyPinWithCanary(rightKey, verifier)).toBe(true);
    expect(await verifyPinWithCanary(wrongKey, verifier)).toBe(false);

    const secretEntry = {
      title: "یادداشت محرمانه",
      content: "خلاصه برنامه‌ریزی پایان ترم",
      mood: "focused",
    };

    const encrypted = await encryptJournalPayload(rightKey, secretEntry);
    expect(encrypted.ciphertextB64).not.toContain("محرمانه");

    const decrypted = await decryptJournalPayload<typeof secretEntry>(
      rightKey,
      encrypted.ivB64,
      encrypted.ciphertextB64
    );
    expect(decrypted).toEqual(secretEntry);

    await expect(
      decryptJournalPayload(wrongKey, encrypted.ivB64, encrypted.ciphertextB64)
    ).rejects.toThrow();
  });
});
