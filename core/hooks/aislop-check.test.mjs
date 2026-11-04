// Tests for aislop-check.mjs. Run: node core/hooks/aislop-check.test.mjs
// Needs aislop on PATH, or AISLOP_BIN pointing at it. Builds a throwaway git repo per run.
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const hook = path.join(path.dirname(fileURLToPath(import.meta.url)), "aislop-check.mjs");
const repo = mkdtempSync(path.join(os.tmpdir(), "aislop-check-"));
const git = (...a) => spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...a], { cwd: repo, encoding: "utf8" });
const write = (rel, text) => { mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true }); writeFileSync(path.join(repo, rel), text); };

// An empty catch is an error-severity aislop finding; the rest of the file is clean.
const slop = "export function parse(s) {\n  try {\n    return JSON.parse(s);\n  } catch {\n  }\n}\n";
const clean = "export function add(a, b) {\n  return a + b;\n}\n";

git("init", "-q");
write("package.json", '{ "name": "t", "version": "1.0.0", "type": "module" }\n');
write("src/old.js", slop);
write("src/tidy.js", clean);
git("add", "-A"); git("commit", "-qm", "init");

const cases = [
  // [name, setup, payload, env, expectBlocked]
  ["no file in payload", () => {}, { tool_input: { command: "ls" } }, {}, false],
  ["aislop missing is a no-op", () => write("src/new.js", slop), { cwd: repo, tool_input: { file_path: "src/new.js" } }, { AISLOP_BIN: "aislop-does-not-exist" }, false],
  ["new sloppy file is reported", () => write("src/new.js", slop), { cwd: repo, tool_input: { file_path: path.join(repo, "src/new.js") } }, {}, true],
  ["new clean file passes", () => write("src/ok.js", clean), { cwd: repo, tool_input: { file_path: "src/ok.js" } }, {}, false],
  ["old slop on untouched lines is ignored", () => write("src/old.js", slop + "\n" + clean), { cwd: repo, tool_input: { file_path: "src/old.js" } }, {}, false],
  ["slop added to a tracked file is reported", () => write("src/tidy.js", clean + "\n" + slop), { cwd: repo, tool_input: { file_path: "src/tidy.js" } }, {}, true],
  ["multi-edit payload shape", () => write("src/new.js", slop), { cwd: repo, tool_input: { edits: [{ file_path: "src/new.js" }] } }, {}, true],
  // Codex edits with apply_patch: the paths are only in the patch text
  ["codex apply_patch payload shape", () => write("src/new.js", slop), { cwd: repo, tool_name: "apply_patch", tool_input: { command: "*** Begin Patch\n*** Add File: src/new.js\n+x\n*** End Patch\n" } }, {}, true],
  ["antigravity payload shape", () => write("src/new.js", slop), { cwd: repo, toolCall: { name: "write_to_file", args: { TargetFile: path.join(repo, "src/new.js") } } }, {}, true],
];
// Copilot and Cursor take post-edit feedback as JSON context on stdout, with exit 0
const contextCases = [
  // [name, --tool value, payload, expected stdout field]
  ["copilot: toolArgs JSON string, feedback as additionalContext", "copilot", { cwd: repo, toolName: "create", toolArgs: JSON.stringify({ path: path.join(repo, "src/new.js") }) }, "additionalContext"],
  ["cursor: feedback as additional_context", "cursor", { cwd: repo, tool_name: "Write", tool_input: { file_path: "src/new.js" } }, "additional_context"],
  ["gemini cli: feedback as hookSpecificOutput.additionalContext", "gemini-cli", { cwd: repo, tool_name: "write_file", tool_input: { file_path: "src/new.js" } }, "hookSpecificOutput"],
];

let fail = 0;
try {
  for (const [name, setup, payload, env, expectBlocked] of cases) {
    setup();
    const r = spawnSync("node", [hook], { input: JSON.stringify(payload), encoding: "utf8", env: { ...process.env, ...env } });
    const blocked = r.status === 2;
    const ok = blocked === expectBlocked;
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${blocked ? "REPORT" : "PASS  "}  ${name}${!ok && r.stderr ? "\n" + r.stderr : ""}`);
  }
  for (const [name, tool, payload, field] of contextCases) {
    write("src/new.js", slop);
    const r = spawnSync("node", [hook, "--tool", tool], { input: JSON.stringify(payload), encoding: "utf8" });
    let out = null;
    try { out = JSON.parse(r.stdout); } catch { out = null; }
    const text = field === "hookSpecificOutput" ? out?.[field]?.additionalContext : out?.[field];
    const ok = r.status === 0 && typeof text === "string" && text.startsWith("aislop:");
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `  - exit ${r.status}, stdout ${r.stdout.slice(0, 80)}`}`);
  }
} finally {
  rmSync(repo, { recursive: true, force: true });
}
console.log(fail ? `${fail} failure(s)` : "all passed");
process.exit(fail ? 1 : 0);
