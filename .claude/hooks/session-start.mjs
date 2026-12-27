// SessionStart hook: print the current project status so Claude orients itself.
// stdout from a SessionStart hook is added to Claude's context.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const status = join(root, "docs", "STATUS.md");
if (existsSync(status)) {
  process.stdout.write("## docs/STATUS.md\n\n" + readFileSync(status, "utf8") + "\n");
} else {
  process.stdout.write("docs/STATUS.md is missing. Create it before continuing.\n");
}
process.stdout.write("\nReminder: work on one track (docs/WORK_TRACKS.md). Read docs/tracks/<key>.md first.\n");
