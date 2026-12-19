#!/usr/bin/env python3
"""Extracts text from the generated PDFs and validates the zip for the copy gate.

Reads  docs/qa/pdf-output/{letter.pdf,timeline.pdf,pack.zip}
Writes docs/qa/pdf-text/{letter.txt,timeline.txt,zip-check.txt}
"""
import io
import os
import sys
import zipfile

import pymupdf

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PDF_OUT = os.path.join(ROOT, "docs", "qa", "pdf-output")
TEXT_OUT = os.path.join(ROOT, "docs", "qa", "pdf-text")
os.makedirs(TEXT_OUT, exist_ok=True)


def extract(pdf_path: str, out_name: str) -> tuple[int, int]:
    doc = pymupdf.open(pdf_path)
    pages = doc.page_count
    text = "\n\n".join(page.get_text() for page in doc)
    out = os.path.join(TEXT_OUT, out_name)
    with open(out, "w", encoding="utf-8") as fh:
        fh.write(text)
    return pages, len(text.strip())


def main() -> int:
    ok = True
    letter = os.path.join(PDF_OUT, "letter.pdf")
    timeline = os.path.join(PDF_OUT, "timeline.pdf")
    zpath = os.path.join(PDF_OUT, "pack.zip")

    for src, name in [(letter, "letter.txt"), (timeline, "timeline.txt")]:
        if not os.path.exists(src):
            print(f"MISSING {src}")
            ok = False
            continue
        pages, chars = extract(src, name)
        print(f"extracted {os.path.basename(src)}: pages={pages} chars={chars}")
        if pages < 1 or chars < 400:
            print(f"FAIL {src}: too little text")
            ok = False

    lines = []
    if os.path.exists(zpath):
        with zipfile.ZipFile(zpath) as z:
            bad = z.testzip()
            names = z.namelist()
            lines.append(f"zip entries: {names}")
            lines.append(f"zip testzip: {bad}")
            if bad is not None or len(names) != 2:
                ok = False
            for n in names:
                data = z.read(n)
                lines.append(f"{n}: {len(data)} bytes, header={data[:5]!r}")
                if not data.startswith(b"%PDF-"):
                    ok = False
    else:
        print("MISSING pack.zip")
        ok = False
    with open(os.path.join(TEXT_OUT, "zip-check.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    print("\n".join(lines))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
