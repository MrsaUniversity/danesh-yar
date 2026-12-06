import ExcelJS from "exceljs";
import type { PanelType } from "@/themes/types";
import type { ExportDocumentData } from "./mappers";

export async function buildXlsxBuffer(doc: ExportDocumentData, panel: PanelType): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "DaneshYar";
  workbook.created = new Date();

  const headerHex = panel === "girl" ? "FFC0126F" : "FF0284C7";

  for (const sheetData of doc.sheets) {
    if (sheetData.rows.length === 0) continue;
    const sheet = workbook.addWorksheet(sheetData.name.slice(0, 31), {
      views: [{ rightToLeft: true }],
    });

    sheet.columns = sheetData.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: c.width ?? 22,
    }));

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: headerHex },
    };
    headerRow.alignment = { horizontal: "right", vertical: "middle" };
    headerRow.height = 24;

    for (const rowObj of sheetData.rows) {
      const added = sheet.addRow(rowObj);
      added.alignment = { horizontal: "right", vertical: "middle", wrapText: true };
    }

    // Auto-adjust column widths slightly based on content
    sheet.columns.forEach((col) => {
      if (!col.values) return;
      let maxLen = col.width ?? 18;
      for (const v of col.values) {
        if (v) {
          maxLen = Math.max(maxLen, Math.min(60, String(v).length + 4));
        }
      }
      col.width = maxLen;
    });
  }

  const arrayBuf = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuf);
}
