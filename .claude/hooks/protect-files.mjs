// PreToolUse hook for Edit/Write/MultiEdit: block edits to generated or source-of-record files.
// Exit code 2 blocks the tool call and feeds stderr back to Claude.
import { readFileSync } from "node:fs";

let input = "";
try { input = readFileSync(0, "utf8"); } catch { process.exit(0); }
let data;
try { data = JSON.parse(input); } catch { process.exit(0); }

const file = String(data?.tool_input?.file_path ?? "").replace(/\\/g, "/");
if (!file) process.exit(0);

const rules = [
  {
    test: /\.docx$/,
    msg: "Word files under docs/requirements/original are an archive of what we received. The live spec is docs/requirements/requirements.md.",
  },
  {
    test: /(^|\/)\.env(\.|$)/,
    msg: "Do not write secrets files from Claude Code. Use .env.example for documented placeholders.",
  },
];

for (const r of rules) {
  if (r.test.test(file)) {
    process.stderr.write(`Blocked: ${r.msg}\n`);
    process.exit(2);
  }
}
process.exit(0);
