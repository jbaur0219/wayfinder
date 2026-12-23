"""Finds where every city and town in the app really is and writes tools/src/city_points.json, which tools/build_data.js and
tools/build_places.js use for the dots. Natural Earth's own points are often the middle of the wider urban area: Las Vegas was 8 km out.

Each place is looked up by name in OpenStreetMap (as packed in Overture Maps divisions, ODbL) and in GeoNames (CC BY 4.0).
OpenStreetMap's point is used, because it marks downtown. Where the two are more than 3 km apart, someone looked at both on the
satellite map and the outcome is in CHOICE below; a new disagreement is printed and keeps its old point until it is added there.

Usage: pip install pyarrow numpy "shapely>=2.1" geonamescache
       curl -o division.parquet https://overturemaps-us-west-2.s3.amazonaws.com/release/2026-12-16.0/theme=divisions/type=division/<the one file>
       python3 tools/fetch_city_points.py division.parquet
Starts from the points before any correction, so it can be run again at any time. Takes about two minutes.
"""
import json, math, os, sys, unicodedata, re
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
import geonamescache, numpy as np, pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq, shapely

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "src", "city_points.json")

# Looked at one by one on the satellite map. Everything else more than 3 km apart was looked at too, and OpenStreetMap was right.
# "geonames": OpenStreetMap points at a new government district, the middle of a large municipality, or another place of the same name.
CHOICE = {
    "geonames": {
        "Argentina|Santa Fe", "Brazil|Belém", "Brazil|Manaus", "Brazil|Marabá", "Brazil|Porto Velho", "Cambodia|Tbeng Meanchey", "China|Baotou",
        "China|Bengbu", "China|Binzhou", "China|Bozhou", "China|Changzhou", "China|Chenzhou", "China|Dongying", "China|Haikou", "China|Hangu",
        "China|Hechi", "China|Hengyang", "China|Huainan", "China|Huangshi", "China|Jian", "China|Jinan", "China|Jingdezhen", "China|Jiujiang",
        "China|Korla", "China|Loudi", "China|Luoyang", "China|Meishan", "China|Mengzi", "China|Nantong", "China|Pingxiang", "China|Quanzhou",
        "China|Shihezi", "China|Suining", "China|Taian", "China|Taizhou", "China|Weifang", "China|Weinan", "China|Xiangtan", "China|Xinyang",
        "China|Yaan", "China|Yinchuan", "China|Yining", "China|Yuci", "China|Yueyang", "China|Zaozhuang", "China|Zhenjiang", "Colombia|Bogota",
        "Costa Rica|Tamarindo", "Egypt|Hurghada", "India|Gwalior", "India|Kochi", "India|Sangli", "Indonesia|Balikpapan", "Indonesia|Batam",
        "Indonesia|Jambi", "Indonesia|Tarakan", "Iran|Abadan", "Iran|Bandar-e Bushehr", "Iran|Lar", "Iraq|Baghdad", "Italy|Monte Argentario",
        "Japan|Kōriyama", "Japan|Maizuru", "Japan|Tsukuba", "Kenya|Voi", "Libya|Bani Walid", "Mozambique|Chimoio", "Nigeria|Gombe", "Russia|Pechora",
        "Rwanda|Kigali", "Saudi Arabia|Al-Ula", "Saudi Arabia|Jeddah", "Sierra Leone|Freetown", "South Africa|Soweto", "South Korea|Cheonan",
        "South Korea|Gongju", "South Korea|Gwangju", "South Korea|Yangju", "Spain|Las Palmas", "Taiwan|Sanzhi", "Tanzania|Kasulu", "Thailand|Phayao",
        "Turkey|Midyat", "United States|Aurora", "United States|Barnstable", "United States|Corpus Christi", "United States|Mesa",
        "Venezuela|Maracaibo", "Venezuela|Puerto Cabello", "Vietnam|Hạ Long"
    },
    "keep": {
        "China|Xinxiang", "China|Yantai", "China|Baoji", "China|Rizhao", "China|Wuhu", "China|Wuzhou", "China|Zhengzhou", "China|Yancheng",
        "China|Dezhou", "China|Dongguan", "China|Xiamen", "China|Yiyang", "China|Jiaozuo", "China|Fushun", "China|Ürümqi", "China|Maanshan",
        "China|Shangqiu", "China|Wenzhou", "China|Jinxi", "South Korea|Yeosu", "South Korea|Daejeon", "Japan|Ishigaki",
        "Bangladesh|Dhaka", "China|Hangzhou", "China|Jinshi", "China|Mianyang", "China|Tianjin", "China|Zhanjiang", "Ivory Coast|Débélé",
        "Kiribati|Tarawa"
    },  # our old point was the best: the others marked a new city hall across town (some of these agree with each other)
}
# In New Zealand the points are the middle of each council area, often in the hills.
GEONAMES_COUNTRIES = {"New Zealand"}
SEEN = {
    "China|Jianmen", "China|Jiaojing", "China|Mudangiang",
    "Albania|Kopliku i Siperm", "Algeria|Algiers", "Angola|Cameia", "Argentina|Posadas", "Azerbaijan|Baku", "Belarus|Mazyr", "Benin|Dassa-Zoumè",
    "Bosnia and Herzegovina|Sarajevo", "Botswana|Mochudi", "Botswana|Tshabong", "Brazil|Brasília", "Brazil|Campo Grande", "Brazil|Jaboatao",
    "Brunei|Kuala Belait", "Canada|Abbotsford", "Canada|Kitchener", "Canada|Toronto", "Central African Republic|Bangui", "China|Dunhuang",
    "China|Hailar", "China|Jiamusi", "China|Jinghong", "China|Liaocheng", "China|Nanchang", "China|Qinzhou", "China|Tianshui", "China|Xilin Hot",
    "China|Xuzhou", "China|Yingtan", "China|Yumen", "China|Zhangjiakou", "China|Zhuozhou", "Colombia|Barranquilla", "Colombia|Buenaventura",
    "Colombia|Cartagena", "Colombia|Tumaco", "Congo (Brazzaville)|Divenié", "Curaçao|Willemstad", "Egypt|Shalateen", "Egypt|Sharm el-Sheikh",
    "Equatorial Guinea|Añisoc", "Eritrea|Dehalak Kebir", "Gabon|Tsogni", "Georgia|Rustavi", "Guinea|Conakry", "Guinea|Kamsar", "Guinea|Kindia",
    "Honduras|Dulce Nombre de Culmí", "Honduras|Puerto Cortez", "India|Bhilai", "India|Gandhinagar", "India|Hyderabad", "India|Indore",
    "India|Jaipur", "India|Jodhpur", "India|Mangaluru", "India|Ranchi", "India|Tuticorin", "India|Vishakhapatnam", "Indonesia|Jakarta",
    "Indonesia|Palembang", "Iran|Bandar-e Emam Khomeyni", "Iraq|Basra", "Iraq|Najaf", "Ivory Coast|Abidjan", "Japan|Kagoshima", "Japan|Kanazawa",
    "Japan|Kitakyūshū", "Japan|Miyakojima", "Japan|Saga", "Japan|Tokyo", "Japan|Yamagata", "Kazakhstan|Almaty", "Kazakhstan|Astana",
    "Kazakhstan|Oral", "Laos|Luang Namtha", "Laos|Thakhek", "Madagascar|Antsiranana", "Madagascar|Morondava", "Malawi|Lilongwe", "Mali|Bamako",
    "Mauritania|Nouadhibou", "Mexico|Manzanillo", "Mexico|Tampico", "Mexico|Tijuana", "Myanmar|Kalemyo",
    "Myanmar|Kēng Tung", "Myanmar|Naypyidaw", "Nepal|Pokhara", "Nicaragua|Managua", "Nigeria|Dutse", "North Korea|Tokchon", "Oman|Muscat",
    "Pakistan|Islamabad", "Pakistan|Lahore", "Panama|Unión Chocó", "Paraguay|Ciudad del Este", "Paraguay|Villarrica", "Peru|Piura",
    "Romania|Piatra-Neamt", "Russia|Barnaul", "Russia|Bryansk", "Russia|Gorno Altaysk", "Russia|Krasnoyarsk", "Russia|Lipetsk",
    "Russia|Petropavlovsk-Kamchatsky", "Russia|Prokopyevsk", "Russia|Raduzhny", "Russia|Saratov", "Russia|Tolyatti", "Russia|Udachny",
    "Saudi Arabia|Al Jubayl", "Saudi Arabia|Najran", "Saudi Arabia|Riyadh", "Somalia|Buaale", "South Africa|Thohoyandou", "South Korea|Busan",
    "South Korea|Suwon", "Suriname|Paramaribo", "Sweden|Kiruna", "Taiwan|New Taipei", "Taiwan|Taichung", "Taiwan|Taipei", "Tajikistan|Dushanbe",
    "Tanzania|Kibaha", "Thailand|Lop Buri", "Thailand|Nonthaburi", "Turkmenistan|Türkmenbaşy", "United Arab Emirates|Al Ayn",
    "United Arab Emirates|Dubai", "United States|Cedar Rapids", "United States|Chicago", "United States|Fort Wayne", "United States|Ft.  Worth",
    "United States|Hilton Head Island", "United States|Lexington", "United States|Lincoln", "United States|Riverside",
    "United States|St. Petersburg", "United States|Tucson", "Uzbekistan|Angren", "Uzbekistan|Tashkent", "Venezuela|Barquisimeto",
    "Venezuela|Caracas", "Venezuela|Ciudad Guayana", "Venezuela|Punta Cardón", "Vietnam|Ho Chi Minh City", "Zambia|Chingola", "Zimbabwe|Lupane"
}  # the rest that were looked at: OpenStreetMap is right
# Found by hand: the source had an old town center, a point in the sea, or a town with another town's population.
POINT = {
    "China|Yumen": [40.2917, 97.0449],      # the city moved 80 km northwest from its old oil town in 2003
    "Panama|El Porvenir": [9.5589, -78.9472],
}
# Spelled differently from every name in the two sources.
ALIAS = {
    "Romania|Alba Lulia": "Alba Iulia", "Romania|Sfintu-Gheorghe": "Sfântu Gheorghe", "Norway|Bærum": "Sandvika", "Kuwait|Hawalli": "حولي",
    "United States|Barlett": "Bartlett", "Iraq|Az Aubayr": "Az Zubayr", "Azerbaijan|Sumqayt": "Sumqayıt", "North Korea|Hyeson": "Hyesan",
    "China|Ninde": "Ningde", "Czechia|Pizen": "Plzeň", "China|Xiangtai": "Xingtai", "China|Jiaojing": "Jiaojiang", "India|Raurkela": "Rourkela",
    "Iran|Khomeini Shahr": "Khomeyni Shahr", "Algeria|Tlimcen": "Tlemcen", "Algeria|Tiarat": "Tiaret", "Cyprus|Lemosos": "Limassol",
    "China|Jianmen": "Tianmen", "China|Zhaotang": "Zhaotong", "China|Mudangiang": "Mudanjiang", "Uzbekistan|Urgentch": "Urgench",
    "Lesotho|Mafetang": "Mafeteng", "China|Shenyeng": "Shenyang",
}

LETTERS = str.maketrans({"ı": "i", "đ": "d", "ł": "l", "ø": "o", "ß": "ss", "æ": "ae", "ə": "a", "ð": "d", "þ": "th"})


def plain(s):
    s = re.sub(r"\s*\(.*?\)", "", s or "").lower().translate(LETTERS)
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c))
    return re.sub(r"[\W_]+", "", re.sub(r"\bst\b\.?", "saint", s))


def km(a, b):
    """Distance between two [lat, lon] points."""
    la, lo, lb, lp = map(math.radians, (a[0], a[1], b[0], b[1]))
    return 2 * 6371 * math.asin(math.sqrt(math.sin((lb - la) / 2) ** 2 + math.cos(la) * math.cos(lb) * math.sin((lp - lo) / 2) ** 2))


def read_osm(job):
    """Settlements in some row groups that lie in a one-degree cell near one of our cities."""
    path, groups, cells = job
    f, out = pq.ParquetFile(path), []
    for g in groups:
        t = f.read_row_group(g, columns=["subtype", "class", "names", "geometry"])
        t = t.filter(pc.is_in(t["subtype"], pa.array(["locality", "macrohood", "neighborhood"])))
        t = t.filter(pc.fill_null(pc.not_equal(t["class"], "hamlet"), True))
        if not len(t): continue
        p = shapely.from_wkb(np.array(t["geometry"].to_pylist(), object))
        x, y = shapely.get_x(p), shapely.get_y(p)
        m = np.isin(np.floor(x).astype(int) * 1000 + np.floor(y).astype(int), cells)
        for r, lon, lat in zip(t.filter(pa.array(m)).select(["subtype", "class", "names"]).to_pylist(), x[m], y[m]):
            n = r["names"]
            names = {n["primary"], *(v for _, v in n.get("common") or []), *(u["value"] for u in n.get("rules") or [])}
            out.append(([round(float(lat), 4), round(float(lon), 4)], r["subtype"], r["class"], {plain(s) for s in names} - {""}))
    return out


def by_name(rows):
    d = defaultdict(list)
    for r in rows:
        for n in r[3]: d[n].append(r)
    return d


def main(path):
    known = CHOICE["geonames"] | CHOICE["keep"] | SEEN | set(POINT) | set(ALIAS)
    was = json.load(open(OUT)) if os.path.exists(OUT) else {}
    data = os.path.join(HERE, "..", "data")
    rows = json.load(open(os.path.join(data, "geo.json")))["cities"] + json.load(open(os.path.join(data, "places.json")))["towns"]
    ours = {}
    for c in rows:
        k = c[1] + "|" + c[0]
        ours[k] = was[k][2:] if k in was else [c[3], c[4]]
    if known - set(ours): sys.exit("no such place: " + ", ".join(sorted(known - set(ours))))
    cells = set()
    for lat, lon in ours.values():
        w = max(1, math.ceil(0.5 / max(0.1, math.cos(math.radians(lat)))))
        for i in range(-w, w + 1):
            for j in (-1, 0, 1): cells.add((math.floor((lon + i + 180) % 360) - 180) * 1000 + math.floor(lat + j))
    cells = np.array(sorted(cells))
    n, parts = pq.ParquetFile(path).metadata.num_row_groups, 16
    with ProcessPoolExecutor() as ex:
        osm = by_name(r for l in ex.map(read_osm, [(path, range(i, n, parts), cells) for i in range(parts)]) for r in l)
    gn_file = os.path.join(os.path.dirname(geonamescache.__file__), "data", "cities500.json")
    gn = by_name([([g["latitude"], g["longitude"]], "", g["population"], {plain(s) for s in [g["name"], *g["alternatenames"]]} - {""}) for g in json.load(open(gn_file)).values()])

    rank = {"city": 0, "town": 8, "village": 25}
    def near(index, name, at, cost):
        found = [(cost(r, d), r) for r in index.get(plain(name), []) if abs(r[0][0] - at[0]) < 0.6 and (d := km(at, r[0])) < 60]
        return min(found, key=lambda z: z[0])[1] if found else None

    out, moved, look = {}, [], []
    for k, at in ours.items():
        co, name = k.split("|", 1)
        name = ALIAS.get(k, name)
        o = near(osm, name, at, lambda r, d: rank.get(r[2], 30) + (10 if r[1] != "locality" else 0) + 0.7 * d)
        g = near(gn, name, at, lambda r, d: 0.7 * d - 4 * math.log10(1 + r[2]))
        if g and (not o or km(o[0], g[0]) > 3):  # the same place under another spelling
            alike = [(km(r[0], g[0]) - {"city": 6, "town": 3}.get(r[2], 0), r) for s in g[3] if len(s) > 2 for r in osm.get(s, []) if r[1] == "locality" and km(r[0], g[0]) < 15]
            if alike:
                b = min(alike, key=lambda z: z[0])[1]
                if not o or km(b[0], g[0]) + 1 < km(o[0], g[0]): o = b
        apart = km(o[0], g[0]) if o and g else 0
        if k in POINT: to = POINT[k]
        elif k in CHOICE["keep"]: continue
        elif g and (k in CHOICE["geonames"] or co in GEONAMES_COUNTRIES): to = g[0]
        elif apart > 3 and k not in SEEN: look.append((round(apart, 1), k, o[0], g[0])); continue
        elif o or g: to = (o or g)[0]
        else: look.append((0, k, "not found")); continue
        d = km(at, to)
        if d > 0.1:
            out[k] = [round(to[0], 4), round(to[1], 4), *at]
            moved.append((d, k))
    with open(OUT, "w") as f:
        f.write("{\n" + ",\n".join(json.dumps(k, ensure_ascii=False) + ":" + json.dumps(v, separators=(",", ":")) for k, v in sorted(out.items())) + "\n}\n")
    print(len(ours), "places,", len(moved), "moved;", {f"over {n} km": sum(d > n for d, _ in moved) for n in (1, 2, 5, 10)})
    for r in sorted(look, key=lambda r: -r[0]): print("LOOK", *r)


if __name__ == "__main__":
    main(sys.argv[1])
