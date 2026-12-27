"""One-time import of the original Word specification into Markdown.

Used on 2026-12-27 to create docs/requirements/requirements.md. Since then the
Markdown file IS the source of truth and is edited directly; this script is kept
only to import a new Word document if one is ever supplied. It writes to
docs/requirements/imported.md so it never overwrites the live spec:

    python -I scripts/extract_requirements.py
"""
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "docs" / "requirements" / "original" / "Complaint_Oversight_Requirements.docx"
OUT = ROOT / "docs" / "requirements" / "imported.md"

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
REQ_ID = re.compile(r"^([A-Z]{3}-\d{2})\s+·\s+([BPX])(.*)$")


def para_text(p):
    return "".join(t.text or "" for t in p.iter(f"{W}t")).strip()


def para_style(p):
    s = p.find(f"{W}pPr/{W}pStyle")
    return s.get(f"{W}val") if s is not None else ""


def cell_text(tc):
    return " ".join(filter(None, (para_text(p) for p in tc.iter(f"{W}p")))).strip()


def md_escape(s):
    return s.replace("|", "\\|")


def main():
    with zipfile.ZipFile(SRC) as z:
        body = ET.fromstring(z.read("word/document.xml")).find(f"{W}body")

    lines = [
        "<!-- Imported from the Word document by scripts/extract_requirements.py. Merge into requirements.md by hand. -->",
        "",
    ]
    section = None
    for el in body:
        tag = el.tag.replace(W, "")
        if tag == "p":
            text = para_text(el)
            if not text:
                continue
            style = para_style(el)
            if style == "Title":
                lines += [f"# {text}", ""]
            elif style == "Heading1":
                m = re.match(r"^(\d{2})\s+(.*)$", text)
                section = m.group(1) if m else None
                lines += [f"## {text}", ""]
            elif style == "Heading2":
                lines += [f"### {text}", ""]
            else:
                # "Label   body" callouts use a run of spaces as a separator.
                m = re.match(r"^([A-Z][^\s]*(?: [a-z]+)*?)\s{2,}(.+)$", text)
                if m:
                    lines += [f"**{m.group(1)}.** {m.group(2)}", ""]
                else:
                    lines += [text, ""]
        elif tag == "tbl":
            rows = []
            for tr in el.iter(f"{W}tr"):
                rows.append([cell_text(tc) for tc in tr.findall(f"{W}tc")])
            if not rows:
                continue
            header = rows[0]
            is_req_table = header and header[0].startswith("ID")
            if is_req_table:
                lines.append("| ID | Scope | Label | Requirement |")
                lines.append("|---|---|---|---|")
                for r in rows[1:]:
                    if len(r) < 2:
                        continue
                    m = REQ_ID.match(r[0])
                    if m:
                        rid, scope, label = m.group(1), m.group(2), m.group(3).strip()
                    else:
                        rid, scope, label = r[0], "", ""
                    lines.append(f"| {rid} | {scope} | {md_escape(label)} | {md_escape(r[1])} |")
            else:
                lines.append("| " + " | ".join(md_escape(c) for c in header) + " |")
                lines.append("|" + "---|" * len(header))
                for r in rows[1:]:
                    lines.append("| " + " | ".join(md_escape(c) for c in r) + " |")
            lines.append("")

    OUT.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")
    ids = re.findall(r"^\| ([A-Z]{3}-\d{2}) \|", OUT.read_text(encoding="utf-8"), flags=re.M)
    print(f"wrote {OUT.relative_to(ROOT)}: {len(ids)} requirement rows")
    return 0


if __name__ == "__main__":
    sys.exit(main())
