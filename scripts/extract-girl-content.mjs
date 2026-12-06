#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const OIL_HTML = path.join(
  ROOT,
  "legacy",
  "Resolution-of-Disputes-Arising-from-International-Petroleum-Transactions-Involving-IOCs.html"
);
const TL_HTML = path.join(ROOT, "legacy", "index5-1.2.1.html");

export function extractOilData(htmlPath = OIL_HTML) {
  const html = fs.readFileSync(htmlPath, "utf8");
  const mData = html.match(/const ARTICLE_DATA = (\{[\s\S]*?\});\s*\n/);
  const mTitles = html.match(/const SECTION_TITLES = (\{[\s\S]*?\});/);
  if (!mData || !mTitles) {
    throw new Error("Could not locate ARTICLE_DATA or SECTION_TITLES in oil disputes HTML.");
  }
  const ctx = {};
  vm.runInNewContext(`ARTICLE_DATA = ${mData[1]}; SECTION_TITLES = ${mTitles[1]};`, ctx);
  return {
    articleData: ctx.ARTICLE_DATA,
    sectionTitles: ctx.SECTION_TITLES,
  };
}

export function extractTradeLawData(htmlPath = TL_HTML) {
  const html = fs.readFileSync(htmlPath, "utf8");
  const patterns = {
    sections: /const SECTIONS = (\{[\s\S]*?\});\s*\n/,
    glossary: /const GLOSSARY = (\[[\s\S]*?\]);\s*\n/,
    faPhraseMap: /const FA_PHRASE_MAP = (\{[\s\S]*?\});\s*\n/,
    allWordsDict: /const ALL_WORDS_DICT = (\{[\s\S]*?\});\s*\n/,
    questionBank: /var QUESTION_BANK = (\{[\s\S]*?\});\s*\n/,
    spellingWords: /var SPELLING_WORDS = (\[[\s\S]*?\]);\s*\n/,
    chapterLabels: /var CHAPTER_LABELS = (\{[\s\S]*?\});/,
    versionLabels: /var VERSION_LABELS = (\{[\s\S]*?\});/,
    diffConfig: /var DIFF_CONFIG = (\{[\s\S]*?\});/,
    spDiffMeta: /var SP_DIFF_META = (\{[\s\S]*?\});/,
    srsStageLabels: /var SRS_STAGE_LABELS = (\[[\s\S]*?\]);/,
    defaultSrsIntervals: /var DEFAULT_SRS_INTERVALS = (\[[\s\S]*?\]);/,
    stopWords: /var STOP_WORDS = (\{[\s\S]*?\});/,
  };

  const scriptParts = [];
  for (const [key, regex] of Object.entries(patterns)) {
    const match = html.match(regex);
    if (!match) {
      throw new Error(`Could not locate ${key} in Trade Law HTML.`);
    }
    scriptParts.push(`${key} = ${match[1]};`);
  }

  const ctx = {};
  vm.runInNewContext(scriptParts.join("\n"), ctx);
  return ctx;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const oilOutDir = path.join(ROOT, "src", "content", "girl", "oil-disputes");
  const tlOutDir = path.join(ROOT, "src", "content", "girl", "trade-law");
  fs.mkdirSync(oilOutDir, { recursive: true });
  fs.mkdirSync(tlOutDir, { recursive: true });

  const oil = extractOilData();
  fs.writeFileSync(path.join(oilOutDir, "articleData.json"), JSON.stringify(oil, null, 2));

  const tl = extractTradeLawData();
  fs.writeFileSync(path.join(tlOutDir, "sections.json"), JSON.stringify(tl.sections, null, 2));
  fs.writeFileSync(path.join(tlOutDir, "glossary.json"), JSON.stringify(tl.glossary, null, 2));
  fs.writeFileSync(
    path.join(tlOutDir, "allWordsDict.json"),
    JSON.stringify(tl.allWordsDict, null, 2)
  );
  fs.writeFileSync(
    path.join(tlOutDir, "faPhraseMap.json"),
    JSON.stringify(tl.faPhraseMap, null, 2)
  );
  fs.writeFileSync(
    path.join(tlOutDir, "questionBank.json"),
    JSON.stringify(tl.questionBank, null, 2)
  );
  fs.writeFileSync(
    path.join(tlOutDir, "spellingWords.json"),
    JSON.stringify(tl.spellingWords, null, 2)
  );
  fs.writeFileSync(
    path.join(tlOutDir, "config.json"),
    JSON.stringify(
      {
        chapterLabels: tl.chapterLabels,
        versionLabels: tl.versionLabels,
        diffConfig: tl.diffConfig,
        spDiffMeta: tl.spDiffMeta,
        srsStageLabels: tl.srsStageLabels,
        defaultSrsIntervals: tl.defaultSrsIntervals,
        stopWords: tl.stopWords,
      },
      null,
      2
    )
  );

  console.log("Extracted girl content modules successfully.");
}
