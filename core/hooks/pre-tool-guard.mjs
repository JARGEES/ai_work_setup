#!/usr/bin/env node
// preToolUse guard: block obviously destructive shell commands.
// Reads the hook payload from stdin (JSON; shape differs per tool), extracts the command
// string wherever it is, and exits 2 with a reason if it matches a forbidden pattern.
// Exit 0 = allow. Never throws: an unparseable payload is allowed through.
// --tool <name> picks how the block is answered (see hook_payload.mjs).

import { deny, parsedArgs, readPayload, recordLiveCheck } from "./hook_payload.mjs";

const FORBIDDEN = [
  [/\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)[a-zA-Z]*\s+(\/|~|\$HOME|[A-Za-z]:\\)(\s|$|["'])/, "recursive delete of a root/home path"],
  [/\bgit\s+push\b[^|;&]*\s--force(?!-with-lease)\b/, "force push (use --force-with-lease only with explicit permission)"],
  [/\bgit\s+push\b[^|;&]*\s-f\b/, "force push"],
  [/\bgit\s+reset\s+--hard\b/, "git reset --hard discards uncommitted work"],
  [/\bgit\s+clean\s+-[a-zA-Z]*[fd][a-zA-Z]*/, "git clean removes untracked files"],
  [/\bgit\s+checkout\s+--\s+\.\s*$/, "git checkout -- . discards all uncommitted changes"],
  [/\bgit\s+branch\s+-D\b/, "force-deleting a branch"],
  [/\bgit\s+push\b[^|;&]*--delete\b/, "deleting a remote branch or tag"],
  // SQL statements only count when a database client is actually being invoked
  [/\b(psql|mysql|mariadb|sqlite3|sqlcmd|clickhouse-client|cqlsh)\b[^|;&]*\b(drop\s+(table|database|schema)|truncate\s+table)\b/i, "destructive SQL via a database client"],
  [/\b(terraform|tofu)\s+(apply|destroy)\b(?![^|;&]*-target)/, "terraform apply/destroy"],
  [/\bkubectl\s+delete\b/, "kubectl delete"],
  [/\bcurl\b[^|;&]*\|\s*(ba)?sh\b/, "piping a download into a shell"],
  [/\bchmod\s+(-R\s+)?777\b/, "world-writable permissions"],
  [/\b(mkfs|dd\s+if=|:\(\)\s*\{)/, "disk/format or fork bomb"],
];

function extractCommand(payload) {
  if (!payload || typeof payload !== "object") return "";
  const candidates = [
    payload.tool_input?.command,           // Claude Code, Codex
    parsedArgs(payload.toolArgs)?.command, // Copilot
    payload.toolCall?.args?.CommandLine,   // Antigravity
    payload.toolInput?.command,
    payload.command,                        // generic
    payload.input?.command,
    payload.tool?.input?.command,
    payload.arguments?.command,
  ];
  for (const c of candidates) if (typeof c === "string") return c;
  // Fall back to a shallow scan for any string field named *command*
  for (const [k, v] of Object.entries(payload)) {
    if (/command/i.test(k) && typeof v === "string") return v;
    if (v && typeof v === "object") {
      for (const [k2, v2] of Object.entries(v)) if (/command/i.test(k2) && typeof v2 === "string") return v2;
    }
  }
  return "";
}

const payload = readPayload();

let cmd = extractCommand(payload);
if (!cmd) process.exit(0);
// Ignore heredoc bodies (file contents being written) so prose about dangerous commands is not blocked.
cmd = cmd.replace(/<<-?\s*['"]?([A-Za-z_]\w*)['"]?[^\n]*\n[\s\S]*?\n\1(?=\s*$|\n)/g, "<<HEREDOC");

for (const [re, reason] of FORBIDDEN) {
  if (re.test(cmd)) {
    recordLiveCheck("guard", payload, "blocked");
    deny(
      `Blocked by workspace guard: ${reason}.\nCommand: ${cmd}\n` +
      `If this is intended, ask the user for explicit permission in this session, then run it with the guard acknowledged.\n`
    );
  }
}
recordLiveCheck("guard", payload, "allowed");
process.exit(0);
