"""Guided Trust mark: a pulli kolam, one unbroken line looping around four dots. Run: python3 kolam.py"""
import math
INK, PAPER, GREEN, AMBER, RED, GREY = "#111214", "#F4F4F5", "#1FAF55", "#F5B700", "#E5483E", "#8A909A"
P, R, SW, DR = 0.6, 36, 5.4, 5.0   # loop roundness, reach, line weight, dot size (100-unit grid)

def curve(rot, n=1440):
    pts = []
    for i in range(n + 1):
        t = 2 * math.pi * i / n; c = math.cos(2 * t)
        r = R * math.copysign(abs(c) ** P, c); a = t + rot
        pts.append((50 + r * math.cos(a), 50 + r * math.sin(a)))
    return pts

def loop_centre(rot):
    # area centroid of one loop, so each dot sits dead centre in its loop
    pts = [p for p in curve(rot, 2880)[:721]]  # t in [0, pi/2] traces... use one lobe: t in [-pi/4, pi/4]
    lobe = []
    for i in range(721):
        t = -math.pi / 4 + (math.pi / 2) * i / 720; c = math.cos(2 * t)
        r = R * abs(c) ** P; a = t + rot
        lobe.append((50 + r * math.cos(a), 50 + r * math.sin(a)))
    A = cx = cy = 0
    for (x0, y0), (x1, y1) in zip(lobe, lobe[1:] + lobe[:1]):
        k = x0 * y1 - x1 * y0; A += k; cx += (x0 + x1) * k; cy += (y0 + y1) * k
    return cx / (3 * A), cy / (3 * A)

def mark(rot, line, dot, lit_colour, lit=0):
    d = "M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in curve(rot)) + " Z"
    s = f'<path d="{d}" fill="none" stroke="{line}" stroke-width="{SW}" stroke-linejoin="round"/>'
    cx, cy = loop_centre(rot)
    for i in range(4):
        a = math.pi / 2 * i
        x = 50 + (cx - 50) * math.cos(a) - (cy - 50) * math.sin(a)
        y = 50 + (cx - 50) * math.sin(a) + (cy - 50) * math.cos(a)
        s += f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{DR}" fill="{lit_colour if i == lit else dot}"/>'
    return s

svg = lambda body, title: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><title>{title}</title>{body}</svg>\n'
tile = f'<rect width="100" height="100" rx="22" fill="{INK}"/>'

if __name__ == "__main__":
    import sys
    rot = math.pi / 4 if "diagonal" in sys.argv else 0
    tag = "-diagonal" if rot else ""
    open(f"kolam-icon{tag}.svg", "w").write(svg(tile + mark(rot, PAPER, PAPER, GREEN), "Guided Trust app icon"))
    open(f"kolam-mark-ink{tag}.svg", "w").write(svg(mark(rot, INK, INK, GREEN), "Guided Trust mark"))
    open(f"kolam-mark-light{tag}.svg", "w").write(svg(mark(rot, PAPER, PAPER, GREEN), "Guided Trust mark, on dark"))
    for name, c in [("verified", GREEN), ("caution", AMBER), ("stop", RED), ("unverified", GREY)]:
        open(f"kolam-state-{name}{tag}.svg", "w").write(svg(tile + mark(rot, PAPER, PAPER, c), f"Guided Trust, {name}"))
