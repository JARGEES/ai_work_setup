// Tests for secret-file-guard.mjs. Run: node core/hooks/secret-file-guard.test.mjs
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const guard = path.join(path.dirname(fileURLToPath(import.meta.url)), "secret-file-guard.mjs");
const cases = [
  // [name, extra args, payload, expected exit, expected stdout field or null]
  ["antigravity: reading .env answers with a JSON deny", ["--tool", "antigravity"], { toolCall: { name: "view_file", args: { AbsolutePath: path.resolve(".env") } } }, 0, "decision"],
  ["antigravity: editing a key file answers with a JSON deny", ["--tool", "antigravity"], { toolCall: { name: "write_to_file", args: { TargetFile: "deploy/server.key" } } }, 0, "decision"],
  ["antigravity: an ordinary file passes", ["--tool", "antigravity"], { toolCall: { name: "view_file", args: { AbsolutePath: path.resolve("src/app.js") } } }, 0, null],
  ["copilot: toolArgs as a JSON string, exit 2 + permissionDecision", ["--tool", "copilot"], { toolName: "view", toolArgs: JSON.stringify({ path: "conf/.env.local" }) }, 2, "permissionDecision"],
  ["gemini cli: file_path, exit 2", [], { tool_name: "read_file", tool_input: { file_path: "a/b/secrets.yaml" } }, 2, null],
  ["a file outside the working folder is still matched by name", [], { tool_input: { file_path: "../other/id_rsa" } }, 2, null],
  ["no file in the payload passes", [], { tool_input: { command: "ls" } }, 0, null],
  ["a name that only contains env passes", [], { tool_input: { file_path: "src/environment.ts" } }, 0, null],
];
let fail = 0;
for (const [name, args, payload, expectedStatus, field] of cases) {
  const r = spawnSync("node", [guard, ...args], { input: JSON.stringify(payload), encoding: "utf8" });
  let out = null;
  try { out = r.stdout.trim() ? JSON.parse(r.stdout) : null; } catch { out = null; }
  const ok = r.status === expectedStatus && (field ? out?.[field] === "deny" : !r.stdout.trim());
  if (!ok) fail++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `  - exit ${r.status}, stdout ${r.stdout.slice(0, 80)}, stderr ${r.stderr.slice(0, 120)}`}`);
}
console.log(fail ? `${fail} failure(s)` : "all passed");
process.exit(fail ? 1 : 0);
