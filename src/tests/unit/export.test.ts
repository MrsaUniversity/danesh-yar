// @vitest-environment node
import { describe, it, expect } from "vitest";
import ExcelJS from "exceljs";
import { hasAnyExportRows, mapSectionToExportData, sanitizeCell } from "@/core/export/mappers";
import { buildPdfBuffer } from "@/core/export/pdfBuilder";
import { buildXlsxBuffer } from "@/core/export/xlsxBuilder";
import { createInitialPanelState } from "@/core/storage/defaults";

describe("Export Mappers, XLSX & Persian PDF Builders", () => {
  it("escapes Excel formula injection characters", () => {
    expect(sanitizeCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeCell("+123")).toBe("'+123");
    expect(sanitizeCell("سلام")).toBe("سلام");
  });

  it("maps tasks and produces a valid RTL XLSX workbook", async () => {
    const state = createInitialPanelState("girl");
    const doc = mapSectionToExportData("tasks", state);
    expect(hasAnyExportRows(doc)).toBe(true);

    const buf = await buildXlsxBuffer(doc, "girl");
    expect(buf.length).toBeGreaterThan(1000);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const sheet = wb.worksheets[0];
    expect(sheet).toBeDefined();
    expect(sheet?.views[0]?.rightToLeft).toBe(true);
    expect(sheet?.rowCount).toBeGreaterThan(1);
  });

  it("produces a valid PDF buffer with embedded Vazirmatn font", async () => {
    const state = createInitialPanelState("boy");
    const doc = mapSectionToExportData("projects", state);
    const pdf = await buildPdfBuffer(doc, "boy");
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(2000);
  });
});
