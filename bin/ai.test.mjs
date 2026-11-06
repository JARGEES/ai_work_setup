// Tests for the `ai` commands on PATH. Run: node bin/ai.test.mjs
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const bin = path.dirname(fileURLToPath(import.meta.url));
const win = process.platform === "win32";
// from a folder that is not the workspace, as the user runs it
const runs = [["ai.cmd", win], ["ai", !win]].filter(([, here]) => here).map(([name]) => name);
if (win) runs.push("ai"); // Git Bash on Windows finds the extensionless script
let fail = 0;
for (const name of runs) {
  const viaBash = win && name === "ai";
  const r = viaBash
    ? spawnSync("bash", [path.join(bin, name).replace(/\\/g, "/"), "help", "setup"], { cwd: path.parse(bin).root, encoding: "utf8" })
    : spawnSync(win ? `"${path.join(bin, name)}"` : path.join(bin, name), ["help", "setup"], { cwd: path.parse(bin).root, encoding: "utf8", shell: win });
  const ok = r.status === 0 && r.stdout.includes("Prepare this machine");
  if (!ok) fail++;
  console.log(`${ok ? "ok  " : "FAIL"} ${viaBash ? "bash " : ""}${name} help setup${ok ? "" : `  - exit ${r.status}: ${(r.stderr || r.stdout || r.error?.message || "").slice(0, 200)}`}`);
}
console.log(fail ? `${fail} failure(s)` : "all passed");
process.exit(fail ? 1 : 0);
