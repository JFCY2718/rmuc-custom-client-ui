"""Top-down render of the RMUC 2027 battlefield for the tactical map.

    blender -b -P scripts/art/field.py -- src/assets/season27/field.webp [samples] [pixels per metre]

Outlines are in map units, 40 per metre, origin at the top-left corner of the 28 m x 15 m
field, traced from figures 4-4, 4-5 and 4-8 to 4-38 of the competition rules V1.1.0. Only the red
half is listed; the blue half is the same half turned by 180 degrees. The camera is
orthographic, so a position in metres maps linearly onto the picture.
"""

import math
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).parent))
import kit  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1 :]
OUT = Path(args[0]).resolve()
SAMPLES = int(args[1]) if len(args) > 1 else 96
DENSITY = int(args[2]) if len(args) > 2 else 80

# Exactly 28:15. The map and the calibration page both place points by percentage.
kit.reset(SAMPLES, 28 * DENSITY, 15 * DENSITY, False)

# Painted boards, rubber matting and bare steel, all near neutral. The ground lines are dull
# paint, so that who holds a position, drawn on top by the client, is always the stronger colour.
# Only the bases and outposts carry lamps.
FLOOR = kit.surface("floor", "#2b2e31", 0.78, wear=0.1, grain=0.5, edge=0.02, dirt=0.5)
DECK = kit.surface("deck", "#4b5054", 0.62, wear=0.45, grain=0.4, edge=0.02, dirt=0.55)
RAMP = kit.surface("ramp", "#3a3f43", 0.7, wear=0.35, grain=0.45, edge=0.02, dirt=0.5)
WALL = kit.surface("wall", "#868a88", 0.55, 0.1, wear=0.8, grain=0.35, edge=0.02, dirt=0.6)
PALE = kit.surface("pale", "#9c9f9b", 0.5, 0.1, wear=0.9, grain=0.35, edge=0.02, dirt=0.6)
DARK = kit.surface("dark", "#17191b", 0.42, 0.6, wear=0.7, grain=0.4, edge=0.015, dirt=0.5)
STEEL = kit.surface("steel", "#5a6066", 0.36, 0.9, wear=0.7, grain=0.5, edge=0.015, dirt=0.6)
GLASS = kit.surface("glass", "#5f7682", 0.12, 0.2, grain=0.1, edge=0.02)
PAINT = kit.surface("marking", "#d6d8d6", 0.7, grain=0.55, edge=0.02, dirt=0.3)
SEAM = kit.surface("seam", "#191b1d", 0.85, edge=0.02)
TEAM = {
    "red": kit.light("red", "#d0353c", 1.5, 0.8),
    "blue": kit.light("blue", "#3570c8", 1.5, 0.95),
}
LINE = {
    "red": kit.surface("red line", "#8a2329", 0.7, grain=0.5, edge=0.02, dirt=0.3),
    "blue": kit.surface("blue line", "#254f94", 0.7, grain=0.5, edge=0.02, dirt=0.3),
}
TINT = {
    "red": kit.surface("red deck", "#6d2c29", 0.6, wear=0.4, grain=0.5, edge=0.02),
    "blue": kit.surface("blue deck", "#2a4672", 0.6, wear=0.4, grain=0.5, edge=0.02),
}


class Half:
    """Maps map units to metres for one team's half."""

    def __init__(self, team):
        self.team = team
        self.sign = 1 if team == "red" else -1

    def at(self, x, y):
        return (self.sign * (x - 560) / 40, -self.sign * (y - 300) / 40)

    def outline(self, points):
        return [self.at(*p) for p in points]

    def block(self, points, z0, z1, mat, bevel=0.03):
        return kit.prism("block", self.outline(points), z0, z1, mat, bevel)

    def slope(self, lower, upper, z0, z1, mat, bevel=0.0):
        return kit.loft("slope", self.outline(lower), self.outline(upper), z0, z1, mat, bevel)

    def rect(self, x, y, w, h, z0, z1, mat, bevel=0.03):
        return self.block([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], z0, z1, mat, bevel)

    def line(self, points, z, width, mat, height=0.012, closed=False):
        """A flat strip along a polyline with mitred corners."""
        pts = [self.at(*p) for p in points]
        n = len(pts)
        left, right = [], []
        for i in range(n):
            before = pts[i - 1] if closed or i else None
            after = pts[(i + 1) % n] if closed or i < n - 1 else None
            dirs = []
            for a, b in ((before, pts[i]), (pts[i], after)):
                if a and b:
                    d = math.dist(a, b)
                    dirs.append(((b[0] - a[0]) / d, (b[1] - a[1]) / d))
            tx, ty = sum(d[0] for d in dirs), sum(d[1] for d in dirs)
            m = math.hypot(tx, ty)
            tx, ty = tx / m, ty / m
            half = width / 2 / max(0.5, tx * dirs[0][0] + ty * dirs[0][1])
            left.append((pts[i][0] - ty * half, pts[i][1] + tx * half))
            right.append((pts[i][0] + ty * half, pts[i][1] - tx * half))
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            kit.prism("line", [left[i], left[j], right[j], right[i]], z, z + height, mat)

    def light(self, points, z, width=0.06, closed=False):
        self.line(points, z, width, TEAM[self.team], 0.03, closed)

    def paint(self, points, z, width=0.05):
        self.line(points, z, width, LINE[self.team], 0.008)

    def mark(self, points, z=0.0, width=0.065, closed=False):
        self.line(points, z, width, PAINT, 0.008, closed)


def ring(cx, cy, r, n, turn=0.0):
    return [
        (cx + r * math.cos(turn + k * math.tau / n), cy + r * math.sin(turn + k * math.tau / n))
        for k in range(n)
    ]


def build_half(team):
    f = Half(team)
    high = 0.3

    # Trapezoid highland: 200 mm deck with a 23 degree skirt, joined to the far tunnel.
    top = [(123, 0), (500, 0), (500, 45), (389, 45), (306, 165), (123, 165)]
    f.slope(
        [(123, 0), (500, 0), (500, 45), (409, 45), (318, 188), (123, 188)], top, 0, high, RAMP
    )
    f.block(top, high - 0.04, high + 0.01, DECK, 0.015)
    f.paint([(500, 45), (389, 45), (306, 165), (128, 165), (128, 4), (500, 4)], high + 0.01)
    for x in (188, 252, 316, 380, 444):
        f.line([(x, 8), (x, 160 if x < 310 else 250 - x * 0.52)], high + 0.005, 0.03, RAMP, 0.012)

    # Commanding point: a walled octagon reached over three steps.
    f.block(
        [(0, 72), (14, 60), (98, 60), (110, 72), (123, 90), (123, 196), (8, 196), (0, 188)],
        0, 0.52, WALL, 0.05,
    )  # fmt: skip
    f.block(
        [(8, 86), (24, 68), (86, 68), (104, 88), (104, 142), (86, 162), (24, 162), (8, 144)],
        0.5, 0.74, PALE, 0.05,
    )  # fmt: skip
    f.block(
        [(17, 91), (30, 77), (80, 77), (95, 93), (95, 137), (80, 153), (30, 153), (17, 139)],
        0.7, 0.76, FLOOR, 0.02,
    )  # fmt: skip
    f.paint([(22, 134), (22, 95), (34, 82), (76, 82), (90, 97), (90, 110)], 0.76)
    f.paint([(90, 122), (90, 134), (76, 148), (62, 148)], 0.76)
    f.paint([(48, 148), (34, 148), (28, 141)], 0.76)
    # Figure 4-17: three steps lead down to the highland, a landing faces the start area.
    for k, z in enumerate((0.64, 0.52, 0.4)):
        f.rect(103 + k * 11, 98, 12, 34, 0, z + 0.02, RAMP, 0.02)
        f.rect(104 + k * 11, 100, 2, 30, z + 0.02, z + 0.025, PAINT, 0)
    f.rect(41, 160, 30, 12, 0.5, 0.64, RAMP, 0.02)

    # Dart launcher on its slide.
    f.rect(0, 12, 66, 5, 0, 0.42, WALL, 0.03)
    f.rect(0, 45, 66, 5, 0, 0.42, WALL, 0.03)
    f.rect(6, 19, 46, 24, 0, 0.5, STEEL, 0.05)
    f.rect(12, 23, 30, 16, 0.5, 0.62, DARK, 0.04)
    f.rect(52, 24, 26, 14, 0.1, 0.42, DARK, 0.05)
    for y in (26, 34):
        f.rect(14, y, 44, 3, 0.62, 0.68, STEEL, 0.015)
    f.paint([(44, 14.5), (64, 14.5)], 0.42)
    f.paint([(44, 47.5), (64, 47.5)], 0.42)
    f.mark([(86, 18), (91, 21), (91, 42), (86, 45)])

    # Base on its hexagonal plinth.
    plinth = [(64, 300), (80, 268), (110, 268), (130, 283), (130, 318), (110, 333), (80, 333)]
    f.block(plinth, 0, 0.26, PALE, 0.06)
    f.block(
        [(72, 300), (85, 275), (107, 275), (122, 287), (122, 314), (107, 326), (85, 326)],
        0.24, 0.3, WALL, 0.02,
    )  # fmt: skip
    cx, cy = 97, 300.500
    f.block(ring(cx, cy, 19, 6, math.pi / 6), 0.26, 0.56, DARK, 0.05)
    f.block(ring(cx, cy, 14.5, 6, math.pi / 6), 0.5, 0.95, STEEL, 0.06)
    for k in range(3):
        a = k * math.tau / 3
        px, py = cx + 15 * math.cos(a), cy + 15 * math.sin(a)
        ux, uy, vx, vy = math.cos(a), math.sin(a), -math.sin(a), math.cos(a)
        petal = [
            (px + ux * i + vx * j, py + uy * i + vy * j)
            for i, j in ((-5, -8), (4, -10), (7, -5), (7, 5), (4, 10), (-5, 8))
        ]
        f.block(petal, 0.3, 0.86, DARK, 0.05)
        f.light([(px + ux * 1 - vx * 6, py + uy * 1 - vy * 6),
                 (px + ux * 1 + vx * 6, py + uy * 1 + vy * 6)], 0.86, 0.07)  # fmt: skip
    f.block(ring(cx, cy, 6.5, 6), 0.95, 1.1, TEAM[team], 0.03)
    for k in range(9):
        y = 281 + k * 4.900
        f.paint([(1, y), (62, y)], 0)
    for y in (291, 297.5, 304, 310.5):
        f.paint([(132, y), (212, y)], 0)
    f.mark([(32, 272), (32, 254.5), (88, 223), (143.5, 254), (201, 254), (214, 263)])
    f.mark([(32, 329), (32, 346.5), (88, 378), (143.5, 347), (201, 347), (214, 338)])

    # Fortress: 150 mm hexagonal mound with 20 degree faces.
    outer = [(219, 300), (241, 258), (287, 258), (309, 300), (287, 343), (241, 343)]
    inner = [(238, 300), (250, 279), (278, 279), (290, 300), (278, 322), (250, 322)]
    f.slope(outer, inner, 0, 0.27, RAMP, 0.015)
    f.block(inner, 0.24, 0.28, DECK, 0.01)
    f.paint([(249, 293), (256, 284), (272, 284), (279, 293)], 0.28)
    f.paint([(279, 308), (272, 317), (256, 317), (249, 308)], 0.28)
    for a, b, c in (((233, 252), (237, 246), (245, 246)), ((283, 246), (291, 246), (295, 252)),
                    ((295, 349), (291, 355), (283, 355)), ((245, 355), (237, 355), (233, 349))):  # fmt: skip
        f.paint([a, b, c], 0)

    # Supply area and resource station.
    f.block([(0, 508), (26, 508), (35, 517), (35, 600), (0, 600)], 0, 0.34, PALE, 0.05)
    f.rect(0, 515, 30, 24, 0.34, 0.6, WALL, 0.05)
    f.rect(0, 552, 28, 34, 0.34, 0.7, WALL, 0.05)
    f.rect(6, 558, 26, 22, 0.4, 0.86, DARK, 0.05)
    for y in (561, 568.5, 576):
        f.rect(12, y - 2, 22, 4, 0.8, 0.95, STEEL, 0.03)
    f.paint([(3, 554.5), (27, 554.5)], 0.7)
    f.paint([(3, 583.5), (27, 583.5)], 0.7)
    f.mark([(0, 474), (106, 474), (131, 490)])

    # Road: walled corner, corrugated stretch and the ramp up to the central highland.
    road = 0.2
    f.slope(
        [(148, 446), (246, 446), (303, 512), (303, 600), (148, 600)],
        [(148, 446), (222, 446), (303, 512), (303, 600), (148, 600)], 0, road, RAMP,
    )  # fmt: skip
    f.block([(148, 446), (222, 446), (280, 510), (205, 510), (205, 600), (148, 600)],
            road - 0.03, road + 0.01, DECK, 0.01)  # fmt: skip
    f.rect(303, 512, 197, 88, 0, road, DECK, 0.015)
    f.rect(205, 514, 98, 86, 0, road - 0.03, RAMP, 0.0)
    # Figure 4-37: rounded bumps every 240 mm, inside the painted edge line.
    for k in range(9):
        f.slope([(208 + k * 9.8, 517), (217 + k * 9.8, 517), (217 + k * 9.8, 590), (208 + k * 9.8, 590)],
                [(211 + k * 9.8, 518), (214 + k * 9.8, 518), (214 + k * 9.8, 589), (211 + k * 9.8, 589)],
                road - 0.03, road + 0.04, DECK, 0.02)  # fmt: skip
    f.rect(140, 445, 8, 155, 0, 0.62, WALL, 0.03)
    f.block([(148, 442), (224, 442), (246, 434), (272, 434), (277, 442), (272, 449), (148, 449)],
            0, 0.55, WALL, 0.04)  # fmt: skip
    f.rect(206, 507, 98, 7, 0, 0.5, WALL, 0.03)
    f.paint([(268, 453), (154, 453), (154, 596), (500, 596)], road + 0.01)
    f.paint([(303, 504), (208, 504), (208, 516)], 0.02)
    f.paint([(395, 559), (500, 559)], road)
    f.block([(352, 489), (404, 489), (395, 511), (352, 511)], 0, 0.4, PALE, 0.05)
    for y in (484, 521):
        f.mark([(313, y), (345, y), (351, y + 6), (351, y + 20), (345, y + 26),
                (313, y + 26), (307, y + 20), (307, y + 6)], road + 0.005 if y > 500 else 0.0,
               0.05, True)  # fmt: skip
    f.mark([(356, 471), (388, 471)])
    f.mark([(356, 551), (388, 551)], road + 0.005)

    # Tunnels under the far edge of the highland.
    f.rect(500, 0, 116, 45, 0, 0.3, STEEL, 0.02)
    for y in (0, 39):
        f.rect(500, y, 116, 6, 0, 0.62, WALL, 0.03)
    f.rect(552, 5, 17, 35, 0.5, 0.58, GLASS, 0.01)
    for x in (549, 568):
        f.rect(x, 3, 4, 39, 0.5, 0.66, PALE, 0.015)
    f.rect(482, 46, 104, 34, 0, 0.26, STEEL, 0.02)
    f.rect(516, 46, 14, 34, 0.2, 0.62, WALL, 0.03)
    f.mark([(519, 11), (519, 34)], 0.3)
    f.mark([(596, 11), (596, 34)], 0.3)
    f.mark([(486, 52), (486, 76)], 0.26)

    # Figure 4-27: a 200 mm platform outside the parapet, and the floor marks in front of it.
    f.block([(404, 220), (368, 267), (368, 336), (404, 396)], 0, 0.2, RAMP, 0.03)
    f.mark([(396, 240), (376, 269), (376, 334), (396, 374)], 0.2, 0.04)
    f.mark([(368, 245), (342, 245), (333, 254), (333, 350), (342, 360), (368, 360)])


def build_centre():
    f = Half("red")
    deck = 0.4
    outline = [
        (500, 81), (720, 81), (721, 98), (698, 126), (698, 157), (718, 206), (718, 378),
        (620, 519), (400, 519), (399, 502), (422, 474), (422, 443), (402, 394), (402, 222),
    ]  # fmt: skip
    f.block(outline, 0, deck, DECK, 0.02)
    for h in (f, Half("blue")):
        h.block([(500, 81), (720, 81), (717, 106), (484, 106)], deck - 0.01, deck + 0.006, RAMP)
        # Parapet with the light strip on its inner side.
        for wall in (
            [(500, 78), (586, 78), (586, 86), (505, 86), (410, 224), (410, 392), (402, 394),
             (402, 220)],
            [(402, 394), (410, 392), (430, 440), (430, 452), (422, 452), (422, 443)],
            [(422, 474), (430, 470), (430, 480), (408, 506), (399, 502)],
        ):  # fmt: skip
            h.block(wall, deck - 0.05, deck + 0.24, WALL, 0.03)
        h.paint([(505, 98), (416, 227), (416, 262)], deck)
        h.paint([(416, 340), (416, 390), (430, 424)], deck)
        h.paint([(424, 497), (408, 516)], deck)
        h.mark([(504, 109), (504, 155), (485, 183)], deck)
        h.mark([(469, 208), (447, 237), (447, 384), (472, 442)], deck)
        h.mark([(472, 472), (450, 495), (428, 495)], deck)
        h.mark([(432, 418), (456, 418)], deck)
        # Outpost: octagonal foot, tower and three rotating armour plates.
        cx, cy = 439, 456
        h.block(ring(cx, cy, 19, 8, math.pi / 8), deck - 0.05, deck + 0.3, PALE, 0.04)
        h.block(ring(cx, cy, 13, 8, math.pi / 8), deck + 0.2, deck + 0.8, DARK, 0.05)
        h.light(ring(cx, cy, 15, 8, math.pi / 8), deck + 0.3, 0.07, True)
        for k in range(3):
            a = k * math.tau / 3 + 0.5
            ux, uy = math.cos(a), math.sin(a)
            px, py = cx + 9 * ux, cy + 9 * uy
            plate = [(px + ux * i - uy * j, py + uy * i + ux * j)
                     for i, j in ((-2, -6), (3, -7), (3, 7), (-2, 6))]  # fmt: skip
            h.block(plate, deck + 0.7, deck + 1.0, STEEL, 0.03)
        h.block(ring(cx, cy, 4.5, 6), deck + 0.8, deck + 1.05, TEAM[h.team], 0.02)

    # Assembly platform: faceted mound, one apron per team, tilted by 47 degrees.
    outer = [(479, 253), (517, 215), (601, 240), (640, 285), (640, 336), (604, 389), (530, 365),
             (508, 339), (479, 317)]  # fmt: skip
    mid = [(560 + (x - 560) * 0.8, 302 + (y - 302) * 0.8) for x, y in outer]
    kit.loft("mound", f.outline(outer), f.outline(mid), deck - 0.02, deck + 0.26, PALE, 0.02)
    f.block(mid, deck + 0.2, deck + 0.28, WALL, 0.02)
    apron = [(541, 321), (501, 302), (501, 281), (526, 251), (570, 260)]
    for half in (f, Half("blue")):
        half.block(apron, deck + 0.25, deck + 0.3, TINT[half.team], 0.01)
        half.paint(apron, deck + 0.3)

    # Energy mechanism: gantry seen from above, wheel edge-on, a landing pad at each end.
    turn = 46.9
    t = math.radians(turn)

    def beam(size, u, v, z, mat, bevel=0.03):
        x = u * math.cos(t) - v * math.sin(t)
        y = u * math.sin(t) + v * math.cos(t)
        return kit.box("beam", size, (x, y, z), mat, bevel, (0, 0, turn))

    top = deck + 0.28
    beam((4.5, 0.95, 0.14), 0, 0, top + 0.05, STEEL, 0.04)
    for u in (-1.32, 1.32):
        beam((0.3, 0.42, 1.5), u, 0, top + 0.75, DARK, 0.05)
        # Landing pads rest on the ends of the beam.
        beam((0.62, 0.62, 0.12), u * 1.42, 0, top + 0.16, DARK, 0.03)
        beam((0.44, 0.44, 0.03), u * 1.42, 0, top + 0.23, STEEL, 0.01)
        for s in (-0.09, 0.09):
            beam((0.05, 0.3, 0.02), u * 1.42 + s, 0, top + 0.25, PAINT, 0)
        beam((0.2, 0.05, 0.02), u * 1.42, 0, top + 0.25, PAINT, 0)
        team = LINE["red" if u < 0 else "blue"]
        for s in (-0.27, 0.27):
            beam((0.54, 0.05, 0.03), u * 1.42, s, top + 0.225, team, 0)
            beam((0.05, 0.54, 0.03), u * 1.42 + s, 0, top + 0.225, team, 0)
    beam((2.5, 0.2, 0.2), 0, 0, top + 1.45, DARK, 0.04)
    for k in range(5):
        a = k * math.tau / 5 + 0.3
        for v, name in ((0.12, "red"), (-0.12, "blue")):
            r = 0.62
            beam((0.26, 0.07, 0.26), r * math.cos(a), v, top + 1.45 + r * math.sin(a), STEEL, 0.02)
            beam((0.2, 0.03, 0.2), r * math.cos(a), v * 1.5, top + 1.45 + r * math.sin(a),
                 TEAM[name], 0.01)  # fmt: skip
    beam((0.34, 0.44, 0.34), 0, 0, top + 1.45, STEEL, 0.06)
    for u in (-0.55, 0.55):
        beam((0.34, 0.34, 0.34), u, 0, top + 0.4, DARK, 0.06)


def build_ground():
    f = Half("red")
    f.rect(-60, -60, 1240, 720, -0.2, 0, FLOOR, 0)
    for x in range(80, 1120, 80):
        f.rect(x - 0.5, 0, 1, 600, 0, 0.002, SEAM, 0)
    for y in range(60, 600, 80):
        f.rect(0, y - 0.5, 1120, 1, 0, 0.002, SEAM, 0)


build_ground()
build_half("red")
build_half("blue")
build_centre()

# One soft key from the upper left so raised ground reads the same way everywhere.
kit.sky("#a9b6c6", 0.34)
kit.lamp("key", "SUN", (-8, 10, 11), (0, 0, 0), 3.4, "#fff1de", 5)
kit.lamp("fill", "AREA", (10, -9, 14), (0, 0, 0), 520, "#a8c4f0", 12)
kit.camera((0, 0, 30), (0, 0, 0), scale=28)
bpy.context.scene.camera.rotation_euler = (0, 0, 0)
kit.render(OUT)
