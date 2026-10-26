"""Hero model: a true involute helical gear, built with CadQuery and exported to STEP and GLB.

Usage: python scripts/helical_gear.py <out_dir>
Writes helical-gear.step and helical-gear.raw.glb (uncompressed; see README for the compression step).

Spur geometry in the transverse plane, twisted over the face width so every section is the same
involute profile rotated by z * tan(beta) / r. No profile shift; standard addendum and dedendum.
"""

import math
import os
import sys

import cadquery as cq

MN = 3.0  # normal module, mm
Z = 32  # teeth
ALPHA_N = math.radians(20)  # normal pressure angle
BETA = math.radians(20)  # helix angle (right hand)
FACE = 30.0  # face width, mm
BORE = 30.0  # shaft, mm; keyway to DIN 6885: 8 wide, hub depth 3.3
KEY_W, KEY_T2 = 8.0, 3.3

alpha_t = math.atan(math.tan(ALPHA_N) / math.cos(BETA))  # transverse pressure angle
r = MN / math.cos(BETA) * Z / 2  # pitch radius
ra = r + MN  # tip
rf = r - 1.25 * MN  # root
rb = r * math.cos(alpha_t)  # base
inv = lambda a: math.tan(a) - a
psi = math.pi / (2 * Z)  # half tooth-thickness angle at the pitch circle


def theta(rx):
    """Half-angle of the tooth at radius rx (measured from the tooth centre line)."""
    return psi + inv(alpha_t) - inv(math.acos(min(1.0, rb / rx)))


def polar(rx, a):
    return cq.Vector(rx * math.cos(a), rx * math.sin(a), 0)


def profile():
    """Closed transverse outline of all teeth: spline flanks, tip and root arcs."""
    r0 = max(rb, rf)  # involute starts at the base circle; below it the flank runs radially
    t_max = math.sqrt((ra / rb) ** 2 - 1)
    t0 = math.sqrt((r0 / rb) ** 2 - 1)
    radii = [rb * math.sqrt(1 + (t0 + (t_max - t0) * i / 16) ** 2) for i in range(17)]
    step = 2 * math.pi / Z
    edges = []
    for k in range(Z):
        c = k * step
        right = [polar(rx, c - theta(rx)) for rx in radii]
        left = [polar(rx, c + theta(rx)) for rx in reversed(radii)]
        if rf < r0:
            edges.append(cq.Edge.makeLine(polar(rf, c - theta(r0)), right[0]))
        edges.append(cq.Edge.makeSpline(right))
        edges.append(cq.Edge.makeThreePointArc(right[-1], polar(ra, c), left[0]))
        edges.append(cq.Edge.makeSpline(left))
        end = polar(rf, c + theta(r0))
        if rf < r0:
            edges.append(cq.Edge.makeLine(left[-1], end))
        edges.append(cq.Edge.makeThreePointArc(end, polar(rf, c + step / 2), polar(rf, c + step - theta(r0))))
    return cq.Wire.assembleEdges(edges)


def gear():
    twist = math.degrees(FACE * math.tan(BETA) / r)
    body = cq.Workplane("XY").add(profile()).toPending().twistExtrude(FACE, twist)

    # Recessed web both sides, leaving a hub and a rim; six lightening holes through the web.
    hub, rim = 24.0, rf - 6.0
    for z0, d in ((FACE, -9.0), (0.0, 9.0)):
        recess = cq.Workplane("XY", origin=(0, 0, z0)).circle(rim).circle(hub).extrude(d)
        body = body.cut(recess)
    holes = cq.Workplane("XY").polarArray(0.5 * (hub + rim), 0, 360, 6).circle(7.5).extrude(FACE)
    body = body.cut(holes)

    # Bore and keyway.
    bore = cq.Workplane("XY").circle(BORE / 2).extrude(FACE)
    key = cq.Workplane("XY").center(BORE / 2, 0).rect(2 * KEY_T2, KEY_W).extrude(FACE)
    body = body.cut(bore).cut(key)

    # Break the hub, rim and bore edges like a machined part.
    for sel, size in (("%CIRCLE and >Z", 0.8), ("%CIRCLE and <Z", 0.8)):
        try:
            body = body.edges(sel).chamfer(size)
        except Exception as e:  # a chamfer that OCC cannot build is cosmetic; keep the gear
            print(f"skipped chamfer {sel}: {e}")
    return body


if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    g = gear()
    print(f"pitch d {2 * r:.2f} mm, tip d {2 * ra:.2f} mm, root d {2 * rf:.2f} mm, base d {2 * rb:.2f} mm")
    print(f"transverse pressure angle {math.degrees(alpha_t):.2f} deg, twist {math.degrees(FACE * math.tan(BETA) / r):.2f} deg")
    cq.exporters.export(g, os.path.join(out, "helical-gear.step"))
    assy = cq.Assembly().add(g, name="helical_gear", color=cq.Color(0.78, 0.79, 0.81))
    assy.export(os.path.join(out, "helical-gear.raw.glb"), tolerance=0.005, angularTolerance=0.06)
    print("written", os.listdir(out))
