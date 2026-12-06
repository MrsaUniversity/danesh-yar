#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const SRC_DIR = path.join(process.cwd(), "src");
const ALLOWED_RAW_DIR = path.join(SRC_DIR, "components", "ui");
const TESTS_DIR = path.join(SRC_DIR, "tests");

const RAW_TAG_RE = /<(button|input|select|textarea|dialog)(\s|>|\/)/g;
const RAW_POPUP_RE = /\bwindow\.(alert|confirm|prompt)\b/g;

function walk(dir, list = []) {
  if (!fs.existsSync(dir)) return list;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, list);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      list.push(full);
    }
  }
  return list;
}

const files = walk(SRC_DIR);
let violations = 0;

for (const file of files) {
  if (file.startsWith(ALLOWED_RAW_DIR) || file.startsWith(TESTS_DIR)) continue;
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m;
    RAW_TAG_RE.lastIndex = 0;
    while ((m = RAW_TAG_RE.exec(line)) !== null) {
      console.error(
        `UI GATE FAIL: raw <${m[1]}> in ${path.relative(process.cwd(), file)}:${i + 1}`
      );
      violations++;
    }
    RAW_POPUP_RE.lastIndex = 0;
    while ((m = RAW_POPUP_RE.exec(line)) !== null) {
      console.error(
        `UI GATE FAIL: window.${m[1]} in ${path.relative(process.cwd(), file)}:${i + 1}`
      );
      violations++;
    }
  }
}

if (violations > 0) {
  console.error(`\nUI gate failed with ${violations} violation(s).`);
  process.exit(1);
}

console.log(`UI gate passed (${files.length} file(s) checked).`);
