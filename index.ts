#!/usr/bin/env node
// jasor: Reads one regular expression per line and reports nested quantifiers, overlapping alternations and invalid syntax.
// Usage: node index.ts [--json] [--quiet] [--max N] FILE [FILE ...]
// Exit status: 0 nothing found, 1 findings, 2 a file could not be read.
// Needs Node.js 22.18 or newer (runs TypeScript directly). MIT License. See LICENSE.
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";

export type Finding = { line: number; message: string };

const NESTED = /\((?:[^()\\]|\\.)*[+*}]\)[+*{]/;
const ALT = /\(((?:[^()|\\]|\\.)+)\|((?:[^()|\\]|\\.)+)\)[+*]/;

export function check(text: string, base = "."): Finding[] {
  const out: Finding[] = [];
  text.split(/\r?\n/).forEach((pattern, i) => {
    if (!pattern.trim() || pattern.startsWith("#")) return;
    const line = i + 1;
    try {
      new RegExp(pattern);
    } catch (e) {
      out.push({ line, message: "invalid pattern: the RegExp constructor rejects it" });
      return;
    }
    if (NESTED.test(pattern)) out.push({ line, message: "nested quantifier can backtrack exponentially" });
    const alt = pattern.match(ALT);
    if (alt && (alt[1] === alt[2] || alt[1].startsWith(alt[2]) || alt[2].startsWith(alt[1]))) {
      out.push({ line, message: `quantified alternation '${alt[1]}|${alt[2]}' has overlapping branches` });
    }
  });
  return out;
}

export function main(argv: string[]): number {
  const files: string[] = [];
  let json = false;
  let quiet = false;
  let max = 0;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") json = true;
    else if (a === "--quiet") quiet = true;
    else if (a === "--max") max = Number(argv[++i] ?? "0");
    else files.push(a);
  }
  if (files.length === 0 || Number.isNaN(max)) {
    console.error("usage: node index.ts [--json] [--quiet] [--max N] FILE [FILE ...]");
    return 2;
  }
  let total = 0;
  for (const f of files) {
    let text: string;
    try {
      text = readFileSync(f === "-" ? 0 : f, "utf8");
    } catch (e) {
      console.error(`jasor: ${f}: ${(e as Error).message}`);
      return 2;
    }
    const found = check(text, f === "-" ? "." : dirname(f));
    found.sort((x, y) => x.line - y.line || (x.message < y.message ? -1 : x.message > y.message ? 1 : 0));
    for (const x of found) {
      total++;
      if (!quiet) console.log(json ? JSON.stringify({ file: f, line: x.line, message: x.message }) : `${f}:${x.line}: ${x.message}`);
      if (max && total >= max) return 1;
    }
  }
  return total ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
