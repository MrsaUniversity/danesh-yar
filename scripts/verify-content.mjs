#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { extractOilData, extractTradeLawData } from "./extract-girl-content.mjs";

const ROOT = process.cwd();
const oilJsonPath = path.join(ROOT, "src", "content", "girl", "oil-disputes", "articleData.json");
const tlDir = path.join(ROOT, "src", "content", "girl", "trade-law");

function sha256(str) {
  return crypto.createHash("sha256").update(str, "utf8").digest("hex");
}

function collectLeafStrings(value, prefix = "", out = new Map()) {
  if (typeof value === "string") {
    out.set(prefix, sha256(value));
    return out;
  }
  if (typeof value === "number" || typeof value === "boolean" || value === null) {
    out.set(prefix, sha256(String(value)));
    return out;
  }
  if (Array.isArray(value)) {
    out.set(`${prefix}.__length`, sha256(String(value.length)));
    for (let i = 0; i < value.length; i++) {
      collectLeafStrings(value[i], `${prefix}[${i}]`, out);
    }
    return out;
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value);
    out.set(`${prefix}.__keys`, sha256(keys.join("|")));
    for (const k of keys) {
      collectLeafStrings(value[k], prefix ? `${prefix}.${k}` : k, out);
    }
  }
  return out;
}

function compareTrees(label, expected, actual) {
  const expMap = collectLeafStrings(expected, label);
  const actMap = collectLeafStrings(actual, label);
  const diffs = [];

  for (const [k, expHash] of expMap.entries()) {
    const actHash = actMap.get(k);
    if (!actHash) {
      diffs.push(`MISSING FIELD: ${k}`);
    } else if (actHash !== expHash) {
      diffs.push(
        `HASH MISMATCH: ${k} (expected ${expHash.slice(0, 12)}, got ${actHash.slice(0, 12)})`
      );
    }
  }
  for (const k of actMap.keys()) {
    if (!expMap.has(k)) {
      diffs.push(`EXTRA FIELD: ${k}`);
    }
  }

  return { totalChecked: expMap.size, diffs };
}

const oilOrig = extractOilData();
const oilStored = JSON.parse(fs.readFileSync(oilJsonPath, "utf8"));
const oilRes = compareTrees("oilDisputes", oilOrig, oilStored);

const tlOrig = extractTradeLawData();
const tlConfig = JSON.parse(fs.readFileSync(path.join(tlDir, "config.json"), "utf8"));
const tlStored = {
  sections: JSON.parse(fs.readFileSync(path.join(tlDir, "sections.json"), "utf8")),
  glossary: JSON.parse(fs.readFileSync(path.join(tlDir, "glossary.json"), "utf8")),
  faPhraseMap: JSON.parse(fs.readFileSync(path.join(tlDir, "faPhraseMap.json"), "utf8")),
  allWordsDict: JSON.parse(fs.readFileSync(path.join(tlDir, "allWordsDict.json"), "utf8")),
  questionBank: JSON.parse(fs.readFileSync(path.join(tlDir, "questionBank.json"), "utf8")),
  spellingWords: JSON.parse(fs.readFileSync(path.join(tlDir, "spellingWords.json"), "utf8")),
  chapterLabels: tlConfig.chapterLabels,
  versionLabels: tlConfig.versionLabels,
  diffConfig: tlConfig.diffConfig,
  spDiffMeta: tlConfig.spDiffMeta,
  srsStageLabels: tlConfig.srsStageLabels,
  defaultSrsIntervals: tlConfig.defaultSrsIntervals,
  stopWords: tlConfig.stopWords,
};
const tlRes = compareTrees("tradeLaw", tlOrig, tlStored);

const counts = {
  oilEnglishSections: [
    oilOrig.articleData.englishSections.length,
    oilStored.articleData.englishSections.length,
  ],
  oilPersianSections: [
    oilOrig.articleData.persianSections.length,
    oilStored.articleData.persianSections.length,
  ],
  oilFootnotes: [oilOrig.articleData.notes.length, oilStored.articleData.notes.length],
  oilSlides: [oilOrig.articleData.presentation.length, oilStored.articleData.presentation.length],
  oilQA: [oilOrig.articleData.qa.length, oilStored.articleData.qa.length],
  oilLaws: [
    oilOrig.articleData.legalInstruments.length,
    oilStored.articleData.legalInstruments.length,
  ],
  oilPillars: [oilOrig.articleData.fivePillars.length, oilStored.articleData.fivePillars.length],
  tlSec1Paragraphs: [
    tlOrig.sections.sec1.paragraphs.length,
    tlStored.sections.sec1.paragraphs.length,
  ],
  tlSec2Paragraphs: [
    tlOrig.sections.sec2.paragraphs.length,
    tlStored.sections.sec2.paragraphs.length,
  ],
  tlGlossary: [tlOrig.glossary.length, tlStored.glossary.length],
  tlAllWordsDict: [
    Object.keys(tlOrig.allWordsDict).length,
    Object.keys(tlStored.allWordsDict).length,
  ],
  tlFaPhraseMap: [Object.keys(tlOrig.faPhraseMap).length, Object.keys(tlStored.faPhraseMap).length],
  tlQuestionsTotal: [
    ["sec1", "sec2"].reduce(
      (s, ch) => s + ["A", "B", "C"].reduce((a, v) => a + tlOrig.questionBank[ch][v].length, 0),
      0
    ),
    ["sec1", "sec2"].reduce(
      (s, ch) => s + ["A", "B", "C"].reduce((a, v) => a + tlStored.questionBank[ch][v].length, 0),
      0
    ),
  ],
  tlSpellingWords: [tlOrig.spellingWords.length, tlStored.spellingWords.length],
};

console.log("Content Fidelity Counts (original vs extracted):");
for (const [k, [a, b]] of Object.entries(counts)) {
  console.log(`  ${k}: ${a} === ${b}`);
}
console.log(
  `SHA-256 leaf fields verified: oilDisputes=${oilRes.totalChecked}, tradeLaw=${tlRes.totalChecked}`
);

const allDiffs = [...oilRes.diffs, ...tlRes.diffs];
if (allDiffs.length > 0) {
  console.error("\nCONTENT VERIFICATION FAILED:");
  for (const d of allDiffs.slice(0, 30)) {
    console.error("  -", d);
  }
  if (allDiffs.length > 30) {
    console.error(`  ...and ${allDiffs.length - 30} more differences.`);
  }
  process.exit(1);
}

console.log("verify:content PASSED (100% verbatim SHA-256 match).");
