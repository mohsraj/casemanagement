"""Build docs/requirements/traceability.md from docs/requirements/requirements.md.

Creates the register when it does not exist. When it exists, adds rows for new
requirement IDs and reports IDs that vanished from the spec; it never changes
existing rows (status is maintained by hand through /trace).

    python -I scripts/build_register.py
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = ROOT / "docs" / "requirements" / "requirements.md"
OUT = ROOT / "docs" / "requirements" / "traceability.md"

# Phase and track per requirement ID (from STATUS.md section-to-phase mapping and WORK_TRACKS.md).
def classify(rid: str, scope: str) -> tuple[str, str]:
    prefix, num = rid.split("-")
    n = int(num)
    if prefix == "ORG":
        return ("0-foundation", "core") if n <= 4 else ("2-intake", "intake")
    if prefix in ("IAM", "POL"):
        return "0-foundation", "core"
    if prefix == "REP":
        if n in (2, 3):
            return "0-foundation", "core"
        if n == 1:
            return "1-baseline", "timers"
        return "5-ops-reporting", "timers"
    if prefix == "INT":
        if n == 1:
            return "1-baseline", "intake"
        if n == 6:
            return "6-ai", "ai"
        return "2-intake", "intake"
    if prefix in ("COM", "ANO", "DET"):
        return "2-intake", "intake"
    if prefix == "RTE":
        return ("1-baseline", "intake") if n <= 3 else ("3-workflow-cases", "intake")
    if prefix == "SLA":
        return ("1-baseline", "timers") if n <= 4 else ("3-workflow-cases", "timers")
    if prefix == "CAS":
        return ("1-baseline", "workflow") if n == 1 else ("3-workflow-cases", "workflow")
    if prefix in ("WFL", "RUN"):
        return "3-workflow-cases", "workflow"
    if prefix in ("INV", "ETH", "AUD"):
        return "4-specialist", "specialist"
    if prefix == "OPS":
        return ("1-baseline", "platform") if n <= 5 else ("5-ops-reporting", "platform")
    if prefix == "NFR":
        return "5-ops-reporting", "platform"
    if prefix == "SUP":
        return "supplier", "supplier"
    if prefix in ("AIG", "AID"):
        return "6-ai", "ai"
    raise ValueError(rid)


ROW = re.compile(r"^\| ([A-Z]{3}-\d{2}) \| ([BPX]) \| ([^|]*) \| ([^|]*) \|$", re.M)
SECTION = re.compile(r"^## (\d{2})\s+(.*)$", re.M)


def parse_spec():
    text = SPEC.read_text(encoding="utf-8")
    rows = []
    section = "00"
    for line in text.splitlines():
        m = SECTION.match(line)
        if m:
            section = m.group(1)
            continue
        m = ROW.match(line)
        if m:
            rid, scope, label, _ = m.groups()
            rows.append((rid, scope, section, label.strip()))
    return rows


HEADER = """# Requirements traceability register

- **Spec version:** see `requirements.md`  ·  **Rows:** {count}  ·  **Generated:** {date} by `scripts/build_register.py`
- Status values, in order: `open`, `designed`, `in-progress`, `implemented`, `tested`, `accepted`, `deferred` (reason required).
- Phases: `0-foundation`, `1-baseline`, `2-intake`, `3-workflow-cases`, `4-specialist`, `5-ops-reporting`, `6-ai`, `supplier`.
- Only the owning Track moves a row. Update with `/trace`. Definition of done is agreed per section when the section is reached and recorded in Notes.
- Annex A coverage (spec section 20) is tracked in the second table.

## Requirements

| ID | Scope | Section | Label | Phase | Track | Design doc | Status | Test | Notes |
|---|---|---|---|---|---|---|---|---|---|
"""

ANNEX = """
## Annex A coverage (spec section 20)

| Row | Check | Requirement IDs | Position | Evidence | Owner | Review date |
|---|---|---|---|---|---|---|
| 1 | Structure | ORG-01, ORG-02, ORG-03 | unassessed | | | |
| 2 | Routing | RTE-01, RTE-02, RTE-03 | unassessed | | | |
| 3 | Timer | SLA-01, SLA-02, SLA-03 | unassessed | | | |
| 4 | Escalation | SLA-04 | unassessed | | | |
| 5 | Access and log | IAM-01, REP-02 | unassessed | | | |
| 6 | Reports | REP-01 | unassessed | | | |
| 7 | Hosting | OPS-01, OPS-02, SUP-04 | unassessed | | | |
| 8 | Integration | OPS-03 | unassessed | | | |
| 9 | Exit | OPS-04, OPS-05 | unassessed | | | |

Positions: `unassessed`, `compliant`, `compliant with reservations`, `noncompliant`. Leave unassessed until evidence exists.
"""


def main():
    import datetime
    rows = parse_spec()
    today = datetime.date.today().isoformat()
    if OUT.exists():
        existing = OUT.read_text(encoding="utf-8")
        have = set(re.findall(r"^\| ([A-Z]{3}-\d{2}) \|", existing, re.M))
        new = [r for r in rows if r[0] not in have]
        gone = sorted(have - {r[0] for r in rows})
        if gone:
            print("WARNING: in register but not in spec (mark withdrawn by hand):", ", ".join(gone))
        if not new:
            print("register up to date:", len(have), "rows")
            return 0
        lines = [f"| {rid} | {scope} | {sec} | {label} | {classify(rid, scope)[0]} | {classify(rid, scope)[1]} | | open | | added {today} |" for rid, scope, sec, label in new]
        marker = "\n## Annex A coverage"
        head, tail = existing.split(marker, 1)
        OUT.write_text(head.rstrip("\n") + "\n" + "\n".join(lines) + "\n" + marker + tail, encoding="utf-8")
        print("added", len(new), "rows:", ", ".join(r[0] for r in new))
        return 0
    out = [HEADER.format(count=len(rows), date=today)]
    for rid, scope, sec, label in rows:
        phase, track = classify(rid, scope)
        out.append(f"| {rid} | {scope} | {sec} | {label} | {phase} | {track} | | open | | |\n")
    out.append(ANNEX)
    OUT.write_text("".join(out), encoding="utf-8")
    print("wrote", OUT.relative_to(ROOT), "with", len(rows), "rows")
    return 0


if __name__ == "__main__":
    sys.exit(main())
