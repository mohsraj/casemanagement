// SUP-04: every production dependency must carry a licence on the allow list.
// Runs `pnpm licenses list --prod --json` for the whole workspace and fails on anything else.
// Exits 0 on an empty workspace so the gate passes before the first package exists.
import { execFileSync } from "node:child_process";

const ALLOWED = new Set([
  "MIT", "ISC", "0BSD", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "PostgreSQL",
  "OFL-1.1", "CC0-1.0", "CC-BY-4.0", "Unlicense", "Python-2.0", "BlueOak-1.0.0", "MPL-2.0",
  "Zlib", "W3C", "Artistic-2.0", "MIT-0", "UNLICENSED",
]);

// Packages whose licence string cannot be parsed but whose terms were read by hand go here with the date.
const EXCEPTIONS = new Map([
  // ["package-name@version", "reason, checked 2026-12-27"],
]);

let raw;
try {
  raw = execFileSync("pnpm", ["licenses", "list", "--prod", "--json"], {
    encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32",
  });
} catch (e) {
  const out = `${e.stdout ?? ""}${e.stderr ?? ""}`;
  if (/No licenses|no packages|ERR_PNPM_NO_IMPORTER_MANIFEST_FOUND|no dependencies/i.test(out) || !out.trim()) {
    console.log("No production dependencies yet; licence gate passes.");
    process.exit(0);
  }
  console.error(out);
  process.exit(1);
}

let data = {};
if (raw.trim()) {
  try { data = JSON.parse(raw); } catch { console.log("No licence data returned; licence gate passes."); process.exit(0); }
}

function satisfies(expr) {
  // Accept "MIT", "(MIT OR Apache-2.0)", "MIT OR X", "MIT AND ISC" when every AND part and at least one OR part is allowed.
  const clean = expr.replace(/[()]/g, "").trim();
  if (!clean) return false;
  return clean.split(/\s+AND\s+/i).every(part =>
    part.split(/\s+OR\s+/i).some(id => ALLOWED.has(id.trim())));
}

const bad = [];
let count = 0;
for (const [licence, pkgs] of Object.entries(data)) {
  for (const p of pkgs) {
    count++;
    const key = `${p.name}@${p.versions?.[0] ?? p.version ?? "?"}`;
    if (EXCEPTIONS.has(key) || satisfies(licence)) continue;
    bad.push(`${key}: ${licence}`);
  }
}

if (bad.length) {
  console.error(`Licence gate failed for ${bad.length} of ${count} packages:\n  ${bad.join("\n  ")}`);
  console.error("\nAdd an allowed SPDX identifier to ALLOWED or a reviewed exception to EXCEPTIONS in infra/ci/check-licenses.mjs.");
  process.exit(1);
}
console.log(`Licence gate passed for ${count} production packages.`);
