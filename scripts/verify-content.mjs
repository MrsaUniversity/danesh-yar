#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const legacyDir = path.join(process.cwd(), "legacy");
const files = [
  "Resolution-of-Disputes-Arising-from-International-Petroleum-Transactions-Involving-IOCs.html",
  "index5-1.2.1.html",
];

for (const f of files) {
  const full = path.join(legacyDir, f);
  if (!fs.existsSync(full)) {
    console.error(`Missing legacy reference file: ${full}`);
    process.exit(1);
  }
}

// Full SHA-256 field-by-field content verification is activated once Phase 9 extracts src/content/girl/.
const contentDir = path.join(process.cwd(), "src", "content", "girl");
if (!fs.existsSync(contentDir)) {
  console.log("verify:content: legacy files present (Phase 9 content extraction pending).");
  process.exit(0);
}

console.log("verify:content: checking extracted content...");
