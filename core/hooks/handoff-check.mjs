#!/usr/bin/env node
// stop hook: if the working tree has changes and this branch's handoff file exists but was not
// touched in this session's window of edits, print a reminder. The file is handoffs/<branch>.md on a
// feature branch and the HANDOFF.md index on main/master, per the handoff rule. Exit 0 always - this nudges, it
// never blocks. Emits Claude Code's {"systemMessage": ...} shape on stdout, which other
// tools simply display as text.

import { execSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { readFileSync } from "node:fs";
import path from "node:path";

function sh(cmd, cwd) {
  try { return execSync(cmd, { cwd, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8" }).trim(); }
  catch { return ""; }
}

let payload = null;
try { const raw = readFileSync(0, "utf8"); payload = raw.trim() ? JSON.parse(raw) : null; } catch { /* ignore */ }
const cwd = (payload && (payload.cwd || payload.workspace || payload.project_dir)) || process.cwd();

const root = sh("git rev-parse --show-toplevel", cwd);
if (!root) process.exit(0);

const branch = sh("git symbolic-ref --short HEAD", root);
const file = !branch || ["main", "master", "HEAD"].includes(branch) ? "HANDOFF.md" : `handoffs/${branch.replace(/\//g, "-")}.md`;
const handoff = path.join(root, file);
if (!existsSync(handoff)) process.exit(0);

const status = sh("git status --porcelain", root);
if (!status) process.exit(0); // clean tree: nothing to hand off

const changed = status.split("\n").map((l) => l.slice(3).trim());
if (changed.some((f) => f === file)) process.exit(0); // already being updated

// Is HANDOFF.md older than the newest changed file? Then it is stale.
let newest = 0;
for (const f of changed) {
  try { newest = Math.max(newest, statSync(path.join(root, f)).mtimeMs); } catch { /* deleted file */ }
}
const handoffM = statSync(handoff).mtimeMs;
if (newest <= handoffM) process.exit(0);

const msg =
  `${file} is older than ${changed.length} changed file(s). ` +
  `If you are about to stop or switch tools, run /handoff (or update it) so the next session can continue.`;
process.stdout.write(JSON.stringify({ systemMessage: msg }) + "\n");
process.exit(0);
