#!/usr/bin/env node
// ai - workspace engine.
//   ai sync                       core (+ local overlay) -> each installed harness's user-scope files
//   ai init [dir] --profile <p>   attach the workspace to a project and generate its tool files
//   ai regen [dir] [--check] [--refresh-profile]
//   ai validate                   lint the canonical tree
//   ai verify                     does every harness on this machine see the workspace?
//   ai connect [dir]              everything above that applies, from a project terminal, then how to resume
//
// Requires: Node >= 22 and `rulesync` on PATH (npm i -g rulesync). No other dependencies.

import { spawn, spawnSync } from "node:child_process";
import {
  cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------------------------------------
// paths & constants
// ---------------------------------------------------------------------------------------------
const AI_HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const P = {
  core: path.join(AI_HOME, "core"),
  library: path.join(AI_HOME, "library"),
  profiles: path.join(AI_HOME, "profiles"),
  templates: path.join(AI_HOME, "templates"),
  local: path.join(AI_HOME, "local"),
  build: path.join(AI_HOME, ".build"),
  config: path.join(AI_HOME, "engine", "config.json"),
};
const HOME = os.homedir();
const CONFIG = readJson(P.config);

// friendly name -> rulesync target ids
const HARNESS = {
  claude: ["claudecode"],
  codex: ["codexcli"],
  gemini: ["antigravity-cli", "antigravity-ide"],
  copilot: ["copilot", "copilotcli"],
  cursor: ["cursor"],
};
const ALL_PROJECT_TARGETS = [...new Set([...Object.values(HARNESS).flat(), "agentsmd"])];
const ALL_GLOBAL_TARGETS = Object.values(HARNESS).flat();

const c = {
  dim: (s) => `\x1b[2m${s}\x1b[0m`, green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`, red: (s) => `\x1b[31m${s}\x1b[0m`, bold: (s) => `\x1b[1m${s}\x1b[0m`,
};
const log = (...a) => console.log(...a);
const die = (msg) => { console.error(c.red("error: ") + msg); process.exit(1); };

// ---------------------------------------------------------------------------------------------
// small utils
// ---------------------------------------------------------------------------------------------
function stripJsonc(text) {
  text = text.replace(/^\uFEFF/, ""); // Windows PowerShell 5.1 and Notepad write a UTF-8 BOM
  let out = "", i = 0, inStr = false, q = "";
  while (i < text.length) {
    const ch = text[i], nx = text[i + 1];
    if (inStr) { out += ch; if (ch === "\\") { out += nx ?? ""; i += 2; continue; } if (ch === q) inStr = false; i++; continue; }
    if (ch === '"' || ch === "'") { inStr = true; q = ch; out += ch; i++; continue; }
    if (ch === "/" && nx === "/") { while (i < text.length && text[i] !== "\n") i++; continue; }
    if (ch === "/" && nx === "*") { i += 2; while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++; i += 2; continue; }
    out += ch; i++;
  }
  return out.replace(/,(\s*[}\]])/g, "$1"); // trailing commas
}
function readJson(file) { return JSON.parse(stripJsonc(readFileSync(file, "utf8"))); }
function readJsonIf(file, fallback = null) { return existsSync(file) ? readJson(file) : fallback; }
function writeJson(file, obj) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(obj, null, 2) + "\n"); }
function fwd(p) { return p.replace(/\\/g, "/"); }
function sha(text) { return createHash("sha256").update(text).digest("hex").slice(0, 12); }
function walk(dir, filter = () => true, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, filter, acc); else if (filter(p)) acc.push(p);
  }
  return acc;
}
function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { fm: null, body: text };
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  return { fm, body: m[2] };
}
function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: opts.capture ? "pipe" : "inherit", encoding: "utf8", shell: process.platform === "win32", ...opts });
  if (r.error) die(`${cmd} failed to start: ${r.error.message}`);
  return r;
}
function ensureRulesync() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 22) die(`Node ${process.versions.node} detected; rulesync needs Node >= 22. Use the ai.ps1 / ai.sh wrapper (it activates fnm) or install Node 22.`);
  const r = spawnSync("rulesync", ["--version"], { encoding: "utf8", shell: process.platform === "win32" });
  if (r.status !== 0) die(`rulesync not found. Install with: npm i -g rulesync@${CONFIG.rulesync}`);
  // every rulesync major changes what some tool receives, so all machines run the version engine/config.json pins
  const ver = r.stdout.trim();
  if (ver !== CONFIG.rulesync) die(`rulesync ${ver} is installed; this workspace is tested with ${CONFIG.rulesync}. Install it with: npm i -g rulesync@${CONFIG.rulesync}`);
  return ver;
}
function parseArgs(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const nx = argv[i + 1];
      if (nx !== undefined && !nx.startsWith("--")) { out.flags[k] = nx; i++; } else out.flags[k] = true;
    } else out._.push(a);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// staging: copy core with placeholders resolved. rulesync reads the staged tree, never core/ itself.
// ---------------------------------------------------------------------------------------------
function stageCore(scope, hooksDir) {
  const dst = path.join(P.build, scope, "core");
  rmSync(dst, { recursive: true, force: true });
  mkdirSync(dst, { recursive: true });
  cpSync(P.core, dst, { recursive: true, filter: (src) => !/[\\/]overrides([\\/]|$)/.test(src) });
  const hooks = path.join(dst, "hooks.jsonc");
  if (existsSync(hooks)) writeFileSync(hooks, readFileSync(hooks, "utf8").replaceAll("{{HOOKS_DIR}}", fwd(hooksDir)));
  // Codex reads commands nowhere (codex-cli 0.166.0 dropped ~/.codex/prompts). Copilot reads them only per project,
  // and its CLI not at all; both read global skills.
  stageCommandsAsSkills(dst, scope === "global" ? ["codexcli", "copilot", "copilotcli"] : ["codexcli"]);
  return dst;
}

// Each command becomes a skill, for the tools that cannot read commands, that runs only when the user calls it
// ($plan), like a command. A command named like an existing skill (handoff, council) is skipped: that skill covers it.
function stageCommandsAsSkills(dst, targets) {
  const commands = path.join(dst, "commands");
  if (!existsSync(commands)) return;
  for (const f of readdirSync(commands).filter((x) => x.endsWith(".md"))) {
    const name = f.slice(0, -3);
    const skillDir = path.join(dst, "skills", name);
    if (existsSync(skillDir)) continue;
    const m = readFileSync(path.join(commands, f), "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!m) die(`core/commands/${f}: missing frontmatter`);
    const description = m[1].split(/\r?\n/).find((l) => l.startsWith("description:")) ?? `description: "${name}"`;
    const body = m[2].replaceAll("$ARGUMENTS", "(the request the user gave with this skill)");
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(path.join(skillDir, "SKILL.md"), `---\nname: ${name}\n${description}\ntargets: ${JSON.stringify(targets)}\ndisable-model-invocation: true\n---\n${body}`);
  }
}

function machineTargets() {
  const m = readJsonIf(path.join(P.local, "machine.jsonc"));
  if (!m || !Array.isArray(m.harnesses) || m.harnesses.length === 0) return ALL_GLOBAL_TARGETS;
  const t = [];
  for (const h of m.harnesses) {
    if (!HARNESS[h]) die(`local/machine.jsonc: unknown harness "${h}". Known: ${Object.keys(HARNESS).join(", ")}`);
    t.push(...HARNESS[h]);
  }
  return t;
}

// ---------------------------------------------------------------------------------------------
// project layout: everything human-edited lives under <project>/ai/ so product code stays separate.
// Generated tool files must stay where each harness reads them (repo-root dot-folders).
// ---------------------------------------------------------------------------------------------
const PROJECT_AI_DIR = "ai";
function projectSrc(projectDir) {
  const modern = path.join(projectDir, PROJECT_AI_DIR, "rulesync");
  const legacy = path.join(projectDir, ".rulesync");
  if (existsSync(modern)) return modern;
  if (existsSync(legacy)) return legacy;             // repos attached before the ai/ layout
  return modern;
}
const srcRel = (projectDir) => fwd(path.relative(projectDir, projectSrc(projectDir)));
const localOverlay = (projectDir) => projectSrc(projectDir) + ".local";

// ---------------------------------------------------------------------------------------------
// sync (global)
// ---------------------------------------------------------------------------------------------
function cmdSync(args) {
  const ver = ensureRulesync();
  const targets = args.flags.targets ? String(args.flags.targets).split(",") : machineTargets();
  const staged = stageCore("global", path.join(P.core, "hooks"));
  const roots = [staged];
  const overlay = path.join(P.local, "overlay");
  if (existsSync(overlay)) roots.push(overlay);

  log(c.bold("ai sync") + c.dim(`  rulesync ${ver}  ->  ${HOME}`));
  log(c.dim(`  targets : ${targets.join(", ")}`));
  log(c.dim(`  sources : ${roots.map(fwd).join("  +  ")}`));
  const cwd = path.join(P.build, "global");
  const r = run("rulesync", ["generate", "--global", "--input-roots", ...roots, "--targets", targets.join(","), "--features", CONFIG.features.join(","), ...(args.flags["dry-run"] ? ["--dry-run"] : [])], { cwd });
  if (r.status !== 0) die("rulesync generate failed");
  log(c.green("sync complete."), c.dim("Run `ai verify` to confirm each harness sees it."));
}

// ---------------------------------------------------------------------------------------------
// profiles
// ---------------------------------------------------------------------------------------------
function loadProfile(name, seen = new Set()) {
  if (seen.has(name)) die(`profile cycle at "${name}"`);
  seen.add(name);
  const file = path.join(P.profiles, `${name}.jsonc`);
  if (!existsSync(file)) die(`profile not found: ${name} (looked for ${fwd(file)})`);
  const p = readJson(file);
  const base = p.extends ? loadProfile(p.extends, seen) : { rules: [], skills: [], subagents: [], commands: [], mcp: [] };
  const merge = (k) => [...new Set([...(base[k] ?? []), ...(p[k] ?? [])])];
  return { name, description: p.description ?? "", rules: merge("rules"), skills: merge("skills"), subagents: merge("subagents"), commands: merge("commands"), mcp: merge("mcp") };
}

function libraryPath(kind, item) {
  switch (kind) {
    case "rules": return path.join(P.library, "rules", `${item}.md`);
    case "skills": return path.join(P.library, "skills", item);
    case "subagents": return path.join(P.library, "subagents", `${item}.md`);
    case "commands": return path.join(P.library, "commands", `${item}.md`);
    case "mcp": return path.join(P.library, "mcp", `${item}.jsonc`);
  }
}

// copy profile items into <project>/.rulesync ; returns manifest
function applyProfile(projectDir, profile, { overwrite }) {
  const rs = projectSrc(projectDir);
  const manifest = { profile: profile.name, appliedAt: new Date().toISOString(), items: {} };
  const missing = [];
  const copyFile = (kind, item, destRel) => {
    const src = libraryPath(kind, item);
    if (!existsSync(src)) { missing.push(`${kind}/${item}`); return; }
    const dst = path.join(rs, destRel);
    if (existsSync(dst) && !overwrite) { manifest.items[destRel] = { from: `${kind}/${item}`, hash: sha(readFileSync(dst, "utf8")), kept: true }; return; }
    mkdirSync(path.dirname(dst), { recursive: true });
    cpSync(src, dst, { recursive: true });
    const text = statSync(dst).isDirectory() ? walk(dst).map((f) => readFileSync(f, "utf8")).join("\n") : readFileSync(dst, "utf8");
    manifest.items[destRel] = { from: `${kind}/${item}`, hash: sha(text) };
  };
  for (const r of profile.rules) copyFile("rules", r, path.join("rules", `${r.replace(/\//g, "-")}.md`));
  for (const s of profile.skills) copyFile("skills", s, path.join("skills", s));
  for (const a of profile.subagents) copyFile("subagents", a, path.join("subagents", `${a}.md`));
  for (const cmd of profile.commands) copyFile("commands", cmd, path.join("commands", `${cmd}.md`));

  // MCP: merge servers from library files into project mcp.jsonc
  if (profile.mcp.length) {
    const mcpFile = path.join(rs, "mcp.jsonc");
    const current = readJsonIf(mcpFile, { mcpServers: {} });
    current.mcpServers ??= {};
    for (const m of profile.mcp) {
      const src = libraryPath("mcp", m);
      if (!existsSync(src)) { missing.push(`mcp/${m}`); continue; }
      const servers = readJson(src).mcpServers ?? {};
      for (const [k, v] of Object.entries(servers)) if (overwrite || !current.mcpServers[k]) current.mcpServers[k] = v;
      manifest.items[`mcp/${m}`] = { from: `mcp/${m}`, hash: sha(readFileSync(src, "utf8")) };
    }
    writeJson(mcpFile, current);
  }
  if (missing.length) die(`profile "${profile.name}" references items missing from library/: ${missing.join(", ")}`);
  writeJson(path.join(rs, ".profile.json"), manifest);
  return manifest;
}

// ---------------------------------------------------------------------------------------------
// init (project)
// ---------------------------------------------------------------------------------------------
function cmdInit(args) {
  ensureRulesync();
  const projectDir = path.resolve(args._[1] ?? process.cwd());
  const profileName = args.flags.profile ?? "base";
  const force = Boolean(args.flags.force);
  if (!existsSync(projectDir)) die(`directory not found: ${projectDir}`);
  const isGit = spawnSync("git", ["-C", projectDir, "rev-parse", "--is-inside-work-tree"], { encoding: "utf8" }).status === 0;
  if (!isGit) log(c.yellow("warning:"), "not a git repository. Handoffs rely on git; run `git init` when you can.");

  const profile = loadProfile(profileName);
  log(c.bold("ai init") + c.dim(`  ${fwd(projectDir)}  profile=${profile.name}`));

  // 1. templates (never clobber existing files unless --force)
  const tpl = path.join(P.templates, "project");
  const name = path.basename(projectDir);
  for (const src of walk(tpl)) {
    const rel = path.relative(tpl, src);
    if (rel === "gitignore.append") continue;
    const dst = path.join(projectDir, rel);
    if (existsSync(dst) && !force) { log(c.dim(`  keep    ${fwd(rel)}`)); continue; }
    mkdirSync(path.dirname(dst), { recursive: true });
    writeFileSync(dst, readFileSync(src, "utf8").replaceAll("{{PROJECT_NAME}}", name));
    log(`  ${c.green("create")}  ${fwd(rel)}`);
  }
  // 2. import existing tool files into .rulesync/rules if the project already had them
  const legacy = ["CLAUDE.md", ".cursorrules", "GEMINI.md", ".github/copilot-instructions.md"].filter((f) => existsSync(path.join(projectDir, f)));
  const alreadyManaged = existsSync(path.join(projectSrc(projectDir), ".profile.json"));
  if (legacy.length && !alreadyManaged) {
    log(c.yellow("  found existing instruction files:"), legacy.join(", "));
    log(c.dim(`  importing them into ${srcRel(projectDir)}/rules/ so nothing is lost (review and merge into project.md afterwards)`));
    const tmap = { "CLAUDE.md": "claudecode", ".cursorrules": "cursor", "GEMINI.md": "antigravity-cli", ".github/copilot-instructions.md": "copilot" };
    const rulesDir = path.join(projectSrc(projectDir), "rules");
    const importDir = path.join(projectDir, ".rulesync", "rules"); // rulesync import always writes here
    for (const f of legacy) {
      const before = new Set(walk(rulesDir).map((p) => path.basename(p)));
      run("rulesync", ["import", "--targets", tmap[f], "--features", "rules"], { cwd: projectDir });
      if (importDir !== rulesDir && existsSync(importDir)) {           // relocate into ai/rulesync/rules
        mkdirSync(rulesDir, { recursive: true });
        for (const p of walk(importDir)) cpSync(p, path.join(rulesDir, path.basename(p)));
        rmSync(path.join(projectDir, ".rulesync"), { recursive: true, force: true });
      }
      // rename what import created to imported-<tool>[-n].md and demote to non-root so project.md stays the root
      const tool = tmap[f].replace(/-cli$/, "").replace("claudecode", "claude").replace("antigravity", "gemini");
      let n = 0;
      for (const p of walk(rulesDir)) {
        const base = path.basename(p);
        if (before.has(base) || base === "project.md") continue;
        let t = readFileSync(p, "utf8").replace(/^root:\s*true/m, "root: false");
        t = t.replace(/^description:.*$/m, `description: "Imported from ${f} by ai init - review and merge into project.md"`);
        const dst = path.join(rulesDir, `imported-${tool}${n ? "-" + n : ""}.md`); n++;
        writeFileSync(dst, t); if (dst !== p) rmSync(p);
        log(`  ${c.green("import")}  ${f} -> ${srcRel(projectDir)}/rules/${path.basename(dst)}`);
      }
    }
  }
  // 3. profile items
  const manifest = applyProfile(projectDir, profile, { overwrite: force });
  log(`  ${c.green("profile")} ${profile.name}: ${Object.keys(manifest.items).length} items -> ${srcRel(projectDir)}/`);
  // 4. hook scripts
  const hooksDst = path.join(projectSrc(projectDir), "hooks");
  mkdirSync(hooksDst, { recursive: true });
  for (const f of walk(path.join(P.core, "hooks"))) cpSync(f, path.join(hooksDst, path.basename(f)));
  // 5. gitignore
  const gi = path.join(projectDir, ".gitignore");
  const add = readFileSync(path.join(tpl, "gitignore.append"), "utf8");
  const cur = existsSync(gi) ? readFileSync(gi, "utf8") : "";
  if (!cur.includes("rulesync.local/")) { writeFileSync(gi, cur + (cur.endsWith("\n") || !cur ? "" : "\n") + add); log(`  ${c.green("update")}  .gitignore`); }
  // 6. generate
  regen(projectDir, {});
  log("");
  log(c.bold("next:"));
  log(`  1. Fill in ${srcRel(projectDir)}/rules/project.md (what the project is, run/test/lint commands), then \`ai regen\`.`);
  const envVars = collectEnvRefs(projectDir);
  if (envVars.length) log(`  2. MCP servers need these environment variables: ${envVars.join(", ")}  (local/secrets.env or the project's .env.local)`);
  log(`  ${envVars.length ? 3 : 2}. git add -A && git commit -m "chore: attach ai workspace (${profile.name})"`);
}

function collectEnvRefs(projectDir) {
  const files = [path.join(P.core, "mcp.jsonc"), path.join(projectSrc(projectDir), "mcp.jsonc")].filter(existsSync);
  const vars = new Set();
  for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/\$\{([A-Z0-9_]+)\}/g)) vars.add(m[1]);
  return [...vars];
}

// ---------------------------------------------------------------------------------------------
// regen (project)
// ---------------------------------------------------------------------------------------------
function regen(projectDir, { check = false, outputRoot = null } = {}) {
  const staged = stageCore("project", `${srcRel(projectDir)}/hooks`);
  const roots = [staged, projectSrc(projectDir)];
  const local = localOverlay(projectDir);
  if (existsSync(local)) roots.push(local);
  const args = ["generate", "--input-roots", ...roots, "--targets", ALL_PROJECT_TARGETS.join(","), "--features", CONFIG.features.join(",")];
  if (outputRoot) args.push("--output-roots", outputRoot);
  const r = run("rulesync", args, { cwd: projectDir, capture: check });
  if (r.status !== 0) { if (check && r.stdout) process.stdout.write(r.stdout); if (r.stderr) process.stderr.write(r.stderr); die("rulesync generate failed"); }
  return r;
}

function cmdRegen(args) {
  ensureRulesync();
  const projectDir = path.resolve(args._[1] ?? process.cwd());
  if (!existsSync(projectSrc(projectDir))) die(`no ${PROJECT_AI_DIR}/rulesync/ in ${projectDir}. Run: ai init --profile <name>`);
  if (args.flags["refresh-profile"]) {
    const manifest = readJsonIf(path.join(projectSrc(projectDir), ".profile.json"));
    if (!manifest) die("no .profile.json in the project source dir - project was not initialised with a profile");
    // detect local divergence before overwriting
    const rs = projectSrc(projectDir);
    const diverged = [];
    for (const [rel, info] of Object.entries(manifest.items)) {
      if (rel.startsWith("mcp/")) continue;
      const p = path.join(rs, rel);
      if (!existsSync(p)) continue;
      const text = statSync(p).isDirectory() ? walk(p).map((f) => readFileSync(f, "utf8")).join("\n") : readFileSync(p, "utf8");
      if (sha(text) !== info.hash) diverged.push(rel);
    }
    if (diverged.length && !args.flags.force) die(`locally edited profile items would be overwritten: ${diverged.join(", ")}\nRe-run with --force to overwrite, or move your edits into a project-specific file first.`);
    applyProfile(projectDir, loadProfile(manifest.profile), { overwrite: true });
    log(c.green("profile refreshed:"), manifest.profile);
  }
  if (args.flags.check) {
    const tmp = path.join(P.build, "check", sha(projectDir));
    rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
    regen(projectDir, { check: true, outputRoot: tmp });
    const stale = [];
    for (const f of walk(tmp)) {
      const rel = path.relative(tmp, f);
      const live = path.join(projectDir, rel);
      // compare with normalised line endings: git autocrlf checkouts rewrite LF -> CRLF on Windows
      const norm = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
      if (!existsSync(live) || norm(live) !== norm(f)) stale.push(fwd(rel));
    }
    if (stale.length) { log(c.red(`stale generated files (${stale.length}):`)); for (const s of stale) log("  " + s); log(c.dim("run `ai regen` and commit.")); process.exit(1); }
    log(c.green("generated files are up to date."));
    return;
  }
  log(c.bold("ai regen") + c.dim(`  ${fwd(projectDir)}`));
  regen(projectDir, {});
  log(c.green("regen complete."), c.dim("Review `git status` and commit the generated files."));
}

// ---------------------------------------------------------------------------------------------
// validate
// ---------------------------------------------------------------------------------------------
function cmdValidate() {
  const problems = [], warnings = [];
  const TOOL_NAMES = /\b(Claude|Anthropic|Codex|OpenAI|ChatGPT|Gemini|Antigravity|Copilot|Cursor|Windsurf)\b/;
  const SECRETS = [/\b(sk|rk)-[A-Za-z0-9_-]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bAKIA[0-9A-Z]{16}\b/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bxox[baprs]-[A-Za-z0-9-]{10,}/];
  const ABS_PATH = /(^|[\s"'`(])([A-Za-z]:\\|\/Users\/|\/home\/[a-z])/;
  const skillNames = new Map();

  for (const treeName of ["core", "library"]) {
    const tree = path.join(AI_HOME, treeName);
    for (const f of walk(tree, (p) => p.endsWith(".md"))) {
      const rel = fwd(path.relative(AI_HOME, f));
      const text = readFileSync(f, "utf8");
      const { fm, body } = parseFrontmatter(text);
      const kind = rel.split("/")[1];
      if (!["rules", "skills", "subagents", "commands"].includes(kind)) continue;
      // A skill folder may carry supporting docs (references/*.md); only SKILL.md is a primitive.
      if (kind === "skills" && path.basename(f) !== "SKILL.md") {
        if (!existsSync(path.join(tree, "skills", rel.split("/")[2], "SKILL.md"))) problems.push(`${rel}: skill folder has no SKILL.md`);
        continue;
      }
      if (!fm) { problems.push(`${rel}: missing frontmatter`); continue; }
      if (!fm.description) problems.push(`${rel}: frontmatter needs description`);
      if (kind === "rules" && !/^(true|false)$/.test(fm.root ?? "")) problems.push(`${rel}: rules need root: true|false`);
      if (kind === "rules" && treeName === "library" && fm.root === "true") warnings.push(`${rel}: library rule is root: true (it will be always-on in every project that selects it)`);
      if (kind === "skills") {
        const folder = path.basename(path.dirname(f));
        if (fm.name !== folder) problems.push(`${rel}: skill name "${fm.name}" must equal folder "${folder}"`);
        if (skillNames.has(folder)) problems.push(`${rel}: duplicate skill name "${folder}" (also ${skillNames.get(folder)})`); else skillNames.set(folder, rel);
      }
      if (kind === "subagents" && !fm.name) problems.push(`${rel}: subagents need name`);
      if (!rel.includes("/overrides/") && TOOL_NAMES.test(body)) problems.push(`${rel}: tool/vendor name in body (${body.match(TOOL_NAMES)[0]}) - keep bodies tool-neutral or move to core/overrides/`);
      for (const re of SECRETS) if (re.test(text)) problems.push(`${rel}: looks like a secret`);
      if (ABS_PATH.test(body)) warnings.push(`${rel}: absolute path in body`);
      const lines = body.split("\n").length;
      if (kind === "rules" && lines > 80) warnings.push(`${rel}: ${lines} lines (rules should stay short; always-on text costs context)`);
    }
    for (const f of walk(tree, (p) => /\.jsonc?$/.test(p))) {
      const rel = fwd(path.relative(AI_HOME, f));
      try { readJson(f); } catch (e) { problems.push(`${rel}: invalid JSON(C): ${e.message}`); }
      const text = readFileSync(f, "utf8");
      for (const re of SECRETS) if (re.test(text)) problems.push(`${rel}: looks like a secret`);
      if (/"(env|headers)"\s*:\s*\{[^}]*"[A-Z_]+"\s*:\s*"(?!\$\{)[^"]{8,}"/.test(text)) warnings.push(`${rel}: MCP env/header value is a literal, expected \${VAR}`);
    }
  }
  // profiles reference existing items
  for (const f of walk(P.profiles, (p) => p.endsWith(".jsonc"))) {
    const name = path.basename(f, ".jsonc");
    let prof; try { prof = loadProfile(name); } catch (e) { problems.push(`profiles/${name}.jsonc: ${e.message}`); continue; }
    for (const kind of ["rules", "skills", "subagents", "commands", "mcp"]) for (const item of prof[kind]) if (!existsSync(libraryPath(kind, item))) problems.push(`profiles/${name}.jsonc: ${kind}/${item} not in library/`);
  }
  // local/ must be gitignored
  const gi = existsSync(path.join(AI_HOME, ".gitignore")) ? readFileSync(path.join(AI_HOME, ".gitignore"), "utf8") : "";
  if (!/^local\/(\*)?$/m.test(gi)) problems.push(".gitignore: must contain `local/*` (with `!local/README.md`)");

  for (const w of warnings) log(c.yellow("warn "), w);
  for (const p of problems) log(c.red("fail "), p);
  log(problems.length ? c.red(`validate: ${problems.length} problem(s), ${warnings.length} warning(s)`) : c.green(`validate: ok (${warnings.length} warning(s))`));
  if (problems.length) process.exit(1);
}

// ---------------------------------------------------------------------------------------------
// verify (this machine)
// ---------------------------------------------------------------------------------------------
// Codex's default (unelevated) Windows sandbox cannot enforce deny-read filesystem rules, and Codex
// refuses to start rather than run with weaker enforcement. Only the elevated sandbox enforces them.
function codexWindowsSandboxProblem(configToml) {
  let section = "", denyRead = false, elevated = false;
  for (const raw of configToml.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("[")) { section = line; continue; }
    if (section.startsWith("[permissions.") && section.includes(".filesystem") && /=\s*"(deny|none)"$/.test(line)) denyRead = true;
    if ((section === "[windows]" && /^sandbox\s*=\s*"elevated"$/.test(line)) || (section === "" && /^windows\.sandbox\s*=\s*"elevated"$/.test(line))) elevated = true;
  }
  return denyRead && !elevated
    ? 'the default Windows sandbox cannot enforce the read blocks in ~/.codex/config.toml, so Codex refuses to start. Add [windows] sandbox = "elevated" and approve its one-time admin setup.'
    : null;
}

// Which harness owns a generated home path, and which harness a rulesync warning is about.
const HARNESS_DIRS = { claude: [".claude", ".claude.json"], codex: [".codex", ".agents"], gemini: [".gemini"], copilot: [".copilot"], cursor: [".cursor"] };
const HARNESS_LABELS = { claude: "Claude Code", codex: "Codex CLI", gemini: "Antigravity CLI", copilot: "Copilot", cursor: "Cursor" };
// `gemini` is the Gemini CLI, which rulesync no longer targets (Antigravity CLI replaced it), so it does not count
const HARNESS_BINS = { claude: ["claude"], codex: ["codex"], gemini: ["agy"], copilot: ["copilot"], cursor: ["cursor"] };
const harnessOfPath = (rel) => Object.keys(HARNESS_DIRS).find((h) => HARNESS_DIRS[h].includes(rel.split("/")[0])) ?? null;
function harnessOfWarning(line) {
  for (const [h, ids] of Object.entries(HARNESS)) if (ids.some((id) => line.includes(`'${id}'`) || new RegExp(`\\bfor ${id}\\b`).test(line))) return h;
  return Object.keys(HARNESS_LABELS).find((h) => line.includes(HARNESS_LABELS[h])) ?? null;
}

// rulesync --global ignores --output-roots, so each feature is generated into its own throwaway home.
function generateHome(home, roots, targets, feature) {
  return new Promise((resolve) => {
    const child = spawn("rulesync", ["generate", "--global", "--input-roots", ...roots, "--targets", targets.join(","), "--features", feature],
      { cwd: path.join(P.build, "global"), env: { ...process.env, HOME: home, USERPROFILE: home }, shell: process.platform === "win32" });
    let out = "";
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { out += d; });
    child.on("close", (status) => resolve({ status, out }));
  });
}

// Every file `ai sync` would write, per harness and feature, compared with this home; plus every part rulesync
// says it skipped. Two passes: the first finds the files, the second regenerates on top of copies of the live
// ones, so files rulesync merges into (settings.json, config.toml) compare exactly.
async function parityReport(targets) {
  const roots = [stageCore("global", path.join(P.core, "hooks"))];
  const overlay = path.join(P.local, "overlay");
  if (existsSync(overlay)) roots.push(overlay);
  const base = path.join(P.build, "verify");
  rmSync(base, { recursive: true, force: true });
  const homeOf = (pass, feature) => path.join(base, pass, feature);
  const first = await Promise.all(CONFIG.features.map((f) => { mkdirSync(homeOf("first", f), { recursive: true }); return generateHome(homeOf("first", f), roots, targets, f); }));
  for (const [i, f] of CONFIG.features.entries()) {
    if (first[i].status !== 0) die(`rulesync generate failed for ${f}:\n${first[i].out}`);
    for (const file of walk(homeOf("first", f))) {
      const rel = path.relative(homeOf("first", f), file);
      const live = path.join(HOME, rel);
      if (existsSync(live)) { mkdirSync(path.dirname(path.join(homeOf("second", f), rel)), { recursive: true }); cpSync(live, path.join(homeOf("second", f), rel)); }
    }
    mkdirSync(homeOf("second", f), { recursive: true });
  }
  const second = await Promise.all(CONFIG.features.map((f) => generateHome(homeOf("second", f), roots, targets, f)));
  const norm = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
  const cells = {}, stale = [], gaps = [];
  const cellOf = (h, f) => (cells[`${h}/${f}`] ??= { files: 0, stale: 0, gaps: 0 });
  for (const [i, f] of CONFIG.features.entries()) {
    if (second[i].status !== 0) die(`rulesync generate failed for ${f}:\n${second[i].out}`);
    for (const file of walk(homeOf("first", f))) {
      const rel = fwd(path.relative(homeOf("first", f), file));
      const h = harnessOfPath(rel);
      const cell = cellOf(h, f);
      cell.files++;
      const live = path.join(HOME, rel);
      if (!existsSync(live) || norm(live) !== norm(path.join(homeOf("second", f), rel))) { cell.stale++; stale.push({ h, f, rel }); }
    }
    // a skip names one glob or command per line; strip that so repeats collapse into one gap with a count
    const seen = new Map();
    for (const line of first[i].out.split(/\r?\n/).filter((l) => /skip|not support|only in project scope|not enforced/i.test(l))) {
      const text = line.trim().replace(/\{[^}]*\}|"[^"]*"/g, "…");
      const h = harnessOfWarning(line);
      const key = `${h}|${text}`;
      if (!seen.has(key)) { seen.set(key, { h, f, text, count: 0 }); gaps.push(seen.get(key)); cellOf(h, f).gaps++; }
      seen.get(key).count++;
    }
  }
  return { cells, stale, gaps };
}

const onPath = (bin) => spawnSync(bin, ["--version"], { encoding: "utf8", shell: process.platform === "win32" }).status === 0;
const machineHarnesses = () => { const targets = machineTargets(); return Object.keys(HARNESS).filter((h) => HARNESS[h].some((t) => targets.includes(t))); };

// Returns false when a file is stale or a tool would fail to start.
async function cmdVerify() {
  ensureRulesync();
  const targets = machineTargets();
  const harnesses = machineHarnesses();
  const { cells, stale, gaps } = await parityReport(targets);
  const cell = (h, f) => {
    const x = cells[`${h}/${f}`];
    if (!x?.files) return c.dim(" none ");
    if (x.stale) return c.red(" stale");
    return x.gaps ? c.yellow(" part ") : c.green("  ok  ");
  };
  log(c.bold("ai verify") + c.dim(`  node ${process.versions.node}  home ${fwd(HOME)}`));
  log(c.dim(`  harness   cli  ${CONFIG.features.map((f) => f.slice(0, 6).padStart(6)).join(" ")}`));
  for (const h of harnesses) log(`  ${h.padEnd(9)} ${HARNESS_BINS[h].some(onPath) ? c.green("yes") : c.red("no ")}  ${CONFIG.features.map((f) => cell(h, f)).join(" ")}`);
  for (const s of stale) log(`  ${c.red("stale")} ${s.h} ${s.f}: ${s.rel}`);
  for (const g of gaps) log(`  ${c.yellow("gap  ")} ${g.h ?? "?"} ${g.f}: ${g.text}${g.count > 1 ? c.dim(` (x${g.count})`) : ""}`);
  log(`  parity: ${stale.length} stale file(s), ${gaps.length} gap(s)${stale.length ? " - run `ai sync`" : ""}`);
  let startupFail = false;
  const codexConfig = path.join(HOME, ".codex", "config.toml");
  if (process.platform === "win32" && existsSync(codexConfig)) {
    const problem = codexWindowsSandboxProblem(readFileSync(codexConfig, "utf8"));
    startupFail = !!problem;
    log(c.dim("  startup checks"));
    log(problem ? `  ${c.red("fail ")} codex: ${problem}` : `  ${c.green("ok   ")} codex: no known startup problem`);
  }
  const m = readJsonIf(path.join(P.local, "machine.jsonc"));
  log(c.dim(`  machine.jsonc: ${m ? `harnesses=${(m.harnesses ?? []).join(",") || "(all)"}` : "absent -> syncing all harnesses"}`));
  const secrets = path.join(P.local, "secrets.env");
  log(c.dim(`  secrets.env  : ${existsSync(secrets) ? "present" : "absent (copy bootstrap/secrets.example.env)"}`));
  log(c.dim("  ok = every file is current; part = current, but rulesync could not express something (see gap lines); none = the tool gets nothing for it at user scope."));
  return !stale.length && !startupFail;
}

// ---------------------------------------------------------------------------------------------
// connect: from any terminal in a project, bring the workspace, this machine's tools and the project's
// tool files up to date, check them, and say how to resume the task in each installed tool.
// ---------------------------------------------------------------------------------------------
// Claude Code lets a user command replace its built-in /resume; Copilot CLI and Antigravity CLI have their own
// /resume with no documented precedence, so those get a phrase the handoff skill answers to.
const RESUME_PROMPT = { claude: "/resume", codex: "$resume" };

async function cmdConnect(args) {
  const dir = path.resolve(args._[1] ?? process.cwd());
  const top = spawnSync("git", ["-C", dir, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
  const project = top.status === 0 ? path.resolve(top.stdout.trim()) : dir;
  log(c.bold("ai connect") + c.dim(`  ${fwd(project)}`));
  pullWorkspace();
  cmdSync({ _: [], flags: {} });
  if (realpathSync(project) === realpathSync(AI_HOME)) log(c.dim("  project: the workspace itself - nothing to regenerate"));
  else if (existsSync(projectSrc(project))) { log(c.bold("ai regen") + c.dim(`  ${fwd(project)}`)); regen(project, {}); }
  else log(c.yellow("  project not attached:") + ` run \`ai init ${fwd(project)} --profile <name>\`  (profiles: ${readdirSync(P.profiles).map((f) => f.replace(".jsonc", "")).join(", ")})`);
  const ok = await cmdVerify();
  printResume(project);
  return ok;
}

function pullWorkspace() {
  const git = (...a) => spawnSync("git", ["-C", AI_HOME, ...a], { encoding: "utf8" });
  if (git("rev-parse", "--is-inside-work-tree").status !== 0) return log(c.dim("  workspace: not a git checkout - using it as is"));
  if (git("status", "--porcelain").stdout.trim()) return log(c.yellow("  workspace: uncommitted changes - not pulling"));
  const branch = git("rev-parse", "--abbrev-ref", "HEAD").stdout.trim();
  if (git("rev-parse", "--abbrev-ref", "@{u}").status !== 0) return log(c.yellow(`  workspace: branch ${branch} has no upstream - not pulling`));
  const r = git("pull", "--ff-only", "-q");
  if (r.status === 0) log(c.green(`  workspace: ${branch} up to date with its upstream`));
  else log(c.yellow(`  workspace: pull failed, continuing with the local copy - ${r.stderr.trim().split("\n")[0]}`));
}

function printResume(project) {
  log(c.bold("resume"));
  const handoff = path.join(project, "HANDOFF.md");
  if (!existsSync(handoff)) { log(c.dim("  no HANDOFF.md here: start the task fresh, or hand off from the tool you used last")); return; }
  const updated = readFileSync(handoff, "utf8").split(/\r?\n/).find((l) => l.startsWith("updated:"));
  if (updated) log(c.dim(`  HANDOFF.md ${updated.trim()}`));
  log(c.dim(`  from ${fwd(project)}:`));
  for (const h of machineHarnesses()) {
    const bin = HARNESS_BINS[h].find(onPath);
    if (bin) log(`  ${HARNESS_LABELS[h].padEnd(16)} ${bin.padEnd(8)} then type: ${RESUME_PROMPT[h] ?? "resume from HANDOFF.md"}`);
  }
}


// ---------------------------------------------------------------------------------------------
// add / wire / import-mcp / list  - deterministic scaffolding. No model involved: these exist so
// adding a capability costs a shell command instead of a conversation.
// ---------------------------------------------------------------------------------------------
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RULE_GROUPS = ["task", "stack", "infra"];

function fmList(csv) { return "[" + String(csv).split(",").map((x) => `"${x.trim()}"`).filter((x) => x !== '""').join(", ") + "]"; }
function born(file) { if (existsSync(file)) die(`already exists: ${fwd(path.relative(AI_HOME, file))}`); return file; }
function wrote(file, text) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  log(`  ${c.green("create")}  ${fwd(path.relative(AI_HOME, file))}`);
  return file;
}

const TPL = {
  rule: ({ name, desc, root, globs }) => `---
root: ${root}
targets: ["*"]
description: "${desc}"
globs: ${globs}
---

# ${name.replace(/-/g, " ").replace(/^./, (m) => m.toUpperCase())}

TODO: the rule itself. Imperative and testable - "run X before claiming Y", not "it is good to X".
Keep it under ~60 lines; this is loaded into context${root === "true" ? " on every single turn" : " whenever a matching file is touched"}.

-
-
`,
  skill: ({ name, desc }) => `---
name: ${name}
description: "${desc}"
targets: ["*"]
---

# ${name.replace(/-/g, " ").replace(/^./, (m) => m.toUpperCase())}

TODO: one paragraph on what this procedure is for and when it beats improvising.

## Procedure
1.
2.
3.

## Stop conditions
-

## Anti-patterns
-
`,
  agent: ({ name, desc, writes }) => `---
name: ${name}
targets: ["*"]
description: "${desc}"
claudecode:
  model: inherit
---

You are TODO: the role, in one line.

${writes ? `You may create and edit ${writes}; you do not touch anything else. If the job cannot be done within that boundary, stop and say what is needed.` : "You read; you never edit files or run state-changing commands."}

TODO: what it looks at, in priority order.
1.
2.
3.

TODO: the output contract - what it returns and in what shape. Say what it checked and could not verify.
`,
  command: ({ name, desc }) => `---
description: "${desc}"
targets: ["*"]
---

TODO: the prompt that runs when you type /${name}. Point at a skill rather than restating it.

Use the TODO skill.

Input from me (may be empty): $ARGUMENTS
`,
  mcpStdio: ({ name, desc, cmd, env }) => `{
  // ${desc}
  ${env.length ? `// Requires: ${env.map((e) => "${" + e + "}").join(", ")} - set them in local/secrets.env.\n  ` : ""}"mcpServers": {
    "${name}": {
      "type": "stdio",
      "command": ${JSON.stringify(cmd[0])},
      "args": ${JSON.stringify(cmd.slice(1))},
      "env": {${env.map((e) => `\n        "${e}": "\${${e}}"`).join(",")}${env.length ? "\n      " : ""}}
    }
  }
}
`,
  mcpHttp: ({ name, desc, url, env }) => `{
  // ${desc}
  ${env.length ? `// Requires: ${env.map((e) => "${" + e + "}").join(", ")} - set them in local/secrets.env.\n  ` : ""}"mcpServers": {
    "${name}": {
      "type": "http",
      "url": "${url}",
      "env": {${env.map((e) => `\n        "${e}": "\${${e}}"`).join(",")}${env.length ? "\n      " : ""}}
    }
  }
}
`,
  profile: ({ name, desc, ext, sel }) => `{
  "name": "${name}",
  "extends": "${ext}",
  "description": "${desc}",
  "rules": ${fmList(sel.rules)},
  "skills": ${fmList(sel.skills)},
  "subagents": ${fmList(sel.subagents)},
  "commands": ${fmList(sel.commands)},
  "mcp": ${fmList(sel.mcp)}
}
`,
};

function cmdAdd(args) {
  const kind = args._[1], name = args._[2];
  const kinds = ["rule", "skill", "agent", "command", "mcp", "profile"];
  if (!kinds.includes(kind)) die(`ai add <${kinds.join("|")}> <name> [options]`);
  if (!name || !KEBAB.test(name)) die("name must be kebab-case (letters, digits, single hyphens)");
  const scope = args.flags.library ? "library" : "core";
  const desc = args.flags.desc || `TODO one sentence: what it does and when to use it`;
  const base = scope === "core" ? P.core : P.library;
  let made;

  switch (kind) {
    case "rule": {
      const group = args.flags.group;
      if (scope === "library" && !RULE_GROUPS.includes(group)) die(`library rules need --group ${RULE_GROUPS.join("|")}`);
      // A root rule is concatenated into the always-loaded file and its globs are ignored, so a core rule
      // limited to some files must be non-root to stay limited.
      const fileScoped = Boolean(args.flags.globs) && args.flags.globs.split(",").some((g) => !["**/*", "*"].includes(g.trim()));
      const root = scope === "core" && !fileScoped ? "true" : "false";
      const globs = args.flags.globs ? fmList(args.flags.globs) : '["**/*"]';
      if (scope === "library" && !args.flags.globs) log(c.yellow("  note  ") + "no --globs: this rule will apply to every file in any project that selects it");
      const file = scope === "core"
        ? path.join(base, "rules", `${args.flags.order || "60"}-${name}.md`)
        : path.join(base, "rules", group, `${name}.md`);
      made = wrote(born(file), TPL.rule({ name, desc, root, globs }));
      break;
    }
    case "skill":
      made = wrote(born(path.join(base, "skills", name, "SKILL.md")), TPL.skill({ name, desc }));
      break;
    case "agent":
      made = wrote(born(path.join(base, "subagents", `${name}.md`)), TPL.agent({ name, desc, writes: args.flags.writes }));
      break;
    case "command":
      if (scope !== "core") die("commands live in core/ (drop --library)");
      made = wrote(born(path.join(P.core, "commands", `${name}.md`)), TPL.command({ name, desc }));
      break;
    case "mcp": {
      const env = args.flags.env ? String(args.flags.env).split(",").map((e) => e.trim().toUpperCase()).filter(Boolean) : [];
      if (!args.flags.cmd && !args.flags.url) die('need --cmd "npx -y some-server" or --url https://...');
      const file = path.join(P.library, "mcp", `${name}.jsonc`);
      made = wrote(born(file), args.flags.url
        ? TPL.mcpHttp({ name, desc, url: args.flags.url, env })
        : TPL.mcpStdio({ name, desc, cmd: String(args.flags.cmd).split(/\s+/), env }));
      if (env.length) {
        const ex = path.join(AI_HOME, "bootstrap", "secrets.example.env");
        const cur = readFileSync(ex, "utf8");
        const add = env.filter((e) => !new RegExp(`^${e}=`, "m").test(cur));
        if (add.length) {
          writeFileSync(ex, cur.trimEnd() + `\n\n# library/mcp/${name}.jsonc\n` + add.map((e) => `${e}=`).join("\n") + "\n");
          log(`  ${c.green("update")}  bootstrap/secrets.example.env  (+${add.join(", ")})`);
        }
        log(c.yellow("  todo  ") + `add ${env.join(", ")} to local/secrets.env on each machine`);
      }
      break;
    }
    case "profile": {
      const sel = { rules: args.flags.rules || "", skills: args.flags.skills || "", subagents: args.flags.agents || "", commands: args.flags.commands || "", mcp: args.flags.mcp || "" };
      made = wrote(born(path.join(P.profiles, `${name}.jsonc`)), TPL.profile({ name, desc, ext: args.flags.extends || "base", sel }));
      break;
    }
  }

  if (args.flags.profile) wireInto(String(args.flags.profile), kind, name, scope);
  log("");
  log(c.bold("next:"));
  log(`  1. Fill in the TODOs: ${fwd(path.relative(AI_HOME, made))}`);
  log(`  2. ${c.dim("ai validate")}   then   ${c.dim(scope === "core" || kind === "command" ? "ai sync" : "ai sync   (library items reach a project via its profile + ai regen)")}`);
  log(`  3. ${c.dim('git -C ~/ai add -A && git -C ~/ai commit -m "feat: add ' + kind + " " + name + '" && git -C ~/ai push')}`);
}

const PROFILE_KEY = { rule: "rules", skill: "skills", agent: "subagents", command: "commands", mcp: "mcp" };
function wireInto(profileName, kind, item, scope) {
  if (scope === "core") { log(c.yellow("  note  ") + "core items are always on; profiles only select library items - not wiring"); return; }
  const key = PROFILE_KEY[kind];
  if (!key) die(`cannot wire a ${kind} into a profile`);
  const file = path.join(P.profiles, `${profileName}.jsonc`);
  if (!existsSync(file)) die(`no such profile: ${profileName}`);
  let text = readFileSync(file, "utf8");
  const m = text.match(new RegExp(`"${key}":\\s*\\[(.*?)\\]`, "s"));
  if (!m) die(`profile ${profileName} has no "${key}" list`);
  const cur = m[1].split(",").map((x) => x.trim().replace(/^"|"$/g, "")).filter(Boolean);
  if (cur.includes(item)) { log(c.dim(`  already in ${profileName}: ${key}/${item}`)); return; }
  const next = [...cur, item];
  text = text.slice(0, m.index) + `"${key}": [${next.map((x) => `"${x}"`).join(", ")}]` + text.slice(m.index + m[0].length);
  writeFileSync(file, text);
  log(`  ${c.green("wire")}    profiles/${profileName}.jsonc  ${key} += ${item}`);
}

function cmdWire(args) {
  const profileName = args._[1];
  if (!profileName) die('ai wire <profile> --rules a,b --agents c --mcp d --skills e');
  for (const [flag, kind] of [["rules", "rule"], ["skills", "skill"], ["agents", "agent"], ["commands", "command"], ["mcp", "mcp"]]) {
    if (!args.flags[flag]) continue;
    for (const item of String(args.flags[flag]).split(",").map((x) => x.trim()).filter(Boolean)) {
      if (!existsSync(libraryPath(PROFILE_KEY[kind], item))) die(`not in library/: ${PROFILE_KEY[kind]}/${item}`);
      wireInto(profileName, kind, item, "library");
    }
  }
  log(c.dim("  then: ai validate, and `ai regen --refresh-profile` in projects on this profile"));
}

// Convert a vendor's published MCP snippet into a library file. Pure string work.
function cmdImportMcp(args) {
  const src = args._[1];
  if (!src) die('ai import-mcp <file.json>   (the {"mcpServers": {...}} block a vendor gives you)');
  let raw;
  if (src === "-") raw = readFileSync(0, "utf8");
  else { if (!existsSync(src)) die(`no such file: ${src}`); raw = readFileSync(src, "utf8"); }
  let obj;
  try { obj = JSON.parse(stripJsonc(raw)); } catch (e) { die(`not valid JSON: ${e.message}`); }
  const servers = obj.mcpServers || obj.servers || obj;
  const names = Object.keys(servers);
  if (!names.length) die("no servers found in that snippet");
  const LITERAL = /^(?!\$\{)[^\s]{12,}$/;
  for (const n of names) {
    let name = (args.flags.name && names.length === 1) ? String(args.flags.name) : n;
    // vendors publish snake_case and TitleCase freely; normalise rather than refuse
    const norm = name.toLowerCase().replace(/[_\s]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-{2,}/g, "-").replace(/^-|-$/g, "");
    if (norm !== name) { log(c.yellow("  rename") + ` ${name} -> ${norm}`); name = norm; }
    if (!KEBAB.test(name)) die(`cannot derive a kebab-case name from "${n}"; pass --name`);
    const v = servers[n];
    const env = [];
    for (const [k, val] of Object.entries(v.env || {})) {
      const varName = /^\$\{(.+)\}$/.test(String(val)) ? String(val).slice(2, -1) : k.toUpperCase();
      if (LITERAL.test(String(val))) log(c.yellow("  strip ") + `env ${k} had a literal value - replaced with \${${varName}}; put the real value in local/secrets.env`);
      env.push(varName);
    }
    const desc = args.flags.desc || `Imported ${new Date().toISOString().slice(0, 10)}. TODO: one line on what it is for.`;
    const file = path.join(P.library, "mcp", `${name}.jsonc`);
    wrote(born(file), v.url || v.type === "http"
      ? TPL.mcpHttp({ name, desc, url: v.url, env })
      : TPL.mcpStdio({ name, desc, cmd: [v.command, ...(v.args || [])], env }));
    if (env.length) log(c.yellow("  todo  ") + `set ${env.join(", ")} in local/secrets.env`);
  }
  log("");
  log(c.dim("  then: ai validate, then `ai wire <profile> --mcp <name>` to give a project type access"));
}

function cmdList(args) {
  const inv = {
    "rules (always on)": walk(path.join(P.core, "rules"), (p) => p.endsWith(".md")).map((p) => path.basename(p, ".md")),
    "rules (library)": walk(path.join(P.library, "rules"), (p) => p.endsWith(".md")).map((p) => `${path.basename(path.dirname(p))}/${path.basename(p, ".md")}`),
    "skills": [...readdirSync(path.join(P.core, "skills")), ...readdirSync(path.join(P.library, "skills"))],
    "agents": [...walk(path.join(P.core, "subagents")), ...walk(path.join(P.library, "subagents"))].map((p) => path.basename(p, ".md")),
    "commands": walk(path.join(P.core, "commands")).map((p) => path.basename(p, ".md")).map((n) => "/" + n),
    "mcp": [...Object.keys(readJson(path.join(P.core, "mcp.jsonc")).mcpServers || {}), ...walk(path.join(P.library, "mcp")).map((p) => path.basename(p, ".jsonc"))],
    "profiles": readdirSync(P.profiles).map((f) => f.replace(".jsonc", "")),
  };
  if (args.flags.json) { log(JSON.stringify(inv, null, 2)); return; }
  log(c.bold("workspace inventory") + c.dim(`  ${fwd(AI_HOME)}`));
  for (const [k, v] of Object.entries(inv)) {
    log(`  ${c.green(String(v.length).padStart(3))}  ${k.padEnd(18)} ${c.dim(v.join(" "))}`);
  }
}

// ---------------------------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------------------------
const args = parseArgs(process.argv.slice(2));
const cmd = args._[0];
switch (cmd) {
  case "sync": cmdSync(args); break;
  case "init": cmdInit(args); break;
  case "regen": cmdRegen(args); break;
  case "add": cmdAdd(args); break;
  case "wire": cmdWire(args); break;
  case "import-mcp": cmdImportMcp(args); break;
  case "list": cmdList(args); break;
  case "validate": cmdValidate(); break;
  case "verify": case "doctor": if (!(await cmdVerify())) process.exit(1); break;
  case "connect": if (!(await cmdConnect(args))) process.exit(1); break;
  default:
    log(`ai - agentic workspace engine  (${fwd(AI_HOME)})

  ai sync [--targets t1,t2] [--dry-run]     core -> this machine's harness user-scope files
  ai init [dir] --profile <name> [--force]  attach workspace to a project and generate its tool files
  ai regen [dir] [--check] [--refresh-profile] [--force]
  ai add <kind> <name> [--library] [...]    scaffold a rule|skill|agent|command|mcp|profile
  ai wire <profile> --mcp x --agents y      add existing library items to a profile
  ai import-mcp <file.json> [--name n]      convert a vendor MCP snippet into library/mcp/
  ai list [--json]                          everything this workspace provides
  ai validate                               lint core/, library/, profiles/
  ai verify                                 show what each harness on this machine sees
  ai connect [dir]                          pull the workspace, sync, regen this project, verify, then how to resume

profiles: ${readdirSync(P.profiles).filter((f) => f.endsWith(".jsonc")).map((f) => f.replace(".jsonc", "")).join(", ")}`);
    process.exit(cmd ? 1 : 0);
}
