import { z } from "zod";

const envSchema = z.object({
  AUTH_SECRET: z
    .string({ error: "AUTH_SECRET is required" })
    .min(32, "AUTH_SECRET must be at least 32 characters"),
  GIRL_USERNAME: z.string().min(1, "GIRL_USERNAME is required").default("mrsa"),
  GIRL_PASSWORD_HASH: z.string().min(20, "GIRL_PASSWORD_HASH is required"),
  BOY_USERNAME: z.string().min(1, "BOY_USERNAME is required").default("hatef"),
  BOY_PASSWORD_HASH: z.string().min(20, "BOY_PASSWORD_HASH is required"),
  PASSWORD_IS_DEFAULT: z.enum(["true", "false"]).optional().default("false"),
  KV_REST_API_URL: z.string().optional(),
  KV_REST_API_TOKEN: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

export function getRedisCredentials(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    return { url, token };
  }
  return null;
}

export function validateEnv(): { ok: true; env: AppEnv } | { ok: false; missing: string[] } {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((issue) => {
      const key = issue.path.join(".") || "env";
      return `${key}: ${issue.message}`;
    });
    return { ok: false, missing };
  }
  return { ok: true, env: parsed.data };
}

export function getEnv(): AppEnv {
  const result = validateEnv();
  if (!result.ok) {
    throw new Error(
      `Invalid or missing environment configuration:\n- ${result.missing.join("\n- ")}`
    );
  }
  return result.env;
}

export function getAuthSecretBytes(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET is missing or shorter than 32 characters; refusing to boot auth.");
  }
  return new TextEncoder().encode(secret);
}
