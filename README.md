# jasor

jasor checks regular expression lists for patterns prone to catastrophic backtracking: a small TypeScript CLI tool with no dependencies that exits non-zero when it finds any.

Reads one regular expression per line and reports nested quantifiers, overlapping alternations and invalid syntax.

## Install

```sh
git clone https://github.com/gomyx/jasor
cd jasor
```

It needs Node.js 22.18 or newer, which runs TypeScript directly; the whole tool is `index.ts`.

## Usage

```sh
node index.ts sample.txt
```

Pass several files at once, or `-` to read standard input. From your own code:

```ts
import { readFileSync } from "node:fs";
import { check } from "./index.ts";

for (const f of check(readFileSync("sample.txt", "utf8"))) console.log(f.line, f.message);
```

## What it checks

- A quantified group ending in a quantifier, such as `(a+)+`.
- A quantified alternation with overlapping branches, such as `(a|a)*`.
- A pattern that JavaScript's RegExp rejects.

## Options

| Option | Effect |
|---|---|
| `--json` | print one JSON object per finding |
| `--quiet` | print nothing; only set the exit status |
| `--max N` | stop after N findings |

## Example

Running it on the `sample.txt` file in this repository prints:

```text
sample.txt:2: nested quantifier can backtrack exponentially
sample.txt:3: nested quantifier can backtrack exponentially
sample.txt:4: quantified alternation 'foo|foo' has overlapping branches
sample.txt:5: invalid pattern: the RegExp constructor rejects it
```

## Exit status

`0` when nothing is found, `1` when there are findings, `2` when a file cannot be read.

## Use in CI

Run `node index.ts <files>` as a build step. The job fails when jasor finds patterns prone to catastrophic backtracking in your regular expression lists, and the log shows each file and line. Add `--json` if another tool reads the output.

## Design

- Findings are sorted by line, so two runs over the same input print the same report.
- Findings go to standard output and errors to standard error.
- No network access, no configuration file and no dependencies; flags only.

## FAQ

**Does it change my files?**
No. jasor only reads its input and never writes to it.

**Can it check many files at once?**
Yes. Pass them all on the command line; the exit status covers the whole run.

## Background

Backtracking engines can take exponential time on nested quantifiers when a match fails. JavaScript, Python and PCRE all use backtracking engines; RE2 and Rust's regex crate do not. One crafted input can pin a CPU; this is called ReDoS. The slow case is usually the failing match, so tests with valid input never notice.

## Limitations

It flags common shapes; a clean report is not a proof of linear time.

## License

MIT. See [LICENSE](LICENSE).
