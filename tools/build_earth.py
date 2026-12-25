#!/usr/bin/env python3
"""Builds the map's far-out globe and its water, the way MapTap's map looks (measured 2026-12).

  data/earth.pmtiles   NASA Blue Marble (July 2004), recolored, water painted flat navy, zoom 0-5
  data/water.pmtiles   oceans, lakes over 50 km2 and larger rivers as vector shapes, zoom 3-7
  data/s2-*.pmtiles    Sentinel-2, from ESA WorldCover's 2021 composite, in EOX's colors (the ones MapTap has), zoom 3-8, in 64 MB pieces

The app keeps all three on the device, so the map never has to load down to about zoom 8 and is only soft, never empty, below.

Run: python3 tools/build_earth.py SRC [globe] [water] [s2]     needs: numpy pillow geopandas pyogrio mapbox_vector_tile pmtiles
s2 needs rasterio. It reads the small overviews of about 19,000 files in ESA's public bucket into SRC/s2 (60 GB of
downloads, 16 GB on disk, about ten minutes, and only once). Don't copy EOX's tiles instead: their free service blocks bulk downloads.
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
PIECE = 64 << 20                            # bytes, as in app.js
LAKE_KM2 = 50                               # smaller lakes keep their real color
WIDTH_KM = {5: .45, 6: .5, 7: 1.7, 8: 1.7, 9: 2.4, 10: 4.8}   # by Strahler stream order; smaller rivers aren't drawn
# Blue Marble to MapTap's colors: [offset, r, g, b] for each of r, g, b
GRADE = np.array([[.001, 1.424, -.202, -.376], [.002, -.089, 1.296, -.364], [.019, -.139, -.261, 1.224]])
JPEG_Q = 90
RIVER_FLOW = 5                              # cubic meters a second; dry riverbeds and lesser rivers aren't drawn
CLASSES = [0, .7, 1, 1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 99]   # lakes by radius in km (see lake_size), so small ones can show up gradually
GLOBE_Z, WATER_Z = 5, range(3, 8)


def sources(src):
    import geopandas as gpd
    ocean = gpd.read_file(f"{src}/ocean.shp", engine="pyogrio")
    lakes = gpd.read_file(f"{src}/lakes.shp", engine="pyogrio", where=f"Lake_area>={LAKE_KM2}", columns=["Lake_area"]).to_crs(3857)
    rivers = gpd.read_file(f"{src}/rivers.shp", engine="pyogrio", where=f"ORD_STRA>=5 AND DIS_AV_CMS>={RIVER_FLOW}", columns=["HYRIV_ID", "NEXT_DOWN", "ORD_STRA", "DIS_AV_CMS"])
    return past_edges(ocean.geometry.values), lakes.geometry.values, lake_size(lakes), join(rivers)


def past_edges(ocean):
    """Let the sea run on past the date line and the top of the map, so the dark rim isn't drawn along the map's own edges."""
    import shapely
    b, near = shapely.bounds(ocean), HALF * .98
    copy = lambda geoms, dx: shapely.transform(geoms, lambda c: c + [dx, 0])
    return np.concatenate([ocean, copy(ocean[b[:, 0] < -near], 2 * HALF), copy(ocean[b[:, 2] > near], -2 * HALF),
                           [shapely.box(-1.1 * HALF, 18764656, 1.1 * HALF, 1.1 * HALF)]])      # north of 84 degrees there is no land


def lake_size(lakes):
    """Radius of the biggest circle that fits in each lake, in km. Mercator stretch stays in, because the map comes closer there too."""
    import shapely
    line = shapely.maximum_inscribed_circle(shapely.make_valid(shapely.simplify(lakes.geometry.values, 150)), tolerance=100)
    return shapely.length(line) / 1000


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
    global BM, OCEAN, LAKES, RADIUS, T_O, T_L
    import shapely
    BM = np.asarray(Image.open(f"{src}/july21.jpg").convert("RGB"))
    OCEAN, LAKES, RADIUS, _ = SRC
    T_O, T_L = shapely.STRtree(OCEAN), shapely.STRtree(LAKES)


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
    # MapTap's far-out tiles are coarser than ours (KM a pixel), so a small lake is only a faint tint there, and rivers don't show.
    # From zoom 4 the vector water lies on top and adds the smaller lakes itself.
    KM = 9.8 if z < 4 else 4.9 if z < 5 else 2.44
    cover = 0
    lakes = T_L.query(box)
    show = np.clip(RADIUS[lakes] / (1.7 * KM), 0, 1).round(1)
    if z >= 4:
        show = np.floor(show)
    for arr, idx, alpha in [(OCEAN, T_O.query(box), 1)] + [(LAKES, lakes[show == a], a) for a in np.unique(show) if a]:
        m = Image.new("L", (S * Q, S * Q))
        d = ImageDraw.Draw(m)
        for i in idx:
            g = arr[i] if z > 3 else shapely.simplify(arr[i], span / S / 3)
            if not g.is_empty:
                paint(d, g, to)
        cover = np.maximum(cover, np.asarray(m.resize((S, S), Image.BOX), np.float32) / 255 * float(alpha))
    c = cover[..., None]
    p = p * (1 - c) + np.array(EDGE, np.float32) * c
    # MapTap stores its water in the darker shade and swaps it for navy on screen, wherever a pixel is close enough to it.
    # After JPEG compression, pixels near a coast aren't, which gives its coasts their thin, slightly rough dark rim.
    buf = io.BytesIO()
    Image.fromarray(p.round().clip(0, 255).astype(np.uint8)).save(buf, "JPEG", quality=JPEG_Q)
    p = np.asarray(Image.open(buf), np.float32).copy()
    p[np.linalg.norm(p - np.array(EDGE, np.float32), axis=2) < .025 * 255] = NAVY
    im = Image.fromarray(p.round().clip(0, 255).astype(np.uint8))
    return z, x, y, webp(im, **({"lossless": True} if cover.min() > .97 else {"quality": 88, "method": 5}))


def webp(im, **how):
    buf = io.BytesIO()
    im.save(buf, "WEBP", **how)
    return buf.getvalue()


# ---------------------------------------------------------------- Sentinel-2
S2_Z, DEG = 8, 375                        # sharpest zoom (512 pixel tiles), and pixels kept per degree
S2_Q = {3: 60, 4: 60, 5: 60, 6: 50, 7: 16, 8: 6}       # WebP quality by zoom
S2_POLAR = {7: 8, 8: 1}                     # the same past 69 degrees north and 60 south, where the map is stretched and nobody plays
S2_BUCKET = "https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/"   # ESA WorldCover 2021 composite, CC BY 4.0


def s2_list():
    import re, urllib.parse, urllib.request
    keys, more = [], ""
    while more is not None:
        page = urllib.request.urlopen(f"{S2_BUCKET}?list-type=2&prefix=rgbnir/2021/&max-keys=1000{more}").read().decode()
        keys += re.findall(r"<Key>([^<]+\.tif)</Key>", page)
        m = re.search(r"<NextContinuationToken>([^<]+)", page)
        more = "&continuation-token=" + urllib.parse.quote(m[1], safe="") if m else None
    return keys


def s2_degree(key, folder):
    """One degree square, from its smallest overview (750 pixels), averaged down to DEG."""
    import rasterio
    f = f"{folder}/{key.split('_')[-2]}.npy"
    if os.path.exists(f):
        return
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY=4, GDAL_HTTP_RETRY_DELAY=1):
        with rasterio.open("/vsicurl/" + S2_BUCKET + key, overview_level=3) as d:
            a = d.read([1, 2, 3])
    k = a.shape[1] // DEG
    a = a.reshape(3, DEG, k, DEG, k).astype(np.float32)
    np.save(f + ".part.npy", s2_crisp(a.sum((2, 4)) / np.maximum((a > 0).sum((2, 4)), 1)))
    os.rename(f + ".part.npy", f)


CRISP = ((1, .5), (4, .25))                 # how much to strengthen detail finer than so many pixels


def s2_crisp(a):
    """Averaging wears fields and forest edges down. This gives fine detail the strength it has in EOX's map (measured on its pictures)."""
    def around(v, k):
        c = np.pad(np.pad(v, ((0, 0), (k, k), (k, k)), "edge").cumsum(1).cumsum(2), ((0, 0), (1, 0), (1, 0)))
        w = 2 * k + 1
        return c[:, w:, w:] - c[:, :-w, w:] - c[:, w:, :-w] + c[:, :-w, :-w]
    a = a.astype(np.float64)
    ok = (a > 0).all(0, keepdims=True).astype(np.float64)
    out = a + sum(g * (a - around(a * ok, k) / np.maximum(around(ok, k), 1)) for k, g in CRISP)
    return np.where(ok > 0, out.clip(a * .4, a * 2.5), a).astype(np.uint16)


def s2_look(src):
    """The colors to aim for: EOX's own map of the whole world, 2048 pixels wide (64 pictures, no more than looking at the globe takes)."""
    import urllib.request
    f = f"{src}/s2/look.npy"
    if not os.path.exists(f):
        look = np.zeros((2048, 2048, 3), np.uint8)
        for y in range(8):
            for x in range(8):
                url = f"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/GoogleMapsCompatible/3/{y}/{x}.jpg"
                look[y * 256:y * 256 + 256, x * 256:x * 256 + 256] = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(url).read())).convert("RGB"))
        np.save(f, look)
    return np.load(f).astype(np.float32)


# Light measured by the satellite to screen colors, fitted on a few dozen EOX pictures (rows: 1, each band, its square root, its square; columns: r, g, b).
S2_TONE = np.array([[-83.0, -39.9, -44.2],
                    [74.7, -63.6, -21.4],
                    [-179.0, 102.2, 15.8],
                    [20.7, -113.2, -79.8],
                    [-3.2, 121.1, 59.5],
                    [307.1, -52.4, -6.1],
                    [-100.8, 87.0, 97.9],
                    [-5.0, 1.7, -2.9],
                    [21.1, 4.8, 14.4],
                    [-6.7, 3.5, 0.7]], np.float32)


def s2_tone(v):
    v = np.minimum(v, 6000) / 1000
    return np.concatenate([np.ones_like(v[..., :1]), v, np.sqrt(v), v * v], -1) @ S2_TONE


def s2_colors(src, z, x, y, size):
    """One square of the world in plain screen colors, size pixels wide, and which pixels hold data (None if none do)."""
    n = 1 << z
    lon = (x + (np.arange(size) + .5) / size) / n * 360 - 180
    lat = np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * (y + (np.arange(size) + .5) / size) / n))))
    raw, la, lo = None, np.floor(lat).astype(int), np.floor(lon).astype(int)
    for a in np.unique(la):
        for o in np.unique(lo):
            f = f"{src}/s2/{'N' if a >= 0 else 'S'}{abs(a):02d}{'E' if o >= 0 else 'W'}{abs(o):03d}.npy"
            if os.path.exists(f):
                raw = np.zeros((size, size, 3), np.float32) if raw is None else raw
                r, c = np.where(la == a)[0], np.where(lo == o)[0]
                d = np.load(f, mmap_mode="r")
                raw[r[0]:r[-1] + 1, c[0]:c[-1] + 1] = d[:, np.minimum(((a + 1 - lat[r]) * DEG).astype(int), DEG - 1)][:, :, np.minimum(((lon[c] - o) * DEG).astype(int), DEG - 1)].transpose(1, 2, 0)
    if raw is None:
        return None, None
    glitch = (raw[..., 0] > 2000) & (raw[..., 0] > 2.7 * raw[..., 1]) & (lat > 60)[:, None]     # a few squares in the far north lack green and blue light
    return s2_tone(raw).clip(1, 255), (raw > 0).all(-1) & ~glitch


def grow(a, z, x, y, size):
    """The part of a square world map under one tile, enlarged smoothly."""
    k = a.shape[0] >> z
    i, j = [((np.arange(size) + .5) / size + t) * k - .5 for t in (y, x)]
    i0, j0 = np.floor(i).astype(int), np.floor(j).astype(int)
    fi, fj = (i - i0).astype(np.float32)[:, None, None], (j - j0).astype(np.float32)[None, :, None]
    n = a.shape[0]
    rows = lambda q: a[np.clip(q, 0, n - 1)][:, np.arange(j0[0], j0[-1] + 2) % n]
    top, low = rows(np.arange(i0[0], i0[-1] + 2)), j0 - j0[0]
    across = top[:, low] * (1 - fj) + top[:, low + 1] * fj
    return across[i0 - i0[0]] * (1 - fi) + across[i0 - i0[0] + 1] * fi


# The color match works on a grid of 256 by 256 cells over the world, each 8 pixels of EOX's 2048.
def moments(rgb, w):
    """Average weight, colors and color products in 16 by 16 cells."""
    n = rgb.shape[0] // 16
    all9 = np.concatenate([w[..., None], rgb * w[..., None], (rgb[..., :, None] * rgb[..., None, :]).reshape(*w.shape, 9) * w[..., None]], -1)
    return all9.reshape(16, n, 16, n, 13).mean((1, 3))


def s2_measure(job):
    """How our colors are spread in each cell of one zoom 4 square, and EOX's over the same land."""
    src, look, x, y = job
    rgb, ok = s2_colors(src, 4, x, y, 1024)
    if rgb is None:
        return x, y, None, None
    land = ok.reshape(128, 8, 128, 8).mean((1, 3)) > .9
    return x, y, moments(rgb, ok.astype(np.float32)), moments(look, land.astype(np.float32))


def s2_match(ours, goal):
    """For every cell, the color change that gives our land the average and the spread of colors that EOX's has there."""
    def spread(m):
        for axis in (0, 1):
            m = np.roll(m, 1, axis) + 2 * m + np.roll(m, -1, axis)
        n = np.maximum(m[..., :1], 1e-6)
        mean = m[..., 1:4] / n
        return m[..., 0] / 16, mean, (m[..., 4:] / n).reshape(256, 256, 3, 3) - mean[..., :, None] * mean[..., None, :]
    def power(c, p):
        v, q = np.linalg.eigh(c)
        return (q * np.maximum(v, 2)[..., None, :] ** p) @ q.swapaxes(-1, -2)
    (_, m1, c1), (n, m2, c2) = spread(ours.astype(np.float64)), spread(goal.astype(np.float64))
    eye = np.eye(3)
    half, back = power(c1 + 2 * eye, .5), power(c1 + 2 * eye, -.5)
    t = back @ power(half @ (c2 + 2 * eye) @ half, .5) @ back
    v, q = np.linalg.eigh(t)
    t = (eye * VIVID + (1 - VIVID) * np.array([.3, .59, .11])) @ (q * v.clip(*STRETCH)[..., None, :]) @ q.swapaxes(-1, -2)
    sure = n > .2
    t[~sure] = eye
    move = np.where(sure[..., None], m2 - (t @ m1[..., None])[..., 0], 0)
    return np.concatenate([t.reshape(256, 256, 9), move], -1).astype(np.float32)


VIVID = 1.4                                 # and the differences in hue a bit more: fields and forests are less alike in EOX's map than in ours
STRETCH = (.7, 4)                           # how far a color spread may be narrowed or widened


def s2_picture(src, z, x, y, size):
    rgb, ok = s2_colors(src, z, x, y, size)
    look = grow(LOOK, z, x, y, size)
    if rgb is None:
        return look.round().clip(0, 255).astype(np.uint8)
    m = grow(MATCH, z, x, y, size)
    out = np.stack([(rgb * m[..., i * 3:i * 3 + 3]).sum(-1) + m[..., 9 + i] for i in range(3)], -1)
    return np.where(ok[..., None], np.maximum(out, rgb * .25), look).round().clip(0, 255).astype(np.uint8)


def s2_square(job):
    """All tiles of one zoom 5 square, sharpest first."""
    src, x5, y5 = job
    im, out = Image.new("RGB", (512 << S2_Z - 5,) * 2), []
    for i in range(4):
        for j in range(4):
            im.paste(Image.fromarray(s2_picture(src, 7, x5 * 4 + i, y5 * 4 + j, im.width // 4)), (i * im.width // 4, j * im.width // 4))
    for z in range(S2_Z, 4, -1):
        n = 1 << z - 5
        q = S2_Q[z] if 7 <= y5 < 23 else S2_POLAR.get(z, S2_Q[z])
        out += [(z, x5 * n + i, y5 * n + j, webp(im.crop((i * 512, j * 512, i * 512 + 512, j * 512 + 512)), quality=q, method=5)) for i in range(n) for j in range(n)]
        im = im.resize((im.width // 2, im.width // 2), Image.BOX)
    return out, x5, y5, np.asarray(im)


def s2_share(look, match):
    global LOOK, MATCH
    LOOK, MATCH = look, match


def s2_matched(src, look):
    ours, goal = np.zeros((256, 256, 13), np.float32), np.zeros((256, 256, 13), np.float32)
    with Pool(4) as pool:
        for x, y, a, b in pool.imap_unordered(s2_measure, [(src, look[y * 128:y * 128 + 128, x * 128:x * 128 + 128], x, y) for x in range(16) for y in range(16)]):
            if a is not None:
                ours[y * 16:y * 16 + 16, x * 16:x * 16 + 16], goal[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = a, b
    return s2_match(ours, goal)


def s2(src):
    from multiprocessing.pool import ThreadPool
    os.makedirs(f"{src}/s2", exist_ok=True)
    with ThreadPool(48) as pool:
        pool.map(lambda k: s2_degree(k, f"{src}/s2"), s2_list(), chunksize=1)
    look, z4, tiles = s2_look(src), Image.new("RGB", (8192, 8192)), []
    with Pool(4, s2_share, (look, s2_matched(src, look))) as pool:
        for t, x, y, im in pool.imap_unordered(s2_square, [(src, x, y) for x in range(32) for y in range(32)]):
            tiles += t
            z4.paste(Image.fromarray(im), (x * 256, y * 256))
    for z, im in ((4, z4), (3, z4.resize((4096, 4096), Image.BOX))):
        tiles += [(z, x, y, webp(im.crop((x * 512, y * 512, x * 512 + 512, y * 512 + 512)), quality=S2_Q[z], method=5)) for x in range(1 << z) for y in range(1 << z)]
    pack("s2", tiles, "ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, CC BY 4.0. Colors after EOxCloudless 2024.")
    cut("s2")


def cut(name):
    """GitHub takes no file over 100 MB, so a big pack is stored in pieces, which the app reads as one."""
    import glob
    for f in glob.glob(f"{HERE}/{name}-*.pmtiles"):
        os.remove(f)
    with open(f"{HERE}/{name}.pmtiles", "rb") as f:
        for i in range(math.ceil(os.path.getsize(f.name) / PIECE)):
            with open(f"{HERE}/{name}-{i}.pmtiles", "wb") as g:
                g.write(f.read(PIECE))
        print("Set SIZES in app.js:", name, f.tell())
    os.remove(f"{HERE}/{name}.pmtiles")


def pack(name, tiles, credit, layers=None):
    """All tiles in one file, coarsest first, so the first megabytes already cover the world."""
    from pmtiles.tile import Compression, TileType, zxy_to_tileid
    from pmtiles.writer import Writer
    tiles.sort(key=lambda t: zxy_to_tileid(*t[:3]))
    with open(f"{HERE}/{name}.pmtiles", "wb") as f:
        w = Writer(f)
        for z, x, y, d in tiles:
            w.write_tile(zxy_to_tileid(z, x, y), d)
        w.finalize({"tile_type": TileType.MVT if layers else TileType.WEBP, "tile_compression": Compression.GZIP if layers else Compression.NONE,
                    "min_zoom": tiles[0][0], "max_zoom": tiles[-1][0],
                    "min_lon_e7": -1800000000, "min_lat_e7": -850511287, "max_lon_e7": 1800000000, "max_lat_e7": 850511287,
                    "center_zoom": 3, "center_lon_e7": 0, "center_lat_e7": 0},
                   {"attribution": credit, **({"vector_layers": layers} if layers else {})})
    print(name, len(tiles), "tiles", os.path.getsize(f"{HERE}/{name}.pmtiles") >> 10, "KB")


# ---------------------------------------------------------------- water
def water_init():
    global OCEAN, LAKES, RADIUS, RIV, SIZE
    OCEAN, LAKES, RADIUS, (RIV, SIZE) = SRC


def water_zoom(job):
    """All tiles of one column at one zoom."""
    import shapely, mapbox_vector_tile as mvt
    z, x = job
    n = 2 ** z
    span = 2 * HALF / n
    pad, tol = span / 64, span / (1600 if z > 4 else 900)
    x0 = -HALF + x * span
    col = lambda a: shapely.STRtree(a).query(shapely.box(x0 - pad, -1.1 * HALF, x0 + span + pad, 1.1 * HALF))
    io, il, ir = col(OCEAN), col(LAKES), col(RIV)
    if z < 5:
        ir = ir[SIZE[ir] >= (7 if z == 3 else 6)]
    strip = lambda a: shapely.clip_by_rect(a, x0 - pad, -1.1 * HALF, x0 + span + pad, 1.1 * HALF)
    # The ocean comes cut into squares. Join them before simplifying, or the cuts would open up as thin lines across the sea.
    sea = shapely.simplify(shapely.unary_union(shapely.set_precision(strip(OCEAN[io]), 1)), tol)
    if z < 5:                                                         # MapLibre can't draw a shape with too many corners, so far out
        speck = (span / 400) ** 2                                     # leave out islands about a pixel wide
        big = lambda ring: shapely.area(shapely.Polygon(ring)) > speck
        sea = shapely.MultiPolygon([shapely.Polygon(g.exterior, [h for h in g.interiors if big(h)]) for g in getattr(sea, "geoms", [sea]) if g.geom_type == "Polygon" and big(g.exterior)])
    polys = shapely.make_valid(np.concatenate([[sea], shapely.simplify(strip(LAKES[il]), tol)]))
    lines, size = shapely.simplify(strip(RIV[ir]), tol), SIZE[ir]
    kind = np.concatenate([[len(CLASSES) - 1], np.digitize(RADIUS[il], CLASSES) - 1])
    tp, tl = shapely.STRtree(polys), shapely.STRtree(lines)
    out = []
    for y in range(n):
        y1 = HALF - y * span
        b = (x0 - pad, y1 - span - pad, x0 + span + pad, y1 + pad)
        cell = shapely.box(*b)
        q = tp.query(cell)
        P = {}
        for g, k in zip(shapely.clip_by_rect(polys[q], *b), kind[q]):
            if not g.is_empty:
                P.setdefault(int(k), []).append(g)
        q = tl.query(cell)
        L = [(g, s) for g, s in zip(shapely.clip_by_rect(lines[q], *b), size[q]) if not g.is_empty]
        layers = []
        if P:
            feats = []
            for k, shapes in sorted(P.items()):
                u = shapely.make_valid(shapely.unary_union(shapely.set_precision(shapes, span / 8192)))
                if u.covers(cell):
                    u = cell                                          # open sea: one identical tile everywhere
                feats += [{"geometry": g, "properties": {"r": CLASSES[k]}} for g in getattr(u, "geoms", [u]) if g.geom_type.endswith("Polygon")]
            layers.append({"name": "water", "features": feats})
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
    tiles = []
    with Pool(4, water_init) as pool:
        for r in pool.imap_unordered(water_zoom, [(z, x) for z in WATER_Z[::-1] for x in range(2 ** z)], chunksize=1):
            tiles += r
    pack("water", tiles, "OpenStreetMap, HydroSHEDS", [{"id": "water", "fields": {"r": "Number"}}, {"id": "river", "fields": {"w": "Number"}}])


if __name__ == "__main__":
    src, what = sys.argv[1], sys.argv[2:] or ["globe", "water", "s2"]
    if "globe" in what or "water" in what:
        SRC = sources(src)
        print("read", len(SRC[0]), "ocean,", len(SRC[1]), "lakes,", len(SRC[3][0]), "rivers", flush=True)
    if "globe" in what:
        with Pool(4, globe_init, (src,)) as pool:
            pack("earth", pool.map(globe_tile, [(z, x, y) for z in range(GLOBE_Z + 1) for x in range(2 ** z) for y in range(2 ** z)], chunksize=8), "NASA Blue Marble")
    if "water" in what:
        water()
    if "s2" in what:
        s2(src)
