// Gemini CLI files. rulesync dropped this tool (Antigravity CLI replaced it upstream), so the engine writes them.
// Formats: geminicli.com/docs (hooks, custom-commands, subagents, policy-engine, configuration).
// It reads rules from ~/.gemini/GEMINI.md and skills from ~/.agents/skills, which other targets already write.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseFrontmatter, readJsonIf, walk, writeJson } from "./files.mjs";

const EVENT_NAMES = { preToolUse: "BeforeTool", postToolUse: "AfterTool", stop: "AfterAgent" };
const unquote = (s = "") => s.replace(/^"(.*)"$/, "$1");
const tomlString = (s) => JSON.stringify(s); // a JSON string is a valid TOML basic string

function write(file, text) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function mcpServers(roots) {
  const merged = {};
  for (const root of roots) Object.assign(merged, readJsonIf(path.join(root, "mcp.jsonc"))?.mcpServers);
  const servers = {};
  for (const [name, s] of Object.entries(merged)) {
    const env = s.env && Object.keys(s.env).length ? { env: s.env } : {};
    servers[name] = s.url
      ? { httpUrl: s.url, ...(s.headers ? { headers: s.headers } : {}) }
      : { command: s.command, args: s.args ?? [], ...env };
  }
  return servers;
}

function hooks(roots) {
  const events = {};
  for (const root of roots) {
    const config = readJsonIf(path.join(root, "hooks.jsonc"));
    Object.assign(events, config?.hooks, config?.["gemini-cli"]?.hooks);
  }
  const out = {};
  for (const [event, entries] of Object.entries(events)) {
    if (!EVENT_NAMES[event] || !entries.length) continue;
    out[EVENT_NAMES[event]] = entries.map(({ matcher, command }) => ({ ...(matcher ? { matcher } : {}), hooks: [{ type: "command", command }] }));
  }
  return out;
}

function writeCommands(roots, geminiDir) {
  for (const root of roots) {
    for (const f of walk(path.join(root, "commands"), (p) => p.endsWith(".md"))) {
      const { fm, body } = parseFrontmatter(readFileSync(f, "utf8"));
      const prompt = body.trim().replaceAll("$ARGUMENTS", "{{args}}");
      write(path.join(geminiDir, "commands", `${path.basename(f, ".md")}.toml`), `description = ${tomlString(unquote(fm?.description))}\nprompt = ${tomlString(prompt)}\n`);
    }
  }
}

function writeSubagents(roots, geminiDir) {
  for (const root of roots) {
    for (const f of walk(path.join(root, "subagents"), (p) => p.endsWith(".md"))) {
      const { fm, body } = parseFrontmatter(readFileSync(f, "utf8"));
      write(path.join(geminiDir, "agents", path.basename(f)), `---\nname: ${fm.name}\ndescription: ${JSON.stringify(unquote(fm.description))}\n---\n${body}`);
    }
  }
}

// Shell rules only: the secret-file-guard hook covers file paths. "x *", "x*" and "x" all become the prefix "x".
function writePolicies(roots, geminiDir) {
  const rules = {};
  for (const root of roots) Object.assign(rules, readJsonIf(path.join(root, "permissions.jsonc"))?.permission?.bash);
  const toml = Object.entries(rules).map(([pattern, action]) => {
    const prefix = pattern.replace(/\s*\*+$/, "");
    return `[[rule]]\ntoolName = "run_shell_command"\ncommandPrefix = ${tomlString(prefix)}\ndecision = "${action === "deny" ? "deny" : "allow"}"\npriority = ${action === "deny" ? 200 : 100}\n`;
  });
  write(path.join(geminiDir, "policies", "workspace.toml"), toml.join("\n"));
}

// outDir receives the files; settings already in readFrom are kept. Project policies are skipped: upstream issue #18186.
export function writeGeminiCli({ roots, outDir, readFrom = outDir, features, scope }) {
  const geminiDir = path.join(outDir, ".gemini");
  const settingsIn = path.join(readFrom, ".gemini", "settings.json");
  const settings = existsSync(settingsIn) ? readJsonIf(settingsIn) : {};
  let settingsChanged = false;
  if (features.includes("mcp")) { settings.mcpServers = mcpServers(roots); settingsChanged = true; }
  if (features.includes("hooks")) { settings.hooks = hooks(roots); settingsChanged = true; }
  if (features.includes("rules") && scope === "project") { settings.context = { ...settings.context, fileName: ["AGENTS.md", "GEMINI.md"] }; settingsChanged = true; }
  if (settingsChanged) writeJson(path.join(geminiDir, "settings.json"), settings);
  if (features.includes("commands")) writeCommands(roots, geminiDir);
  if (features.includes("subagents")) writeSubagents(roots, geminiDir);
  if (features.includes("permissions") && scope === "global") writePolicies(roots, geminiDir);
}
