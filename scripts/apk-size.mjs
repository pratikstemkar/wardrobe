#!/usr/bin/env node
/**
 * Report what a release APK is made of, and optionally fail over a budget.
 *
 *   node scripts/apk-size.mjs <app.apk> [--max-mb 40] [--strict]
 *
 * The budget can also come from $APK_MAX_MB. Over budget is a warning unless
 * --strict is passed.
 *
 * Reads the zip central directory directly (no unzip, no dependencies) and
 * groups entries into dex / native libs / JS bundle / resources / other. In
 * GitHub Actions it also writes a table to the job summary and emits warnings
 * when one of the size settings in plugins/with-android-release-size.js looks
 * like it stopped applying (native libs STORED, many dex files).
 */
import { appendFileSync, readFileSync, statSync } from "node:fs";
import { basename } from "node:path";

const args = process.argv.slice(2);
const apk = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--max-mb");
const maxIdx = args.indexOf("--max-mb");
const maxMb = maxIdx >= 0 ? Number(args[maxIdx + 1]) : Number(process.env.APK_MAX_MB || 0);
const inCi = Boolean(process.env.GITHUB_ACTIONS);

if (!apk) {
  console.error("Usage: node scripts/apk-size.mjs <app.apk> [--max-mb N]");
  process.exit(2);
}

function readCentralDirectory(file) {
  const buf = readFileSync(file);
  // End-of-central-directory record: last 22 bytes plus an optional comment.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error(`${file} is not a zip/APK`);
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("malformed central directory");
    const nameLen = buf.readUInt16LE(p + 28);
    entries.push({
      method: buf.readUInt16LE(p + 10),
      compressed: buf.readUInt32LE(p + 20),
      uncompressed: buf.readUInt32LE(p + 24),
      name: buf.toString("utf8", p + 46, p + 46 + nameLen),
    });
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return entries;
}

const GROUPS = [
  ["Dex", (n) => /^classes\d*\.dex$/.test(n)],
  ["Native libs", (n) => n.startsWith("lib/")],
  ["JS bundle", (n) => n === "assets/index.android.bundle"],
  ["Other assets", (n) => n.startsWith("assets/")],
  ["Resources", (n) => n.startsWith("res/") || n === "resources.arsc"],
  ["Other", () => true],
];

const mb = (b) => `${(b / 1024 / 1024).toFixed(2)} MB`;
const entries = readCentralDirectory(apk);
const totals = Object.fromEntries(GROUPS.map(([g]) => [g, { bytes: 0, raw: 0, files: 0, stored: 0 }]));
const abis = new Set();
for (const e of entries) {
  const [group] = GROUPS.find(([, match]) => match(e.name));
  const t = totals[group];
  t.bytes += e.compressed;
  t.raw += e.uncompressed;
  t.files += 1;
  if (e.method === 0) t.stored += e.compressed;
  const abi = /^lib\/([^/]+)\//.exec(e.name)?.[1];
  if (abi) abis.add(abi);
}
const size = statSync(apk).size;

const rows = GROUPS.map(([g]) => [g, totals[g]]).filter(([, t]) => t.files > 0);
console.log(`${basename(apk)}: ${mb(size)}  (ABIs: ${[...abis].join(", ") || "none"})`);
for (const [g, t] of rows) {
  console.log(`  ${g.padEnd(13)} ${mb(t.bytes).padStart(10)}  (${mb(t.raw)} raw, ${t.files} files)`);
}

const warnings = [];
const lib = totals["Native libs"];
if (lib.bytes > 0 && lib.stored > lib.bytes / 2) {
  warnings.push("Native libraries are STORED, not compressed — expo.useLegacyPackaging=true is not applied.");
}
if (totals.Dex.files > 4) {
  warnings.push(`${totals.Dex.files} dex files — R8 (android.enableMinifyInReleaseBuilds) may not be running.`);
}
const overBudget = maxMb > 0 && size > maxMb * 1024 * 1024;
if (overBudget) warnings.push(`APK is ${mb(size)}, over the ${maxMb} MB budget.`);

for (const w of warnings) {
  console.log(inCi ? `::warning title=APK size::${w}` : `warning: ${w}`);
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = [
    "### APK size",
    "",
    `**${basename(apk)}** — **${mb(size)}** · ABIs: \`${[...abis].join(", ")}\`${maxMb ? ` · budget ${maxMb} MB` : ""}`,
    "",
    "| Part | In APK | Uncompressed | Files |",
    "|---|---:|---:|---:|",
    ...rows.map(([g, t]) => `| ${g} | ${mb(t.bytes)} | ${mb(t.raw)} | ${t.files} |`),
    ...(warnings.length ? ["", ...warnings.map((w) => `> ⚠️ ${w}`)] : []),
    "",
  ];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n"));
}

// Pass --strict to turn the budget into a hard failure.
process.exit(overBudget && args.includes("--strict") ? 1 : 0);
