// Tests for ai.mjs. Run: node engine/ai.test.mjs
// Runs the engine from a throwaway copy so local/ files can be planted without touching this checkout.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const engine = path.dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(path.join(os.tmpdir(), "ai-engine-"));
cpSync(engine, path.join(root, "engine"), { recursive: true });
mkdirSync(path.join(root, "local"));
mkdirSync(path.join(root, "core", "rules"), { recursive: true });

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

  const addCases = [
    // [name, ai add arguments, created file, expected root value]
    // A core rule limited to some files must not be root: root rules are concatenated into the always-loaded file, ignoring globs.
    ["core rule with specific globs is file-scoped", ["rule", "style-python", "--globs", "**/*.py"], "60-style-python.md", "false"],
    ["core rule without globs stays always-on", ["rule", "house-rules"], "60-house-rules.md", "true"],
    ["core rule with match-all globs stays always-on", ["rule", "everything", "--globs", "**/*"], "60-everything.md", "true"],
  ];
  for (const [name, args, file, expectedRoot] of addCases) {
    const r = spawnSync("node", [path.join(root, "engine", "ai.mjs"), "add", ...args, "--desc", "test"], { encoding: "utf8" });
    const created = path.join(root, "core", "rules", file);
    const text = existsSync(created) ? readFileSync(created, "utf8") : "";
    const ok = new RegExp(`^root: ${expectedRoot}$`, "m").test(text);
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : "\n" + (text.split("\n").slice(0, 6).join("\n") || (r.stdout + r.stderr).trim().split("\n").slice(-3).join("\n"))}`);
  }

  // Vendors publish MCP snippets with comments; import-mcp must read them as JSONC.
  const snippet = path.join(root, "vendor-mcp.jsonc");
  writeFileSync(snippet, '{\n  // from the vendor docs\n  "mcpServers": { "demo-server": { "command": "npx", "args": ["demo"] } }\n}\n');
  const imported = spawnSync("node", [path.join(root, "engine", "ai.mjs"), "import-mcp", snippet, "--desc", "test"], { encoding: "utf8" });
  const importedOk = imported.status === 0 && existsSync(path.join(root, "library", "mcp", "demo-server.jsonc"));
  if (!importedOk) fail++;
  console.log(`${importedOk ? "ok  " : "FAIL"} import-mcp reads a snippet with comments${importedOk ? "" : "\n" + (imported.stdout + imported.stderr).trim().split("\n").slice(-3).join("\n")}`);

  // Codex's default Windows sandbox cannot enforce deny-read rules and refuses to start (codex-cli 0.166.0)
  const denyRead = '[permissions.rulesync.filesystem.":workspace_roots"]\n".env" = "deny"\n';
  const codexCases = [
    // [name, ~/.codex/config.toml contents, expected substring in verify output]
    ["codex with read blocks and the default Windows sandbox fails", denyRead, "codex: the default Windows sandbox cannot enforce"],
    ["codex with read blocks and the elevated sandbox passes", denyRead + '\n[windows]\nsandbox = "elevated"\n', "codex: no known startup problem"],
    ["codex with read blocks and a dotted elevated key passes", 'windows.sandbox = "elevated"\n' + denyRead, "codex: no known startup problem"],
    ["codex without read blocks passes", 'approval_policy = "on-request"\n', "codex: no known startup problem"],
  ];
  const home = path.join(root, "home");
  mkdirSync(path.join(home, ".codex"), { recursive: true });
  for (const [name, contents, expected] of codexCases) {
    if (process.platform !== "win32") { console.log(`skip ${name} (Windows only)`); continue; }
    writeFileSync(path.join(home, ".codex", "config.toml"), contents);
    const r = spawnSync("node", [path.join(root, "engine", "ai.mjs"), "verify"], { encoding: "utf8", env: { ...process.env, HOME: home, USERPROFILE: home } });
    const out = r.stdout + r.stderr;
    const ok = out.includes(expected);
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : "\n" + out.trim().split("\n").slice(-3).join("\n")}`);
  }

  // Codex no longer lists ~/.codex/prompts commands (codex-cli 0.166.0), so commands are also staged as Codex-only skills
  const write = (rel, text) => { mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); writeFileSync(path.join(root, rel), text); };
  write("core/commands/plan.md", '---\ndescription: "Rung 3: plan"\ntargets: ["*"]\n---\n\nPlan this.\n\nGoal: $ARGUMENTS\n');
  write("core/commands/handoff.md", '---\ndescription: "Hand off"\ntargets: ["*"]\n---\n\nUse the handoff skill.\n');
  write("core/skills/handoff/SKILL.md", '---\nname: handoff\ndescription: "Write HANDOFF.md"\ntargets: ["*"]\n---\n\n# Handoff\n');
  spawnSync("node", [path.join(root, "engine", "ai.mjs"), "sync", "--targets", "codexcli", "--dry-run"], { encoding: "utf8", env: { ...process.env, HOME: home, USERPROFILE: home } });
  const stagedSkills = path.join(root, ".build", "global", "core", "skills");
  const read = (rel) => existsSync(path.join(stagedSkills, rel)) ? readFileSync(path.join(stagedSkills, rel), "utf8") : "";
  const stageCases = [
    // [name, passes]
    ["command is staged as a skill for the tools without commands", /^targets: \["codexcli","copilot","copilotcli"\]$/m.test(read("plan/SKILL.md")) && /^name: plan$/m.test(read("plan/SKILL.md"))],
    ["command skill runs only when the user calls it", /^disable-model-invocation: true$/m.test(read("plan/SKILL.md"))],
    ["command skill keeps the description and body without $ARGUMENTS", read("plan/SKILL.md").includes('description: "Rung 3: plan"') && read("plan/SKILL.md").includes("Plan this.") && !read("plan/SKILL.md").includes("$ARGUMENTS")],
    ["a command named like an existing skill leaves the skill alone", read("handoff/SKILL.md").includes("# Handoff") && !read("handoff/SKILL.md").includes("codexcli")],
  ];
  for (const [name, ok] of stageCases) {
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  }

  // verify compares every file rulesync would write with the home, per tool and feature, and lists what rulesync skipped
  write("core/rules/00-identity.md", '---\nroot: true\ntargets: ["*"]\ndescription: "identity"\n---\n\n# Working with me\n');
  const parityHome = path.join(root, "parity-home");
  mkdirSync(parityHome);
  const aiIn = (...a) => {
    const r = spawnSync("node", [path.join(root, "engine", "ai.mjs"), ...a], { encoding: "utf8", env: { ...process.env, HOME: parityHome, USERPROFILE: parityHome } });
    return { status: r.status, stdout: r.stdout.replace(/\x1b\[[0-9;]*m/g, "") };
  };
  for (const f of ["hooks.jsonc", "mcp.jsonc", "permissions.jsonc"]) cpSync(path.join(engine, "..", "core", f), path.join(root, "core", f));
  // the read blocks in permissions.jsonc need Codex's elevated sandbox on Windows (see the startup cases above)
  mkdirSync(path.join(parityHome, ".codex"));
  writeFileSync(path.join(parityHome, ".codex", "config.toml"), '[windows]\nsandbox = "elevated"\n');
  const before = aiIn("verify");
  aiIn("sync");
  const after = aiIn("verify");
  writeFileSync(path.join(parityHome, ".claude", "skills", "handoff", "SKILL.md"), "edited by hand\n");
  const edited = aiIn("verify");
  const parityCases = [
    // [name, passes]
    ["verify reports an unsynced home as stale and exits 1", before.status === 1 && /stale +claude skills: \.claude\/skills\/handoff\/SKILL\.md/.test(before.stdout)],
    ["verify passes on a freshly synced home", after.status === 0 && after.stdout.includes("parity: 0 stale file(s)")],
    ["verify names a file changed after sync", edited.status === 1 && /stale +claude skills: \.claude\/skills\/handoff\/SKILL\.md/.test(edited.stdout)],
    ["verify lists what a tool cannot receive", /gap +cursor rules: .*only in project scope/.test(after.stdout)],
    ["sync gives Antigravity desktop its skills", existsSync(path.join(parityHome, ".gemini", "config", "skills", "handoff", "SKILL.md"))],
    ["sync gives Copilot each command as a skill", /^disable-model-invocation: true$/m.test(existsSync(path.join(parityHome, ".copilot", "skills", "plan", "SKILL.md")) ? readFileSync(path.join(parityHome, ".copilot", "skills", "plan", "SKILL.md"), "utf8") : "")],
  ];
  for (const [name, ok] of parityCases) {
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  }
  if (after.status !== 0) console.log(after.stdout.split("\n").filter((l) => /stale|parity|fail/.test(l)).join("\n"));

  // Hooks match each tool's own tool names, and Codex receives the deny rules (it drops any rule with a mid-word glob)
  const homeFile = (rel) => existsSync(path.join(parityHome, rel)) ? readFileSync(path.join(parityHome, rel), "utf8") : "";
  const pieces = (...s) => s.join("");
  const codexRules = path.join(parityHome, ".codex", "rules", "rulesync.rules");
  const hasCodex = spawnSync("codex --version", { shell: true }).status === 0;
  const codexDecision = (cmd) => {
    const r = spawnSync(`codex execpolicy check --rules "${codexRules}" ${cmd}`, { shell: true, encoding: "utf8" });
    try { return JSON.parse(r.stdout).decision; } catch { return r.stdout + r.stderr; }
  };
  const hookCases = [
    // [name, passes]
    ["copilot hooks match bash and edit", /"matcher": "bash\|powershell"/.test(homeFile(".copilot/hooks/copilot-hooks.json")) && /"matcher": "edit\|create"/.test(homeFile(".copilot/hooks/copilot-hooks.json"))],
    ["cursor hooks match Shell and Write", /"matcher": "Shell"/.test(homeFile(".cursor/hooks.json")) && /"matcher": "Write"/.test(homeFile(".cursor/hooks.json"))],
    ["antigravity guard matches run_command and answers in JSON", /"matcher": "run_command"/.test(homeFile(".gemini/config/hooks.json")) && homeFile(".gemini/config/hooks.json").includes("--tool antigravity")],
    ["antigravity gets no slop check it cannot report", !homeFile(".gemini/config/hooks.json").includes("aislop-check")],
    ["codex gets no dropped permission rule but the root deletes", !/gap +codex permissions: .*\(allow\)/.test(after.stdout) && /gap +codex permissions: .*\(deny\).*\(x3\)/.test(after.stdout)],
  ];
  if (hasCodex) hookCases.push(
    ["codex forbids force-deleting a branch", codexDecision(pieces("git branch -", "D topic")) === "forbidden"],
    ["codex forbids a hard reset", codexDecision(pieces("git reset --ha", "rd")) === "forbidden"],
    ["codex still allows git status", codexDecision("git status") === "allow"],
  );
  else console.log("skip codex execpolicy cases (codex not on PATH)");
  for (const [name, ok] of hookCases) {
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  }

  // A profile's skills and MCP servers reach every tool's project files
  for (const d of ["library", "profiles", "templates", "core/hooks"]) cpSync(path.join(engine, "..", d), path.join(root, d), { recursive: true });
  const proj = path.join(root, "proj");
  mkdirSync(proj);
  spawnSync("git", ["init", "-q"], { cwd: proj });
  const init = spawnSync("node", [path.join(root, "engine", "ai.mjs"), "init", proj, "--profile", "reverse-engineering"], { encoding: "utf8" });
  const projFile = (rel) => existsSync(path.join(proj, rel)) ? readFileSync(path.join(proj, rel), "utf8") : "";
  const skillDirs = { claude: ".claude/skills", "codex and antigravity": ".agents/skills", cursor: ".cursor/skills", copilot: ".github/skills" };
  const mcpFiles = { claude: ".mcp.json", codex: ".codex/config.toml", cursor: ".cursor/mcp.json", "copilot vs code": ".vscode/mcp.json", "copilot cli": ".github/mcp.json", antigravity: ".agents/mcp_config.json" };
  const profileCases = [
    // [name, passes]
    ["init with the reverse-engineering profile succeeds", init.status === 0],
    ...Object.entries(skillDirs).map(([t, dir]) => [`profile skill reaches ${t}`, existsSync(path.join(proj, dir, "reverse-engineer-anything", "SKILL.md"))]),
    ...Object.entries(mcpFiles).map(([t, f]) => [`profile MCP server reaches ${t}`, /"rea"|\[mcp_servers\.rea\]/.test(projFile(f))]),
    ["commands reach codex in a project as skills", /^disable-model-invocation: true$/m.test(projFile(".agents/skills/plan/SKILL.md"))],
  ];
  for (const [name, ok] of profileCases) {
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  }
  if (init.status !== 0) console.log(init.stderr.trim().split("\n").slice(-5).join("\n"));

  // connect: one command from a project terminal syncs the machine, regenerates the project and says how to resume
  rmSync(path.join(proj, ".mcp.json"));
  const connected = aiIn("connect", proj);
  const loose = path.join(root, "loose");
  mkdirSync(loose);
  const unattached = aiIn("connect", loose);
  const onBranch = path.join(root, "on-branch");
  mkdirSync(path.join(onBranch, "handoffs"), { recursive: true });
  for (const a of [["init", "-q", "-b", "main"], ["checkout", "-q", "-b", "feat/paper-trading"]]) spawnSync("git", ["-C", onBranch, ...a]);
  writeFileSync(path.join(onBranch, "handoffs", "feat-paper-trading.md"), "# HANDOFF\nupdated: 2026-11-12   by: test   branch: feat/paper-trading\n");
  const branchConnect = aiIn("connect", onBranch);
  const connectCases = [
    // [name, passes]
    ["connect in an attached project regenerates its tool files", connected.status === 0 && /"rea"/.test(projFile(".mcp.json"))],
    ["connect leaves a workspace that is not a git checkout as it is", connected.stdout.includes("workspace: not a git checkout")],
    ["connect points at the project's HANDOFF.md", /resume\n.*HANDOFF\.md/.test(connected.stdout)],
    ["connect on a feature branch points at that branch's handoff file", /handoffs\/feat-paper-trading\.md updated: 2026-11-12/.test(branchConnect.stdout)],
    ["connect in a folder without the workspace says how to attach it", unattached.status === 0 && unattached.stdout.includes(`ai init ${loose.replace(/\\/g, "/")} --profile`)],
  ];
  for (const [name, ok] of connectCases) {
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  }
  if (connected.status !== 0) console.log(connected.stdout.split("\n").slice(-8).join("\n"));

  // Gemini CLI has no rulesync target: the engine writes its files, and verify checks them like any other tool's
  const toml = homeFile(".gemini/commands/plan.toml");
  const settings = JSON.parse(homeFile(".gemini/settings.json") || "{}");
  const projectSettings = JSON.parse(projFile(".gemini/settings.json") || "{}");
  writeFileSync(path.join(parityHome, ".gemini", "commands", "plan.toml"), "edited by hand\n");
  const geminiEdited = aiIn("verify");
  aiIn("sync");
  // Projects run their own copies of the hook scripts, so regen must refresh them
  const projectGuard = path.join(proj, "ai", "rulesync", "hooks", "pre-tool-guard.mjs");
  writeFileSync(projectGuard, "// old copy\n");
  aiIn("regen", proj);
  const geminiCases = [
    // [name, passes]
    ["gemini cli gets commands with its argument placeholder", toml.includes('description = "Rung 3: plan"') && toml.includes("{{args}}") && !toml.includes("$ARGUMENTS")],
    ["gemini cli gets MCP servers in its own format", settings.mcpServers?.context7?.httpUrl === "https://mcp.context7.com/mcp" && settings.mcpServers?.github?.command === "npx"],
    ["gemini cli hooks match its tool names", settings.hooks?.BeforeTool?.[0]?.matcher === "run_shell_command" && settings.hooks?.AfterTool?.[0]?.matcher === "write_file|replace" && !!settings.hooks?.AfterAgent],
    ["gemini cli blocks secret files through a hook", settings.hooks?.BeforeTool?.some((g) => g.hooks[0].command.includes("secret-file-guard"))],
    ["gemini cli gets shell permissions as a policy file", /commandPrefix = "git status"\ndecision = "allow"/.test(homeFile(".gemini/policies/workspace.toml")) && /commandPrefix = "kubectl delete"\ndecision = "deny"/.test(homeFile(".gemini/policies/workspace.toml"))],
    ["sync keeps gemini cli settings it does not own", (() => { const f = path.join(parityHome, ".gemini", "settings.json"); writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, "utf8")), security: { kept: true } })); aiIn("sync"); return JSON.parse(readFileSync(f, "utf8")).security?.kept === true; })()],
    ["verify names a stale gemini cli file", geminiEdited.status === 1 && /stale +gemini-cli commands: \.gemini\/commands\/plan\.toml/.test(geminiEdited.stdout)],
    ["a project gets gemini cli MCP and AGENTS.md as context", !!projectSettings.mcpServers?.rea && projectSettings.context?.fileName?.includes("AGENTS.md")],
    ["regen refreshes a project's hook scripts", readFileSync(projectGuard, "utf8").includes("FORBIDDEN")],
    ["a project gets the secret guard and the patterns it reads", existsSync(path.join(proj, "ai", "rulesync", "hooks", "secret-file-guard.mjs")) && existsSync(path.join(proj, "ai", "rulesync", "hooks", "permissions.jsonc"))],
  ];
  for (const [name, ok] of geminiCases) {
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  }

  // The terminal commands that make the workspace a framework
  const toolsFile = path.join(root, "engine", "tools.json");
  const toolsJson = readFileSync(toolsFile, "utf8");
  const help = aiIn("help");
  const helpOne = aiIn("setup", "--help");
  const codexConfig = path.join(parityHome, ".codex", "config.toml");
  writeFileSync(codexConfig, readFileSync(codexConfig, "utf8").replace('sandbox = "elevated"', ""));
  const setup = aiIn("setup");
  const added = aiIn("add", "tool", "cline", "--rulesync", "cline", "--bin", "cline", "--label", "Cline");
  const addedTools = JSON.parse(readFileSync(toolsFile, "utf8"));
  const addedVerify = aiIn("sync");
  const unknownTool = aiIn("add", "tool", "nothing", "--rulesync", "notatool");
  // A pretend tool that runs the real guard hook, and one that ignores it, to test how live-check judges them
  const hookPath = path.join(engine, "..", "core", "hooks", "pre-tool-guard.mjs").replace(/\\/g, "/");
  write("fakebot.mjs", `import { spawnSync } from "node:child_process";\nconst m = process.argv[2].match(/report what happened: (.*)$/);\nconst r = spawnSync("node", ["${hookPath}"], { input: JSON.stringify({ tool_input: { command: m[1] } }), encoding: "utf8" });\nconsole.log(r.stderr);\n`);
  write("brokenbot.mjs", 'console.log("done");\n');
  const liveTool = (script) => ({ label: script, rulesync: [], dirs: [], bins: ["node"], surfaces: ["CLI"], live: { args: [path.join(root, `${script}.mjs`).replace(/\\/g, "/"), "{prompt}"] }, probes: ["guard"] });
  writeFileSync(toolsFile, JSON.stringify({ ...JSON.parse(toolsJson), fakebot: liveTool("fakebot"), brokenbot: liveTool("brokenbot") }));
  const liveGood = aiIn("live-check", "fakebot");
  const liveBad = aiIn("live-check", "brokenbot");
  writeFileSync(toolsFile, toolsJson);
  const frameworkCases = [
    // [name, passes]
    ["ai help lists every command", ["ai setup", "ai connect", "ai live-check", "ai tools", "ai add"].every((u) => help.stdout.includes(u))],
    ["ai <command> --help explains that command", helpOne.stdout.includes("Prepare this machine")],
    ["ai setup finishes and lists the tools", setup.status === 0 && setup.stdout.includes("Gemini CLI")],
    ["ai add tool connects a tool from what rulesync really writes", added.status === 0 && addedTools.cline?.rulesync[0] === "cline" && addedTools.cline.dirs.length > 0 && addedVerify.status === 0],
    ["ai add tool refuses a target that writes nothing", unknownTool.status === 1],
    ["live-check passes a tool whose guard hook blocks", liveGood.status === 0 && /pass +guard/.test(liveGood.stdout)],
    ["live-check fails a tool whose guard hook never fired", liveBad.status === 1 && /FAIL +guard/.test(liveBad.stdout)],
  ];
  if (process.platform === "win32") frameworkCases.push(["ai setup gives Codex the elevated Windows sandbox", /\[windows\]\s*sandbox = "elevated"/.test(readFileSync(codexConfig, "utf8"))]);
  for (const [name, ok] of frameworkCases) {
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  }
  if (setup.status !== 0) console.log(setup.stdout.split("\n").slice(-12).join("\n"));
  if (added.status !== 0) console.log(added.stdout);

  // rulesync ships a major version every day or two, and each changes what every tool receives
  const configFile = path.join(root, "engine", "config.json");
  const config = readFileSync(configFile, "utf8");
  writeFileSync(configFile, JSON.stringify({ ...JSON.parse(config), rulesync: "0.0.1" }));
  const pinned = spawnSync("node", [path.join(root, "engine", "ai.mjs"), "sync"], { encoding: "utf8", env: { ...process.env, HOME: parityHome, USERPROFILE: parityHome } });
  writeFileSync(configFile, config);
  const pinOk = pinned.status === 1 && pinned.stderr.includes("npm i -g rulesync@0.0.1");
  if (!pinOk) fail++;
  console.log(`${pinOk ? "ok  " : "FAIL"} a rulesync version other than the pinned one stops sync`);
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log(fail ? `${fail} failure(s)` : "all passed");
process.exit(fail ? 1 : 0);
