"""Fetches current first-level regions for countries whose provinces changed after Natural Earth was drawn, and writes
tools/src/new_regions.json for tools/redraw_regions.js.

Source: Overture Maps divisions (OpenStreetMap, ODbL; Esri Community Maps, CC BY 4.0), public S3 bucket, no key.
Usage: pip install pyarrow requests "shapely>=2.1" && python3 tools/fetch_new_regions.py [release, e.g. 2026-12-16.0] [country ...]
With countries named, only those are fetched and the others keep the shapes already in new_regions.json.
Names are ours (NAMES below); a region that appears or disappears upstream stops the script so it can be looked at.
"""
import io, json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
import pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq
import requests, shapely
from xml.etree import ElementTree

BUCKET = "https://overturemaps-us-west-2.s3.amazonaws.com/"
RELEASE = sys.argv[1] if len(sys.argv) > 1 else "2026-12-16.0"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "src", "new_regions.json")
TOL = 0.006   # simplification in degrees, about the detail of the rest of the map
GROW = 0.6    # degrees each region is grown over the coast and borders, so cutting to our own country outline leaves no gaps

# Country -> (ISO code, type word, {upstream name: our name}); upstream names with " Province"/" Region"/" City" cut off.
NAMES = {
    "Vietnam": ("VN", "Province", {
        "Hà Nội": "Hanoi", "Hải Phòng": "Haiphong", "Đà Nẵng": "Da Nang", "Ho Chi Minh": "Ho Chi Minh", "Huế": "Hue", "Quang Ninh": "Quảng Ninh",
        **{n: n for n in ("An Giang", "Bắc Ninh", "Cà Mau", "Cần Thơ", "Cao Bằng", "Đắk Lắk", "Điện Biên", "Đồng Nai", "Đồng Tháp", "Gia Lai", "Hà Tĩnh", "Hưng Yên",
                          "Khánh Hòa", "Lai Châu", "Lâm Đồng", "Lạng Sơn", "Lào Cai", "Nghệ An", "Ninh Bình", "Phú Thọ", "Quảng Ngãi", "Quảng Trị", "Sơn La", "Tây Ninh",
                          "Thái Nguyên", "Thanh Hóa", "Tuyên Quang", "Vĩnh Long")}}),
    "Morocco": ("MA", "Region", {
        "Tangier-Tetouan-Al Hoceima": "Tangier-Tetouan-Al Hoceima", "Oriental": "Oriental", "Fez-Meknes": "Fez-Meknes", "Rabat-Salé-Kénitra": "Rabat-Salé-Kénitra",
        "Béni Mellal-Khénifra": "Béni Mellal-Khénifra", "Casablanca-Settat": "Casablanca-Settat", "Marrakech-Safi": "Marrakesh-Safi", "Drâa-Tafilalet": "Drâa-Tafilalet",
        "Souss-Massa": "Souss-Massa", "Guelmim-Oued Noun": "Guelmim-Oued Noun", "Laâyoune-Sakia El Hamra": "Laâyoune-Sakia El Hamra", "Dakhla-Oued Ed-Dahab": "Dakhla-Oued Ed-Dahab"}),
    "DR Congo": ("CD", "Province", {
        "Kasai": "Kasaï", "Central Kasai": "Kasaï-Central", "Lower Uele": "Bas-Uélé", "Upper Uele": "Haut-Uélé",
        **{n: n for n in ("Kinshasa", "Kongo Central", "Kwango", "Kwilu", "Mai-Ndombe", "Kasaï-Oriental", "Lomami", "Sankuru", "Maniema", "South Kivu", "North Kivu", "Ituri", "Tshopo",
                          "Nord-Ubangi", "Sud-Ubangi", "Mongala", "Équateur", "Tshuapa", "Tanganyika", "Haut-Lomami", "Lualaba", "Haut-Katanga")}}),
    "Norway": ("NO", "County", {n: n for n in ("Agder", "Akershus", "Buskerud", "Finnmark", "Innlandet", "Møre og Romsdal", "Nordland", "Oslo", "Østfold", "Rogaland",
                                                "Telemark", "Troms", "Trøndelag", "Vestfold", "Vestland")}),
    "Kazakhstan": ("KZ", "Region", {
        "Aqtöbe": "Aktobe", "Almaty Region": "Almaty Region", "Almaty": "Almaty (city)", "Abay": "Abai",
        **{n: n for n in ("Akmola", "Astana", "Atyrau", "East Kazakhstan", "Jambyl", "Jetisu", "Karaganda", "Kostanay", "Kyzylorda", "Mangystau", "North Kazakhstan", "Pavlodar",
                          "Shymkent", "Turkistan", "Ulytau", "West Kazakhstan")}}),
    "Ethiopia": ("ET", "Region", {
        "South West Ethiopia Peoples": "South West Ethiopia", "South Ethiopia Regional State": "South Ethiopia", "Central Ethiopia Regional State": "Central Ethiopia", "Harar": "Harari",
        **{n: n for n in ("Addis Ababa", "Afar", "Amhara", "Benishangul-Gumuz", "Dire Dawa", "Gambela", "Oromia", "Sidama", "Somali", "Tigray")}}),
    "Indonesia": ("ID", "Province", {
        "Special Capital Region of Jakarta": "Jakarta", "Special Region of Yogyakarta": "Yogyakarta", "Bangka-Belitung Islands": "Bangka Belitung Islands",
        **{n: n for n in ("Aceh", "North Sumatra", "West Sumatra", "Riau", "Riau Islands", "Jambi", "South Sumatra", "Bengkulu", "Lampung", "Banten", "West Java", "Central Java", "East Java",
                          "Bali", "West Nusa Tenggara", "East Nusa Tenggara", "West Kalimantan", "Central Kalimantan", "South Kalimantan", "East Kalimantan", "North Kalimantan",
                          "North Sulawesi", "Gorontalo", "Central Sulawesi", "West Sulawesi", "South Sulawesi", "Southeast Sulawesi", "Maluku", "North Maluku",
                          "Papua", "West Papua", "Southwest Papua", "Central Papua", "Highland Papua", "South Papua")}}),
    "Philippines": ("PH", "Region", {
        "Metro Manila": "National Capital Region", "Cordillera Administrative": "Cordillera Administrative Region", "Calabarzon": "CALABARZON", "Mimaropa": "MIMAROPA",
        "Soccsksargen": "SOCCSKSARGEN", "Negros Island": "Negros Island Region",
        **{n: n for n in ("Ilocos", "Cagayan Valley", "Central Luzon", "Bicol", "Western Visayas", "Central Visayas", "Eastern Visayas", "Zamboanga Peninsula", "Northern Mindanao",
                          "Davao", "Caraga", "Bangsamoro")}}),
}
# Cities with the rank of a region: Vietnam's nine centrally run municipalities (since September 2026), Kazakhstan's cities of republican significance...
CITY = {"Vietnam": {"Hanoi", "Haiphong", "Hue", "Da Nang", "Ho Chi Minh", "Cần Thơ", "Đồng Nai", "Quảng Ninh", "Bắc Ninh"},
        "Kazakhstan": {"Almaty (city)", "Astana", "Shymkent"}, "Ethiopia": {"Addis Ababa", "Dire Dawa"}, "DR Congo": {"Kinshasa"}}
IGNORE = {("MA", "Western Sahara")}  # drawn upstream on top of the two regions Morocco runs there; the map keeps showing both


class Remote(io.RawIOBase):
    """A file on S3 read in ranges, so only the needed parts are downloaded."""
    def __init__(self, url):
        self.url, self.pos, self.http = url, 0, requests.Session()
        self.size = int(self.http.head(url, timeout=60).headers["content-length"])
    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.pos
    def seek(self, off, whence=0):
        self.pos = off + (0, self.pos, self.size)[whence]
        return self.pos
    def readinto(self, buf):
        if self.pos >= self.size or not len(buf): return 0
        for attempt in range(5):
            try:
                r = self.http.get(self.url, headers={"Range": f"bytes={self.pos}-{min(self.size, self.pos + len(buf)) - 1}"}, timeout=60)
                r.raise_for_status()
                break
            except requests.RequestException:
                if attempt == 4: raise
                time.sleep(2 ** attempt)
        buf[:len(r.content)] = r.content
        self.pos += len(r.content)
        return len(r.content)


def rows(key, codes):
    f = pq.ParquetFile(Remote(BUCKET + key), pre_buffer=True)
    col = [f.metadata.row_group(0).column(i).path_in_schema for i in range(f.metadata.num_columns)].index("country")
    for g in range(f.metadata.num_row_groups):
        st = f.metadata.row_group(g).column(col).statistics
        if st and not any(st.min <= c <= st.max for c in codes): continue
        def mask(t): return pc.and_(pc.is_in(t["country"], pa.array(codes)), pc.and_(pc.equal(t["subtype"], "region"), pc.equal(t["class"], "land")))
        if pc.any(mask(f.read_row_group(g, columns=["country", "subtype", "class"]))).as_py():
            t = f.read_row_group(g, columns=["country", "subtype", "class", "names", "geometry"])
            yield from t.filter(mask(t)).to_pylist()


def upstream_name(r):
    n = dict(r["names"].get("common") or []).get("en") or r["names"]["primary"]
    if n in ("Almaty Region",): return n
    for tail in (" Province", " Region", " City"): n = n.removesuffix(tail)
    return n


def big_parts(g, least=1e-3):
    """Without the smallest islets; the map takes its coast from Natural Earth, and each islet goes to the nearest region."""
    parts = [p for p in shapely.get_parts(g) if p.geom_type == "Polygon"]
    return shapely.MultiPolygon([p for p in parts if p.area > least] or [max(parts, key=lambda p: p.area)])


def grow(shapes):
    """Extend every region over the area just outside the country by giving each spot to the nearest region."""
    whole = shapely.union_all(shapes)
    ring = shapely.simplify(whole.buffer(GROW), 0.05).difference(whole)
    pts, owner = [], []
    for i, s in enumerate(shapes):
        edge = shapely.segmentize(s.boundary.intersection(whole.boundary.buffer(1e-6)), 0.04)
        for c in shapely.get_coordinates(edge): pts.append(tuple(c)); owner.append(i)
    first = {}
    for p, o in zip(pts, owner): first.setdefault(p, o)
    cells = shapely.get_parts(shapely.voronoi_polygons(shapely.MultiPoint(list(first)), extend_to=ring))
    tree = shapely.STRtree(cells)
    P = shapely.points(list(first))
    pi, ci = tree.query(P, predicate="intersects")
    mine = [[] for _ in shapes]
    own = list(first.values())
    for a, b in zip(pi, ci): mine[own[a]].append(cells[b])
    return [shapely.union_all([s, shapely.union_all(m).intersection(ring)]) if m else s for s, m in zip(shapes, mine)]


def main():
    only = sys.argv[2:] or list(NAMES)
    if set(only) - set(NAMES): sys.exit("not in NAMES: " + ", ".join(set(only) - set(NAMES)))
    codes = [NAMES[co][0] for co in only]
    prefix = f"release/{RELEASE}/theme=divisions/type=division_area/"
    xml = requests.get(BUCKET, params={"list-type": 2, "prefix": prefix}, timeout=60)
    xml.raise_for_status()
    keys = [e.text for e in ElementTree.fromstring(xml.content).iter() if e.tag.endswith("Key")]
    if not keys: sys.exit("no such Overture release: " + RELEASE)
    with ThreadPoolExecutor(8) as pool: found = [r for part in pool.map(lambda k: list(rows(k, codes)), keys) for r in part]
    features = []
    if len(only) < len(NAMES):
        with open(OUT) as f: features = [x for x in json.load(f)["features"] if x["properties"]["co"] not in only]
    for co in only:
        code, word, names = NAMES[co]
        got = {upstream_name(r): r for r in found if r["country"] == code and (code, upstream_name(r)) not in IGNORE}
        if set(got) != set(names): sys.exit(f"{co}: new upstream {set(got) - set(names)}, missing {set(names) - set(got)}")
        order = sorted(names, key=lambda n: names[n])
        shapes = shapely.make_valid([shapely.from_wkb(got[n]["geometry"]) for n in order])
        shapes = [big_parts(g) for g in shapely.make_valid(shapely.coverage_simplify(shapes, TOL))]
        for n, g in zip(order, grow(list(shapes))):
            polys = [p for p in shapely.get_parts(shapely.set_precision(g, 1e-5)) if p.geom_type == "Polygon" and p.area > 1e-5]
            kind = word if names[n] not in CITY.get(co, ()) else "Municipality" if co == "Vietnam" else "City"
            features.append({"type": "Feature", "properties": {"n": names[n], "co": co, "t": kind, "k": co + "|" + names[n]},
                             "geometry": shapely.geometry.mapping(shapely.MultiPolygon(polys))})
        print(co, len(names), "regions")
    with open(OUT, "w") as f:
        json.dump({"type": "FeatureCollection", "source": "Overture Maps " + RELEASE + " (OpenStreetMap contributors, ODbL)", "features": features}, f, ensure_ascii=False, separators=(",", ":"))


main()
