"""Build the label-free atlas background from Natural Earth 5.1.2 (Shapely 2)."""

import json
import math
import sys
from pathlib import Path
from urllib.request import urlopen

from shapely import box, get_parts, union_all
from shapely.geometry import shape

SOURCE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson"
REGION = box(-11, 8, 63, 49)
SIZE = 1_000_000


def read_layer(name):
    if len(sys.argv) > 1:
        return json.loads((Path(sys.argv[1]) / f"{name}.geojson").read_text())
    with urlopen(f"{SOURCE}/ne_10m_{name}.geojson", timeout=60) as response:
        return json.load(response)


def project(lon, lat):
    lat = max(-85.051129, min(85.051129, lat))
    north = math.asinh(math.tan(math.radians(lat))) / math.pi
    return round(SIZE * (lon + 180) / 360), round(SIZE * (1 - north) / 2)


def path(ring):
    # Relative SVG commands keep the downloaded coordinates small.
    points = [project(x, y) for x, y in ring.coords[:-1]]
    x, y = points[0]
    commands = [f"M{x} {y}l"]
    for nx, ny in points[1:]:
        if (x, y) != (nx, ny):
            commands.append(f"{nx-x} {ny-y} ")
            x, y = nx, ny
    return "".join(commands).rstrip() + "Z" if len(commands) >= 3 else ""


def layer(name):
    polygons = []
    for feature in read_layer(name)["features"]:
        for polygon in get_parts(shape(feature["geometry"])):
            if polygon.area > 0.02 or REGION.intersects(polygon):
                polygons.append(polygon.buffer(0) if not polygon.is_valid else polygon)
    # Dissolve the dataset's artificial seams, keeping finer coastlines near the sites.
    surface = union_all(polygons)
    local = surface.intersection(REGION).simplify(0.002).buffer(0)
    distant = surface.difference(REGION).simplify(0.06).buffer(0)
    pieces = []
    for polygon in get_parts(local.union(distant)):
        if polygon.geom_type == "Polygon":
            pieces.append(path(polygon.exterior))
            pieces.extend(path(hole) for hole in polygon.interiors)
    return "".join(pieces)


data = {"size": SIZE, "land": layer("land"), "lakes": layer("lakes")}
Path("public/atlas-3d/data/world.json").write_text(json.dumps(data))
