import path from "node:path";
import React from "react";
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { toPersianDigits } from "@/core/utils/digits";
import { formatJalaliDateFull } from "@/core/utils/jalali";
import { getThemeConfig, type PanelType } from "@/themes";
import type { ExportDocumentData } from "./mappers";

let fontRegistered = false;

function ensureVazirmatnRegistered() {
  if (fontRegistered) return;
  const regPath = path.join(process.cwd(), "src", "assets", "fonts", "Vazirmatn-Regular.ttf");
  const boldPath = path.join(process.cwd(), "src", "assets", "fonts", "Vazirmatn-Bold.ttf");
  Font.register({
    family: "Vazirmatn",
    fonts: [
      { src: regPath, fontWeight: "normal" },
      { src: boldPath, fontWeight: "bold" },
    ],
  });
  fontRegistered = true;
}

const styles = StyleSheet.create({
  page: {
    fontFamily: "Vazirmatn",
    fontSize: 10,
    paddingTop: 32,
    paddingBottom: 40,
    paddingHorizontal: 28,
    direction: "rtl",
    backgroundColor: "#FFFFFF",
    color: "#1F2937",
  },
  header: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1.5,
    borderBottomColor: "#E5E7EB",
    paddingBottom: 10,
    marginBottom: 14,
  },
  title: {
    fontSize: 15,
    fontWeight: "bold",
    textAlign: "right",
  },
  meta: {
    fontSize: 9,
    color: "#6B7280",
    textAlign: "left",
  },
  sheetTitle: {
    fontSize: 12,
    fontWeight: "bold",
    marginTop: 10,
    marginBottom: 6,
    textAlign: "right",
  },
  table: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 4,
    marginBottom: 12,
  },
  tableHeader: {
    flexDirection: "row-reverse",
    backgroundColor: "#F3F4F6",
    borderBottomWidth: 1,
    borderBottomColor: "#D1D5DB",
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  tableRow: {
    flexDirection: "row-reverse",
    borderBottomWidth: 0.5,
    borderBottomColor: "#E5E7EB",
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  cellHeader: {
    flex: 1,
    fontSize: 9,
    fontWeight: "bold",
    textAlign: "right",
    paddingHorizontal: 3,
  },
  cell: {
    flex: 1,
    fontSize: 8.5,
    textAlign: "right",
    paddingHorizontal: 3,
  },
  footer: {
    position: "absolute",
    bottom: 16,
    left: 28,
    right: 28,
    textAlign: "center",
    fontSize: 8.5,
    color: "#6B7280",
  },
});

export async function buildPdfBuffer(doc: ExportDocumentData, panel: PanelType): Promise<Buffer> {
  ensureVazirmatnRegistered();
  const theme = getThemeConfig(panel);
  const accentColor = panel === "girl" ? "#C0126F" : "#0284C7";
  const dateLabel = formatJalaliDateFull(new Date());

  const pdfDoc = (
    <Document title={`دانش‌یار - ${doc.title}`}>
      <Page size="A4" style={styles.page}>
        <View style={[styles.header, { borderBottomColor: accentColor }]}>
          <Text style={[styles.title, { color: accentColor }]}>
            دانش‌یار ({theme.displayName}) — {doc.title}
          </Text>
          <Text style={styles.meta}>{dateLabel}</Text>
        </View>

        {doc.sheets
          .filter((s) => s.rows.length > 0)
          .map((sheet) => (
            <View key={sheet.name}>
              <Text style={[styles.sheetTitle, { color: accentColor }]}>{sheet.name}</Text>
              <View style={styles.table}>
                <View style={styles.tableHeader}>
                  {sheet.columns.map((col) => (
                    <Text key={col.key} style={styles.cellHeader}>
                      {col.header}
                    </Text>
                  ))}
                </View>
                {sheet.rows.slice(0, 400).map((row, rIdx) => (
                  <View key={rIdx} style={styles.tableRow} wrap={false}>
                    {sheet.columns.map((col) => (
                      <Text key={col.key} style={styles.cell}>
                        {String(row[col.key] ?? "")}
                      </Text>
                    ))}
                  </View>
                ))}
              </View>
            </View>
          ))}

        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `صفحه ${toPersianDigits(pageNumber)} از ${toPersianDigits(totalPages)} • دانش‌یار`
          }
        />
      </Page>
    </Document>
  );

  const buf = await renderToBuffer(pdfDoc);
  return Buffer.from(buf);
}
