#!/usr/bin/env node
// postToolUse slop check: after a file edit, run aislop on the edited files and report findings
// on the lines this change touched. Exit 2 with the findings on stderr so the agent sees them
// and fixes them; exit 0 otherwise. Findings on untouched lines are ignored so editing an old
// file does not nag about code the agent did not write.
// No-op when aislop is not installed (npm i -g aislop) - the check is opt-in per machine.
// Telemetry is forced off: hook runs must not report usage anywhere.
// --tool <name> picks how the feedback is answered (see hook_payload.mjs).

import { spawnSync } from "node:child_process";
import path from "node:path";
import { editedFiles, feedback, readPayload, recordLiveCheck } from "./hook_payload.mjs";

const MAX_SHOWN = 15;
const bin = process.env.AISLOP_BIN || "aislop";
const win = process.platform === "win32";

function run(cmd, args, cwd) {
  // .cmd shims on Windows need a shell; quote args so paths with spaces survive it
  const a = win ? args.map((x) => `"${x}"`) : args;
  return spawnSync(win ? `"${cmd}"` : cmd, a, {
    cwd, encoding: "utf8", shell: win, timeout: 60000,
    env: { ...process.env, AISLOP_NO_TELEMETRY: "1" },
  });
}

// Line ranges this change touched, or null meaning "the whole file is new".
function touchedLines(root, rel) {
  if (run("git", ["ls-files", "--error-unmatch", "--", rel], root).status !== 0) return null;
  const diff = run("git", ["diff", "-U0", "HEAD", "--", rel], root);
  if (diff.status !== 0) return null;
  const ranges = [];
  for (const m of diff.stdout.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const start = Number(m[1]), count = m[2] === undefined ? 1 : Number(m[2]);
    if (count > 0) ranges.push([start, start + count - 1]);
  }
  return ranges;
}

const payload = readPayload();
if (!payload) process.exit(0);

const cwd = payload.cwd || process.cwd();
const top = run("git", ["rev-parse", "--show-toplevel"], cwd);
const root = top.status === 0 ? top.stdout.trim() : cwd;
const rels = editedFiles(payload)
  .map((f) => path.relative(root, path.resolve(cwd, f)).split(path.sep).join("/"))
  .filter((r) => r && !r.startsWith(".."));
recordLiveCheck("slop", payload, rels.join(","));
if (!rels.length) process.exit(0);

const scan = run(bin, ["scan", "--json", "--include", rels.join(",")], root);
if (scan.error || !scan.stdout.trim()) process.exit(0); // not installed, or nothing it could read
let report;
try { report = JSON.parse(scan.stdout); } catch { process.exit(0); }

const findings = [];
for (const rel of rels) {
  const touched = touchedLines(root, rel);
  for (const d of report.diagnostics || []) {
    if (d.filePath !== rel || !["error", "warning"].includes(d.severity)) continue;
    const inChange = touched === null || (d.line >= 1 && touched.some(([a, b]) => d.line >= a && d.line <= b));
    if (inChange) findings.push(d);
  }
}
if (!findings.length) process.exit(0);

const lines = findings.slice(0, MAX_SHOWN).map((d) => `  ${d.filePath}:${d.line} ${d.severity} ${d.rule} - ${d.message}`);
if (findings.length > MAX_SHOWN) lines.push(`  ... and ${findings.length - MAX_SHOWN} more (run: aislop scan --include ${rels.join(",")})`);
feedback(
  `aislop: ${findings.length} finding(s) on lines you just changed:\n${lines.join("\n")}\n` +
  `Fix them before moving on, or say why a finding is wrong.\n`
);
