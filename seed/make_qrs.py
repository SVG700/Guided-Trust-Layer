"""Write seed/qr/<name>.png for every demo QR string, plus one printable sheet (seed/qr/sheet.html).

Run: backend/.venv/bin/python seed/make_qrs.py
"""
import html
import json
import pathlib

import qrcode

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / "qr"
OUT.mkdir(exist_ok=True)
qrs = json.loads((ROOT / "scenes.json").read_text())["qrs"]

cells = []
for name, raw in qrs.items():
    qrcode.make(raw, box_size=10, border=4).save(OUT / f"{name}.png")
    cells.append(f'<figure><img src="{name}.png" alt="{name}"><figcaption>{html.escape(name)}<br>'
                 f"<small>DEMO ONLY: not a real payee</small></figcaption></figure>")

(OUT / "sheet.html").write_text(
    "<!doctype html><meta charset=utf-8><title>Demo QR sheet</title>"
    "<style>body{font-family:sans-serif;display:grid;grid-template-columns:repeat(2,1fr);gap:24px}"
    "img{width:100%}figure{margin:0;text-align:center;border:1px dashed #999;padding:8px}</style>"
    + "".join(cells))
print(f"wrote {len(qrs)} QR codes and sheet.html to {OUT}")
