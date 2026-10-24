// Tests for ai.mjs. Run: node engine/ai.test.mjs
// Runs the engine from a throwaway copy so local/ files can be planted without touching this checkout.
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const engine = path.dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(path.join(os.tmpdir(), "ai-engine-"));
cpSync(path.join(engine, "ai.mjs"), path.join(root, "engine", "ai.mjs"));
cpSync(path.join(engine, "config.json"), path.join(root, "engine", "config.json"));
mkdirSync(path.join(root, "local"));

const machine = '{\n  // harnesses to sync on this machine\n  "name": "test-pc",\n  "harnesses": []\n}\n';
const cases = [
  // [name, machine.jsonc contents, expected substring in verify output]
  ["plain machine.jsonc is read", machine, "harnesses=(all)"],
  // Windows PowerShell 5.1's Set-Content -Encoding utf8 (used by bootstrap/install.ps1) writes a BOM
  ["machine.jsonc with a UTF-8 BOM is read", "\uFEFF" + machine, "harnesses=(all)"],
];

let fail = 0;
try {
  for (const [name, contents, expected] of cases) {
    writeFileSync(path.join(root, "local", "machine.jsonc"), contents);
    const r = spawnSync("node", [path.join(root, "engine", "ai.mjs"), "verify"], { encoding: "utf8" });
    const out = r.stdout + r.stderr;
    const ok = out.includes(expected);
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : "\n" + out.trim().split("\n").slice(-3).join("\n")}`);
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log(fail ? `${fail} failure(s)` : "all passed");
process.exit(fail ? 1 : 0);
