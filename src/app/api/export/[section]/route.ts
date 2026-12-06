import { NextResponse, type NextRequest } from "next/server";
import { getClientIp, verifySameOrigin } from "@/core/auth/csrf";
import { checkExportRateLimit } from "@/core/auth/rateLimit";
import { getAuthenticatedSession } from "@/core/auth/requestSession";
import {
  EXPORTABLE_SECTIONS,
  hasAnyExportRows,
  mapSectionToExportData,
  type ExportableSection,
} from "@/core/export/mappers";
import { buildPdfBuffer } from "@/core/export/pdfBuilder";
import { buildXlsxBuffer } from "@/core/export/xlsxBuilder";
import { createInitialPanelState } from "@/core/storage/defaults";
import { getRedisClient } from "@/core/storage/redis";
import { panelStateSchema } from "@/core/storage/schema";
import type { PanelState } from "@/core/storage/types";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 2 * 1024 * 1024;

function isAllowedSection(panel: "girl" | "boy", section: string): section is ExportableSection {
  if (!EXPORTABLE_SECTIONS.includes(section as ExportableSection)) {
    return false;
  }
  if (section === "research" && panel !== "girl") return false;
  if (section === "projects" && panel !== "boy") return false;
  return true;
}

async function handleExport(
  request: NextRequest,
  sectionParam: string,
  stateOverride?: PanelState | null
) {
  const claims = await getAuthenticatedSession(request);
  if (!claims) {
    return NextResponse.json({ ok: false, error: "احراز هویت نشده" }, { status: 401 });
  }

  const rl = await checkExportRateLimit(getClientIp(request), claims.panel);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "درخواست‌های خروجی زیاد است؛ چند لحظه بعد دوباره امتحان کن" },
      { status: 429 }
    );
  }

  if (!isAllowedSection(claims.panel, sectionParam)) {
    return NextResponse.json({ ok: false, error: "بخش خروجی مجاز نیست" }, { status: 400 });
  }

  const format = request.nextUrl.searchParams.get("format");
  if (format !== "pdf" && format !== "xlsx") {
    return NextResponse.json({ ok: false, error: "فرمت باید pdf یا xlsx باشد" }, { status: 400 });
  }

  let state: PanelState | null = stateOverride ?? null;
  if (!state) {
    const { redis } = getRedisClient();
    if (redis) {
      const raw = await redis.get<PanelState | { state: PanelState }>(
        `dy:${claims.panel}:state:v1`
      );
      if (raw) {
        state = "state" in raw && raw.state ? raw.state : (raw as PanelState);
      }
    }
    if (!state) {
      state = createInitialPanelState(claims.panel);
    }
  }

  if (state.panel !== claims.panel) {
    return NextResponse.json({ ok: false, error: "دسترسی به پنل دیگر مجاز نیست" }, { status: 403 });
  }

  const doc = mapSectionToExportData(sectionParam, state);
  if (!hasAnyExportRows(doc)) {
    return NextResponse.json(
      { ok: false, error: "داده‌ای برای خروجی در این بخش وجود ندارد" },
      { status: 400 }
    );
  }

  if (format === "xlsx") {
    const buf = await buildXlsxBuffer(doc, claims.panel);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="daneshyar-${sectionParam}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const pdfBuf = await buildPdfBuffer(doc, claims.panel);
  return new NextResponse(new Uint8Array(pdfBuf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="daneshyar-${sectionParam}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: NextRequest, context: { params: Promise<{ section: string }> }) {
  const { section } = await context.params;
  return handleExport(request, section);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ section: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, error: "درخواست نامعتبر است" }, { status: 403 });
  }

  const rawText = await request.text();
  if (rawText.length > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: "حجم درخواست زیاد است" }, { status: 413 });
  }

  let parsedState: PanelState | null = null;
  if (rawText.trim()) {
    try {
      const json = JSON.parse(rawText) as { state?: unknown };
      const checked = panelStateSchema.safeParse(json.state);
      if (!checked.success) {
        return NextResponse.json({ ok: false, error: "ساختار داده نامعتبر است" }, { status: 400 });
      }
      parsedState = checked.data as PanelState;
    } catch {
      return NextResponse.json({ ok: false, error: "بدنه JSON نامعتبر است" }, { status: 400 });
    }
  }

  const { section } = await context.params;
  return handleExport(request, section, parsedState);
}
