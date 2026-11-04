// File helpers shared by the engine modules. Node built-ins only.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export function stripJsonc(text) {
  text = text.replace(/^﻿/, ""); // Windows PowerShell 5.1 and Notepad write a UTF-8 BOM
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
export function readJson(file) { return JSON.parse(stripJsonc(readFileSync(file, "utf8"))); }
export function readJsonIf(file, fallback = null) { return existsSync(file) ? readJson(file) : fallback; }
export function writeJson(file, obj) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(obj, null, 2) + "\n"); }
export function fwd(p) { return p.replace(/\\/g, "/"); }
export function walk(dir, filter = () => true, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, filter, acc); else if (filter(p)) acc.push(p);
  }
  return acc;
}
export function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { fm: null, body: text };
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  return { fm, body: m[2] };
}
