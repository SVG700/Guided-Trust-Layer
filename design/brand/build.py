"""Guided Trust Layer identity: "the fourth corner". Writes every SVG in this folder.

A UPI QR carries finder squares in three corners so a camera can find it. The fourth corner is empty.
Our mark fills it: a round ring (people, a place) holding a lit dot (this payee, checked), next to three machine corners.

Run: python3 build.py   (needs fonttools: pip install fonttools)
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen, replayRecording
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen

HERE = Path(__file__).parent
FONT = HERE.parents[1] / "web/node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff"

# Palette
OBSIDIAN, CHARCOAL, PLATINUM, SILVER = "#0B0A09", "#1A1714", "#EEEFF1", "#DCDEE2"
CHALK, INK = "#F6F2EA", "#121110"
LAMP, LAMP_GLOW, LAMP_DEEP = "#FF8A3D", "#FFAE66", "#C4561C"   # LAMP on dark, LAMP_DEEP on silver
STATES = {"verified": "#4ADE80", "caution": "#FFC53D", "stop": "#FF6B6B", "unverified": "#B6BDD6"}

# Symbol on a 16-unit grid: a finder is 7 modules (1-module ring, 1 gap, 3-module core), corners 2 modules apart.
def symbol(line, lit, x=0.0, y=0.0, s=1.0):
    g = []
    for cx, cy in ((0, 0), (9, 0), (0, 9)):
        g.append(f'<rect x="{cx + .5}" y="{cy + .5}" width="6" height="6" rx=".8" fill="none" stroke="{line}" stroke-width="1"/>'
                 f'<rect x="{cx + 2}" y="{cy + 2}" width="3" height="3" rx=".25" fill="{line}"/>')
    # A circle reads smaller than a square of the same width, so ring and dot overshoot a touch.
    # The fourth corner is round and lit: the one corner a QR can't fill by itself.
    g.append(f'<circle cx="12.5" cy="12.5" r="3.13" fill="none" stroke="{lit}" stroke-width="1.04"/>'
             f'<circle cx="12.5" cy="12.5" r="1.72" fill="{lit}"/>')
    return f'<g transform="translate({x:.3f} {y:.3f}) scale({s:.5f})">{"".join(g)}</g>'

# Wordmark: Instrument Serif (the app's display face), outlined; the i of "Guided" takes the lit dot.
def wordmark(text="Guided Trust Layer", track=0.012):
    f = TTFont(FONT); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f["head"].unitsPerEm
    cap = f["OS/2"].sCapHeight or 700
    x, paths, dot = 0.0, [], None
    for i, ch in enumerate(text):
        name = cmap[ord(ch)]; rec = RecordingPen(); gs[name].draw(rec)
        contours, cur = [], []
        for op in rec.value:
            cur.append(op)
            if op[0] in ("closePath", "endPath"): contours.append(cur); cur = []
        if ch == "i" and dot is None:   # drop the tittle, keep where it was
            def top(c): b = BoundsPen(gs); replayRecording(c, b); return b.bounds
            bounds = [top(c) for c in contours]; k = max(range(len(bounds)), key=lambda j: bounds[j][1])
            bx0, by0, bx1, by1 = bounds[k]; dot = (x + (bx0 + bx1) / 2, (by0 + by1) / 2, (bx1 - bx0) / 2 * 1.12)
            contours.pop(k)
        pen = SVGPathPen(gs)
        for c in contours: replayRecording(c, pen)
        d = pen.getCommands()
        if d: paths.append(f'<path transform="translate({x:.1f} 0)" d="{d}"/>')
        x += gs[name].width + track * upm
    width = x - track * upm
    return paths, dot, width, cap, upm

def svg(w, h, body, title):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.2f} {h:.2f}"><title>{title}</title>{body}</svg>\n'

def wordmark_svg(ink, lit):
    paths, (dx, dy, dr), width, cap, upm = wordmark()
    asc, desc = cap * 1.36, upm * 0.24
    body = (f'<g transform="translate(0 {asc:.1f}) scale(1 -1)" fill="{ink}">{"".join(paths)}'
            f'<circle cx="{dx:.1f}" cy="{dy:.1f}" r="{dr:.1f}" fill="{lit}"/></g>')
    return body, width, asc + desc, asc, cap

def lockups(ink, lit, line, tag, title):
    wm, ww, wh, base, cap = wordmark_svg(ink, lit)
    (HERE / f"wordmark-{tag}.svg").write_text(svg(ww, wh, wm, f"{title} wordmark"))
    # Horizontal: symbol is 1.32 cap heights tall, centred on the capitals; gap = 0.5 symbol.
    S = cap * 1.32; s = S / 16; gap = S * 0.5; top = base - cap / 2 - S / 2
    body = symbol(line, lit, 0, top, s) + f'<g transform="translate({S + gap:.1f} 0)">{wm}</g>'
    (HERE / f"lockup-{tag}.svg").write_text(svg(S + gap + ww, wh, body, title))
    # Stacked: symbol 2.6 cap heights, wordmark centred under it.
    S2 = cap * 2.6; s2 = S2 / 16; W = max(S2, ww)
    body = symbol(line, lit, (W - S2) / 2, 0, s2) + f'<g transform="translate({(W - ww) / 2:.1f} {S2 + cap * 0.55:.1f})">{wm}</g>'
    (HERE / f"lockup-stacked-{tag}.svg").write_text(svg(W, S2 + cap * 0.55 + wh, body, title))

def app_icon(lit=LAMP, name="app-icon.svg", title="Guided Trust Layer app icon"):
    # 1024 tile; the symbol sits in Android's 66% safe zone. The lamp's light pools behind the fourth corner.
    S = 560; o = (1024 - S) / 2; s = S / 16; lx = o + 12.5 * s
    defs = (f'<defs><radialGradient id="lamp" cx="{lx:.0f}" cy="{lx:.0f}" r="520" gradientUnits="userSpaceOnUse">'
            f'<stop offset="0" stop-color="{lit}" stop-opacity=".34"/><stop offset=".55" stop-color="{lit}" stop-opacity=".08"/>'
            f'<stop offset="1" stop-color="{lit}" stop-opacity="0"/></radialGradient>'
            f'<linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{CHARCOAL}"/><stop offset="1" stop-color="{OBSIDIAN}"/></linearGradient></defs>')
    body = (defs + '<rect width="1024" height="1024" rx="228" fill="url(#tile)"/><rect width="1024" height="1024" rx="228" fill="url(#lamp)"/>'
            + symbol(CHALK, lit, o, o, s))
    (HERE / name).write_text(svg(1024, 1024, body, title))

if __name__ == "__main__":
    (HERE / "symbol-dark.svg").write_text(svg(16, 16, symbol(CHALK, LAMP), "Guided Trust Layer symbol, on dark"))
    (HERE / "symbol-silver.svg").write_text(svg(16, 16, symbol(INK, LAMP_DEEP), "Guided Trust Layer symbol, on silver"))
    (HERE / "symbol-mono.svg").write_text(svg(16, 16, symbol("currentColor", "currentColor"), "Guided Trust Layer symbol, one colour"))
    lockups(CHALK, LAMP, CHALK, "dark", "Guided Trust Layer")
    lockups(INK, LAMP_DEEP, INK, "silver", "Guided Trust Layer")
    lockups("currentColor", "currentColor", "currentColor", "mono", "Guided Trust Layer")
    app_icon()
    for k, c in STATES.items():   # in the app the lit dot carries the verdict colour, nothing else does
        app_icon(c, f"state-{k}.svg", f"Guided Trust Layer, {k}")
    print("ok", sorted(p.name for p in HERE.glob("*.svg")))
