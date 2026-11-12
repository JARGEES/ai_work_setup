#!/usr/bin/env node
// ai - workspace engine.
//   ai sync                       core (+ local overlay) -> each installed harness's user-scope files
//   ai init [dir] --profile <p>   attach the workspace to a project and generate its tool files
//   ai regen [dir] [--check] [--refresh-profile]
//   ai validate                   lint the canonical tree
//   ai verify                     does every harness on this machine see the workspace?
//   ai connect [dir]              everything above that applies, from a project terminal, then how to resume
//   ai help                       every command, including setup, tools, live-check and add tool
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
import { fwd, parseFrontmatter, readJson, readJsonIf, stripJsonc, walk, writeJson } from "./files.mjs";
import { writeGeminiCli } from "./gemini_cli.mjs";
import { runLiveCheck } from "./live_check.mjs";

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
  tools: path.join(AI_HOME, "engine", "tools.json"),
};
const HOME = os.homedir();
const CONFIG = readJson(P.config);

// Every tool the workspace feeds, as data: `ai add tool` appends here.
const TOOLS = readJson(P.tools);
// friendly name -> rulesync target ids
const HARNESS = Object.fromEntries(Object.entries(TOOLS).map(([h, t]) => [h, t.rulesync]));
const ALL_PROJECT_TARGETS = [...new Set([...Object.values(HARNESS).flat(), "agentsmd"])];

const c = {
  dim: (s) => `\x1b[2m${s}\x1b[0m`, green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`, red: (s) => `\x1b[31m${s}\x1b[0m`, bold: (s) => `\x1b[1m${s}\x1b[0m`,
};
const log = (...a) => console.log(...a);
const die = (msg) => { console.error(c.red("error: ") + msg); process.exit(1); };

// ---------------------------------------------------------------------------------------------
// small utils
// ---------------------------------------------------------------------------------------------
function sha(text) { return createHash("sha256").update(text).digest("hex").slice(0, 12); }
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
  return [...new Set([...machineHarnesses(), ...machineHarnesses().flatMap((h) => TOOLS[h].needs ?? [])].flatMap((h) => HARNESS[h]))];
}

function machineHarnesses() {
  const m = readJsonIf(path.join(P.local, "machine.jsonc"));
  if (!m || !Array.isArray(m.harnesses) || m.harnesses.length === 0) return Object.keys(TOOLS);
  for (const h of m.harnesses) if (!TOOLS[h]) die(`local/machine.jsonc: unknown harness "${h}". Known: ${Object.keys(TOOLS).join(", ")}`);
  return m.harnesses;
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
  if (!args.flags.targets && !args.flags["dry-run"] && machineHarnesses().includes("gemini-cli")) writeGeminiCli({ roots, outDir: HOME, features: CONFIG.features, scope: "global" });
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
  // 4. gitignore
  const gi = path.join(projectDir, ".gitignore");
  const add = readFileSync(path.join(tpl, "gitignore.append"), "utf8");
  const cur = existsSync(gi) ? readFileSync(gi, "utf8") : "";
  if (!cur.includes("rulesync.local/")) { writeFileSync(gi, cur + (cur.endsWith("\n") || !cur ? "" : "\n") + add); log(`  ${c.green("update")}  .gitignore`); }
  // 5. generate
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
  if (!check) copyHookScripts(projectDir);
  const staged = stageCore("project", `${srcRel(projectDir)}/hooks`);
  const roots = [staged, projectSrc(projectDir)];
  const local = localOverlay(projectDir);
  if (existsSync(local)) roots.push(local);
  const args = ["generate", "--input-roots", ...roots, "--targets", ALL_PROJECT_TARGETS.join(","), "--features", CONFIG.features.join(",")];
  if (outputRoot) args.push("--output-roots", outputRoot);
  const r = run("rulesync", args, { cwd: projectDir, capture: check });
  if (r.status !== 0) { if (check && r.stdout) process.stdout.write(r.stdout); if (r.stderr) process.stderr.write(r.stderr); die("rulesync generate failed"); }
  writeGeminiCli({ roots, outDir: outputRoot ?? projectDir, readFrom: projectDir, features: CONFIG.features, scope: "project" });
  return r;
}

// Projects run their own copies of the hook scripts, so every regen refreshes them. secret-file-guard reads permissions.jsonc beside it.
function copyHookScripts(projectDir) {
  const dst = path.join(projectSrc(projectDir), "hooks");
  mkdirSync(dst, { recursive: true });
  for (const f of walk(path.join(P.core, "hooks"))) cpSync(f, path.join(dst, path.basename(f)));
  const permissions = path.join(P.core, "permissions.jsonc");
  if (existsSync(permissions)) cpSync(permissions, path.join(dst, "permissions.jsonc"));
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
    ? 'the default Windows sandbox cannot enforce the read blocks in ~/.codex/config.toml, so Codex refuses to start. Run `ai setup` (it adds [windows] sandbox = "elevated"), then approve the one-time admin prompt.'
    : null;
}

// Which harness owns a generated home path, and which harness a rulesync warning is about.
const underPath = (rel, dir) => rel === dir || rel.startsWith(`${dir}/`);
// The longest match wins: .gemini is Antigravity's except the paths Gemini CLI owns.
function harnessOfPath(rel) {
  let owner = null, length = -1;
  for (const [h, t] of Object.entries(TOOLS)) for (const d of t.dirs) if (underPath(rel, d) && d.length > length) { owner = h; length = d.length; }
  return owner;
}
function harnessOfWarning(line) {
  for (const [h, ids] of Object.entries(HARNESS)) if (ids.some((id) => line.includes(`'${id}'`) || new RegExp(`\\bfor ${id}\\b`).test(line))) return h;
  return Object.keys(TOOLS).find((h) => line.includes(TOOLS[h].label)) ?? null;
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
  const harnesses = machineHarnesses();
  const writeNative = (home, f) => { if (harnesses.includes("gemini-cli")) writeGeminiCli({ roots, outDir: home, features: [f], scope: "global" }); };
  const first = await Promise.all(CONFIG.features.map((f) => { mkdirSync(homeOf("first", f), { recursive: true }); return generateHome(homeOf("first", f), roots, targets, f); }));
  for (const [i, f] of CONFIG.features.entries()) {
    if (first[i].status !== 0) die(`rulesync generate failed for ${f}:\n${first[i].out}`);
    writeNative(homeOf("first", f), f);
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
    writeNative(homeOf("second", f), f);
    for (const file of walk(homeOf("first", f))) {
      const rel = fwd(path.relative(homeOf("first", f), file));
      const h = harnessOfPath(rel);
      const live = path.join(HOME, rel);
      const isStale = !existsSync(live) || norm(live) !== norm(path.join(homeOf("second", f), rel));
      // A tool can also read another target's output (tools.json "reads"); a stale file is then its problem too.
      const readers = harnesses.filter((x) => TOOLS[x].reads?.some((d) => underPath(rel, d)));
      for (const owner of [h, ...readers]) { const cell = cellOf(owner, f); cell.files++; if (isStale) cell.stale++; }
      if (isStale) stale.push({ h, f, rel });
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
  log(c.dim(`  harness     cli  ${CONFIG.features.map((f) => f.slice(0, 6).padStart(6)).join(" ")}`));
  for (const h of harnesses) log(`  ${h.padEnd(11)} ${TOOLS[h].bins.some(onPath) ? c.green("yes") : c.red("no ")}  ${CONFIG.features.map((f) => cell(h, f)).join(" ")}`);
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
// tools.json "resume" says what to type. Copilot CLI, Antigravity CLI and Gemini CLI have their own /resume with no
// documented precedence, so they fall back to a phrase the handoff skill answers to.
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

// The handoff rule: the default branch keeps the HANDOFF.md branch index, every other branch its own
// handoffs/<branch>.md, so branches never collide on one file when they merge.
function handoffFile(project) {
  const branch = spawnSync("git", ["-C", project, "symbolic-ref", "--short", "HEAD"], { encoding: "utf8" });
  const name = branch.status === 0 ? branch.stdout.trim() : "";
  if (!name || ["main", "master", "HEAD"].includes(name)) return "HANDOFF.md";
  return `handoffs/${name.replace(/\//g, "-")}.md`;
}

function printResume(project) {
  log(c.bold("resume"));
  const file = handoffFile(project);
  const handoff = path.join(project, file);
  if (!existsSync(handoff)) { log(c.dim(`  no ${file} here: start the task fresh, or hand off from the tool you used last`)); return; }
  const updated = readFileSync(handoff, "utf8").split(/\r?\n/).find((l) => l.startsWith("updated:"));
  if (updated) log(c.dim(`  ${file} ${updated.trim()}`));
  log(c.dim(`  from ${fwd(project)}:`));
  for (const h of machineHarnesses()) {
    const bin = TOOLS[h].bins.find(onPath);
    if (bin) log(`  ${TOOLS[h].label.padEnd(16)} ${bin.padEnd(8)} then type: ${TOOLS[h].resume ?? "resume from HANDOFF.md"}`);
  }
}

// ---------------------------------------------------------------------------------------------
// setup: one command for a new or changed machine. Safe to run again at any time.
// ---------------------------------------------------------------------------------------------
async function cmdSetup() {
  log(c.bold("ai setup") + c.dim(`  ${fwd(AI_HOME)}`));
  const installed = spawnSync("rulesync", ["--version"], { encoding: "utf8", shell: process.platform === "win32" });
  if (installed.stdout?.trim() !== CONFIG.rulesync) {
    log(`  installing rulesync ${CONFIG.rulesync}`);
    if (run("npm", ["install", "-g", `rulesync@${CONFIG.rulesync}`]).status !== 0) die(`npm could not install rulesync@${CONFIG.rulesync}`);
  }
  // Optional: the slop hook is a no-op without it, so a failed install should not stop setup.
  const slopChecker = spawnSync("aislop", ["--version"], { encoding: "utf8", shell: process.platform === "win32" });
  if (!slopChecker.stdout?.includes(CONFIG.aislop)) {
    log(`  installing aislop ${CONFIG.aislop}`);
    if (run("npm", ["install", "-g", `aislop@${CONFIG.aislop}`]).status !== 0) log(c.yellow(`  could not install aislop@${CONFIG.aislop}: the slop check stays off on this machine`));
  }
  mkdirSync(P.local, { recursive: true });
  const secrets = path.join(P.local, "secrets.env"), secretsExample = path.join(AI_HOME, "bootstrap", "secrets.example.env");
  if (!existsSync(secrets) && existsSync(secretsExample)) { cpSync(secretsExample, secrets); log(c.yellow("  created local/secrets.env - fill in the values")); }
  const machine = path.join(P.local, "machine.jsonc");
  if (!existsSync(machine)) {
    writeFileSync(machine, `{\n  // harnesses to sync on this machine; empty = all\n  "name": "${os.hostname().toLowerCase()}",\n  "os": "${process.platform}",\n  "harnesses": []\n}\n`);
    log("  created local/machine.jsonc");
  }
  cmdSync({ _: [], flags: {} });
  ensureCodexSandbox();
  const ok = await cmdVerify();
  cmdTools();
  return ok;
}

// Codex on Windows refuses to start with read blocks and its default sandbox (see codexWindowsSandboxProblem).
function ensureCodexSandbox() {
  const file = path.join(HOME, ".codex", "config.toml");
  if (process.platform !== "win32" || !existsSync(file)) return;
  const text = readFileSync(file, "utf8");
  if (!codexWindowsSandboxProblem(text)) return;
  cpSync(file, `${file}.bak-before-ai-setup`);
  const updated = /^\[windows\]\s*$/m.test(text)
    ? text.replace(/^\[windows\]\s*$/m, '[windows]\nsandbox = "elevated"')
    : `${text.trimEnd()}\n\n[windows]\nsandbox = "elevated"\n`;
  writeFileSync(file, updated);
  log(c.green("  codex:") + " set the elevated Windows sandbox; the first Codex start asks for admin approval once");
}

function cmdTools() {
  log(c.bold("tools"));
  for (const [h, t] of Object.entries(TOOLS)) {
    const bin = t.bins.find(onPath);
    log(`  ${h.padEnd(11)} ${t.label.padEnd(16)} ${bin ? c.green(`installed (${bin})`) : c.yellow("missing")}  ${c.dim(t.surfaces.join(", "))}`);
    if (!bin && t.install) log(c.dim(`              install: ${t.install}`));
  }
}

// ---------------------------------------------------------------------------------------------
// help
// ---------------------------------------------------------------------------------------------
const HELP = {
  setup: ["ai setup", "Prepare this machine: pinned rulesync, local/ files, sync, Codex's Windows sandbox, verify, then which tools are missing. Safe to run again."],
  connect: ["ai connect [dir]", "Run from a project when you open any tool: pull the workspace, sync, regenerate the project, verify, then what to type to resume in each installed tool."],
  sync: ["ai sync [--targets t1,t2] [--dry-run]", "Write core/ (plus local/overlay) into every tool's user-level files on this machine."],
  init: ["ai init [dir] --profile <name> [--force]", "Attach the workspace to a project and generate its tool files."],
  regen: ["ai regen [dir] [--check] [--refresh-profile] [--force]", "Regenerate a project's tool files and refresh its hook scripts. --check only reports what is stale."],
  verify: ["ai verify", "Compare every generated file with a fresh build, per tool and feature, list what each tool cannot receive, and check Codex can start. Exit 1 on a stale file. Uses no model."],
  "live-check": ["ai live-check [tool]", "Drive each installed tool in a throwaway repo: does the guard hook block, does a secret file stay unread, does the slop hook fire, are skills, MCP and rules loaded? Uses your accounts and a few model calls. Real hook payloads are saved under .build/live-check/."],
  tools: ["ai tools", "List every tool the workspace feeds, which are installed here, and how to install the rest."],
  add: ["ai add <rule|skill|agent|command|mcp|profile|tool> <name> [--library] [...]", "Scaffold a new item. `ai add tool <name> --rulesync <target> [--bin b] [--label l] [--install text]` connects a new AI tool; the add-tool skill walks through the rest."],
  wire: ["ai wire <profile> --mcp x --agents y", "Add existing library items to a profile."],
  "import-mcp": ["ai import-mcp <file.json> [--name n]", "Convert a vendor MCP snippet into library/mcp/, stripping pasted secrets."],
  list: ["ai list [--json]", "Everything this workspace provides."],
  validate: ["ai validate", "Lint core/, library/ and profiles/."],
  help: ["ai help [command]", "This list, or the details of one command. `ai <command> --help` does the same."],
};

function cmdHelp(name) {
  if (name && HELP[name]) { log(`${c.bold(HELP[name][0])}\n\n  ${HELP[name][1]}`); return; }
  log(`ai - agentic workspace engine  (${fwd(AI_HOME)})\n`);
  for (const [usage] of Object.values(HELP)) log(`  ${usage}`);
  log(`\nprofiles: ${readdirSync(P.profiles).filter((f) => f.endsWith(".jsonc")).map((f) => f.replace(".jsonc", "")).join(", ")}`);
  log(`tools:    ${Object.keys(TOOLS).join(", ")}`);
  log(c.dim("details:  ai help <command>"));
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

// A rulesync target gives a tool everything but its hook tool names. Dirs come from what the target really writes.
async function addTool(name, flags) {
  if (TOOLS[name]) die(`tool already connected: ${name}`);
  if (!flags.rulesync) die(`ai add tool ${name} --rulesync <target> [--bin b] [--label l] [--install text]\nrulesync's supported targets are listed in its README: $(npm root -g)/rulesync/README.md\nNo target? Generate its files in the engine, as engine/gemini_cli.mjs does (the add-tool skill explains).`);
  ensureRulesync();
  const targets = String(flags.rulesync).split(",");
  const home = path.join(P.build, "add-tool");
  rmSync(home, { recursive: true, force: true });
  mkdirSync(home, { recursive: true });
  const r = await generateHome(home, [stageCore("global", path.join(P.core, "hooks"))], targets, CONFIG.features.join(","));
  if (r.status !== 0) die(`rulesync generate failed:\n${r.out}`);
  const written = walk(home).map((f) => fwd(path.relative(home, f)));
  if (!written.length) die(`rulesync wrote nothing for "${targets.join(",")}": unknown target, or one that works per project only.`);
  TOOLS[name] = {
    label: flags.label ?? name,
    rulesync: targets,
    dirs: [...new Set(written.map((rel) => rel.split("/")[0]))],
    bins: [flags.bin ?? name],
    ...(flags.install ? { install: flags.install } : {}),
    surfaces: ["CLI"],
    probes: [],
  };
  writeJson(P.tools, TOOLS);
  log(`  ${c.green("add")}  ${name} -> engine/tools.json (${written.length} files, ${TOOLS[name].dirs.join(", ")})`);
  log(c.bold("next:"));
  log(`  1. In core/hooks.jsonc add a "${targets[0]}" block with this tool's own names for its shell and file-edit tools.`);
  log(`  2. In engine/tools.json fill "surfaces", "resume", and "live" + "probes" if it can run from a terminal.`);
  log(`  3. ai sync, ai verify, ai live-check ${name}.`);
}

async function cmdAdd(args) {
  const kind = args._[1], name = args._[2];
  const kinds = ["rule", "skill", "agent", "command", "mcp", "profile", "tool"];
  if (!kinds.includes(kind)) die(`ai add <${kinds.join("|")}> <name> [options]`);
  if (!name || !KEBAB.test(name)) die("name must be kebab-case (letters, digits, single hyphens)");
  if (kind === "tool") return addTool(name, args.flags);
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
if (args.flags.help) { cmdHelp(cmd); process.exit(0); }
switch (cmd) {
  case "setup": if (!(await cmdSetup())) process.exit(1); break;
  case "tools": cmdTools(); break;
  case "live-check": if (!runLiveCheck({ tools: TOOLS, only: args._[1], hasBin: onPath, evidenceDir: path.join(P.build, "live-check"), log, c })) process.exit(1); break;
  case "help": cmdHelp(args._[1]); break;
  case "sync": cmdSync(args); break;
  case "init": cmdInit(args); break;
  case "regen": cmdRegen(args); break;
  case "add": await cmdAdd(args); break;
  case "wire": cmdWire(args); break;
  case "import-mcp": cmdImportMcp(args); break;
  case "list": cmdList(args); break;
  case "validate": cmdValidate(); break;
  case "verify": case "doctor": if (!(await cmdVerify())) process.exit(1); break;
  case "connect": if (!(await cmdConnect(args))) process.exit(1); break;
  default:
    cmdHelp();
    process.exit(cmd ? 1 : 0);
}
