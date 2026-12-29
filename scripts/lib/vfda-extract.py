#!/usr/bin/env python3
"""Read the VFDA data-collection workbook into JSON for scripts/import-vfda-data.mjs.

Usage: python3 -I scripts/lib/vfda-extract.py <workbook.xlsx> <out.json>

Three sheets are read, values only (no formulas):
  - "Mẫu nhập Location": header on row 6, data from row 7;
  - "Mẫu nhập Ảnh": header on row 4, data from row 5;
  - "Danh mục tỉnh": header on row 1, data from row 2.
A row whose first cell is "VÍ DỤ" (the format example) is skipped, and so is an empty row or, in the province sheet,
a row without a numeric province_id (the source note under the table). The JSON is written where the caller says:
the import script puts it in a temporary folder of the operating system, never in the repository, and removes it.
"""
import datetime
import json
import sys

try:
    import openpyxl
except ImportError:  # the caller falls back to `uv run --with openpyxl`
    sys.stderr.write("openpyxl is not installed for this python3\n")
    sys.exit(3)

SHEETS = {
    "locations": ("Mẫu nhập Location", 6),
    "images": ("Mẫu nhập Ảnh", 4),
    "provinces": ("Danh mục tỉnh", 1),
}


def plain(value):
    if isinstance(value, (datetime.date, datetime.datetime, datetime.time)):
        return value.isoformat()
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def is_example(first):
    return isinstance(first, str) and first.strip().casefold() == "ví dụ".casefold()


def read_sheet(wb, name, header_row):
    if name not in wb.sheetnames:
        raise SystemExit(f'sheet "{name}" not found')
    ws = wb[name]
    headers = [plain(ws.cell(header_row, c).value) for c in range(1, ws.max_column + 1)]
    rows = []
    for r in range(header_row + 1, ws.max_row + 1):
        values = [plain(ws.cell(r, c).value) for c in range(1, ws.max_column + 1)]
        if all(v is None for v in values) or is_example(values[0]):
            continue
        cells = {h: v for h, v in zip(headers, values) if h}
        rows.append({"row": r, "cells": cells})
    return rows


def main():
    if len(sys.argv) != 3:
        raise SystemExit("usage: vfda-extract.py <workbook.xlsx> <out.json>")
    wb = openpyxl.load_workbook(sys.argv[1], data_only=True, read_only=False)
    out = {key: read_sheet(wb, name, header) for key, (name, header) in SHEETS.items()}
    # Only rows that hold a location (a name) or a numeric province id are data
    out["locations"] = [r for r in out["locations"] if r["cells"].get("name_vi") or r["cells"].get("name_en")]
    out["images"] = [r for r in out["images"] if r["cells"].get("slug") or r["cells"].get("Tên địa điểm (name_en)")]

    def numeric(v):
        try:
            return float(v) == int(float(v))
        except (TypeError, ValueError):
            return False

    out["provinces"] = [r for r in out["provinces"] if numeric(r["cells"].get("province_id"))]
    with open(sys.argv[2], "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False)


if __name__ == "__main__":
    main()
