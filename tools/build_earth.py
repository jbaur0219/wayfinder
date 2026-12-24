#!/usr/bin/env python3
"""Builds the map's far-out globe and its water, the way MapTap's map looks (measured 2026-12).

  data/earth/{z}/{x}/{y}.webp   NASA Blue Marble (July 2004), recolored, water painted flat navy, zoom 0-5
  data/water.pmtiles            oceans, lakes over 50 km2 and larger rivers as vector shapes, zoom 3-7

Run: python3 tools/build_earth.py SRC [globe] [water]     needs: numpy pillow geopandas pyogrio mapbox_vector_tile pmtiles
SRC holds the free sources, unzipped:
  july21.jpg        assets.science.nasa.gov/.../bmng-base/july/world.200407.3x21600x10800.jpg   (NASA, public domain)
  ocean.shp         osmdata.openstreetmap.de  simplified-water-polygons-split-3857              (OpenStreetMap, ODbL)
  lakes.shp         hydrosheds.org  HydroLAKES_polys_v10                                        (CC BY 4.0)
  rivers.shp        hydrosheds.org  HydroRIVERS_v10                                             (CC BY 4.0)
"""
import gzip, io, math, os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
HALF = 20037508.342789244
NAVY, EDGE = (8, 31, 90), (0, 5, 63)       # open water, and the darker shade where water and land mix
LAKE_KM2 = 50                               # smaller lakes keep their real color
WIDTH_KM = {5: .45, 6: .5, 7: 1.7, 8: 1.7, 9: 2.4, 10: 4.8}   # by Strahler stream order; smaller rivers aren't drawn
# Blue Marble to MapTap's colors: [offset, r, g, b] for each of r, g, b
GRADE = np.array([[.001, 1.424, -.202, -.376], [.002, -.089, 1.296, -.364], [.019, -.139, -.261, 1.224]])
JPEG_Q = 90
GLOBE_Z, WATER_Z = 5, range(3, 8)


def sources(src):
    import geopandas as gpd
    ocean = gpd.read_file(f"{src}/ocean.shp", engine="pyogrio")
    lakes = gpd.read_file(f"{src}/lakes.shp", engine="pyogrio", where=f"Lake_area>={LAKE_KM2}", columns=["Lake_area"]).to_crs(3857)
    rivers = gpd.read_file(f"{src}/rivers.shp", engine="pyogrio", where="ORD_STRA>=5", columns=["HYRIV_ID", "NEXT_DOWN", "ORD_STRA"])
    return ocean.geometry.values, lakes.geometry.values, join(rivers)


def join(rivers):
    """Rivers come as reaches between two forks. String together reaches of one size, so they simplify and draw as one line."""
    import geopandas as gpd, shapely
    ids, nxt, order = rivers.HYRIV_ID.values, rivers.NEXT_DOWN.values, rivers.ORD_STRA.values
    at = {h: i for i, h in enumerate(ids)}
    pts = [shapely.get_coordinates(g) for g in rivers.geometry.values]
    down = [at.get(n, -1) for n in nxt]
    down = [d if d >= 0 and order[d] == order[i] else -1 for i, d in enumerate(down)]
    ups = {}
    for i, d in enumerate(down):
        if d >= 0:
            ups.setdefault(d, []).append(i)
    chain, out, size = {d: u[0] for d, u in ups.items()}, [], []      # each reach continues one of the reaches above it
    follows = set(chain.values())
    for i in range(len(ids)):
        if i in chain:
            continue                                                  # not the top of its chain
        line, j = [pts[i]], i
        while j in follows:
            j = down[j]
            line.append(pts[j])
        p = np.concatenate(line)
        if down[j] < 0 and at.get(nxt[j], -1) >= 0:
            p = np.concatenate([p, pts[at[nxt[j]]][:1]])              # touch the bigger river it runs into
        elif down[j] >= 0:
            p = np.concatenate([p, pts[down[j]][:1]])
        out.append(shapely.LineString(p)); size.append(int(order[i]))
    return gpd.GeoSeries(out, crs=4326).to_crs(3857).values, np.array(size)


# ---------------------------------------------------------------- globe
def globe_init(src):
    global BM, OCEAN, LAKES, RIV, SIZE, T_O, T_L, T_R
    import shapely
    BM = np.asarray(Image.open(f"{src}/july21.jpg").convert("RGB"))
    OCEAN, LAKES, (RIV, SIZE) = SRC
    T_O, T_L, T_R = (shapely.STRtree(a) for a in (OCEAN, LAKES, RIV))


def paint(draw, geom, to):
    for g in getattr(geom, "geoms", [geom]):
        draw.polygon(to(np.asarray(g.exterior.coords)[:, :2]), fill=255)
        for h in g.interiors:
            draw.polygon(to(np.asarray(h.coords)[:, :2]), fill=0)


def globe_tile(t):
    import shapely
    z, x, y = t
    n, S, Q = 2 ** z, 512, 3
    span = 2 * HALF / n
    x0, y1 = -HALF + x * span, HALF - y * span
    # colors: average the photo down to about this tile's sharpness, then sample it
    step = max(1, int(BM.shape[1] / (n * S)))
    lon = (x + (np.arange(S) + .5) / S) / n
    lat = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * (y + (np.arange(S) + .5) / S) / n))))
    acc = 0
    for dy in range(step):
        r = np.clip((90 - lat) / 180 * BM.shape[0] + dy - (step - 1) / 2, 0, BM.shape[0] - 1).astype(int)
        for dx in range(step):
            c = np.clip(lon * BM.shape[1] + dx - (step - 1) / 2, 0, BM.shape[1] - 1).astype(int)
            acc = acc + BM[np.ix_(r, c)].astype(np.float32)
    p = acc / (step * step * 255)
    p = np.clip(p @ GRADE[:, 1:].T.astype(np.float32) + GRADE[:, 0].astype(np.float32), 0, 1) * 255
    # water: how much of each pixel is covered
    box = shapely.box(x0 - span / 50, y1 - span * 1.02, x0 + span * 1.02, y1 + span / 50)
    to = lambda c: list(map(tuple, np.column_stack([(c[:, 0] - x0) / span * S * Q, (y1 - c[:, 1]) / span * S * Q])))
    m = Image.new("L", (S * Q, S * Q))
    d = ImageDraw.Draw(m)
    for arr, tree in ((OCEAN, T_O), (LAKES, T_L)):
        for i in tree.query(box):
            g = arr[i] if z > 3 else shapely.simplify(arr[i], span / S / 3)
            if not g.is_empty:
                paint(d, g, to)
    cover = np.asarray(m.resize((S, S), Image.BOX), np.float32) / 255
    if z >= 4:
        for o, km in WIDTH_KM.items():
            m = Image.new("L", (S * Q, S * Q)); d = ImageDraw.Draw(m)
            midlat = math.atan(math.sinh((y1 - span / 2) / 6378137))
            w = km * 1000 / math.cos(midlat) / span * S * Q
            hit = T_R.query(box); hit = hit[SIZE[hit] == o]
            for g in shapely.simplify(RIV[hit], span / S / 2):
                d.line(to(np.asarray(g.coords)), fill=255, width=max(1, round(w)), joint="curve")
            cover = np.maximum(cover, np.asarray(m.resize((S, S), Image.BOX), np.float32) / 255 * min(1, w / max(1, round(w))))
    c = cover[..., None]
    p = p * (1 - c) + np.array(EDGE, np.float32) * c
    # MapTap stores its water in the darker shade and swaps it for navy on screen, wherever a pixel is close enough to it.
    # After JPEG compression, pixels near a coast aren't, which gives its coasts their thin, slightly rough dark rim.
    buf = io.BytesIO()
    Image.fromarray(p.round().clip(0, 255).astype(np.uint8)).save(buf, "JPEG", quality=JPEG_Q)
    p = np.asarray(Image.open(buf), np.float32).copy()
    p[np.linalg.norm(p - np.array(EDGE, np.float32), axis=2) < .025 * 255] = NAVY
    f = f"{HERE}/earth/{z}/{x}"
    os.makedirs(f, exist_ok=True)
    im = Image.fromarray(p.round().clip(0, 255).astype(np.uint8))
    im.save(f"{f}/{y}.webp", **({"lossless": True} if cover.min() > .97 else {"quality": 88, "method": 5}))


# ---------------------------------------------------------------- water
def water_init():
    global OCEAN, LAKES, RIV, SIZE
    OCEAN, LAKES, (RIV, SIZE) = SRC


def water_zoom(job):
    """All tiles of one column at one zoom."""
    import shapely, mapbox_vector_tile as mvt
    z, x = job
    n = 2 ** z
    span = 2 * HALF / n
    pad, tol = span / 64, span / 1600
    x0 = -HALF + x * span
    col = lambda a: shapely.STRtree(a).query(shapely.box(x0 - pad, -HALF, x0 + span + pad, HALF))
    io, il, ir = col(OCEAN), col(LAKES), col(RIV)
    if z < 5:
        ir = ir[SIZE[ir] >= (7 if z == 3 else 6)]
    strip = lambda a: shapely.clip_by_rect(a, x0 - pad, -HALF, x0 + span + pad, HALF)
    polys = shapely.make_valid(shapely.simplify(np.concatenate([strip(OCEAN[io]), strip(LAKES[il])]), tol))
    lines, size = shapely.simplify(strip(RIV[ir]), tol), SIZE[ir]
    tp, tl = shapely.STRtree(polys), shapely.STRtree(lines)
    out = []
    for y in range(n):
        y1 = HALF - y * span
        b = (x0 - pad, y1 - span - pad, x0 + span + pad, y1 + pad)
        cell = shapely.box(*b)
        P = [g for g in shapely.clip_by_rect(polys[tp.query(cell)], *b) if not g.is_empty]
        q = tl.query(cell)
        L = [(g, s) for g, s in zip(shapely.clip_by_rect(lines[q], *b), size[q]) if not g.is_empty]
        layers = []
        if P:
            u = shapely.make_valid(shapely.unary_union(shapely.set_precision(P, span / 8192)))
            if u.covers(cell):
                u = cell                                              # open sea: one identical tile everywhere
            u = [g for g in getattr(u, "geoms", [u]) if g.geom_type.endswith("Polygon")]
            layers.append({"name": "water", "features": [{"geometry": g, "properties": {}} for g in u]})
        by = {}
        for g, s in L:
            by.setdefault(int(s), []).extend(x for x in getattr(g, "geoms", [g]) if x.geom_type == "LineString")
        if by:
            cos = math.cos(math.atan(math.sinh((y1 - span / 2) / 6378137)))
            layers.append({"name": "river", "features": [{"geometry": shapely.MultiLineString(g), "properties": {"w": round(WIDTH_KM[s] / cos, 2)}} for s, g in sorted(by.items())]})
        if layers:
            data = mvt.encode(layers, default_options={"quantize_bounds": (x0, y1 - span, x0 + span, y1), "extents": 4096})
            out.append((z, x, y, gzip.compress(data, 9, mtime=0)))
    return out


def water():
    from pmtiles.tile import Compression, TileType, zxy_to_tileid
    from pmtiles.writer import Writer
    tiles = []
    with Pool(4, water_init) as pool:
        for r in pool.imap_unordered(water_zoom, [(z, x) for z in WATER_Z[::-1] for x in range(2 ** z)], chunksize=1):
            tiles += r
    tiles.sort(key=lambda t: zxy_to_tileid(*t[:3]))
    with open(f"{HERE}/water.pmtiles", "wb") as f:
        w = Writer(f)
        for z, x, y, d in tiles:
            w.write_tile(zxy_to_tileid(z, x, y), d)
        w.finalize({"tile_type": TileType.MVT, "tile_compression": Compression.GZIP, "min_zoom": WATER_Z[0], "max_zoom": WATER_Z[-1],
                    "min_lon_e7": -1800000000, "min_lat_e7": -850511287, "max_lon_e7": 1800000000, "max_lat_e7": 850511287,
                    "center_zoom": 3, "center_lon_e7": 0, "center_lat_e7": 0},
                   {"attribution": "OpenStreetMap, HydroSHEDS", "vector_layers": [{"id": "water", "fields": {}}, {"id": "river", "fields": {"w": "Number"}}]})
    print("water tiles", len(tiles), os.path.getsize(f"{HERE}/water.pmtiles") >> 10, "KB")


if __name__ == "__main__":
    src, what = sys.argv[1], sys.argv[2:] or ["globe", "water"]
    SRC = sources(src)
    print("read", len(SRC[0]), "ocean,", len(SRC[1]), "lakes,", len(SRC[2][0]), "rivers", flush=True)
    if "globe" in what:
        with Pool(4, globe_init, (src,)) as pool:
            pool.map(globe_tile, [(z, x, y) for z in range(GLOBE_Z + 1) for x in range(2 ** z) for y in range(2 ** z)], chunksize=8)
    if "water" in what:
        water()
