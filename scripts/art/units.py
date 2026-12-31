"""Portraits of the robots, the base and the outpost.

    blender -b -P scripts/art/units.py -- src/assets/season27/units [samples] [size] [names,...]

Generic designs in the usual proportions of each class (robot building specifications V1.1.0,
figures 3-15 to 3-22). They are not models of any team's robot. As on the real machines, the
structure is black and bare metal and the only colour comes from the lamps.
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).parent))
import kit  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1 :]
OUT = Path(args[0]).resolve()
SAMPLES = int(args[1]) if len(args) > 1 else 128
SIZE = int(args[2]) if len(args) > 2 else 480
NAMES = args[3].split(",") if len(args) > 3 else None
LAMPS = {"red": "#ea1420", "blue": "#1f66f0"}


def materials(team):
    s = kit.surface
    return {
        "shell": s("shell", "#33373b", 0.6, 0.05, wear=0.9, grain=0.8, edge=0.0025),
        "frame": s("frame", "#34383c", 0.46, 0.7, wear=0.9, grain=0.45, edge=0.002),
        "grey": s("grey", "#6d7378", 0.46, 0.4, wear=0.9, grain=0.9, edge=0.004),
        "alloy": s("alloy", "#a4aab0", 0.3, 1.0, wear=0.4, grain=0.6, edge=0.002),
        "carbon": s("carbon", "#191b1d", 0.5, 0.0, wear=0.25, grain=0.3, edge=0.0015),
        "rubber": s("rubber", "#1a1b1d", 0.82, wear=0.12, grain=0.5, edge=0.003),
        "glass": s("glass", "#05080c", 0.06, 0.0, grain=0.05, edge=0.002, dirt=0),
        "white": s("white", "#c9ccce", 0.6, grain=0.4, edge=0.002, dirt=0.2),
        "light": kit.light("light", LAMPS[team], 26, 2.4 if team == "red" else 3.6),
    }


class Rig:
    """Collects parts, then places them together."""

    def __init__(self, mats):
        self.m = mats
        self.parts = []

    def keep(self, obj):
        self.parts.append(obj)
        return obj

    def box(self, size, at, mat, bevel=0.0025, turn=(0, 0, 0)):
        return self.keep(kit.box("part", size, at, self.m[mat], bevel, turn, 2))

    def rod(self, r, depth, at, mat, axis="Z", bevel=0.0015, sides=48, taper=None):
        return self.keep(kit.rod("part", r, depth, at, self.m[mat], axis, bevel, sides, taper))

    def slab(self, points, z0, z1, mat, bevel=0.002):
        """Horizontal plate from an outline seen from above."""
        return self.keep(kit.prism("part", points, z0, z1, self.m[mat], bevel))

    def side(self, points, y0, y1, mat, bevel=0.002):
        """Upright plate from an outline seen from the side: points are (x, z)."""
        obj = kit.prism("part", points, min(y0, y1), max(y0, y1), self.m[mat], bevel)
        obj.matrix_world = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        return self.keep(obj)

    def wire(self, points, r=0.0028, mat="rubber"):
        return self.keep(kit.cable(points, r, self.m[mat]))

    def bolts(self, spots, z, r=0.0038, axis="Z"):
        for a, b in spots:
            at = {"Z": (a, b, z), "Y": (a, z, b), "X": (z, a, b)}[axis]
            self.rod(r, 0.004, at, "alloy", axis, 0.0008, 12)

    def group(self, count, at=(0, 0, 0), turn=(0, 0, 0)):
        """Moves every part added since `count`."""
        bpy.context.view_layer.update()
        spin = (
            Matrix.Rotation(math.radians(turn[2]), 4, "Z")
            @ Matrix.Rotation(math.radians(turn[1]), 4, "Y")
            @ Matrix.Rotation(math.radians(turn[0]), 4, "X")
        )
        for part in self.parts[count:]:
            part.matrix_world = Matrix.Translation(at) @ spin @ part.matrix_world

    @property
    def mark(self):
        return len(self.parts)


def wheel(rig, x, y, r, width, hand):
    """Mecanum wheel: motor, hub, spoked rims and slanted rollers."""
    n = rig.mark
    rig.rod(r * 0.3, width * 1.2, (0, 0, 0), "frame", "Y")
    rig.rod(r * 0.13, width * 1.36, (0, 0, 0), "alloy", "Y")
    for s in (-1, 1):
        rig.rod(r * 0.8, width * 0.07, (0, s * width * 0.42, 0), "frame", "Y")
        rig.rod(r * 0.66, width * 0.08, (0, s * width * 0.425, 0), "carbon", "Y")
        for k in range(6):
            a = k * math.tau / 6
            spoke = rig.mark
            rig.box((r * 0.52, width * 0.08, r * 0.13), (r * 0.44, 0, 0), "alloy", 0.0015)
            rig.group(spoke, (0, s * width * 0.45, 0), (0, -math.degrees(a), 0))
            rig.rod(r * 0.045, 0.004, (r * 0.72 * math.cos(a + 0.5), s * width * 0.47,
                                      r * 0.72 * math.sin(a + 0.5)), "alloy", "Y", 0.0006, 10)  # fmt: skip
    for k in range(14):
        a = k * math.tau / 14
        roller = kit.rod("part", r * 0.15, width * 0.96, (0, 0, 0), rig.m["rubber"], "Y", 0.007, 24)
        roller.matrix_world = (
            Matrix.Rotation(-a, 4, "Y")
            @ Matrix.Translation((0, 0, r * 0.86))
            @ Matrix.Rotation(math.radians(42 * hand), 4, "Z")
        )
        rig.keep(roller)
    rig.group(n, (x, y, r))


def armour(rig, at, yaw, number, big=False, tilt=15, reach=0.1):
    """Armour module on its bracket: framed sensor plate, lamp bar on each side, two cables.
    `reach` is the length of the bracket arms, which must end inside whatever carries them."""
    n = rig.mark
    w, h = (0.23, 0.127) if big else (0.135, 0.126)
    c = 0.012
    plate = [(-w / 2 + c, -h / 2), (w / 2 - c, -h / 2), (w / 2, -h / 2 + c), (w / 2, h / 2 - c),
             (w / 2 - c, h / 2), (-w / 2 + c, h / 2), (-w / 2, h / 2 - c), (-w / 2, -h / 2 + c)]  # fmt: skip
    up = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    for scale, z0, z1, mat in ((1, -0.014, 0.006, "frame"), (0.86, 0.0, 0.0085, "carbon")):
        obj = kit.prism("part", [(a * scale, b * scale) for a, b in plate], z0, z1, rig.m[mat], 0.0018)
        obj.matrix_world = up
        rig.keep(obj)
    for s in (-1, 1):
        rig.box((0.02, 0.011, h * 0.74), (-0.002, s * (w / 2 + 0.005), 0), "shell", 0.002)
        rig.box((0.006, 0.006, h * 0.5), (0.0095, s * (w / 2 + 0.005), 0), "light", 0.0012)
        rig.box((0.012, 0.016, h * 0.86), (-0.02, s * w * 0.3, 0), "alloy", 0.002)
        for z in (-0.3, 0.3):
            rig.box((reach, 0.014, 0.012), (-0.024 - reach / 2, s * w * 0.3, h * z), "alloy", 0.002)
        rig.rod(0.006, 0.012, (-0.012, s * w * 0.32, h / 2 + 0.004), "alloy", sides=16)
    rig.box((0.01, w * 0.62, 0.014), (-0.024, 0, -h * 0.12), "alloy", 0.002)
    rig.bolts([(s * w * 0.3, z) for s in (-1, 1) for z in (h * 0.3, -h * 0.3)], 0.0075, 0.0028, "X")
    if number:
        curve = bpy.data.curves.new("number", "FONT")
        curve.body = number
        curve.size = h * 0.8
        curve.extrude = 0.0004
        curve.offset = 0.0018
        curve.align_x = "CENTER"
        curve.align_y = "CENTER"
        text = bpy.data.objects.new("number", curve)
        bpy.context.scene.collection.objects.link(text)
        curve.materials.append(rig.m["white"])
        text.matrix_world = Matrix.Translation((0.0092, 0, 0)) @ up
        rig.keep(text)
    rig.group(n, at, (0, -tilt, yaw))


def chassis(rig, length, width, r, number, big, hoods=True):
    """Four-wheel base: carbon decks on aluminium tube, wheel hoods, shocks and armour."""
    lx, ly = length / 2, width / 2
    tread = r * 0.7
    base = r * 0.72
    inner = ly - tread - 0.014
    for x in (-1, 1):
        for y in (-1, 1):
            wheel(rig, x * (lx - r), y * (ly - tread / 2), r, tread, x * y)
    corner = [
        (lx - 0.04, -inner * 0.55), (lx - 0.04, inner * 0.55), (lx - 0.1, inner),
        (-lx + 0.1, inner), (-lx + 0.04, inner * 0.55), (-lx + 0.04, -inner * 0.55),
        (-lx + 0.1, -inner), (lx - 0.1, -inner),
    ]  # fmt: skip
    deck = base + 0.082
    rig.slab(corner, base, base + 0.004, "carbon", 0.001)
    rig.slab(corner, deck, deck + 0.0045, "carbon", 0.001)
    # Tube frame between the decks, with batteries and boards showing through.
    for s in (-1, 1):
        rig.box((length - 0.14, 0.02, 0.02), (0, s * inner * 0.82, base + 0.014), "alloy", 0.0015)
        rig.box((length - 0.14, 0.02, 0.02), (0, s * inner * 0.82, deck - 0.01), "alloy", 0.0015)
        rig.box((0.02, inner * 1.7, 0.02), (s * (lx - 0.07), 0, base + 0.014), "alloy", 0.0015)
        rig.box((0.02, inner * 1.7, 0.02), (s * (lx - 0.07), 0, deck - 0.01), "alloy", 0.0015)
        for x in (-0.6, -0.2, 0.2, 0.6):
            rig.rod(0.006, 0.075, (x * lx, s * inner * 0.92, base + 0.042), "alloy", sides=6)
        rig.box((length * 0.34, 0.05, 0.05), (s * 0.02, s * inner * 0.5, base + 0.034), "shell", 0.004)
        rig.wire([(-lx * 0.6, s * inner * 0.86, base + 0.05), (-lx * 0.1, s * (inner + 0.004), base + 0.03),
                  (lx * 0.3, s * inner * 0.9, base + 0.055), (lx * 0.7, s * inner * 0.6, base + 0.035)], 0.003)  # fmt: skip
    rig.bolts([(x * 0.9, y * 0.9) for x, y in corner] + [(x, y * inner * 0.8) for x in (-0.12, 0, 0.12) for y in (-1, 1)],
              deck + 0.005, 0.0042)  # fmt: skip
    # Raised cover plate with vents.
    rig.slab([(x * 0.7, y * 0.8) for x, y in corner], deck + 0.012, deck + 0.018, "frame", 0.0015)
    for s in (-1, 1):
        for k in range(5):
            rig.box((0.05, 0.005, 0.004), (s * lx * 0.44, (k - 2) * 0.014, deck + 0.0185), "carbon", 0.001)
        for x in (-1, 1):
            px, py = x * (lx - r), s * (ly - tread / 2)
            top = r * 2 + 0.018
            if hoods:
                # Folded hood over the wheel, as in figure 3-21.
                outer = [(px - r * 1.12, top - r * 0.62), (px - r * 0.62, top), (px + r * 0.62, top),
                         (px + r * 1.12, top - r * 0.62)]  # fmt: skip
                hood = outer + [(px + r * 1.06, top - r * 0.66), (px + r * 0.58, top - 0.005),
                                (px - r * 0.58, top - 0.005), (px - r * 1.06, top - r * 0.66)]  # fmt: skip
                rig.side(hood, s * (ly - tread * 1.1), s * (ly + 0.012), "shell", 0.0012)
                rig.side([(px - r * 1.12, top - r * 0.62), (px - r * 0.62, top), (px + r * 0.62, top),
                          (px + r * 1.12, top - r * 0.62), (px + r * 0.8, top - r * 0.5), (px - r * 0.8, top - r * 0.5)],
                         s * (ly + 0.01), s * (ly + 0.014), "shell", 0.0012)  # fmt: skip
                rig.bolts([(px - r * 0.45, py), (px + r * 0.45, py)], top + 0.001, 0.0036)
            # Swing arm and coil-over.
            rig.box((r * 1.5, 0.014, 0.018), (px - x * r * 0.6, s * (inner + 0.006), r * 1.05), "alloy", 0.002, (0, x * 14, 0))
            shock = rig.mark
            rig.rod(0.0065, 0.11, (0, 0, 0), "alloy", sides=20)
            rig.rod(0.01, 0.045, (0, 0, -0.028), "frame", sides=24)
            for k in range(9):
                rig.rod(0.0145, 0.0034, (0, 0, -0.03 + k * 0.0085), "alloy", bevel=0.0012, sides=24)
            rig.group(shock, (px - x * r * 1.05, s * (inner - 0.012), deck + 0.03), (s * 30, 0, 0))
            # Tower that holds the upper end: two cheeks on the deck and the pin between them.
            for e in (-1, 1):
                rig.side([(px - x * r * 1.05 + e * 0.019 - 0.002, deck), (px - x * r * 1.05 + e * 0.019 + 0.002, deck),
                          (px - x * r * 1.05 + e * 0.019 + 0.002, deck + 0.092), (px - x * r * 1.05 + e * 0.019 - 0.002, deck + 0.092)],
                         s * (inner - 0.062), s * (inner - 0.026), "frame", 0.0008)  # fmt: skip
            rig.rod(0.0045, 0.05, (px - x * r * 1.05, s * (inner - 0.04), deck + 0.078), "alloy", "X", sides=16)
    z = base + 0.034
    armour(rig, (lx + 0.024, 0, z), 0, number, big)
    armour(rig, (-lx - 0.024, 0, z), 180, number, big)
    armour(rig, (0, ly + 0.004, z), 90, number, big)
    armour(rig, (0, -ly - 0.004, z), -90, number, big)
    # Bumper tubes that keep a wall off the armour.
    for x in (-1, 1):
        for s in (-1, 1):
            rig.wire([(x * (lx - 0.05), s * inner * 0.9, base + 0.02), (x * (lx + 0.018), s * inner * 0.72, base + 0.02),
                      (x * (lx + 0.022), s * inner * 0.5, base + 0.02)], 0.006, "alloy")  # fmt: skip
    return deck + 0.018


def barrel(rig, length, r, at):
    """Barrel with the referee system's speed monitor clamped round the muzzle."""
    x, y, z = at
    rig.rod(r, length, (x + length / 2, y, z), "carbon", "X")
    rig.rod(r * 1.45, length * 0.22, (x + length * 0.11, y, z), "alloy", "X")
    rig.rod(r * 1.3, length * 0.12, (x + length * 0.34, y, z), "frame", "X")
    m = x + length * 0.76
    rig.box((length * 0.34, r * 3.5, r * 3.3), (m, y, z), "shell", r * 0.35)
    rig.box((length * 0.24, r * 3.7, r * 1.2), (m, y, z), "carbon", 0.0015)
    for s in (-1, 1):
        rig.box((length * 0.2, 0.002, r * 0.42), (m, y + s * r * 1.88, z), "light", 0.0004)
    rig.rod(r * 1.15, 0.006, (x + length * 0.935, y, z), "alloy", "X")
    rig.rod(r * 0.72, 0.004, (x + length * 1.002, y, z), "glass", "X", 0)


def lens(rig, at, r=0.016):
    x, y, z = at
    rig.box((0.05, r * 3.2, r * 2.9), (x, y, z), "shell", 0.004)
    rig.rod(r * 1.2, 0.014, (x + 0.028, y, z), "alloy", "X")
    rig.rod(r * 0.95, 0.016, (x + 0.03, y, z), "glass", "X", 0.003)
    rig.bolts([(y + a * r * 1.25, z + b * r * 1.1) for a in (-1, 1) for b in (-1, 1)], x + 0.0255, 0.002, "X")


def yoke(rig, reach, height, gap, thick):
    """Carbon fork that carries the pitch axis, with lightening holes and the pitch motor."""
    for s in (-1, 1):
        y0, y1 = s * gap, s * (gap + thick)
        rig.side([(-reach, 0), (reach * 0.95, 0), (reach * 0.72, height * 0.55), (reach * 0.4, height * 1.2),
                  (-reach * 0.4, height * 1.2), (-reach * 0.76, height * 0.55)], y0, y1, "carbon", 0.001)  # fmt: skip
        rig.side([(-reach * 0.6, height * 0.12), (reach * 0.56, height * 0.12), (reach * 0.36, height * 0.56),
                  (-reach * 0.38, height * 0.56)], s * (gap - 0.0006), s * (gap + thick + 0.0008), "frame", 0.001)  # fmt: skip
        rig.bolts([(-reach * 0.8, height * 0.08), (reach * 0.76, height * 0.08), (-reach * 0.42, height * 0.7),
                   (reach * 0.4, height * 0.7)], s * (gap + thick + 0.001), 0.0034, "Y")  # fmt: skip
    rig.rod(height * 0.3, 0.034, (0, gap + thick + 0.017, height * 0.94), "frame", "Y")
    rig.rod(height * 0.24, 0.038, (0, gap + thick + 0.018, height * 0.94), "alloy", "Y")
    rig.rod(height * 0.12, 0.042, (0, gap + thick + 0.018, height * 0.94), "carbon", "Y")
    rig.rod(height * 0.27, 0.016, (0, -gap - thick - 0.008, height * 0.94), "alloy", "Y")
    rig.rod(height * 0.18, 0.02, (0, -gap - thick - 0.009, height * 0.94), "carbon", "Y")
    rig.bolts([(height * 0.225 * math.cos(k * math.tau / 6), height * 0.94 + height * 0.225 * math.sin(k * math.tau / 6))
               for k in range(6)], -gap - thick - 0.0165, 0.0028, "Y")  # fmt: skip


def bearing(rig, r, z):
    rig.rod(r, 0.012, (0, 0, z + 0.006), "alloy")
    rig.rod(r * 0.9, 0.034, (0, 0, z + 0.02), "frame")
    rig.rod(r * 0.96, 0.008, (0, 0, z + 0.036), "alloy")
    rig.bolts([(r * 0.95 * math.cos(k * math.tau / 12), r * 0.95 * math.sin(k * math.tau / 12)) for k in range(12)],
              z + 0.0125, 0.003)  # fmt: skip


def receiver(rig, length, width, r):
    """Friction-wheel housing: two side plates around a pair of motors, with cooling fins."""
    h = r * 4.2
    for s in (-1, 1):
        rig.side([(-length * 0.5, -h * 0.42), (length * 0.42, -h * 0.5), (length * 0.56, -h * 0.2), (length * 0.56, h * 0.24),
                  (length * 0.36, h * 0.52), (-length * 0.44, h * 0.52), (-length * 0.5, h * 0.3)],
                 s * width / 2, s * (width / 2 + 0.005), "carbon", 0.001)  # fmt: skip
        rig.bolts([(-length * 0.42, -h * 0.3), (-length * 0.42, h * 0.38), (length * 0.0, h * 0.4), (length * 0.0, -h * 0.36),
                   (length * 0.48, 0.0)], s * (width / 2 + 0.006), 0.003, "Y")  # fmt: skip
        rig.rod(h * 0.34, 0.022, (length * 0.24, s * (width / 2 + 0.013), 0), "frame", "Y")
        rig.rod(h * 0.27, 0.026, (length * 0.24, s * (width / 2 + 0.013), 0), "alloy", "Y")
        rig.rod(h * 0.1, 0.03, (length * 0.24, s * (width / 2 + 0.013), 0), "carbon", "Y")
    rig.box((length * 0.92, width * 0.96, h * 0.66), (-length * 0.02, 0, 0), "shell", 0.004)
    for k in range(7):
        rig.box((0.004, width * 0.7, h * 0.24), (-length * 0.36 + k * 0.012, 0, h * 0.42), "frame", 0.0008)
    rig.box((length * 0.24, width * 0.6, 0.008), (length * 0.26, 0, h * 0.4), "alloy", 0.0015)


def hopper(rig, x0, x1, half, z0, z1):
    """Magazine with sloped walls, a hinged lid and latches."""
    mid = (x0 + x1) / 2
    lower = [(x0 + 0.02, -half * 0.72), (x1 - 0.02, -half * 0.72), (x1 - 0.02, half * 0.72), (x0 + 0.02, half * 0.72)]
    upper = [(x0, -half), (x1, -half), (x1, half), (x0, half)]
    rig.keep(kit.loft("part", lower, upper, z0, z0 + (z1 - z0) * 0.5, rig.m["shell"], 0.003))
    rig.slab(upper, z0 + (z1 - z0) * 0.5, z1, "shell", 0.004)
    lid = [(x0 + 0.004, -half * 0.94), (x1 - 0.02, -half * 0.94), (x1 - 0.006, -half * 0.8), (x1 - 0.006, half * 0.8),
           (x1 - 0.02, half * 0.94), (x0 + 0.004, half * 0.94)]  # fmt: skip
    rig.slab(lid, z1, z1 + 0.005, "frame", 0.0012)
    rig.slab([(mid + (x - mid) * 0.62, y * 0.6) for x, y in lid], z1 + 0.005, z1 + 0.0075, "carbon", 0.001)
    for y in (-half * 0.55, half * 0.55):
        rig.rod(0.005, 0.026, (x0 + 0.002, y, z1 + 0.003), "alloy", "Y", sides=16)
        rig.box((0.006, 0.016, 0.018), (x1 + 0.002, y, z1 - 0.006), "alloy", 0.0012)
    rig.bolts([(mid + (x - mid) * 0.86, y * 0.86) for x, y in lid], z1 + 0.0055, 0.0028)


def main_lamp(rig, at, width):
    """The referee system's light bar on top of the robot."""
    x, y, z = at
    rig.box((0.022, width, 0.03), (x, y, z), "shell", 0.003)
    rig.box((0.024, width * 0.84, 0.01), (x, y, z + 0.004), "light", 0.0015)
    for s in (-1, 1):
        rig.rod(0.0045, 0.04, (x, y + s * width * 0.3, z - 0.028), "alloy", sides=12)


def infantry(rig, number):
    top = chassis(rig, 0.58, 0.54, 0.077, number, False)
    bearing(rig, 0.105, top)
    gun = rig.mark
    rig.slab([(-0.12, -0.085), (0.07, -0.085), (0.1, -0.05), (0.1, 0.05), (0.07, 0.085), (-0.12, 0.085)],
             0, 0.006, "carbon", 0.001)  # fmt: skip
    rig.bolts([(-0.1, -0.07), (-0.1, 0.07), (0.07, -0.06), (0.07, 0.06)], 0.007)
    yoke(rig, 0.07, 0.11, 0.066, 0.005)
    rig.box((0.05, 0.1, 0.05), (-0.09, 0, 0.034), "shell", 0.004)
    rig.wire([(-0.1, 0.03, 0.05), (-0.15, 0.04, 0.1), (-0.12, 0.03, 0.17)], 0.0034)
    rig.wire([(-0.1, -0.02, 0.05), (-0.16, -0.03, 0.11), (-0.12, -0.02, 0.18)], 0.0026)
    head = rig.mark
    receiver(rig, 0.2, 0.08, 0.0125)
    barrel(rig, 0.21, 0.0115, (0.1, 0, 0))
    lens(rig, (0.07, 0, 0.056), 0.0155)
    hopper(rig, -0.16, 0.035, 0.078, 0.026, 0.1)
    main_lamp(rig, (-0.15, 0, 0.142), 0.12)
    rig.wire([(0.045, 0.02, 0.06), (0.0, 0.088, 0.07), (-0.08, 0.08, 0.03), (-0.12, 0.04, -0.01)], 0.0026)
    rig.group(head, (0, 0, 0.103), (0, -6, 0))
    rig.group(gun, (0, 0, top + 0.04), (0, 0, -10))


def heavy(rig, number):
    top = chassis(rig, 0.74, 0.7, 0.092, number, True)
    bearing(rig, 0.15, top)
    gun = rig.mark
    rig.slab([(-0.2, -0.13), (0.1, -0.13), (0.16, -0.08), (0.16, 0.08), (0.1, 0.13), (-0.2, 0.13)],
             0, 0.008, "carbon", 0.001)  # fmt: skip
    rig.bolts([(-0.17, -0.11), (-0.17, 0.11), (0.1, -0.1), (0.1, 0.1), (-0.04, 0.12), (-0.04, -0.12)], 0.009, 0.005)
    yoke(rig, 0.12, 0.17, 0.108, 0.007)
    rig.box((0.08, 0.17, 0.08), (-0.15, 0, 0.05), "shell", 0.006)
    for s in (-1, 1):
        rig.box((0.13, 0.024, 0.02), (-0.1, s * 0.145, 0.02), "alloy", 0.002)
        rig.rod(0.011, 0.13, (-0.06, s * 0.095, 0.075), "alloy", sides=20)
    rig.wire([(-0.17, 0.05, 0.08), (-0.24, 0.06, 0.15), (-0.2, 0.05, 0.26)], 0.0045)
    rig.wire([(-0.17, -0.04, 0.08), (-0.25, -0.05, 0.16), (-0.2, -0.04, 0.27)], 0.0036)
    head = rig.mark
    receiver(rig, 0.32, 0.14, 0.021)
    barrel(rig, 0.54, 0.034, (0.17, 0, 0))
    for s in (-1, 1):
        rig.rod(0.007, 0.2, (0.24, s * 0.06, 0.03), "alloy", "X", sides=20)
    rig.box((0.016, 0.12, 0.075), (0.3, 0, 0.006), "frame", 0.002)
    lens(rig, (0.13, 0, 0.09), 0.022)
    hopper(rig, -0.28, 0.06, 0.125, 0.045, 0.175)
    main_lamp(rig, (-0.26, 0, 0.225), 0.17)
    rig.wire([(0.09, 0.03, 0.09), (0.03, 0.135, 0.1), (-0.12, 0.13, 0.04), (-0.2, 0.06, -0.02)], 0.0036)
    rig.group(head, (0, 0, 0.16), (0, -7, 0))
    rig.group(gun, (0, 0, top + 0.04), (0, 0, -10))


def sentry(rig, number):
    top = chassis(rig, 0.62, 0.6, 0.08, number, False)
    rig.slab([(-0.19, -0.17), (0.15, -0.17), (0.21, -0.1), (0.21, 0.1), (0.15, 0.17), (-0.19, 0.17)],
             top, top + 0.035, "shell", 0.006)  # fmt: skip
    for s in (-1, 1):
        # On-board computer with fins, and the skirt that marks out the autonomous robot.
        rig.box((0.12, 0.05, 0.03), (-0.1, s * 0.14, top + 0.05), "frame", 0.002)
        for k in range(8):
            rig.box((0.004, 0.05, 0.014), (-0.148 + k * 0.0135, s * 0.14, top + 0.07), "alloy", 0.0006)
        rig.side([(-0.15, 0.12), (0.15, 0.12), (0.105, 0.2), (-0.105, 0.2)], s * 0.216, s * 0.222, "carbon", 0.001)
        rig.side([(-0.06, 0.142), (0.06, 0.142), (0.044, 0.18), (-0.044, 0.18)], s * 0.2225, s * 0.224, "frame", 0.0006)
        rig.bolts([(-0.12, 0.13), (0.12, 0.13), (0.09, 0.19), (-0.09, 0.19)], s * 0.2235, 0.0034, "Y")
    bearing(rig, 0.125, top + 0.035)
    gun = rig.mark
    rig.slab([(-0.13, -0.1), (0.07, -0.1), (0.12, -0.055), (0.12, 0.055), (0.07, 0.1), (-0.13, 0.1)],
             0, 0.1, "shell", 0.006)  # fmt: skip
    rig.slab([(-0.12, -0.09), (0.06, -0.09), (0.105, -0.05), (0.105, 0.05), (0.06, 0.09), (-0.12, 0.09)],
             0.1, 0.106, "carbon", 0.001)  # fmt: skip
    rig.bolts([(-0.1, -0.075), (-0.1, 0.075), (0.055, -0.075), (0.055, 0.075)], 0.107)
    for s in (-1, 1):
        arm = rig.mark
        receiver(rig, 0.19, 0.05, 0.0125)
        barrel(rig, 0.2, 0.0115, (0.095, 0, 0))
        rig.group(arm, (0.02, s * 0.15, 0.055))
        rig.rod(0.024, 0.05, (0, s * 0.115, 0.055), "alloy", "Y")
        rig.wire([(-0.08, s * 0.15, 0.08), (-0.12, s * 0.12, 0.13), (-0.08, s * 0.05, 0.12)], 0.0026)
    lens(rig, (0.115, 0, 0.056), 0.02)
    for s in (-1, 1):
        rig.rod(0.008, 0.012, (0.112, s * 0.046, 0.066), "glass", "X")
    # Lidar on its mast.
    for k in range(3):
        a = k * math.tau / 3
        rig.rod(0.004, 0.055, (-0.045 + 0.034 * math.cos(a), 0.034 * math.sin(a), 0.13), "alloy", sides=10)
    rig.rod(0.05, 0.006, (-0.045, 0, 0.16), "carbon")
    rig.rod(0.043, 0.018, (-0.045, 0, 0.172), "alloy")
    rig.rod(0.0415, 0.034, (-0.045, 0, 0.198), "glass", bevel=0.002)
    rig.rod(0.043, 0.02, (-0.045, 0, 0.224), "frame", bevel=0.004)
    main_lamp(rig, (-0.12, 0, 0.15), 0.13)
    rig.group(gun, (0, 0, top + 0.075), (0, 0, -10))


def drone(rig, number):
    arm, z = 0.31, 0.3
    ring = 0.205
    hull = [(-0.2, -0.05), (-0.12, -0.075), (0.12, -0.075), (0.2, -0.045), (0.2, 0.045), (0.12, 0.075),
            (-0.12, 0.075), (-0.2, 0.05)]  # fmt: skip
    rig.slab(hull, z, z + 0.005, "carbon", 0.001)
    rig.slab(hull, z + 0.045, z + 0.05, "carbon", 0.001)
    rig.slab([(x * 0.88, y * 0.8) for x, y in hull], z + 0.005, z + 0.045, "shell", 0.004)
    rig.bolts([(x * 0.9, y * 0.86) for x, y in hull], z + 0.051, 0.0035)
    rig.box((0.16, 0.075, 0.05), (-0.05, 0, z + 0.077), "shell", 0.006)
    rig.box((0.13, 0.077, 0.004), (-0.05, 0, z + 0.082), "alloy", 0.001)
    rig.rod(0.034, 0.012, (0.1, 0, z + 0.056), "frame")
    for k in range(7):
        a = k * math.tau / 6
        r = 0 if k == 6 else 0.021
        rig.rod(0.0052, 0.006, (0.1 + r * math.cos(a), r * math.sin(a), z + 0.063), "light", bevel=0.001, sides=16)
    for k in range(4):
        turn = 45 + 90 * k
        a = math.radians(turn)
        cx, cy = arm * math.cos(a), arm * math.sin(a)
        pole = rig.mark
        rig.rod(0.011, arm, (arm / 2, 0, 0), "carbon", "X")
        rig.box((0.04, 0.03, 0.03), (arm * 0.3, 0, 0), "alloy", 0.002)
        rig.wire([(arm * 0.3, 0.012, 0.012), (arm * 0.6, 0.014, 0.014), (arm * 0.95, 0.008, 0.01)], 0.0026)
        rig.group(pole, (0, 0, z + 0.025), (0, 0, turn))
        rig.rod(0.03, 0.012, (cx, cy, z + 0.03), "alloy")
        rig.rod(0.027, 0.028, (cx, cy, z + 0.05), "frame")
        rig.rod(0.009, 0.026, (cx, cy, z + 0.072), "alloy")
        for s in (0, 180):
            blade = rig.mark
            rig.slab([(0.006, -0.008), (0.05, -0.018), (0.15, -0.012), (0.19, -0.004), (0.188, 0.004), (0.06, 0.012),
                      (0.006, 0.008)], 0, 0.0025, "carbon", 0.0006)  # fmt: skip
            rig.group(blade, (cx, cy, z + 0.076), (9, 0, 20 + 47 * k + s))
        for dz, thick, mat in ((0.045, 0.0065, "shell"), (0.105, 0.005, "shell")):
            bpy.ops.mesh.primitive_torus_add(major_radius=ring, minor_radius=thick, major_segments=96,
                                             minor_segments=14, location=(cx, cy, z + dz))  # fmt: skip
            bpy.ops.object.shade_smooth()
            bpy.context.object.data.materials.append(rig.m[mat])
            rig.keep(bpy.context.object)
        for s in range(8):
            b = s * math.tau / 8 + 0.2
            rig.rod(0.0035, 0.06, (cx + ring * math.cos(b), cy + ring * math.sin(b), z + 0.075), "alloy", sides=8)
        for s in range(4):
            spoke = rig.mark
            rig.rod(0.003, ring, (ring / 2, 0, 0), "carbon", "X", 0.0005, 10)
            rig.group(spoke, (cx, cy, z + 0.046), (0, 0, turn + 90 * s))
        # Position lamps on the outer edge of each guard.
        lamp = rig.mark
        rig.box((0.016, 0.07, 0.012), (ring - 0.002, 0, 0), "light", 0.002)
        rig.group(lamp, (cx, cy, z + 0.111), (0, 0, turn))
    for s in (-1, 1):
        for x in (-0.09, 0.09):
            rig.box((0.01, 0.01, 0.2), (x, s * 0.11, z - 0.085), "carbon", 0.0015, (s * 24, 0, 0))
        rig.rod(0.008, 0.34, (0, s * 0.15, z - 0.178), "carbon", "X")
        for x in (-0.15, 0.15):
            rig.rod(0.013, 0.05, (x, s * 0.15, z - 0.178), "rubber", "X", 0.004)
    # Launcher slung below the hull.
    n = rig.mark
    rig.rod(0.04, 0.02, (0, 0, -0.012), "alloy")
    rig.rod(0.03, 0.03, (0, 0, -0.03), "frame")
    yoke_mark = rig.mark
    receiver(rig, 0.16, 0.06, 0.0115)
    barrel(rig, 0.17, 0.0105, (0.08, 0, 0))
    lens(rig, (0.05, 0, 0.044), 0.012)
    rig.group(yoke_mark, (0.01, 0, -0.085), (0, 9, 0))
    rig.group(n, (0.04, 0, z))


def base(rig, number):
    six = [math.radians(60 * k + 30) for k in range(6)]

    def hexagon(r):
        return [(r * math.cos(a), r * math.sin(a)) for a in six]

    rig.keep(kit.loft("part", hexagon(0.66), hexagon(0.6), 0, 0.1, rig.m["grey"], 0.006))
    rig.slab(hexagon(0.52), 0.1, 0.13, "frame", 0.004)
    rig.bolts([(0.56 * math.cos(a), 0.56 * math.sin(a)) for a in six], 0.102, 0.012)
    rig.keep(kit.loft("part", hexagon(0.3), hexagon(0.16), 0.12, 1.0, rig.m["shell"], 0.006))
    for k in range(3):
        n = rig.mark
        # One armoured petal: folded shell, inner spine, two armour plates and lamp channels.
        rig.keep(kit.loft("part", [(-0.04, -0.27), (0.05, -0.27), (0.13, -0.15), (0.13, 0.15), (0.05, 0.27), (-0.04, 0.27)],
                          [(-0.04, -0.13), (0.0, -0.13), (0.05, -0.08), (0.05, 0.08), (0.0, 0.13), (-0.04, 0.13)],
                          0, 0.88, rig.m["frame"], 0.006))  # fmt: skip
        slope = math.degrees(math.atan2(0.08, 0.88))
        rig.box((0.012, 0.2, 0.34), (0.112, 0, 0.25), "carbon", 0.004, (0, -slope, 0))
        rig.box((0.012, 0.14, 0.24), (0.084, 0, 0.6), "carbon", 0.004, (0, -slope, 0))
        rig.box((0.008, 0.15, 0.27), (0.119, 0, 0.25), "grey", 0.003, (0, -slope, 0))
        rig.box((0.008, 0.1, 0.18), (0.09, 0, 0.6), "grey", 0.003, (0, -slope, 0))
        for z in (0.11, 0.39):
            rig.bolts([(-0.062, z), (0.062, z)], 0.123 - (z - 0.25) * 0.091, 0.007, "X")
        for s in (-1, 1):
            lean = s * math.degrees(math.atan2(0.09, 0.88))
            rig.box((0.016, 0.03, 0.62), (0.083, s * 0.166, 0.42), "shell", 0.003, (lean, -slope, 0))
            rig.box((0.018, 0.012, 0.56), (0.0835, s * 0.166, 0.42), "light", 0.002, (lean, -slope, 0))
            rig.wire([(0.0, s * 0.25, 0.04), (-0.02, s * 0.22, 0.4), (-0.02, s * 0.14, 0.8)], 0.007)
        a = math.radians(120 * k)
        rig.group(n, (0.2 * math.cos(a), 0.2 * math.sin(a), 0.13), (0, 0, 120 * k))
    rig.rod(0.14, 0.03, (0, 0, 1.01), "alloy")
    rig.rod(0.1, 0.1, (0, 0, 1.06), "frame")
    rig.rod(0.12, 0.02, (0, 0, 1.12), "alloy")
    n = rig.mark
    rig.box((0.22, 0.2, 0.05), (0, 0, 0), "shell", 0.008)
    rig.box((0.14, 0.13, 0.02), (0, 0, 0.032), "carbon", 0.004)
    for s in (-1, 1):
        rig.box((0.16, 0.25, 0.045), (0, s * 0.23, 0.02), "frame", 0.008, (s * 6, 0, 0))
        rig.box((0.1, 0.17, 0.01), (0, s * 0.235, 0.046), "carbon", 0.003, (s * 6, 0, 0))
        rig.box((0.012, 0.2, 0.012), (0.083, s * 0.23, 0.024), "light", 0.002, (s * 6, 0, 0))
        rig.box((0.03, 0.12, 0.03), (-0.04, s * 0.13, -0.02), "alloy", 0.003)
    rig.group(n, (0, 0, 1.18), (0, 16, 0))


def outpost(rig, number):
    eight = [math.radians(45 * k + 22.5) for k in range(8)]

    def octagon(r):
        return [(r * math.cos(a), r * math.sin(a)) for a in eight]

    rig.keep(kit.loft("part", octagon(0.38), octagon(0.33), 0, 0.12, rig.m["grey"], 0.006))
    rig.slab(octagon(0.27), 0.12, 0.15, "frame", 0.004)
    rig.bolts([(0.3 * math.cos(a), 0.3 * math.sin(a)) for a in eight], 0.122, 0.01)
    rig.keep(kit.loft("part", octagon(0.21), octagon(0.13), 0.15, 0.78, rig.m["frame"], 0.005))
    for k in range(4):
        n = rig.mark
        lean = math.degrees(math.atan2(0.075, 0.63))
        rig.box((0.014, 0.1, 0.54), (0, 0, 0), "carbon", 0.004)
        rig.box((0.018, 0.014, 0.48), (0, 0, 0), "light", 0.002)
        rig.bolts([(s * 0.036, z) for s in (-1, 1) for z in (-0.23, 0.23)], 0.008, 0.005, "X")
        a = math.radians(90 * k)
        rig.group(n, (0.162 * math.cos(a), 0.162 * math.sin(a), 0.46), (0, -lean, 90 * k))
    rig.rod(0.16, 0.025, (0, 0, 0.79), "alloy")
    rig.rod(0.13, 0.05, (0, 0, 0.82), "frame")
    rig.rod(0.085, 0.42, (0, 0, 1.03), "shell")
    for z in (0.88, 1.0, 1.18):
        rig.rod(0.09, 0.012, (0, 0, z), "alloy")
    for k in range(3):
        n = rig.mark
        z = 1.05 + (k - 1) * 0.035
        armour(rig, (0.25, 0, z), 0, "", True, 14, 0.2)
        rig.wire([(0.22, 0.03, z - 0.03), (0.15, 0.05, z - 0.09), (0.08, 0.02, z - 0.06)], 0.006)
        rig.group(n, (0, 0, 0), (0, 0, 120 * k + 8))
    rig.rod(0.11, 0.03, (0, 0, 1.25), "frame", bevel=0.006)
    rig.rod(0.113, 0.01, (0, 0, 1.25), "light", bevel=0.001)
    rig.rod(0.07, 0.03, (0, 0, 1.275), "alloy", bevel=0.004)


# Number on the armour, camera azimuth, elevation, look-at height and framing width.
VIEWS = {
    "infantry1": (infantry, "3", -38, 17, 0.2, 0.82),
    "infantry2": (infantry, "4", -38, 17, 0.2, 0.82),
    "hero": (heavy, "1", -38, 17, 0.28, 1.1),
    "sentry": (sentry, "", -38, 17, 0.21, 0.88),
    "aerial": (drone, "", -38, 24, 0.27, 1.12),
    "base": (base, "", -26, 12, 0.6, 1.55),
    "outpost": (outpost, "", -26, 12, 0.64, 1.5),
}

for name in NAMES or VIEWS:
    build, number, azimuth, lift, height, span = VIEWS[name]
    for team, lamp in LAMPS.items():
        kit.reset(SAMPLES, SIZE, SIZE, True)
        rig = Rig(materials(team))
        build(rig, number)
        a, e = math.radians(azimuth), math.radians(lift)
        at = Vector((0, 0, height))
        forward = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
        right = Vector((-math.sin(a), math.cos(a), 0))
        up = Vector((0, 0, 1))
        kit.camera(at + forward * span * 5, at, lens=36 * 5)
        kit.sky("#aeb8c4", 0.32)
        s = span * span
        # Big softbox above and to the left, a hard strip behind on each side, weak front fill.
        kit.lamp("key", "AREA", at + (forward * 0.7 - right * 1.2 + up * 1.8) * span, at, 150 * s, "#fff1e2", span * 0.8)
        kit.lamp("back", "AREA", at + (-forward * 1.4 + right * 0.9 + up * 1.3) * span, at, 300 * s, "#e6eefa", span * 0.4)
        kit.lamp("kick", "AREA", at + (-forward * 1.0 - right * 1.5 + up * 0.35) * span, at, 13 * s, lamp, span * 0.5)
        kit.lamp("front", "AREA", at + (forward * 2.0 + right * 1.2 + up * 0.2) * span, at, 84 * s, "#dbe6f4", span * 1.4)
        kit.render(OUT / f"{name}-{team}.webp", crop=True)
