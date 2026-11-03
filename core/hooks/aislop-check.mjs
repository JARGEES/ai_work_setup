#!/usr/bin/env node
// postToolUse slop check: after a file edit, run aislop on the edited files and report findings
// on the lines this change touched. Exit 2 with the findings on stderr so the agent sees them
// and fixes them; exit 0 otherwise. Findings on untouched lines are ignored so editing an old
// file does not nag about code the agent did not write.
// No-op when aislop is not installed (npm i -g aislop) - the check is opt-in per machine.
// Telemetry is forced off: hook runs must not report usage anywhere.
// --tool copilot / --tool cursor: those tools take post-edit feedback only as JSON context on stdout, not exit 2.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const MAX_SHOWN = 15;
const toolFlag = process.argv.indexOf("--tool");
const tool = toolFlag > 0 ? process.argv[toolFlag + 1] : "";
const CONTEXT_FIELD = { copilot: "additionalContext", cursor: "additional_context" };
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

function editedFiles(payload) {
  const files = new Set();
  const visit = (o) => {
    if (typeof o === "string") { try { o = JSON.parse(o); } catch { return; } } // Copilot's toolArgs
    if (!o || typeof o !== "object") return;
    for (const k of ["file_path", "filePath", "path", "TargetFile"]) if (typeof o[k] === "string" && o[k]) files.add(o[k]);
    if (Array.isArray(o.edits)) for (const e of o.edits) visit(e);
    // Codex edits through apply_patch; the paths are inside the patch text
    if (typeof o.command === "string") for (const m of o.command.matchAll(/^\*\*\* (?:Add|Update) File: (.+?)\s*$/gm)) files.add(m[1]);
  };
  visit(payload);
  visit(payload?.tool_input);
  visit(payload?.toolInput);
  visit(payload?.toolArgs);
  visit(payload?.toolCall?.args);
  return [...files];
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

let payload = null;
try { const raw = readFileSync(0, "utf8"); payload = raw.trim() ? JSON.parse(raw) : null; } catch { payload = null; }
if (!payload) process.exit(0);

const cwd = payload.cwd || process.cwd();
const top = run("git", ["rev-parse", "--show-toplevel"], cwd);
const root = top.status === 0 ? top.stdout.trim() : cwd;
const rels = editedFiles(payload)
  .map((f) => path.relative(root, path.resolve(cwd, f)).split(path.sep).join("/"))
  .filter((r) => r && !r.startsWith(".."));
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
const message =
  `aislop: ${findings.length} finding(s) on lines you just changed:\n${lines.join("\n")}\n` +
  `Fix them before moving on, or say why a finding is wrong.\n`;
if (CONTEXT_FIELD[tool]) {
  process.stdout.write(JSON.stringify({ [CONTEXT_FIELD[tool]]: message }));
  process.exit(0);
}
process.stderr.write(message);
process.exit(2);
