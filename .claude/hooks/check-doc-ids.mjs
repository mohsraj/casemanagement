// PostToolUse hook for Edit/Write/MultiEdit on docs: warn when a document cites
// requirement IDs that do not exist in the generated spec.
import { readFileSync, existsSync } from "node:fs";
import { join, isAbsolute } from "node:path";

let input = "";
try { input = readFileSync(0, "utf8"); } catch { process.exit(0); }
let data;
try { data = JSON.parse(input); } catch { process.exit(0); }

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
let file = String(data?.tool_input?.file_path ?? "").replace(/\\/g, "/");
if (!/docs\/.*\.md$/.test(file) || /requirements\.md$/.test(file)) process.exit(0);
if (!isAbsolute(file)) file = join(root, file);
if (!existsSync(file)) process.exit(0);

const spec = join(root, "docs", "requirements", "requirements.md");
if (!existsSync(spec)) process.exit(0);

const known = new Set([...readFileSync(spec, "utf8").matchAll(/^\| ([A-Z]{3}-\d{2}) \|/gm)].map(m => m[1]));
const cited = new Set([...readFileSync(file, "utf8").matchAll(/\b([A-Z]{3}-\d{2})\b/g)].map(m => m[1]));
const unknown = [...cited].filter(id => !known.has(id));

if (unknown.length) {
  process.stdout.write(`Warning: ${file} cites requirement IDs not in the spec: ${unknown.join(", ")}\n`);
}
process.exit(0);
