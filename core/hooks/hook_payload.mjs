// What the hook scripts share: reading each tool's payload, and answering in the format each tool understands.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";

const toolFlag = process.argv.indexOf("--tool");
export const tool = toolFlag > 0 ? process.argv[toolFlag + 1] : "";

export function readPayload() {
  try { const raw = readFileSync(0, "utf8"); return raw.trim() ? JSON.parse(raw) : null; } catch { return null; }
}

// Copilot passes the tool arguments as a JSON string
export function parsedArgs(args) {
  if (typeof args !== "string") return args;
  try { return JSON.parse(args); } catch { return null; }
}

export function editedFiles(payload) {
  const files = new Set();
  const visit = (o) => {
    o = parsedArgs(o);
    if (!o || typeof o !== "object") return;
    for (const k of ["file_path", "filePath", "path", "TargetFile", "AbsolutePath"]) if (typeof o[k] === "string" && o[k]) files.add(o[k]);
    if (Array.isArray(o.edits)) for (const e of o.edits) visit(e);
    // Codex edits through apply_patch; the paths are inside the patch text
    if (typeof o.command === "string") for (const m of o.command.matchAll(/^\*\*\* (?:Add|Update) File: (.+?)\s*$/gm)) files.add(m[1]);
  };
  visit(payload);
  visit(payload?.tool_input);
  visit(payload?.toolInput);
  visit(payload?.toolArgs);
  visit(payload?.toolCall?.args);
  return [...files];
}

// Block the tool call. Antigravity blocks only on a JSON {"decision":"deny"} answer; Copilot also reads permissionDecision.
export function deny(message) {
  if (tool === "antigravity") {
    process.stdout.write(JSON.stringify({ decision: "deny", reason: message }));
    process.exit(0);
  }
  if (tool === "copilot") process.stdout.write(JSON.stringify({ permissionDecision: "deny", permissionDecisionReason: message }));
  process.stderr.write(message);
  process.exit(2);
}

// Send text to the agent after a tool ran. These tools read it as JSON context on stdout, not from exit 2.
const FEEDBACK = {
  copilot: (m) => ({ additionalContext: m }),
  cursor: (m) => ({ additional_context: m }),
  "gemini-cli": (m) => ({ hookSpecificOutput: { additionalContext: m } }),
};
export function feedback(message) {
  if (FEEDBACK[tool]) {
    process.stdout.write(JSON.stringify(FEEDBACK[tool](message)));
    process.exit(0);
  }
  process.stderr.write(message);
  process.exit(2);
}

// `ai live-check` plants this file in its scratch repo: the record proves a hook fired and keeps the real payload.
export function recordLiveCheck(hook, payload, result) {
  for (const dir of new Set([process.cwd(), payload?.cwd].filter(Boolean))) {
    const marker = path.join(dir, ".ai-live-check");
    if (!existsSync(marker)) continue;
    appendFileSync(marker, JSON.stringify({ hook, result, payload: JSON.stringify(payload).slice(0, 2000) }) + "\n");
    return;
  }
}
