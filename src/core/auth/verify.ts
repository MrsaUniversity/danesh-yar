import bcrypt from "bcryptjs";
import { getEnv } from "@/core/config/env";
import type { PanelType } from "@/themes/types";

export interface VerifiedAccount {
  panel: PanelType;
  username: string;
  passwordIsDefault: boolean;
}

export function constantTimeDelayMs(min = 200, max = 500): Promise<void> {
  const ms = Math.floor(min + Math.random() * (max - min));
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function verifyCredentials(
  usernameInput: string,
  passwordInput: string
): Promise<VerifiedAccount | null> {
  const env = getEnv();
  const normalizedInput = usernameInput.trim().toLowerCase();
  const girlUser = env.GIRL_USERNAME.trim().toLowerCase();
  const boyUser = env.BOY_USERNAME.trim().toLowerCase();

  let matchedPanel: PanelType | null = null;
  let canonicalUsername = "";
  let targetHash = env.GIRL_PASSWORD_HASH;

  if (normalizedInput === girlUser) {
    matchedPanel = "girl";
    canonicalUsername = env.GIRL_USERNAME;
    targetHash = env.GIRL_PASSWORD_HASH;
  } else if (normalizedInput === boyUser) {
    matchedPanel = "boy";
    canonicalUsername = env.BOY_USERNAME;
    targetHash = env.BOY_PASSWORD_HASH;
  }

  if (!targetHash.startsWith("$2") || targetHash.length < 59) {
    console.warn(
      `Invalid bcrypt hash length/prefix for ${matchedPanel ?? "fallback"} account (length=${targetHash.length}). If using .env.local, escape $ as \\$.`
    );
  }

  // Always run bcrypt.compare to prevent username-enumeration timing side-channels
  const passwordValid = await bcrypt.compare(passwordInput, targetHash);

  if (!matchedPanel || !passwordValid) {
    return null;
  }

  return {
    panel: matchedPanel,
    username: canonicalUsername,
    passwordIsDefault: env.PASSWORD_IS_DEFAULT === "true",
  };
}
