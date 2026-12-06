import { NextResponse } from "next/server";
import { validateEnv } from "@/core/config/env";
import { getRedisClient } from "@/core/storage/redis";

export async function GET() {
  const envCheck = validateEnv();
  const { mode } = getRedisClient();

  return NextResponse.json(
    {
      ok: envCheck.ok,
      envOk: envCheck.ok,
      missingEnvVars: envCheck.ok ? [] : envCheck.missing.map((item) => item.split(":")[0]),
      storageMode: mode,
      version: "0.1.0",
    },
    { status: envCheck.ok ? 200 : 503 }
  );
}
