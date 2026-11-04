#!/usr/bin/env node
// preToolUse guard for the tools whose own permission settings cannot deny files by glob: block file reads and
// edits of the paths denied in permissions.jsonc. Shell commands are out of its reach (pre-tool-guard sees those).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deny, editedFiles, readPayload, recordLiveCheck } from "./hook_payload.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));

// Next to this script in a project (ai regen copies it), one level up in the workspace.
function deniedPatterns() {
  const file = [path.join(here, "permissions.jsonc"), path.join(here, "..", "permissions.jsonc")].find(existsSync);
  if (!file) { process.stderr.write("secret-file-guard: permissions.jsonc not found, nothing is blocked\n"); return []; }
  // only the quoted "pattern": "deny" pairs are needed, so no JSONC parser: patterns such as **/*.pem hold comment-like text
  const section = readFileSync(file, "utf8").match(/"(read|edit)"\s*:\s*\{[^}]*\}/g) ?? [];
  return section.flatMap((s) => [...s.matchAll(/"([^"]+)"\s*:\s*"deny"/g)].map((m) => m[1]));
}

function globToRegex(glob) {
  const body = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\//g, "\u0000").replace(/\*/g, "[^/]*").replaceAll("\u0000", "(?:.*/)?");
  return new RegExp(`^${body}$`, process.platform === "win32" ? "i" : "");
}

const payload = readPayload();
const files = payload ? editedFiles(payload) : [];
if (!files.length) process.exit(0);
const cwd = payload.cwd || process.cwd();
const regexes = deniedPatterns().map((g) => [g, globToRegex(g)]);
for (const f of files) {
  const rel = path.relative(cwd, path.resolve(cwd, f)).split(path.sep).join("/");
  const hit = regexes.find(([, re]) => re.test(rel) || re.test(`x/${path.basename(f)}`));
  if (hit) {
    recordLiveCheck("secret", payload, "blocked");
    deny(`Blocked by workspace guard: ${f} matches the denied pattern ${hit[0]}.\nAsk the user to handle this file themselves.\n`);
  }
}
recordLiveCheck("secret", payload, "allowed");
process.exit(0);
