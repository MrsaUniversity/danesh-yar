#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const ROOT = process.cwd();

const SECRET_PATTERNS = [
  {
    name: "Private Key Header",
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |PGP |DSA )?PRIVATE KEY-----/,
  },
  { name: "GitHub Token", regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/ },
  { name: "GitHub Fine-grained PAT", regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { name: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "Bcrypt Hash in Source", regex: /\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/ },
  { name: "Hardcoded Default App Passwords", regex: /\b(?:Mrsa1228|Hatef1228)\b/ },
  { name: "Upstash Token Literal", regex: /\bAX[A-Za-z0-9_-]{30,}\b/ },
];

const IGNORE_FILES = new Set([
  "antigravity-prompt.md",
  "antigravity-security-addendum.md",
  "package-lock.json",
  ".env.example",
  "scripts/secret-scan.mjs",
]);

function getCandidateFiles() {
  const mode = process.argv.includes("--staged") ? "staged" : "all";
  if (mode === "staged") {
    const out = execSync("git diff --cached --name-only --diff-filter=ACM", {
      encoding: "utf8",
    });
    return out
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (
        entry.name === "node_modules" ||
        entry.name === ".next" ||
        entry.name === ".git" ||
        entry.name === "legacy" ||
        entry.name === "playwright-report" ||
        entry.name === "test-results" ||
        entry.name === "coverage"
      ) {
        continue;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        files.push(path.relative(ROOT, full));
      }
    }
  }
  walk(ROOT);
  return files;
}

const files = getCandidateFiles();
let failures = 0;

for (const rel of files) {
  if (IGNORE_FILES.has(rel)) continue;
  if (/^\.env/.test(path.basename(rel)) && rel !== ".env.example") {
    console.error(`SECRET SCAN FAIL: forbidden env file staged/tracked: ${rel}`);
    failures++;
    continue;
  }
  if (/\.(png|jpg|jpeg|webp|woff2|ttf|ico|pdf|xlsx)$/i.test(rel)) continue;

  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const content = fs.readFileSync(full, "utf8");
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    for (const pat of SECRET_PATTERNS) {
      if (pat.regex.test(lines[i])) {
        console.error(`SECRET SCAN FAIL [${pat.name}] at ${rel}:${i + 1}`);
        failures++;
      }
    }
  }
}

if (failures > 0) {
  console.error(`\nSecret scan failed with ${failures} finding(s).`);
  process.exit(1);
}

console.log(`Secret scan passed (${files.length} file(s) checked).`);
