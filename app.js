/* Wayfinder: satellite globe geography trainer. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DAY = 864e5, R_EARTH = 6371;
const localDate = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const fmtKm = d => d < 1 ? "under 1 km" : Math.round(d).toLocaleString() + " km";
const fmtPop = p => p >= 1e6 ? (p / 1e6).toFixed(p >= 1e7 ? 0 : 1) + "M" : Math.round(p / 1e3) + "k";
const plural = (n, w) => n.toLocaleString() + " " + (n === 1 ? w : w.endsWith("y") ? w.slice(0, -1) + "ies" : w + "s");
const reduceMotion = () => S.opt.motion === false || matchMedia("(prefers-reduced-motion: reduce)").matches;
let still = false; // true while a saved spot is being put back, so nothing flies
const dur = ms => still || reduceMotion() ? 0 : ms;
// Wide screens put the words on the left and the globe on the right; the rest stack them. The same query is in index.html's styles.
const WIDE = matchMedia("(min-width:900px),(min-width:640px) and (max-height:500px)"), isPhone = () => !WIDE.matches;
const stageLeft = () => isPhone() ? 0 : Math.round($("col").getBoundingClientRect().right);

/* ================= review timing (FSRS) ================= */
// Each place carries its own memory model (fsrs.js, FSRS-7): st + sf = how long the memory lasts, d = how hard it is for you.
// From those, iv = days until you'd have a 90% chance of still knowing it, and dt = when it comes due.
const KEEP = 0.9, MASTERED_DAYS = 21, MAX_DAYS = 180;
const AGAIN = 1, HARD = 2, GOOD = 3, EASY = 4;
const memory = r => ({ stability: r.st, stabilityFast: r.sf, difficulty: r.d });
const round6 = x => +x.toPrecision(6);
const setMemory = (r, m) => { r.st = round6(m.stability); r.sf = round6(m.stabilityFast); r.d = round6(m.difficulty); };
const daysSince = (t, now) => t ? Math.max(0, (now - t) / DAY) : 0;
// Chance you'd still place it right now, 0 to 1.
const recall = (r, now) => FSRS.forgettingCurve(memory(r), daysSince(r.lt, now));
// Days turn over at 4 am, so "tomorrow" means tomorrow morning and not 24 hours from now.
function dayStart(t, plus) { const d = new Date(t - 4 * 36e5); d.setHours(4, 0, 0, 0); d.setDate(d.getDate() + plus); return d.getTime(); }
// Spread places learned together over nearby days. Fixed per place, so the date shown never wobbles.
function spread(id) { let h = 0; for (let i = 0; i < id.length; i++) h = Math.imul(h, 31) + id.charCodeAt(i) | 0; return 0.93 + (h >>> 0) % 1000 / 1000 * 0.14; }
const isPt = it => it.kind === "city" || it.kind === "site"; // one point on the map, scored by distance
function gradeFor(it, score, ms = Infinity) {
  if (score < 70) return AGAIN;
  if (!isPt(it)) return ms < 6000 ? EASY : GOOD; // in or out of the shape: only speed shows how well you know it
  return score >= 95 ? EASY : score >= 80 ? GOOD : HARD;
}
function schedule(r, id, grade, now) {
  const gap = daysSince(r.lt, now), before = r.iv || 0;
  setMemory(r, FSRS.step({ memoryState: r.st ? memory(r) : null, elapsedDays: gap, rating: grade }));
  if (grade === AGAIN) { r.iv = 0; r.dt = now + 6e5; return; } // back within the session, or next time you open Review
  // One lucky tap or a cram session can't send a place months away: past 10 days, the wait only grows with time really spent away.
  const cap = Math.min(MAX_DAYS, Math.max(10, before, gap * 6));
  r.iv = Math.max(1, Math.round(Math.min(FSRS.nextInterval(memory(r), KEEP) * spread(id), cap)));
  r.dt = dayStart(now, r.iv);
}
// Progress from the old fixed 1/3/7/21/60-day steps (r.b = step reached): rebuild the memory by replaying that history.
// Counts, scores and dates already set are kept; places right once so far get a real date instead of "a few questions from now".
const OLD_DAYS = [0, 0, 1, 3, 7, 21, 60];
function upgradeRecord(r, id) {
  if (!r || !r.s || r.st) return;
  const b = r.b || 0, now = r.lt || Date.now(); let m = null;
  const step = (rating, days) => { m = FSRS.step({ memoryState: m, elapsedDays: m ? days : 0, rating }); };
  for (let i = 0; i < Math.min(3, r.s - (r.c || 0)); i++) step(AGAIN, 0.005);
  for (let i = 1; i <= b; i++) step(GOOD, OLD_DAYS[i - 1] || 0.005);
  if (!m) step(AGAIN, 0);
  setMemory(r, m);
  r.lt = now; r.iv = b >= 4 ? Math.max(MASTERED_DAYS, OLD_DAYS[b]) : OLD_DAYS[b];
  if (r.ls < 70) { r.dt = now + 6e5; return; }
  if (b < 2 || !r.dt) { r.iv = Math.max(1, Math.round(Math.min(FSRS.nextInterval(m, KEEP) * spread(id), Math.max(10, r.iv)))); r.dt = dayStart(now, r.iv); delete r.dq; }
}
const inDays = n => n <= 1 ? "tomorrow" : n < 14 ? "in " + n + " days" : n < 60 ? "in " + Math.round(n / 7) + " weeks" : "in " + Math.round(n / 30) + " months";

// Physical places (data/nature.json), grouped for the "Nature to include" filter.
const NAT_GROUPS = [["water", "Seas & gulfs"], ["strait", "Straits & canals"], ["river", "Rivers"], ["lake", "Lakes"], ["desert", "Deserts"], ["mountain", "Mountains"], ["island", "Islands"], ["land", "Capes, plains & more"]];
const NAT_GROUP_OF = { Sea: "water", Gulf: "water", Bay: "water", Strait: "strait", Canal: "strait", Channel: "strait", River: "river", Lake: "lake", Desert: "desert", "Mountain range": "mountain", Mountain: "mountain", Volcano: "mountain", Island: "island", "Island group": "island" };
/* ================= saved state (this browser) ================= */
const LS = "wayfinder_sat_v1";
const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
const DEF = () => ({
  v: 6, q: 0, items: {}, days: {}, daily: {}, match: { cur: null, hist: [] }, best: 0, intro: false, mode: "endless",
  set: { kinds: ["city"], countries: [], depth: "all", nat: [], c1: 1 },
  opt: { base: "sat", borders: "quiz", states: "quiz", labels: "auto", line: true, auto: false, colorStudy: true, dots: true, motion: true },
  learn: { les: {}, test: {}, conf: {}, cur: null }, train: {}
});
// States whose names were corrected in the data (tools/src/city_fixes.js), and a city moved to its real country: old id to new id.
const RENAMED = {
  "r-Vietnam-ong-Nam-Bo": "r-Vietnam-ong-Nai", "r-Vietnam-Red-River-Delta": "r-Vietnam-Hung-Yen",
  "r-Peru-Cusco-Departament": "r-Peru-Cusco", "r-Mexico-Mexico": "r-Mexico-Mexico-City", "r-Philippines-Dinagat-Islands": "r-Philippines-Caraga", "c-Mauritania-Saint-Louis": "c-Senegal-Saint-Louis",
  // Provinces redrawn in 2026: the ones that live on under a new name, or as the core of a bigger region named after them.
  "r-Vietnam-Thua-Thien-Hue": "r-Vietnam-Hue", "r-Kazakhstan-Nur-Sultan": "r-Kazakhstan-Astana", "r-Norway-S-r-Tr-ndelag": "r-Norway-Tr-ndelag", "r-Norway-Nord-Tr-ndelag": "r-Norway-Tr-ndelag",
  "r-Morocco-Fes-meknas-boulmane": "r-Morocco-Fez-Meknes", "r-Morocco-Fes-Boulemane": "r-Morocco-Fez-Meknes", "r-Morocco-Grand-Casablanca": "r-Morocco-Casablanca-Settat",
  "r-Morocco-Tangier-Tetouan": "r-Morocco-Tangier-Tetouan-Al-Hoceima", "r-Morocco-Rabat-Sale-Zemmour-Zaer": "r-Morocco-Rabat-Sale-Kenitra", "r-Morocco-Marrakesh-Tensift-El-Haouz": "r-Morocco-Marrakesh-Safi",
  "r-Morocco-Suss-Massa-Draa": "r-Morocco-Souss-Massa", "r-Morocco-Tadla-Azilal": "r-Morocco-Beni-Mellal-Khenifra", "r-Morocco-Guelmim-Es-Semara": "r-Morocco-Guelmim-Oued-Noun",
  "r-Morocco-Laayoune-Boujdour-Sakia-El-Hamra": "r-Morocco-Laayoune-Sakia-El-Hamra", "r-Morocco-Oued-Ed-Dahab": "r-Morocco-Dakhla-Oued-Ed-Dahab",
  "c-Kazakhstan-Nur-Sultan": "c-Kazakhstan-Astana", "c-Kazakhstan-Mangyshlak": "c-Kazakhstan-Aktau", "c-Kazakhstan-Oostanay": "c-Kazakhstan-Kostanay", "c-Vietnam-Lao-Chi": "c-Vietnam-Lao-Cai",
  "c-Vietnam-Truc-Giang": "c-Vietnam-Ben-Tre", "c-Vietnam-Hong-Gai": "c-Vietnam-Ha-Long", "c-Ethiopia-Awasa": "c-Ethiopia-Hawassa", "c-Ethiopia-Nazret": "c-Ethiopia-Adama",
  "r-Philippines-Autonomous-Region-in-Muslim-Mindanao": "r-Philippines-Bangsamoro", "r-Philippines-Cordillera-Administrative-Region-CAR": "r-Philippines-Cordillera-Administrative-Region",
  "c-Indonesia-Bandjarmasin": "c-Indonesia-Banjarmasin", "c-Indonesia-Pakalongan": "c-Indonesia-Pekalongan", "c-Indonesia-Palangkaraya": "c-Indonesia-Palangka-Raya",
  "c-Pakistan-Sialkote": "c-Pakistan-Sialkot", "c-Pakistan-Sheikhu-Pura": "c-Pakistan-Sheikhupura", "c-Pakistan-Saidu": "c-Pakistan-Mingora", "c-Saint-Martin-Philipsburg": "c-Sint-Maarten-Philipsburg", "c-Somalia-Loyada": "c-Djibouti-Loyada",
  "r-Ukraine-Autonomous-Republic-of-Crimea": "r-Ukraine-Crimea", "c-Russia-Simferopol": "c-Ukraine-Simferopol", "c-Russia-Sevastopol": "c-Ukraine-Sevastopol",
  "r-South-Korea-North-Jeolla": "r-South-Korea-Jeonbuk", "r-South-Korea-South-Jeolla": "r-South-Korea-Jeonnam-Gwangju", "r-South-Korea-Gwangju": "r-South-Korea-Jeonnam-Gwangju" // one special city since July 2026
};
// Cities and towns whose spelling was corrected, by country: "Old>New" as in their ids. The names are in tools/src/city_fixes.js.
const RENAMED_CITIES = {
  "Afghanistan": "Bamian>Bamyan Feyzabad>Fayzabad Gardiz>Gardez Kondoz>Kunduz Meymaneh>Maymana",
  "Algeria": "Tiarat>Tiaret Tlimcen>Tlemcen Boumerdas>Boumerdes",
  "Angola": "Mbanza-Congo>Mbanza-Kongo",
  "Azerbaijan": "Ganca>Ganja Naxcivan>Nakhchivan Saki>Sheki Sumqayt>Sumgait Yevlax>Yevlakh Divichibazar>Shabran Kyurdarmir>Kurdamir",
  "Belgium": "Antwerpen>Antwerp Brugge>Bruges Gent>Ghent",
  "Bhutan": "Shemgang>Zhemgang",
  "Brazil": "Campos>Campos-dos-Goytacazes",
  "Bulgaria": "Khaskovo>Haskovo Veliko-Turnovo>Veliko-Tarnovo",
  "Cambodia": "Kompong-Chhnang>Kampong-Chhnang",
  "China": "Huaiyin>Huai-an Jian>Ji-an Jianmen>Tianmen Jiaojing>Jiaojiang Jinxi>Huludao Luan>Lu-an Maanshan>Ma-anshan Mudangiang>Mudanjiang Ninde>Ningde Shenyeng>Shenyang Taian>Tai-an Xian>Xi-an Xiangtai>Xingtai Xuanzhou>Xuancheng Yaan>Ya-an Yingkow>Yingkou Zhaotang>Zhaotong Eerguna>Ergun Jinshanlu>Altay Rikaze>Shigatse Yulinshi>Yulin-Shaanxi",
  "Comoros": "Moutsamoudou>Mutsamudu",
  "Cyprus": "Lemosos>Limassol",
  "Czechia": "Pizen>Plzen Usti-Nad-Labem>Usti-nad-Labem",
  "Denmark": "K-benhavn>Copenhagen Arhus>Aarhus",
  "East-Timor": "Baukau>Baucau Manatutu>Manatuto Pante-Makasar>Pante-Macassar",
  "Egypt": "Bur-Said>Port-Said Dumyat>Damietta Matruh>Marsa-Matruh",
  "El-Salvador": "Nueva-San-Salvador>Santa-Tecla",
  "Ethiopia": "Dese>Dessie Jima>Jimma Hagere-Hiywet>Ambo",
  "Germany": "Nurnberg>Nuremberg Eisleben-Lutherstadt>Eisleben Hansestadt-Salzwedel>Salzwedel Lubin>Lubben Marburg-an-der-Lahn>Marburg Universitats-und-Hansestadt-Greifswald>Greifswald",
  "Ghana": "Kpandu>Kpando Obuase>Obuasi Wankyi>Wenchi",
  "Greece": "Alexandroupoli>Alexandroupolis Hania>Chania Ioanina>Ioannina Iraklio>Heraklion Patra>Patras Rodos>Rhodes Seres>Serres Korinthos>Corinth Thivai>Thebes",
  "Honduras": "Puerto-Cortez>Puerto-Cortes",
  "Iceland": "Nor-ur-ing>Husavik",
  "India": "Allahabad>Prayagraj Barddhaman>Bardhaman Davangere>Davanagere Haora>Howrah Jullundur>Jalandhar Nasik>Nashik Rajapalaiyam>Rajapalayam Raurkela>Rourkela Sholapur>Solapur Simla>Shimla Vishakhapatnam>Visakhapatnam Kulu>Kullu",
  "Iran": "Bandar-e-Bushehr>Bushehr Bandar-e-Abbas>Bandar-Abbas Herat>Harat",
  "Iraq": "Az-Aubayr>Az-Zubayr Irbil>Erbil Abu-Ghurayb>Abu-Ghraib Al-Fallujah>Fallujah Baynjiwayn>Penjwen Koysinceq>Koy-Sanjaq",
  "Italy": "Siracusa>Syracuse",
  "Japan": "Honmachi>Yatsushiro Tottori-shi>Tottori",
  "Jordan": "Al-Aqabah>Aqaba Az-Zarqa>Zarqa",
  "Kazakhstan": "Aqtobe>Aktobe Petropavlovsk>Petropavl Qaraghandy>Karaganda Qyzylorda>Kyzylorda Taldyqorghan>Taldykorgan",
  "Laos": "Louangphrabang>Luang-Prabang Pakxe>Pakse Ban-Houayxay>Houayxay Muang-Phon-Hong>Phonhong Muang-Phonsavan>Phonsavan",
  "Lebanon": "Saida>Sidon Tarabulus>Tripoli",
  "Lesotho": "Mafetang>Mafeteng",
  "Libya": "Banghazi>Benghazi Darnah>Derna Marzuq>Murzuq Tubruq>Tobruk",
  "Malaysia": "Kelang>Klang Kota-Baharu>Kota-Bharu Kuala-Kubu-Baharu>Kuala-Kubu-Bharu",
  "Mexico": "Heroica-Ciudad-de-Juchitan-de-Zaragoza>Juchitan",
  "Mongolia": "Dalandzadgad>Dalanzadgad",
  "Morocco": "Ad-Dakhla>Dakhla Goulimine>Guelmim",
  "Myanmar": "Pa-an>Hpa-An",
  "Nepal": "Dhangarhi>Dhangadhi Nepalganj>Nepalgunj",
  "Nigeria": "Oshogbo>Osogbo",
  "North-Korea": "Hyeson>Hyesan",
  "Palestine": "Al-Khalil>Hebron",
  "Papua-New-Guinea": "Mt-Hagen>Mount-Hagen",
  "Philippines": "Magugpo-Poblacion>Tagum NIA-Valencia>Valencia",
  "Qatar": "Al-Khawr>Al-Khor Musayid>Mesaieed",
  "Republic-of-the-Congo": "Loubomo>Dolisie",
  "Romania": "Alba-Lulia>Alba-Iulia Rimnicu-Vilcea>Ramnicu-Valcea Sfintu-Gheorghe>Sfantu-Gheorghe Tirgu-Mures>Targu-Mures",
  "Russia": "Archangel>Arkhangelsk Komsomolsk-na-Amure>Komsomolsk-on-Amur Naberezhnyye-Chelny>Naberezhnye-Chelny Orel>Oryol Rostov>Rostov-on-Don Velikiy-Novgorod>Veliky-Novgorod Volzhskiy>Volzhsky",
  "Saudi-Arabia": "Makkah>Mecca Yanbu-al-Bahr>Yanbu",
  "Somalia": "Baydhabo>Baidoa Kismaayo>Kismayo Burco>Burao",
  "South-Africa": "Port-Elizabeth>Gqeberha",
  "South-Korea": "Songnam>Seongnam Chinju>Jinju Santyoku>Samcheok",
  "Sudan": "Al-Ubayyid>El-Obeid Medani>Wad-Madani",
  "Sweden": "Goteborg>Gothenburg",
  "Switzerland": "Luzern>Lucerne Saint-Gallen>St-Gallen Sitten>Sion",
  "Syria": "Ar-Raqqah>Raqqa Dayr-az-Zawr>Deir-ez-Zor Hamah>Hama Ayn-al-Arab>Kobani",
  "Taiwan": "Douliou>Douliu",
  "Tajikistan": "Qurghonteppa>Bokhtar",
  "Thailand": "Sakhon-Nakhon>Sakon-Nakhon Supham-Buri>Suphan-Buri",
  "Tunisia": "L-Ariana>Ariana Qairouan>Kairouan",
  "Turkey": "Afyon>Afyonkarahisar Icel>Mersin Sakarya>Adapazar",
  "Ukraine": "Khmelnytskyy>Khmelnytskyi Kirovohrad>Kropyvnytskyi Kryvyy-Rih>Kryvyi-Rih Makiyivka>Makiivka Mykolayiv>Mykolaiv Odessa>Odesa Uzhgorod>Uzhhorod Vinnytsya>Vinnytsia Zaporizhzhya>Zaporizhzhia Chystyakove>Chystiakove Hayvoron>Haivoron Izyum>Izium Kadiyivka>Kadiivka Kamyanets-Podilskyi>Kamianets-Podilskyi Kamyanske>Kamianske Kupyansk>Kupiansk Pervomaysk>Pervomaisk Slovyansk>Sloviansk Volodymyr-Volynskyi>Volodymyr Zvyahel>Zviahel",
  "United-Arab-Emirates": "Al-Ayn>Al-Ain Al-Fujayrah>Fujairah Ras-al-Khaymah>Ras-Al-Khaimah Khawr-Fakkan>Khor-Fakkan Umm-Al-Quwain-City>Umm-Al-Quwain",
  "United-Kingdom": "Stoke>Stoke-on-Trent",
  "United-States": "Barlett>Bartlett Ft-Worth>Fort-Worth",
  "Uzbekistan": "Fargona>Fergana Qoqon>Kokand Termiz>Termez Urgentch>Urgench Xiva>Khiva",
  "Vietnam": "Play-Ku>Pleiku Qui-Nhon>Quy-Nhon",
  "Yemen": "Al-Hudaydah>Hodeidah"
};
for (const co in RENAMED_CITIES) for (const p of RENAMED_CITIES[co].split(" ")) { const [a, b] = p.split(">"); RENAMED["c-" + co + "-" + a] = "c-" + co + "-" + b; }
// Countries that got a clearer name, or whose outline is part of another now (COUNTRY_NAME in tools/src/city_fixes.js). Every place in them has the country in its id.
const RENAMED_COUNTRIES = {
  "Congo (Brazzaville)": "Republic of the Congo", "Somaliland": "Somalia", "N. Cyprus": "Cyprus", "eSwatini": "Eswatini",
  "Guinea Bissau": "Guinea-Bissau", "Hong Kong S.A.R.": "Hong Kong", "Macau S.A.R": "Macau", "Vatican": "Vatican City",
  "Federated States of Micronesia": "Micronesia", "W. Sahara": "Western Sahara", "N. Mariana Is.": "Northern Mariana Islands",
  "U.S. Virgin Is.": "U.S. Virgin Islands", "British Virgin Is.": "British Virgin Islands", "Cayman Is.": "Cayman Islands",
  "Turks and Caicos Is.": "Turks and Caicos Islands", "Falkland Is.": "Falkland Islands", "Faeroe Is.": "Faroe Islands", "Cook Is.": "Cook Islands",
  "Pitcairn Is.": "Pitcairn Islands", "Wallis and Futuna Is.": "Wallis and Futuna", "Ashmore and Cartier Is.": "Ashmore and Cartier Islands",
  "Heard I. and McDonald Is.": "Heard Island and McDonald Islands", "S. Geo. and the Is.": "South Georgia and the South Sandwich Islands",
  "Br. Indian Ocean Ter.": "British Indian Ocean Territory", "Indian Ocean Ter.": "Christmas and Cocos Islands", "Fr. Polynesia": "French Polynesia",
  "Fr. S. Antarctic Lands": "French Southern and Antarctic Lands", "St-Barthélemy": "Saint Barthélemy", "St-Martin": "Saint Martin",
  "St. Pierre and Miquelon": "Saint Pierre and Miquelon"
};
const newCo = co => RENAMED_COUNTRIES[co] || co;
const CO_SLUG = Object.entries(RENAMED_COUNTRIES).map(([a, b]) => [slug(a), slug(b)]).filter(([a, b]) => a !== b);
function newId(id) {
  const tail = id.slice(2), kind = id.slice(0, 2);
  if (kind === "k-" || kind === "c-" || kind === "r-") for (const [a, b] of CO_SLUG)
    if (kind === "k-" ? tail === a : tail.startsWith(a + "-") && !(b.startsWith(a + "-") && tail.startsWith(b + "-"))) { id = kind + b + tail.slice(a.length); break; }
  return RENAMED[id] || id;
}
// Two places that became one: counts add up, and the memory is that of the one you know best, since a tap on either now lands in the right shape.
function joined(a, b) {
  if (typeof a === "number") return a + b;
  if (Array.isArray(a)) return a.map((x, i) => x + (b[i] || 0));
  if (!("s" in a)) { const o = { ...a }; for (const k in b) o[k] = k in o ? joined(o[k], b[k]) : b[k]; return o; } // mix-ups: how often with which place
  const best = (b.st || 0) > (a.st || 0) ? b : a, r = { ...best };
  for (const k of ["s", "c", "m"]) r[k] = (a[k] || 0) + (b[k] || 0);
  if (a.mt || b.mt) r.mt = 1;
  return r;
}
function renameKeys(o) { for (const a of Object.keys(o)) { const b = newId(a); if (b !== a) { o[b] = o[b] ? joined(o[b], o[a]) : o[a]; delete o[a]; } } }
// These countries got new provinces (the first six in state v5, three more in v6, South Korea later, see loadState), so their lessons are grouped differently: a finished
// lesson or map test there was about the old map. Those marks are cleared once; what is known about each place that still exists is kept.
const REDRAWN = /^(Vietnam|Morocco|DR Congo|Norway|Kazakhstan|Ethiopia|Indonesia|Pakistan|Philippines|South Korea)(\||$)/, REDRAWN_V6 = /^(Indonesia|Pakistan|Philippines)(\||$)/;
function oldLessons(raw) {
  const v = raw.v || 0, re = v < 5 ? REDRAWN : v < 6 ? REDRAWN_V6 : null;
  return re && raw.learn ? ["les", "test"].flatMap(k => Object.keys(raw.learn[k] || {}).filter(x => re.test(x)).map(x => [k, x])) : [];
}
let S = DEF();
function loadState(raw) {
  const s = DEF();
  if (!raw || typeof raw !== "object") return s;
  if (raw.items) { s.items = raw.items; for (const id in s.items) upgradeRecord(s.items[id], newId(id)); renameKeys(s.items); }
  if (raw.days) s.days = raw.days;
  if (raw.q) s.q = raw.q;
  if (raw.daily) { s.daily = raw.daily; for (const d of Object.values(s.daily)) if (d && Array.isArray(d.ids)) d.ids = d.ids.map(newId); }
  const day = s.daily[localDate()]; if (day && !day.ids) delete s.daily[localDate()]; // started before Daily was five cities: today begins again
  if (raw.match && Array.isArray(raw.match.hist)) { s.match = { cur: raw.match.cur || null, hist: raw.match.hist }; for (const m of [s.match.cur, ...s.match.hist]) if (m && Array.isArray(m.ids)) m.ids = m.ids.map(newId); }
  if (raw.best) s.best = raw.best;
  if (raw.intro) s.intro = true;
  if (raw.mode) s.mode = raw.mode;
  if (raw.set) {
    if (Array.isArray(raw.set.kinds)) s.set.kinds = raw.set.kinds.filter(k => ["city", "region", "country", "site", "nature"].includes(k));
    else if (raw.set.kind) s.set.kinds = raw.set.kind === "both" ? ["city"] : [raw.set.kind];
    // Endless asks only cities unless you tick more (2027). Saves from before, where states were on by default, drop them once.
    if (!raw.set.c1) s.set.kinds = s.set.kinds.filter(k => k !== "region");
    if (!s.set.kinds.length) s.set.kinds = ["city"];
    if (Array.isArray(raw.set.countries)) s.set.countries = [...new Set(raw.set.countries.map(newCo))];
    if (raw.set.v) s.set.v = raw.set.v;
    if (raw.set.depth) s.set.depth = raw.set.depth;
    if (Array.isArray(raw.set.nat)) s.set.nat = raw.set.nat.filter(g => NAT_GROUPS.some(([k]) => k === g));
  }
  if (raw.opt) Object.assign(s.opt, raw.opt);
  // Borders used to be a plain on/off switch that also showed while guessing. Move those saves over once so
  // nothing with borders in it (country lines, state lines, Esri's names layer) shows before a guess.
  if (typeof s.opt.borders === "boolean") {
    s.opt.borders = s.opt.borders ? "quiz" : "off";
    if (s.opt.states === "all") s.opt.states = "quiz";
    if (s.opt.labels === "always") s.opt.labels = "auto";
  }
  if (raw.learn && typeof raw.learn === "object") for (const k of ["les", "test", "conf"]) if (raw.learn[k] && typeof raw.learn[k] === "object") s.learn[k] = raw.learn[k];
  renameKeys(s.learn.conf); for (const id in s.learn.conf) { renameKeys(s.learn.conf[id]); delete s.learn.conf[id][id]; }
  for (const [k, x] of oldLessons(raw)) delete s.learn[k][x];
  // South Korea's two southern lessons are one since Gwangju joined its neighbor (2026): done if both were. Its other lesson and its map test still count.
  for (const k of ["r", "c"]) {
    const L = s.learn.les, [e, w] = ["South-east", "South-west"].map(g => "South Korea|" + g + "|" + k), x = L[e], y = L[w];
    if (x && y && !L["South Korea|South|" + k]) L["South Korea|South|" + k] = { t: Math.max(x.t || 0, y.t || 0), acc: Math.round(((x.acc || 0) + (y.acc || 0)) / 2) };
    delete L[e]; delete L[w];
  }
  if (raw.train && typeof raw.train === "object" && !Array.isArray(raw.train)) s.train = raw.train;
  if (raw.learn && raw.learn.cur) s.learn.cur = newCo(raw.learn.cur);
  // Anything without a rule above is kept as it is, so a new field only needs a default in DEF(). Backup and sync carries it too.
  for (const k in raw) if (!LOADED.includes(k)) s[k] = raw[k];
  for (const k in raw.learn || {}) if (!["les", "test", "conf", "cur"].includes(k)) s.learn[k] = raw.learn[k];
  return s;
}
const LOADED = ["v", "q", "items", "days", "daily", "match", "best", "intro", "mode", "set", "opt", "learn", "train", "sy"];
// What this device and the player's account last agreed on (sync.js). It is saved inside the progress itself, so the two can never drift apart.
const NO_SYNC = () => ({ uid: null, rev: 0, base: null, pend: null });
let SY = NO_SYNC(), syText = "";
const setSY = m => { SY = m; syText = ""; };
const syncBase = b => { if (b) { renameKeys(b.items); renameKeys(b.learn.conf || {}); for (const id in b.learn.conf) renameKeys(b.learn.conf[id]); } return b || null; };
const loadSY = m => setSY(m && m.uid ? { uid: m.uid, rev: m.rev || 0, base: syncBase(m.base), pend: m.pend ? { ...m.pend, base: syncBase(m.pend.base) } : null } : NO_SYNC());
const stateText = () => { const t = JSON.stringify(S); return SY.uid ? '{"sy":' + (syText || (syText = JSON.stringify(SY))) + "," + t.slice(1) : t; };
try {
  const raw = localStorage.getItem(LS), old = JSON.parse(raw);
  // Keep one untouched copy of the progress from before adaptive review timing.
  if (old && old.items && Object.values(old.items).some(r => r.s && !r.st)) try { localStorage.setItem(LS + "_before_fsrs", raw); } catch (e) {}
  if (old && oldLessons(old).length) try { localStorage.setItem(LS + "_before_redraw", raw); } catch (e) {}
  S = loadState(old); loadSY(old && old.sy);
} catch (e) { console.error(e); }
// Progress (S) and the spot you are in (freeze, near the end of this file) are written together, so they always match.
const LIVE = "wayfinder_live_v1";
let saveT = 0, unsaved = false, liveOn = false, cloud = null;
function save() { unsaved = true; keep(); if (cloud) cloud.soon(); }
function keep() { clearTimeout(saveT); saveT = setTimeout(write, 150); }
function write() {
  clearTimeout(saveT);
  if (unsaved) try { localStorage.setItem(LS, stateText()); unsaved = false; } catch (e) {}
  if (liveOn) try { localStorage.setItem(LIVE, JSON.stringify(freeze())); } catch (e) {}
}
// A locked phone may drop the page without ever sending pagehide, so save as soon as the app is out of sight.
addEventListener("pagehide", write);
document.addEventListener("visibilitychange", () => { if (document.hidden) write(); });

/* ================= map (starts before the data arrives) ================= */
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/";
const EMPTY = { type: "FeatureCollection", features: [] };
const ZW = (a, b, c) => ["interpolate", ["linear"], ["zoom"], 1, a, 4, b, 8, c];
const ZL = (a, b, c, d) => ["interpolate", ["exponential", 1.4], ["zoom"], 1, a, 4, b, 8, c, 12, d];
const FADE = (o, far) => ["interpolate", ["linear"], ["zoom"], 9, o, 12.5, far];
// Progress colors show on the overview and clear away before you are close enough to study cities, which they would tint.
const WASH = o => ["interpolate", ["linear"], ["zoom"], 4, o, 6, 0];
const LINE_LAYOUT = { "line-join": "round", "line-cap": "round" };
const STATUS_COLOR = ["match", ["feature-state", "st"], "mastered", "#43d39a", "learning", "#ffc23d", "struggling", "#ff6b57", "rgba(0,0,0,0)"];
// Sharp screens get tiles at half size, so every photo pixel lands on about one screen pixel instead of being blown up.
const SAT_SIZE = (devicePixelRatio || 1) > 1.4 ? 128 : 256;
// The map is made to look exactly like MapTap's, from the same free sources (measured against it, tools/build_earth.py):
//   earth  NASA's Blue Marble, recolored and with its water painted in ahead of time. The whole globe from far out.
//   s2     Sentinel-2 cloudless 2024, which takes over as you zoom in: s2base is on the device, s2 adds the detail closer in.
//   water  every ocean, lakes over 50 km2 and larger rivers in one flat navy. Rivers have a fixed real-world width.
//   sat    Esri's street-level photos, only from closer in than MapTap goes. There the painted water clears away too.
const NAVY = "#081f5a", NAVY_EDGE = "#00053f", STREET = 12;
// MapTap goes through five sets of pictures as its camera comes closer, each sharper and with more Sentinel in it than the
// last. STEPS are the map zooms where the next set takes over (on a phone, at the equator), S2_MIX is Sentinel's share in
// each, and RIVERS how strongly rivers show: its blending washes them out from afar.
const STEPS = [4.06, 5.16, 5.62, 6.06], S2_MIX = [0, 0.25, 0.5, 0.75, 1], RIVERS = [0, 0.06, 0.27, 0.65, 1], BIG_RIVERS = [0, 0.3, 0.55, 0.7, 1];
// A value for each set, easing over quickly at the steps. shift moves the steps: see mapSteps.
const bySet = (vals, shift = 0, ...more) => ["interpolate", ["linear"], ["zoom"], ...STEPS.flatMap((z, i) => [z + shift - 0.1, vals[i], z + shift + 0.1, vals[i + 1]]), ...more];
// How much of the globe is left over Sentinel. Never less than all of it before zoom 3.8, where the painted water covers Sentinel's own sea.
const EARTH = (shift = 0) => {
  const at = STEPS.flatMap((z, i) => [[z + shift - 0.1, 1 - S2_MIX[i]], [z + shift + 0.1, 1 - S2_MIX[i + 1]]]), kept = at.filter(p => p[0] > 3.8), was = at.filter(p => p[0] <= 3.8).pop();
  return ["interpolate", ["linear"], ["zoom"], ...(was ? [[3.7, 1], [3.8, was[1]], ...kept] : at).flat()];
};
const WATER_END = [8.8, 1, 9.8, 0];
// A river's width in pixels: w is its width in km, already stretched for its latitude the way the map is.
// Its dark rim takes up RIM km in all, so a narrow river is all rim.
const RIM = 0.9, riverW = f => ["interpolate", ["exponential", 2], ["zoom"], ...[3, 4, 5, 6, 7, 8, 9, 10].flatMap(z => [z, f(["*", ["get", "w"], 0.012776 * 2 ** z], 0.012776 * 2 ** z)])];
// Lakes fade in by size (r is the radius in km that fits inside; the sea has 99): the coarser the set, the fainter a small one.
const lakes = ks => ["interpolate", ["linear"], ["zoom"], 3.6, 0, ...bySet(ks.map(k => ["min", 1, ["*", ["max", 0.5, ["get", "r"]], k]])).slice(3), ...WATER_END];
const SAT_LAYERS = ["earth0", "s2low", "s2mid", "s2base", "s2", "earth", "sat", "river-edge", "river", "bigriver-edge", "bigriver", "water", "water-edge"];
// The photos are recolored as they are drawn: the hue turns a little toward yellow-green, colors get richer, brightness
// stays (Esri's brighter photos are also darkened to match). MapLibre can't do that by itself, so one line of its raster
// shader is swapped, and raster-contrast says which photos a layer holds (GRADE_S2 or GRADE_SAT; 0 leaves it alone).
// If a new MapLibre words that line differently, nothing breaks: the map just gets a bit of plain contrast.
const GRADE_S2 = 0.1, GRADE_SAT = 0.2, GRADE_LINE = "rgb=(rgb-0.5)*u_contrast_factor+0.5;";
const GRADE = `
if (u_contrast_factor>1.05) {
  bool street=u_contrast_factor>1.2;
  if (!street) rgb=clamp(rgb+0.15*(rgb-textureLod(u_image0,v_pos0,1.5).rgb),0.0,1.0);
  float hi=max(rgb.r,max(rgb.g,rgb.b)),lo=min(rgb.r,min(rgb.g,rgb.b)),d=hi-lo+1e-5;
  float h=hi==rgb.r?(rgb.g-rgb.b)/d:hi==rgb.g?(rgb.b-rgb.r)/d+2.0:(rgb.r-rgb.g)/d+4.0;
  float s=min((hi-lo)/(hi+1e-5)*(street?1.45:1.23),1.0),v=street?mix(hi*0.85,hi,smoothstep(0.7,1.0,lo)):min(hi*1.02,1.0);
  vec3 k=mod(vec3(5.0,3.0,1.0)+h+0.124,6.0);
  rgb=v-v*s*clamp(min(k,4.0-k),0.0,1.0);
}`;
/* The map never shows holes or squares filling in. Two things make that work:
   1. Packs: the whole globe, its water and Sentinel down to S2_BASE are files that are copied onto the device in the
      background, coarsest part first, and stay there. (Its Sentinel is ESA's own open mosaic: EOX's may not be copied.)
      Whatever isn't copied yet is read straight from the site.
   2. The pictures MapTap shows (EOX) come from the net, so the copy on the device only stands in until they are here. A tile whose picture
      isn't here yet fails at once (so MapLibre keeps showing what it has), and once all pictures for the view are in, they
      fade in together. Places you are about to see (closer in, just off screen, or where the map is flying) are fetched early. */
const PACKS = { earth: "data/earth.pmtiles?v=5", s2: "data/s2-*.pmtiles?v=3", water: "data/water.pmtiles?v=6" }, PART = 1 << 20, S2_BASE = 7;
const SIZES = { earth: 17974428, s2: 92983513, water: 19402982 }, PIECE = 64 * PART; // GitHub takes no file over 100 MB, so a pack with a * is cut into pieces
const store = (name, table) => ({ // storage on the device; every call answers undefined if it is off, full or lost
  open() {
    return this.db || (this.db = new Promise((ok, no) => {
      const q = indexedDB.open(name, 1);
      q.onupgradeneeded = () => q.result.createObjectStore(table);
      q.onsuccess = () => { q.result.onclose = () => this.db = null; ok(q.result); };
      q.onerror = no;
    }));
  },
  async run(how, fn) {
    try {
      const db = await this.open();
      return await new Promise((ok, no) => {
        const t = db.transaction(table, how), q = fn(t.objectStore(table));
        t.oncomplete = () => ok(q.result); t.onabort = t.onerror = () => no(t.error);
      });
    } catch (e) { this.db = null; }
  }
});
const shelf = store("wayfinder-map", "parts"); // the packs' parts
const album = Object.assign(store("wayfinder-photos", "s2"), { // Sentinel photos you have seen, so a place never loads twice
  keys: new Set(), MOST: 6000, // about 130 MB
  put(key, data) {
    this.keys.add(key);
    this.run("readwrite", s => s.put(data, key)).then(ok => { if (!ok) this.keys.delete(key); });
    if (this.keys.size <= this.MOST) return;
    // Full: the closest-in ones go first, since those zooms are seldom seen again.
    const z = k => +k.split("/")[1], out = [...this.keys].sort((a, b) => z(b) - z(a)).slice(0, 500);
    for (const k of out) this.keys.delete(k);
    this.run("readwrite", s => { let q; for (const k of out) q = s.delete(k); return q; });
  }
});
album.run("readonly", s => s.getAllKeys()).then(keys => { for (const k of keys || []) album.keys.add(k); });
class Pack {
  constructor(path, size) {
    this.path = path; this.size = size; this.url = new URL(path, location.href).href; this.have = new Set(); this.recent = new Map(); this.hot = new Set(); this.taken = new Set(); // parts here, just read, needed soon, being copied
    this.file = new pmtiles.PMTiles(this);
  }
  getKey() { return this.url; }
  async part(i) {
    await stocked;
    let p = this.recent.get(i);
    if (p) this.recent.delete(i);
    else if (this.have.has(i)) p = shelf.run("readonly", s => s.get(this.path + "|" + i));
    else return;
    this.recent.set(i, p);
    if (this.recent.size > 32) this.recent.delete(this.recent.keys().next().value);
    const data = await p;
    if (!data) { this.recent.delete(i); this.have.delete(i); }
    return data;
  }
  async getBytes(at, n) {
    const a = Math.floor(at / PART), b = Math.floor((Math.min(at + n, this.size) - 1) / PART);
    const parts = await Promise.all(Array.from({ length: b - a + 1 }, (_, i) => this.part(a + i)));
    if (parts.every(Boolean)) {
      if (a === b) return { data: parts[0].slice(at - a * PART, at - a * PART + n) };
      return { data: await new Blob(parts).slice(at - a * PART, at - a * PART + n).arrayBuffer() };
    }
    for (let i = a; i <= b; i++) this.hot.add(i); // copy this part next
    return { data: await this.read(at, n) };
  }
  async read(at, n, low) {
    n = Math.min(n, this.size - at);
    const cut = this.path.includes("*"), piece = cut ? Math.floor(at / PIECE) : 0, from = at - piece * PIECE;
    if (cut && from + n > PIECE) { // runs on into the next piece
      const k = PIECE - from;
      return new Blob(await Promise.all([this.read(at, k, low), this.read(at + k, n - k, low)])).arrayBuffer();
    }
    const res = await fetch(this.url.replace("*", piece), { headers: { Range: "bytes=" + from + "-" + (from + n - 1) }, cache: "no-store", priority: low ? "low" : "high" });
    if (res.status !== 206) throw new Error("no part: " + res.status);
    return res.arrayBuffer();
  }
  next() { // the part to copy now: one that was just needed, else the first missing
    const n = Math.ceil(this.size / PART), free = i => i < n && !this.have.has(i) && !this.taken.has(i);
    for (const i of this.hot) { this.hot.delete(i); if (free(i)) return i; }
    for (let i = 0; i < n; i++) if (free(i)) return i;
    return -1;
  }
}
const packs = window.pmtiles ? Object.fromEntries(Object.entries(PACKS).map(([id, path]) => [id, new Pack(path, SIZES[id])])) : {};
const stocked = shelf.run("readonly", s => s.getAllKeys()).then((keys = []) => {
  for (const k of keys) {
    const [path, i] = k.split("|"), p = Object.values(packs).find(p => p.path === path);
    if (p) p.have.add(+i); else if (window.pmtiles) shelf.run("readwrite", s => s.delete(k)); // an older version
  }
});
async function copyPacks() {
  await stocked;
  if (navigator.connection && navigator.connection.saveData) return;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  const all = Object.values(packs);
  let wait = 2000;
  const worker = async () => {
    for (;;) {
      try {
        await net.calm();
        // The pack that is furthest behind goes first, so all three grow together.
        const p = all.filter(p => (p.have.size + p.taken.size) * PART < p.size).sort((a, b) => (b.hot.size > 0) - (a.hot.size > 0) || a.have.size * PART / a.size - b.have.size * PART / b.size)[0];
        if (!p) return;
        const i = p.next();
        if (i < 0) return;
        let ok = false;
        p.taken.add(i); // so the other workers pick another one. The map doesn't wait for it: until it is all here, it reads from the site.
        try {
          const got = [], end = Math.min((i + 1) * PART, p.size); // in small pieces, so a copy under way soon gives way too
          for (let at = i * PART; at < end; at += PART / 8) { await net.calm(); got.push(await p.read(at, Math.min(PART / 8, end - at), true)); }
          const bytes = await new Blob(got).arrayBuffer();
          ok = await shelf.run("readwrite", s => s.put(bytes, p.path + "|" + i));
          if (ok) p.have.add(i);
        } finally { p.taken.delete(i); }
        if (!ok) return; // no room on the device: the map keeps reading from the site
        wait = 2000;
      } catch (e) { await new Promise(r => setTimeout(r, wait)); wait = Math.min(wait * 2, 60000); }
    }
  };
  worker(); worker(); worker();
}

const NET = {
  s2: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/GoogleMapsCompatible/${z}/${y}/${x}.jpg`,
  sat: (z, x, y) => ESRI + `World_Imagery/MapServer/tile/${z}/${y}/${x}`,
  ref: (z, x, y) => ESRI + `Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}`
};
const MOST = 64; // on their way at once, per service
const NET_Z = { s2: [5, 14], sat: [11, 19], ref: [0, 19] }, LEVELS_UP = Math.log2(512 / SAT_SIZE); // a photo's zoom is the map's plus this (names: plus 1)
// EOX is one server in Austria. Only on a device that has never had a single photo from it, Esri's (a worldwide network) take over from map
// zoom STAND on, instead of only from STREET: see net.lost. One EOX photo, ever, turns that off for good (REACH says "yes"), so a weak
// connection or EOX asking for a break never changes the map. "no" means Esri's stand in, so the next start shows them at once.
const STAND = 6.2, REACH = "wayfinder_eox", showSat = from => ["interpolate", ["linear"], ["zoom"], from, 0, from + 0.6, 1];
let reach = null; try { reach = localStorage.getItem(REACH); localStorage.removeItem("wayfinder_eox_away"); } catch (e) {}
// Esri has no close-up photos of some places. There it sends a picture that says so (asked for an error instead, it sends one the
// browser won't let us read, which looks like a lost connection). Nobody lives at 0, 0, so that spot shows what the picture looks like.
let blank = null;
const isBlank = async data => {
  if (data.byteLength > 6000) return false;
  const b = await (blank || (blank = fetch(NET.sat(19, 262144, 262144), { signal: AbortSignal.timeout(4000) }).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).catch(() => blank = null)));
  if (!b || b.byteLength !== data.byteLength) return false;
  const p = new Uint8Array(b), q = new Uint8Array(data); return p.every((v, i) => v === q[i]);
};
const net = {
  got: new Map(), going: new Map(), bad: new Map(), soon: [], near: {}, // pictures here, on their way, not to be had (until when), and worth having early
  get(key) { const d = this.got.get(key); if (d) { this.got.delete(key); this.got.set(key, d); } return d; },
  kick(ms = 0) { if (!this.t) this.t = setTimeout(() => { this.t = 0; this.trainRun(); }, ms); },
  // Tiles on screen that are still without their picture. (MapLibre has no public list of them; checked with 5.19.)
  tiles(id) {
    const tm = map.style && map.style.tileManagers && map.style.tileManagers[id], near = this.near[id];
    return tm ? tm._inViewTiles.getAllIds().map(k => {
      const t = tm._inViewTiles.getTileById(k), c = t.tileID.canonical;
      return { tm, k, id, z: c.z, x: c.x, y: c.y, key: id + "/" + c.z + "/" + c.x + "/" + c.y, state: t.state, on: t.hasData(), ring: !!near && near.ring.has(c.z + "/" + c.x + "/" + c.y) };
    }) : [];
  },
  gaps(id) { return this.tiles(id).filter(g => g.state === "errored"); },
  // May this photo show at once? Yes if nobody sees it come in (just off screen), or if the whole view is here.
  ready(key) {
    const [id, ...at] = key.split("/"), near = this.near[id];
    return !!near && this.got.has(key) && (near.ring.has(at.join("/")) || this.reals(id, near.view).every(g => this.got.has(g.key)));
  },
  // The closest photo there is of a tile's place: itself, or the one above the first that is known not to exist.
  real(id, z, x, y) {
    let top = z;
    for (let k = z; k > NET_Z[id][0]; k--) if (this.bad.get(id + "/" + k + "/" + (x >> z - k) + "/" + (y >> z - k)) === Infinity) top = k - 1;
    x >>= z - top; y >>= z - top;
    return { id, z: top, x, y, key: id + "/" + top + "/" + x + "/" + y };
  },
  reals(id, view) { return [...new Map(view.map(k => { const g = this.real(id, ...k.split("/").map(Number)); return [g.key, g]; })).values()]; },
  out: false, miss: 0, missT: 0, wait: 15000, // Esri's photos stand in; photos lost in a row and since when; time to the next try
  lost(from) { // an EOX photo didn't come; from: when it was asked for
    if (reach === "yes" || this.out) return;
    if (!this.miss++) this.missT = from;
    if (this.miss >= 6 && performance.now() - this.missT > 4000 && navigator.onLine !== false && !album.keys.size) this.stand(true);
  },
  reached() { // an EOX photo came
    if (reach === "yes") return;
    reach = "yes"; try { localStorage.setItem(REACH, reach); } catch (e) {}
    if (this.out) this.stand(false);
  },
  stand(out) {
    this.out = out;
    if (out) try { localStorage.setItem(REACH, reach = "no"); } catch (e) {}
    NET_Z.sat[0] = map.getSource("sat").minzoom = out ? 5 : 11;
    map.setPaintProperty("sat", "raster-opacity", showSat(out ? STAND : STREET)); map.setLayerZoomRange("sat", out ? STAND : STREET, 24);
    if (out) this.probe();
    this.ahead(map.getCenter(), map.getZoom());
  },
  async probe() { // while Esri's stand in, ask EOX for one photo now and then
    clearTimeout(this.probeT);
    if (!this.out) return;
    if (!document.hidden) {
      const c = maplibregl.MercatorCoordinate.fromLngLat(map.getCenter()), n = 2 ** 8, at = v => Math.max(0, Math.min(n - 1, Math.floor(v * n)));
      try {
        const res = await fetch(NET.s2(8, at(c.x), at(c.y)), { signal: AbortSignal.timeout(8000), cache: "no-store" });
        if (res.ok) { await res.arrayBuffer(); return this.reached(); }
      } catch (e) {}
      this.wait = Math.min(this.wait * 2, 300000);
    }
    this.probeT = setTimeout(() => this.probe(), this.wait);
  },
  show(list) { for (const g of list) { this.go.add(g.key); g.tm._reloadTile(g.k, "loading"); } },
  trainRun() {
    const t = performance.now(), need = [], c = maplibregl.MercatorCoordinate.fromLngLat(map.getCenter());
    const off = g => Math.hypot((g.x + 0.5) / 2 ** g.z - c.x, (g.y + 0.5) / 2 ** g.z - c.y);
    let again = 0;
    // Close in, the street photos cover the Sentinel ones, so they go first.
    for (const id of map.getZoom() > STREET + 0.6 || this.out ? ["sat", "s2", "ref"] : ["s2", "sat", "ref"]) {
      const every = this.tiles(id), all = every.filter(g => !g.ring), gaps = every.filter(g => g.state === "errored");
      this.show(gaps.filter(g => g.ring && this.got.has(g.key)));
      // Photos for the view are fetched as soon as it is known, without waiting for MapLibre to ask for each.
      const near = this.near[id], view = near && !this.target ? this.reals(id, near.view) : [];
      const lacks = g => !this.got.has(g.key) && !(this.bad.get(g.key) > t), has = g => this.got.has(g.key);
      // MapLibre also asks for every coarser tile above a gap. What counts are the gaps themselves...
      const seen = new Set(near ? near.view.map(k => id + "/" + k) : []), holes = gaps.filter(g => near ? seen.has(g.key) : !gaps.some(f => f.z === g.z + 1 && f.x >> 1 === g.x && f.y >> 1 === g.y));
      const may = g => t > (this.rest[id] || 0) && !(id === "s2" && this.out) || album.keys.has(g.key);
      need.push(...view.filter(g => lacks(g) && may(g)).sort((a, b) => off(a) - off(b)));
      if (!holes.length) { this.since[id] = 0; continue; }
      const top = Math.max(...holes.map(g => g.z));
      // Where there is no photo that close, the closest one there is takes its place.
      const real = new Set(holes.map(g => this.real(id, g.z, g.x, g.y).key)), fine = every.filter(g => real.has(g.key) && g.state === "errored");
      if (!fine.length) { this.since[id] = 0; if (every.some(g => real.has(g.key) && !g.on)) again = again || 40; continue; }
      // ...and, where nothing near as sharp is showing (the copy on the device counts), one coarser step on the way: a sixteenth of the pictures.
      const step = top - 2, coarse = new Map(), above = (f, z) => [f.x >> f.z - z, f.y >> f.z - z];
      if (id === "sat" && step >= NET_Z.sat[0] || id === "s2" && step > S2_BASE + 1) for (const f of fine) {
        if (f.z <= step || all.some(g => g.on && g.z >= step && g.z < f.z && above(f, g.z).join() === g.x + "," + g.y)) continue;
        const [x, y] = above(f, step), key = id + "/" + step + "/" + x + "/" + y;
        coarse.set(key, { id, z: step, x, y, key });
      }
      const less = [...coarse.values()].filter(lacks), left = fine.filter(lacks).sort((a, b) => off(a) - off(b)), ready = fine.filter(has);
      const asked = new Set(need.map(g => g.key));
      need.unshift(...less.filter(may)); need.push(...left.filter(g => !asked.has(g.key) && may(g)));
      if (all.some(g => g.state === "loading" && g.z === top)) { again = 40; continue; } // still being asked for: not the whole view yet
      // Everything fades in as a whole. But one slow photo doesn't hold up the others for long.
      if (!left.length || !ready.length) this.since[id] = 0; else if (!this.since[id]) this.since[id] = t;
      if (!left.length || this.since[id] && t - this.since[id] > 1200) this.show(ready);
      else if (map.isMoving() || all.filter(g => g.on && g.z === top).length > fine.length) { // dragging along: whole rows or columns, at the edge
        const x = new Set(left.map(g => g.x)), y = new Set(left.map(g => g.y));
        this.show(ready.filter(g => !x.has(g.x) || !y.has(g.y)));
      }
      else if (coarse.size && !less.length) {
        const steps = gaps.filter(g => coarse.has(g.key));
        if (steps.length === coarse.size) this.show(steps.filter(has)); // MapLibre may not have asked for all of them yet
      }
      if (this.since[id]) again = again || 300;
    }
    for (const id of ["earth0", "earth", "s2low", "s2mid", "s2base", "water"]) for (const g of this.gaps(id)) { // the site couldn't be reached: try again
      if (!(this.bad.get(g.key) > t)) { this.bad.set(g.key, t + 3000); g.tm._reloadTile(g.k, "loading"); }
      again = again || 1000;
    }
    if (this.target) need.length = 0; // in flight, only where it is going counts
    const wanted = new Set([...need.map(g => g.key), ...this.soon.map(g => g.key)]);
    // What isn't needed right now is only dropped when it is in the way: a photo half here is soon worth having.
    this.must = need.length;
    const must = new Set(need.map(g => g.key)), of = k => k.slice(0, k.indexOf("/")), busy = id => { let n = 0; for (const k of this.going.keys()) if (of(k) === id) n++; return n; };
    const start = {}; for (const g of need) if (!this.going.has(g.key)) start[g.id] = (start[g.id] || 0) + 1;
    for (const all of [false, true]) for (const [k, a] of this.going) if (!must.has(k) && (all || !wanted.has(k)) && busy(of(k)) + (start[of(k)] || 0) > MOST) { a.abort(); this.going.delete(k); }
    for (const g of need) if (!this.going.has(g.key) && (album.keys.has(g.key) || busy(g.id) < MOST)) this.fetch(g);
    this.soon = this.soon.filter(g => !this.got.has(g.key) && !(this.bad.get(g.key) > t));
    for (const g of this.soon) if (!(g.id === "s2" && this.out) && (!(this.rest[g.id] > t - 60000) || album.keys.has(g.key)) && !this.going.has(g.key) && busy(g.id) < MOST && this.going.size < (this.target ? 64 : 32)) this.fetch(g, !this.target);
    if (again) this.kick(again);
  },
  // Names blown up from a coarser tile are huge and blurry, so they step aside until sharp ones are in.
  names() {
    const tm = map.style && map.style.tileManagers && map.style.tileManagers.ref;
    if (!tm || !map.getLayer("ref") || map.getLayoutProperty("ref", "visibility") === "none") return;
    const want = Math.min(NET_Z.ref[1], Math.round(map.getZoom() + 1)), c = maplibregl.MercatorCoordinate.fromLngLat(map.getCenter());
    let best = -1;
    for (const k of tm._inViewTiles.getAllIds()) {
      const t = tm._inViewTiles.getTileById(k), i = t.tileID.canonical;
      if (t.hasData() && Math.floor(c.x * 2 ** i.z) === i.x && Math.floor(c.y * 2 ** i.z) === i.y && Math.abs(i.z - want) < Math.abs(best - want)) best = i.z;
    }
    const on = Math.abs(best - want) < 2 ? 1 : 0;
    if (on !== this.named) map.setPaintProperty("ref", "raster-opacity", this.named = on);
  },
  rest: {}, rests: {}, go: new Set(), // until when to leave a service alone (and how often in a row it asked for that); tiles that may show now
  // Copying the packs takes up a weak connection, so it waits until the map is still and its photos are here.
  async calm() { for (let n = 0; n < 120 && map.getZoom() > 3.5 && (this.must || performance.now() - this.moved < 1500); n++) await new Promise(r => setTimeout(r, 250)); },
  must: 0, moved: 0, since: {}, tries: new Map(), // photos the view lacks; when the map last moved; since when photos wait for a slow one; failures per photo
  async fetch({ id, z, x, y, key }, low) {
    const stop = new AbortController(); let late = setTimeout(() => { slow = true; stop.abort(); }, Math.min(2500 * 2 ** (this.tries.get(key) || 0), 15000)), slow = false; // no answer by then: ask again, and wait longer each time
    this.going.set(key, stop);
    const from = performance.now(), lost = () => { if (id === "s2") this.lost(from); };
    const failed = () => { lost(); const n = (this.tries.get(key) || 0) + 1, wait = slow ? 0 : Math.min(400 * 2 ** n, 15000); this.tries.set(key, n); this.bad.set(key, performance.now() + wait); setTimeout(() => this.kick(), wait + 20); };
    try {
      const kept = album.keys.has(key) && await album.run("readonly", s => s.get(key));
      if (kept) this.got.set(key, kept);
      const res = kept ? { ok: true } : await fetch(NET[id](z, x, y), { signal: stop.signal, priority: low ? "low" : "high" });
      if (res.status === 403 || res.status === 429) { // asked for too much: the service needs a break (what's on the device still shows)
        if (!(this.rest[id] > performance.now())) { // the first of a batch
          const n = this.rests[id] = Math.min((this.rests[id] || 0) + 1, 4), wait = 2500 * 2 ** n;
          this.rest[id] = performance.now() + wait; setTimeout(() => this.kick(), wait + 100);
        }
        lost();
      } else if (res.status === 404) this.bad.set(key, Infinity);
      else if (!res.ok) failed();
      else {
        if (!kept) {
          clearTimeout(late); late = setTimeout(() => { slow = true; stop.abort(); }, 15000); // on its way: a weak connection gets more time
          const data = await res.arrayBuffer();
          if (id === "sat" && z > 12 && await isBlank(data)) this.bad.set(key, Infinity); else this.got.set(key, data);
          this.tries.delete(key); this.rests[id] = 0; if (id === "s2") this.reached();
        }
        if (!kept && id === "s2" && this.got.has(key)) album.put(key, this.got.get(key));
        if (this.got.size > 2000) this.got.delete(this.got.keys().next().value);
      }
    } catch (e) { if (this.going.get(key) === stop) failed(); }
    clearTimeout(late);
    if (this.going.get(key) === stop) this.going.delete(key);
    if (this.got.has(key) && this.near[id] && this.near[id].ring.has(z + "/" + x + "/" + y)) map._update(); // the ring takes it in
    this.kick(16);
  },
  // Fetch early what a view will need: its own zoom with a rim around it, and the next zooms in and
  // out, starting with those you are moving to. No more than that: these are free services that turn away anyone who asks for too much.
  drag() { // while you drag or pinch, look ahead to where that is going
    const t = performance.now(), last = this.last;
    if (this.target || last && t - last.t < 150) return;
    const { lng, lat } = map.getCenter(), z = map.getZoom(), on = last && t - last.t < 600 ? 5 : 0; // to where this pace gets you in most of a second
    this.last = { t, lng, lat, z };
    const go = (now, was, most) => now + Math.max(-most, Math.min(most, (now - was) * on)), far = 360 / 2 ** z;
    this.ahead(on ? [go(lng, last.lng, far), Math.max(-85, Math.min(85, go(lat, last.lat, far)))] : [lng, lat], Math.max(0, on ? go(z, last.z, 1) : z), on ? Math.abs(z - last.z) > 0.02 ? Math.sign(z - last.z) : 0 : undefined);
  },
  ahead(center, zoom, way) { // way: 1 zooming in, -1 out, 0 dragging, none at rest
    if (S.opt.base === "dark") return;
    const c = maplibregl.MercatorCoordinate.fromLngLat(center), list = [], names = map.getLayer("ref") && map.getLayoutProperty("ref", "visibility") !== "none";
    for (const [id, from, to] of [["ref", names ? 0 : 99, 99], ["s2", this.out ? 99 : 3.5, STREET + 0.6], ["sat", this.out ? STAND - 0.7 : STREET - 1.5, 99]]) {
      if (zoom < from || zoom > to) continue;
      const own = [0, id === "ref" ? 1.5 : 384 / SAT_SIZE];
      for (const [up, rim] of way > 0 ? [[1, 0], own, [2, 0]] : way < 0 ? [[-1, 0.8], [-2, 0.8], own] : way === 0 ? [own, [-1, 0.8]] : [[-1, 0.8], own, [-2, 0.8], [1, 0]]) {
        const size = id === "ref" ? 256 : SAT_SIZE, z = Math.round(zoom + Math.log2(512 / size)) + up, n = 2 ** z, k = [1, 0.9, 0.5][Math.max(0, -up)]; // zooming out shows nearly twice as much before the next set takes over
        if (z < NET_Z[id][0] || z > NET_Z[id][1]) continue;
        const w = innerWidth / size / 2 * k + rim, h = innerHeight / size / 2 * k + rim, part = [];
        for (let y = Math.max(0, Math.floor(c.y * n - h)); y <= Math.min(n - 1, Math.floor(c.y * n + h)); y++)
          for (let x = Math.floor(c.x * n - w); x <= Math.floor(c.x * n + w); x++) { const X = (x % n + n) % n; part.push({ far: Math.hypot(x + 0.5 - c.x * n, y + 0.5 - c.y * n), id, z, x: X, y, key: id + "/" + z + "/" + X + "/" + y }); }
        list.push(...part.sort((a, b) => a.far - b.far));
      }
    }
    this.soon = [...new Map(list.map(g => { const r = this.real(g.id, g.z, g.x, g.y); return [r.key, r]; })).values()]; this.kick(30);
  }
};
maplibregl.addProtocol("pack", async ({ url }) => {
  const [, id, z, x, y] = url.match(/\/\/(\w+)\/(\d+)\/(\d+)\/(\d+)/), t = await packs[id].file.getZxy(+z, +x, +y).catch(e => { net.kick(1000); throw e; });
  return { data: t ? t.data : new ArrayBuffer(0) };
});
maplibregl.addProtocol("net", async ({ url }) => {
  const key = url.slice(6), data = (net.go.delete(key) || net.ready(key)) && net.get(key);
  if (data) return { data };
  net.kick(16);
  throw Object.assign(new Error("not here yet"), { status: 404 });
});
maplibregl.setMaxParallelImageRequests(150); // most are answered on the device; net keeps its own count of the rest
const map = new maplibregl.Map({
  container: "map", center: [-20, 20], zoom: isPhone() ? 0.5 : 1.3, maxZoom: 18.5,
  pixelRatio: Math.min(devicePixelRatio || 1, 2), attributionControl: false, fadeDuration: 120,
  maxTileCacheSize: 80, dragRotate: false, pitchWithRotate: false, touchPitch: false,
  style: {
    version: 8,
    projection: { type: "globe" },
    sky: { "atmosphere-blend": 0 }, // the ring of light is ours (halo)
    sources: {
      ...(window.pmtiles ? {
        earth0: { type: "raster", tiles: ["pack://earth/{z}/{x}/{y}"], tileSize: 512, maxzoom: 2 },
        earth: { type: "raster", tiles: ["pack://earth/{z}/{x}/{y}"], tileSize: 512, maxzoom: 5, attribution: "Blue Marble: NASA" },
        s2low: { type: "raster", tiles: ["pack://s2/{z}/{x}/{y}"], tileSize: 512, minzoom: 3, maxzoom: 4 },
        s2mid: { type: "raster", tiles: ["pack://s2/{z}/{x}/{y}"], tileSize: SAT_SIZE * 8, minzoom: 3, maxzoom: S2_BASE - 2 },
        s2base: { type: "raster", tiles: ["pack://s2/{z}/{x}/{y}"], tileSize: SAT_SIZE * 2, minzoom: 3, maxzoom: S2_BASE, attribution: "<a href='https://worldcover2021.esa.int' target='_blank' rel='noopener'>© ESA WorldCover 2021</a> (Contains modified Copernicus Sentinel data)" },
        water: { type: "vector", tiles: ["pack://water/{z}/{x}/{y}"], minzoom: 3, maxzoom: 7, attribution: "Water © OpenStreetMap contributors, HydroSHEDS" }
      } : {}),
      s2: { type: "raster", tiles: ["net://s2/{z}/{x}/{y}"], tileSize: SAT_SIZE, minzoom: NET_Z.s2[0], maxzoom: NET_Z.s2[1], attribution: "<a href='https://cloudless.eox.at' target='_blank' rel='noopener'>EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024)" },
      sat: { type: "raster", tiles: ["net://sat/{z}/{x}/{y}"], tileSize: SAT_SIZE, minzoom: NET_Z.sat[0], maxzoom: NET_Z.sat[1], attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
      dark: { type: "raster", tiles: [ESRI + "Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"], tileSize: 256, maxzoom: 16, attribution: "Basemap © Esri" },
      ref: { type: "raster", tiles: ["net://ref/{z}/{x}/{y}"], tileSize: 256, maxzoom: 19, attribution: "Labels © Esri" },
      dem: { type: "raster-dem", tiles: ["https://tiles.mapterhorn.com/{z}/{x}/{y}.webp"], encoding: "terrarium", tileSize: 512, maxzoom: 12, attribution: "<a href='https://mapterhorn.com/attribution' target='_blank' rel='noopener'>Terrain © Mapterhorn</a>" },
      land: { type: "geojson", data: EMPTY, tolerance: 0.3 },
      countries: { type: "geojson", data: EMPTY, promoteId: "id" },
      regions: { type: "geojson", data: EMPTY, promoteId: "id" },
      bline: { type: "geojson", data: EMPTY, tolerance: 0.3 },
      sline: { type: "geojson", data: EMPTY, tolerance: 0.3 },
      cities: { type: "geojson", data: EMPTY, promoteId: "id" },
      hl: { type: "geojson", data: EMPTY },
      lrn: { type: "geojson", data: EMPTY },
      line: { type: "geojson", data: EMPTY },
      spot: { type: "geojson", data: EMPTY }
    },
    layers: [
      // The globe lies on top of Sentinel and clears away (EARTH), so finer pictures can come in below without changing the mix.
      // earth0 and s2low are so coarse that they are always loaded all around: no fast spin or zoom can outrun them.
      ...(window.pmtiles ? [
        { id: "earth0", type: "raster", source: "earth0", paint: { "raster-fade-duration": 0 } },
        { id: "s2low", type: "raster", source: "s2low", minzoom: 3.4, paint: { "raster-contrast": GRADE_S2, "raster-fade-duration": 0 } },
        { id: "s2mid", type: "raster", source: "s2mid", minzoom: 3.4, paint: { "raster-contrast": GRADE_S2, "raster-fade-duration": 0 } },
        { id: "s2base", type: "raster", source: "s2base", minzoom: 3.4, paint: { "raster-contrast": GRADE_S2, "raster-fade-duration": 0 } }
      ] : []),
      { id: "s2", type: "raster", source: "s2", minzoom: 3.9, paint: { "raster-contrast": GRADE_S2, "raster-fade-duration": 250 } },
      ...(window.pmtiles ? [{ id: "earth", type: "raster", source: "earth", paint: { "raster-fade-duration": 0, "raster-opacity": EARTH() } }] : []),
      { id: "sat", type: "raster", source: "sat", minzoom: STREET, paint: { "raster-contrast": GRADE_SAT, "raster-fade-duration": 450, "raster-opacity": showSat(STREET) } },
      // Where painted water meets land MapTap has a thin, darker rim.
      ...(window.pmtiles ? [
        ...["river", "bigriver"].flatMap((id, big) => [
          { id: id + "-edge", type: "line", source: "water", "source-layer": "river", filter: [big ? ">=" : "<", ["get", "w"], 4.6], minzoom: 3.6, maxzoom: 9.8, layout: LINE_LAYOUT, paint: { "line-color": NAVY_EDGE, "line-opacity": bySet(big ? BIG_RIVERS : RIVERS, 0, ...WATER_END), "line-width": riverW(w => w) } },
          { id, type: "line", source: "water", "source-layer": "river", filter: [big ? ">=" : "<", ["get", "w"], 4.6], minzoom: 3.6, maxzoom: 9.8, layout: LINE_LAYOUT, paint: { "line-color": NAVY, "line-opacity": bySet([0, 0, 0, 0, 1], 0, ...WATER_END), "line-width": riverW((w, km) => ["max", 0, ["-", w, RIM * km]]) } }
        ]),
        { id: "water", type: "fill", source: "water", "source-layer": "water", minzoom: 3.6, maxzoom: 9.8, paint: { "fill-color": NAVY, "fill-opacity": lakes([0.08, 0.16, 0.36, 0.96, 1.9]) } },
        { id: "water-edge", type: "line", source: "water", "source-layer": "water", minzoom: 3.6, maxzoom: 9.8, paint: { "line-color": NAVY_EDGE, "line-opacity": lakes([0.03, 0.05, 0.15, 0.6, 1.9]), "line-width": 0.6 } }
      ] : []),
      { id: "dark", type: "raster", source: "dark", layout: { visibility: "none" } },
      // Esri's plain tiles have borders and country names baked in, so while guessing (and in lessons) the
      // plain map is drawn from our own coastlines in the same colors.
      { id: "plain-sea", type: "background", layout: { visibility: S.opt.base === "dark" ? "visible" : "none" }, paint: { "background-color": "#222327" } },
      { id: "plain-land", type: "fill", source: "land", layout: { visibility: "none" }, paint: { "fill-color": "#3f3f41" } },
      { id: "prog-region", type: "fill", source: "regions", layout: { visibility: "none" }, paint: { "fill-color": STATUS_COLOR, "fill-opacity": WASH(0.26) } },
      { id: "prog-country", type: "fill", source: "countries", layout: { visibility: "none" }, paint: { "fill-color": STATUS_COLOR, "fill-opacity": WASH(0.22) } },
      // Borders are drawn as shared-edge meshes: each line once, no coastlines (the imagery shows those),
      // over a soft dark casing so they read on snow, desert and city alike. They fade when zoomed in close,
      // where 1:10m data can't follow the imagery street by street.
      { id: "states-case", type: "line", source: "sline", layout: LINE_LAYOUT, paint: { "line-color": "#000", "line-opacity": FADE(0.22, 0.1), "line-blur": 1, "line-width": ZL(1.4, 2.4, 3.6, 4.4) } },
      { id: "countries-case", type: "line", source: "bline", layout: LINE_LAYOUT, paint: { "line-color": "#000", "line-opacity": FADE(0.32, 0.14), "line-blur": 1.2, "line-width": ZL(2.2, 3.4, 4.8, 6) } },
      { id: "states", type: "line", source: "sline", layout: LINE_LAYOUT, paint: { "line-color": "#f4f7fb", "line-opacity": FADE(0.66, 0.32), "line-width": ZL(0.4, 0.8, 1.35, 1.8) } },
      { id: "countries", type: "line", source: "bline", layout: LINE_LAYOUT, paint: { "line-color": "#fff", "line-opacity": FADE(0.95, 0.45), "line-width": ZL(0.7, 1.45, 2.2, 2.8) } },
      { id: "lrn-fill", type: "fill", source: "lrn", filter: ["in", ["geometry-type"], ["literal", ["Polygon", "MultiPolygon"]]], paint: { "fill-color": ["get", "c"], "fill-opacity": ["get", "o"] } },
      { id: "lrn-line", type: "line", source: "lrn", layout: LINE_LAYOUT, paint: { "line-color": ["get", "lc"], "line-opacity": ["get", "lo"], "line-width": ["interpolate", ["linear"], ["zoom"], 1, ["*", ["get", "w"], 0.6], 5, ["get", "w"], 9, ["*", ["get", "w"], 1.5]] } },
      { id: "spot-line", type: "line", source: "spot", layout: { "line-cap": "round" }, paint: { "line-color": "#4de0d0", "line-width": ZW(2, 2.8, 3.6), "line-dasharray": [2, 1.6] } },
      { id: "hl-fill", type: "fill", source: "hl", filter: ["in", ["geometry-type"], ["literal", ["Polygon", "MultiPolygon"]]], paint: { "fill-color": ["get", "c"], "fill-opacity": 0.2 } },
      { id: "hl-line", type: "line", source: "hl", layout: LINE_LAYOUT, paint: { "line-color": ["get", "c"], "line-width": ZW(["*", 2, ["get", "w"]], ["*", 2.6, ["get", "w"]], ["*", 3.4, ["get", "w"]]) } },
      { id: "ref", type: "raster", source: "ref", layout: { visibility: "none" }, paint: { "raster-fade-duration": 200, "raster-opacity-transition": { duration: 160 } } },
      { id: "line", type: "line", source: "line", layout: { "line-cap": "round" }, paint: { "line-color": "#04070f", "line-opacity": 0.45, "line-width": 3.2, "line-blur": 2 } }, // the shadow under the arc
      { id: "dots", type: "circle", source: "cities", layout: { visibility: "none" }, paint: {
        // from far out only the biggest cities, the rest as you come closer
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, ["case", ["<=", ["get", "tier"], 1], 2.4, 0], 3, ["case", ["<=", ["get", "tier"], 1], 3.4, ["<=", ["get", "tier"], 2], 2.2, 0], 4.5, ["case", ["<=", ["get", "tier"], 2], 4.2, ["<=", ["get", "tier"], 3], 2.8, 0], 6, ["case", ["<=", ["get", "tier"], 2], 5, 3], 10, 6],
        "circle-color": ["match", ["feature-state", "st"], "mastered", "#43d39a", "learning", "#ffc23d", "struggling", "#ff6b57", "#ffffff"],
        "circle-stroke-color": "rgba(0,0,0,.6)", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 2, ["case", ["<=", ["get", "tier"], 1], 1, 0], 3, ["case", ["<=", ["get", "tier"], 2], 1, 0], 4.5, ["case", ["<=", ["get", "tier"], 3], 1, 0], 6, 1] } }
    ].map(l => S.opt.base === "dark" && SAT_LAYERS.includes(l.id) ? { ...l, layout: { ...l.layout, visibility: "none" } } : l)
  }
});
(() => { // shaders compile on the first frame, so this is in time
  const gl = map.painter && map.painter.context && map.painter.context.gl; if (!gl) return;
  const source = gl.shaderSource;
  gl.shaderSource = function (sh, src) { return source.call(this, sh, src.replace(GRADE_LINE, GRADE)); };
})();
// The camera sees the globe through MapTap's lens: 50 degrees over its map, which is shorter than ours by its top bar.
const lens = () => map.setVerticalFieldOfView(Math.min(62, 2 * Math.atan(Math.tan(25 * Math.PI / 180) * innerHeight / Math.max(1, innerHeight - (isPhone() ? 166 : 110))) * 180 / Math.PI));
lens();
map.on("resize", lens);
// The camera's real height decides which set shows, and at the same map zoom it is lower toward the poles and on a short
// screen, so the steps move with it.
let stepShift = 0;
function mapSteps() {
  if (!map.getLayer("earth")) return;
  const shift = Math.log2(Math.max(0.1, Math.cos(map.getCenter().lat * Math.PI / 180)) * map.transform.cameraToCenterDistance / 759);
  if (Math.abs(shift - stepShift) < 0.05) return;
  stepShift = shift;
  map.setPaintProperty("earth", "raster-opacity", EARTH(shift));
  if (!map.getLayer("river")) return;
  for (const [id, v] of [["river-edge", RIVERS], ["bigriver-edge", BIG_RIVERS], ["river", [0, 0, 0, 0, 1]], ["bigriver", [0, 0, 0, 0, 1]]])
    map.setPaintProperty(id, "line-opacity", bySet(v, shift, ...WATER_END));
}
map.on("move", mapSteps);
map.on("render", () => net.names());
map.on("move", () => { net.moved = performance.now(); net.drag(); });
map.on("moveend", () => { net.target = false; net.ahead(map.getCenter(), map.getZoom()); });
const flyTo = map.flyTo; // fitBounds flies too
map.flyTo = function (to, ...more) { const r = flyTo.call(this, to, ...more); if (to.center && isFinite(to.zoom)) { net.target = this.isMoving(); net.ahead(to.center, to.zoom); } return r; };
map.once("load", () => { if (window.pmtiles) setTimeout(copyPacks, 1500); });
map.once("load", () => { if (reach === "no" && !net.out) net.stand(true); });
addEventListener("online", () => { net.wait = 15000; net.probe(); });
map.on("resize", mapSteps);
map.on("style.load", mapSteps);
// MapLibre only loads what is on screen. For the map and the borders, also keep ready what a move uncovers next: a ring of tiles around the
// screen and the next zoom out. Photos from the net come in there unseen (net.ready). s2mid, four times coarser, reaches further for a hard flick.
// (MapLibre has no setting for this; checked with 5.19. If its insides change, these tiles are just not there early.)
map.on("style.load", () => {
  for (const id of ["earth", "s2low", "s2mid", "s2base", "water", "sline", "bline", "s2", "sat"]) {
    const tm = map.style.tileManagers && map.style.tileManagers[id], retain = tm && tm._updateRetainedTiles;
    let off = new Set();
    if (retain) tm._updateRetainedTiles = function (ids, zoom) {
      const seen = new Set(ids.map(t => t.key)), ring = [], { minzoom } = map.getSource(id);
      const add = (t, z, x, y) => {
        const n = 2 ** z; if (y < 0 || y >= n || x < 0 || x >= n) return;
        const near = new t.constructor(z === t.canonical.z ? t.overscaledZ : z, t.wrap, z, x, y);
        if (!seen.has(near.key)) { seen.add(near.key); ring.push(near); }
      };
      const around = (t, z, x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) add(t, z, x + dx, y + dy); };
      if (map.getZoom() > 3) {
        for (const t of ids) around(t, t.canonical.z, t.canonical.x, t.canonical.y);
        if (id in NET && SAT_SIZE < 256) for (const t of [...ring]) around(t, t.canonical.z, t.canonical.x, t.canonical.y); // small tiles: two rings
        if (id !== "s2low" && id !== "s2mid") for (const t of ids) if (t.canonical.z > minzoom) around(t, t.canonical.z - 1, t.canonical.x >> 1, t.canonical.y >> 1);
      }
      const at = t => t.canonical.z + "/" + t.canonical.x + "/" + t.canonical.y;
      if (id in NET) net.near[id] = { ring: new Set(ring.map(at)), view: ids.map(at) };
      if (id in NET && ids.length) net.kick(16);
      const all = retain.call(this, ids, zoom);
      for (const t of ring) if (!all[t.key] && (!(id in NET) || net.got.has(id + "/" + at(t)) || this.getTile(t))) { this._addTile(t); all[t.key] = t; } // a photo joins once it is here
      // They are kept ready, not drawn, unless they stand in for one on screen that isn't here yet.
      const lacks = ids.filter(t => { const tile = this.getTile(t); return !(tile && tile.hasData()); }).map(t => t.canonical);
      off = new Set(ring.filter(({ canonical: r }) => !lacks.some(c => r.z === c.z - 1 && r.x === c.x >> 1 && r.y === c.y >> 1 || r.z === c.z + 1 && r.x >> 1 === c.x && r.y >> 1 === c.y)).map(t => t.key));
      return all;
    };
    const drawn = tm && tm.getRenderableIds;
    if (retain && drawn) tm.getRenderableIds = function (...a) { return drawn.apply(this, a).filter(k => !off.has(k)); };
  }
  // Names from much coarser tiles would be a haze of giant letters, so a spot without sharp ones stays empty until they are in.
  const ref = map.style.tileManagers && map.style.tileManagers.ref, keep = ref && ref._updateRetainedTiles;
  if (keep) ref._updateRetainedTiles = function (ids, zoom) {
    const all = keep.call(this, ids, zoom), least = Math.min(...ids.map(t => t.overscaledZ)) - 1;
    for (const k in all) if (all[k].overscaledZ < least) delete all[k];
    return all;
  };
});
map.setPadding({ left: stageLeft(), top: 0, right: 0, bottom: 0 }); // the globe sits beside the words, never under them
map.addControl(new maplibregl.AttributionControl({ compact: true }), isPhone() ? "bottom-left" : "bottom-right");
// The ring of light around the globe, measured from MapTap: bands of blue that step down into space and end 11% of the
// globe's radius out. Each stop is [how far out, as a share of the radius, r, g, b]. It is drawn inside the map (under
// everything else), so it can never lag behind the globe while you spin or zoom.
const HALO = [[0.0131, 26, 94, 140], [0.0222, 23, 86, 129], [0.0319, 21, 76, 117], [0.042, 16, 68, 106], [0.0532, 13, 60, 96], [0.0601, 10, 52, 86],
  [0.067, 6, 44, 76], [0.0739, 6, 38, 64], [0.0808, 2, 30, 57], [0.0876, 2, 25, 50], [0.0945, 2, 20, 44], [0.1014, 2, 15, 39], [0.1071, 2, 11, 35], [0.1133, 2, 10, 33]];
const halo = {
  id: "halo", type: "custom", renderingMode: "2d",
  onAdd(m, gl) {
    const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; }, n = HALO.length;
    const p = this.p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, "#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.0,1.0);}"));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
uniform vec3 g; // the globe on screen: center x, center y, radius
uniform vec4 s[${n}];
out vec4 o;
void main() {
  float d=distance(gl_FragCoord.xy,g.xy)-g.z;
  if (d<-3.0||d>s[${n - 1}].x*g.z+1.0) discard;
  vec4 c=vec4(0.0);
  for (int i=${n - 1};i>=0;i--) c=mix(c,vec4(s[i].yzw,1.0),clamp(s[i].x*g.z-d+0.5,0.0,1.0));
  o=c;
}`));
    gl.linkProgram(p); gl.useProgram(p);
    gl.uniform4fv(gl.getUniformLocation(p, "s"), HALO.flatMap(([d, ...c]) => [d, ...c.map(v => v / 255)]));
    this.g = gl.getUniformLocation(p, "g"); this.a = gl.getAttribLocation(p, "a");
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  },
  render(gl) {
    const t = map.transform; if (t.pitch > 1) return;
    const r = t.worldSize / (2 * Math.PI) / Math.cos(t.center.lat * Math.PI / 180), cam = t.cameraToCenterDistance;
    const edge = cam * r / Math.sqrt(cam * (cam + 2 * r)), c = t.centerPoint, k = gl.drawingBufferWidth / t.width;
    if (edge > Math.hypot(Math.max(c.x, t.width - c.x), Math.max(c.y, t.height - c.y)) + 4) return; // zoomed in past the edge of the globe
    gl.useProgram(this.p); gl.uniform3f(this.g, c.x * k, (t.height - c.y) * k, edge * k);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.enableVertexAttribArray(this.a); gl.vertexAttribPointer(this.a, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
};
map.on("style.load", () => map.addLayer(halo, map.getStyle().layers[0].id));
map.touchZoomRotate.disableRotation();
map.keyboard.disableRotation && map.keyboard.disableRotation();
map.on("error", () => {});
map.once("load", () => { const a = document.querySelector(".maplibregl-ctrl-attrib"); if (a) a.classList.remove("maplibregl-compact-show"); });
const mapReady = new Promise(r => map.on("load", r));

/* ================= data ================= */
const ITEMS = [], BYID = new Map(), COUNTRY = new Map(), REGIONS_BY_CO = new Map(), CONT = {};
let countryFeatures = [], regionFeatures = [];
const REGION_TIER1 = new Set(["United States", "Canada", "Australia", "Mexico", "Brazil", "India", "China", "Germany", "Japan", "Italy", "Spain", "France"]);
const REGION_TIER2 = new Set(["Argentina", "Russia", "South Africa", "Turkey", "Indonesia", "Poland", "Ukraine", "Austria", "Switzerland", "Netherlands", "Belgium", "Sweden", "Norway", "Portugal", "New Zealand", "Colombia", "Chile", "Peru", "South Korea", "Nigeria", "Egypt", "Pakistan", "Iran", "Philippines", "Czechia"]);
const CONTINENTS = [["Africa", "Africa"], ["Asia", "Asia"], ["Europe", "Europe"], ["North America", "N. America"], ["South America", "S. America"], ["Oceania", "Oceania"]];
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase();
function bboxOf(g) { const [[w, s], [e, n]] = d3.geoBounds(g); return [w, s, e, n]; }
const inBox = (b, [x, y]) => y >= b[1] - 0.01 && y <= b[3] + 0.01 && (b[0] <= b[2] ? x >= b[0] - 0.01 && x <= b[2] + 0.01 : x >= b[0] || x <= b[2]);
function boundsLL(b) { let [w, s, e, n] = b; if (w > e) e += 360; return [[w, s], [e, n]]; }
function polysOf(g) { return g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []; }

function buildData(D) {
  Object.assign(CONT, D.cont);
  if (D.borders) D.countries = D.regions = D.borders; // one shared topology since v4 data
  countryFeatures = topojson.feature(D.countries, D.countries.objects.countries).features;
  regionFeatures = topojson.feature(D.regions, D.regions.objects.regions).features;
  const nb = topojson.neighbors(D.countries.objects.countries.geometries);
  countryFeatures.forEach((f, i) => {
    const n = f.properties.n;
    const polys = polysOf(f.geometry).map(c => { const g = { type: "Polygon", coordinates: c }; return { g, a: d3.geoArea(g), c: d3.geoCentroid(g) }; }).sort((a, b) => b.a - a.a);
    const top = polys[0];
    const keep = top ? polys.filter(p => p === top || (p.a >= top.a * 0.06 && d3.geoDistance(p.c, top.c) * R_EARTH < 2200)) : [];
    const main = keep.length ? bboxOf({ type: "MultiPolygon", coordinates: keep.map(p => p.g.coordinates) }) : bboxOf(f);
    const areaKm = d3.geoArea(f) * R_EARTH * R_EARTH;
    const c = { f, n, main, box: bboxOf(f), area: areaKm, cont: CONT[n] || "Other", K: Math.max(60, Math.min(600, Math.sqrt(areaKm) * 0.2)), nb: nb[i].map(j => countryFeatures[j].properties.n) };
    COUNTRY.set(n, c);
    f.properties.id = "k-" + slug(n);
    if (c.cont !== "Antarctica" && c.cont !== "Other") {
      const it = { id: f.properties.id, kind: "country", n, co: n, f, box: c.box, tier: areaKm > 6e5 ? 1 : areaKm > 1.2e5 ? 2 : areaKm > 2e4 ? 3 : 4, small: areaKm < 2.5e4 };
      f.item = it; ITEMS.push(it); BYID.set(it.id, it);
    }
  });
  for (const f of regionFeatures) {
    const co = f.properties.co;
    if (!REGIONS_BY_CO.has(co)) REGIONS_BY_CO.set(co, []);
    REGIONS_BY_CO.get(co).push(f);
    const t = (f.properties.t || "region").toLowerCase();
    const id = "r-" + slug(co) + "-" + slug(f.properties.n);
    f.properties.id = id;
    f.box = bboxOf(f);
    if (BYID.has(id)) { f.item = BYID.get(id); continue; }
    const it = { id, kind: "region", n: f.properties.n, co, t, f, box: f.box, tier: REGION_TIER1.has(co) ? 1 : REGION_TIER2.has(co) ? 2 : 3 };
    f.item = it; ITEMS.push(it); BYID.set(id, it);
  }
  const rnb = topojson.neighbors(D.regions.objects.regions.geometries);
  regionFeatures.forEach((f, i) => { const it = f.item, s = new Set(it.nb || []); for (const j of rnb[i]) { const o = regionFeatures[j].item; if (o && o !== it) s.add(o); } it.nb = [...s]; });
  const cityFeats = [];
  for (const [n, co, a1, lat, lon, pop, tier, cap] of D.cities) {
    const id = "c-" + slug(co) + "-" + slug(n);
    if (BYID.has(id)) continue;
    const it = { id, kind: "city", n, co, a1, lat, lon, pop, tier, cap };
    ITEMS.push(it); BYID.set(id, it);
    cityFeats.push({ type: "Feature", geometry: { type: "Point", coordinates: [lon, lat] }, properties: { id, tier } });
  }
  return { cityFeats };
}
const countryAt = ll => { for (const f of countryFeatures) if (inBox(COUNTRY.get(f.properties.n).box, ll) && d3.geoContains(f, ll)) return f; return null; };
const regionAt = (ll, co) => { for (const f of (co ? REGIONS_BY_CO.get(co) || [] : regionFeatures)) if (inBox(f.box, ll) && d3.geoContains(f, ll)) return f; return null; };
function distToShape(f, ll) {
  if (!f.verts) { f.verts = []; const walk = c => typeof c[0] === "number" ? f.verts.push(c) : c.forEach(walk); walk(f.geometry.coordinates); }
  let m = Infinity; for (const v of f.verts) { const d = d3.geoDistance(v, ll); if (d < m) m = d; } return m * R_EARTH;
}
// Nature: rivers are lines, peaks and capes are points, the rest are outlines.
let NAT_SETS = [];
function buildNature(N) {
  NAT_SETS = N.sets.map(n => ({ n, items: [] }));
  for (const [n, t, tier, si, hook, geometry] of N.items) {
    const g = NAT_GROUP_OF[t] || "land", id = "n-" + slug(t) + "-" + slug(n), f = { type: "Feature", geometry, properties: { n } };
    const area = geometry.type === "MultiPolygon" ? d3.geoArea(f) * R_EARTH * R_EARTH : 0;
    const it = { id, kind: "nature", n, co: NAT_GROUPS.find(x => x[0] === g)[1], g, t, tier, hook, f, box: bboxOf(f), area, line: geometry.type === "MultiLineString", set: si };
    it.dot = !it.line && area < 3000; // too small to see as a shape from far out
    f.item = it; ITEMS.push(it); BYID.set(id, it); NAT_SETS[si].items.push(it);
  }
}
function buildSites(list) {
  for (const [n, co, t, tier, lat, lon, hook] of list) { const it = { id: "s-" + slug(n), kind: "site", n, co, t, tier, lat, lon, hook }; ITEMS.push(it); BYID.set(it.id, it); }
}
// Distance in km from a tap to a nature place (0 = inside its outline).
function natDist(it, ll) {
  const g = it.f.geometry;
  if (g.type === "Point") return d3.geoDistance(g.coordinates, ll) * R_EARTH;
  if (!it.line && d3.geoContains(it.f, ll)) return 0;
  const k = Math.cos(ll[1] * Math.PI / 180); let bd = Infinity, bx = 0, by = 0;
  const rel = p => [((p[0] - ll[0] + 540) % 360 - 180) * k, p[1] - ll[1]];
  const run = c => {
    if (typeof c[0][0] !== "number") return c.forEach(run);
    let a = rel(c[0]);
    for (let i = 1; i < c.length; i++) {
      const b = rel(c[i]), dx = b[0] - a[0], dy = b[1] - a[1], q = Math.abs(dx) > 180 * k ? 0 : Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / (dx * dx + dy * dy || 1)));
      const x = a[0] + q * dx, y = a[1] + q * dy, d = x * x + y * y; if (d < bd) { bd = d; bx = x; by = y; }
      a = b;
    }
  };
  run(g.coordinates);
  return d3.geoDistance(ll, [ll[0] + bx / (k || 1), ll[1] + by]) * R_EARTH;
}
const natTol = it => it.line || it.dot ? 35 : 20; // km from the shore, bank or peak that still counts as right on it
function natAt(ll, list) { // the closest of these places to a tap, the smallest one when it is inside several
  let best = null, bd = Infinity;
  for (const it of list) { const d = natDist(it, ll); if (d > (it.line || it.dot ? natTol(it) : 0)) continue; if (d < bd || (d === bd && it.area < best.area)) { bd = d; best = it; } }
  return best;
}
const ptOf = it => isPt(it) ? [it.lon, it.lat] : d3.geoCentroid(it.f);

/* ================= map helpers ================= */
const mkEl = (cls, html) => { const d = document.createElement("div"); d.className = cls; if (html) d.innerHTML = html; return d; };
/* The hologram that marks a spot: a cone of light whose tip touches the exact point, rings around it, and a crystal turning above.
   It is a small 3D model drawn on its own canvas, so it can sit in an ordinary draggable marker. It stands up from the globe and leans
   outward with it, but never points straight at you: from right above, a pole on a globe is only a dot. */
const holo = {
  H: 34, set: new Set(), raf: 0, arc: null,
  // Which way "up from the ground" points on the screen at a place: x right, y up, z toward you.
  up(ll) {
    const r = Math.PI / 180, c = map.getCenter(), v = (lng, lat) => [Math.cos(lat * r) * Math.cos(lng * r), Math.cos(lat * r) * Math.sin(lng * r), Math.sin(lat * r)];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], p = v(ll[0], ll[1]), l = c.lng * r, f = c.lat * r, b = map.getBearing() * r, t = map.getPitch() * r;
    const e = dot(p, [-Math.sin(l), Math.cos(l), 0]), n = dot(p, [-Math.sin(f) * Math.cos(l), -Math.sin(f) * Math.sin(l), Math.cos(f)]), z = dot(p, v(c.lng, c.lat));
    const x = e * Math.cos(b) - n * Math.sin(b), y = e * Math.sin(b) + n * Math.cos(b), yy = y * Math.cos(t) + z * Math.sin(t), zz = z * Math.cos(t) - y * Math.sin(t);
    const a = (44 + 0.3 * Math.max(-80, Math.min(80, Math.atan2(yy, Math.max(zz, 0.05)) / r))) * r, nx = x * 0.62, k = Math.sqrt(1 - nx * nx);
    return [nx, Math.sin(a) * k, Math.cos(a) * k];
  },
  // False for places behind the camera: close in with the map tilted, those would land on the screen upside down.
  ahead(ll) {
    const t = map.getPitch(); if (!t) return true;
    const c = map.getCenter(), r = Math.PI / 180, R = 512 * 2 ** map.getZoom() / (2 * Math.PI) / Math.cos(c.lat * r), k = d3.geoDistance(ll, [c.lng, c.lat]);
    const la = c.lat * r, lb = ll[1] * r, dl = (ll[0] - c.lng) * r, az = Math.atan2(Math.sin(dl) * Math.cos(lb), Math.cos(la) * Math.sin(lb) - Math.sin(la) * Math.cos(lb) * Math.cos(dl)) - map.getBearing() * r;
    const y = Math.sin(k) * Math.cos(az) * R, D = map.transform.cameraToCenterDistance;
    return D + (1 - Math.cos(k)) * R * Math.cos(t * r) + y * Math.sin(t * r) > D * 0.2;
  },
  make([rgb, warm, deep]) {
    const c = document.createElement("canvas"), px = Math.min(3, devicePixelRatio || 1); c.className = "holo"; c.width = c.height = 128 * px;
    return { c, g: c.getContext("2d"), px, rgb, warm, deep, ll: null, t0: performance.now() };
  },
  last: 0, near(ll) { const p = map.project(ll), m = map.getCanvas(); return p.x > -70 && p.y > -70 && p.x < m.clientWidth + 70 && p.y < m.clientHeight + 70; },
  add(h) { this.set.add(h); this.draw(h, performance.now()); this.run(); },
  drop(h) { this.set.delete(h); },
  run() {
    if (this.raf) return;
    const step = t => {
      this.raf = 0;
      if (!this.set.size && !this.arc) return;
      // The map comes first: once they have opened, holograms hold still while it moves, and at rest they turn at half the frame rate. Nothing off screen is drawn.
      const moving = map.isMoving(), half = t - this.last < 28;
      for (const h of this.set) if (!dur(1) || t - h.t0 < 2500 || !moving && !half && this.near(h.ll)) this.draw(h, t);
      if (this.arc && !moving && (t - this.arc.t0 < 1000 || !half)) this.drawArc(t);
      if (!half) this.last = t;
      if (!dur(1)) { if (!this.still) { this.still = true; map.on("move", () => { if (!dur(1)) this.run(); }); } return; } // reduced motion: one still picture, redrawn only when the map moves
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  },
  draw(h, now) {
    const { g, px, rgb, warm, deep } = h, calm = !dur(1), T = calm ? 0.9 : now / 1000, age = calm ? 9 : Math.max(0, (now - h.t0) / 1000);
    const N = this.up(h.ll), q = Math.hypot(N[0], N[1]) || 1, U = [N[1] / q, -N[0] / q, 0], V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
    const P = (x, y, z) => [64 + x * U[0] + y * V[0] + z * N[0], 64 - (x * U[1] + y * V[1] + z * N[1]), x * U[2] + y * V[2] + z * N[2]];
    const col = (a, w = 0) => "rgba(" + rgb.map(v => Math.round(v + (255 - v) * w)) + "," + a + ")", out = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
    const ring = (r, z, a0 = 0, a1 = 6.2832) => { g.beginPath(); const n = Math.max(6, Math.ceil((a1 - a0) * 7)); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, p = P(Math.cos(a) * r, Math.sin(a) * r, z); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } };
    const ink = (s, w) => { g.strokeStyle = s; g.lineWidth = w; g.stroke(); };
    g.setTransform(px, 0, 0, px, 0, 0); g.clearRect(0, 0, 128, 128); g.lineCap = "round"; g.lineJoin = "round";
    const open = out(age / 0.45), rise = out((age - 0.08) / 0.5), H = this.H;
    // rings spreading over the ground
    for (let i = 0; i < 2; i++) { const k = calm ? 0.45 : ((age / 2.4 + i / 2) % 1), a = (1 - k) * 0.6 * open; if (calm && i) break; ring(5 + 19 * out(k), 0); ink(col(a, 0.25), 1.3); }
    if (age < 0.6) { const k = out(age / 0.6); ring(4 + 34 * k, 0); ink(col(1 - k, 0.6), 2.4); }
    // the sight around the exact spot: a fine ring with three arcs turning on it
    const R = 11 * open; ring(R, 0); g.fillStyle = "rgba(4,8,16,.22)"; g.fill(); ink("rgba(0,0,0,.4)", 3); ring(R, 0); ink(col(0.8, 0.15), 1);
    for (let i = 0; i < 3; i++) { const a = T * 1.1 + i * 2.0944; ring(R, 0, a, a + 0.95); ink(col(1, 0.3), 2.3); }
    // the cone of light, tip on the spot
    const top = (H - 8) * rise, wide = 8 * rise, tip = P(0, 0, 0), mid = P(0, 0, top), s = Math.abs(N[2]);
    if (rise > 0.02) {
      const L = P(-wide, 0, top), E = P(wide, 0, top), lg = g.createLinearGradient(tip[0], tip[1], mid[0], mid[1]);
      lg.addColorStop(0, col(1, 0.45)); lg.addColorStop(0.35, col(0.62)); lg.addColorStop(1, col(0.2));
      g.beginPath(); g.moveTo(tip[0], tip[1]); g.lineTo(L[0], L[1]); g.ellipse(mid[0], mid[1], wide, wide * s, Math.atan2(E[1] - L[1], E[0] - L[0]), Math.PI, 0, true); g.closePath(); g.fillStyle = lg; g.fill();
      for (let i = 0; i < 4; i++) { const k = (T * 0.55 + i / 4) % 1; ring(wide * k, top * k); ink(col(0.75 * Math.sin(k * Math.PI), 0.55), 0.9); } // scan lines climbing it
      g.beginPath(); g.moveTo(L[0], L[1]); g.lineTo(tip[0], tip[1]); g.lineTo(E[0], E[1]); ink(col(0.5, 0.4), 0.8);
    }
    g.beginPath(); g.arc(tip[0], tip[1], 2.9, 0, 6.2832); g.fillStyle = "rgba(0,0,0,.5)"; g.fill(); g.beginPath(); g.arc(tip[0], tip[1], 2, 0, 6.2832); g.fillStyle = "#fff"; g.fill();
    // the crystal
    const z = H * rise + (calm ? 0 : Math.sin(T * 2.1) * 1.1) + 1, r = 8 * rise, o = P(0, 0, z), a = T * 1.25;
    if (r < 0.3) return;
    const glow = g.createRadialGradient(o[0], o[1], 0, o[0], o[1], 17 * rise); glow.addColorStop(0, col(0.6)); glow.addColorStop(1, col(0)); g.fillStyle = glow; g.beginPath(); g.arc(o[0], o[1], 17 * rise, 0, 6.2832); g.fill();
    const rim = [0, 1, 2, 3].map(i => P(Math.cos(a + i * 1.5708) * r, Math.sin(a + i * 1.5708) * r, z)), hi = P(0, 0, z + r * 1.35), lo = P(0, 0, z - r * 1.35), faces = [];
    for (let i = 0; i < 4; i++) for (const c of [hi, lo]) faces.push([rim[i], rim[(i + 1) % 4], c]);
    const depth = f => f[0][2] + f[1][2] + f[2][2];
    faces.sort((m, n) => depth(m) - depth(n)).forEach((f, i) => {
      const u = [f[1][0] - f[0][0], f[1][1] - f[0][1], f[1][2] - f[0][2]], v = [f[2][0] - f[0][0], f[2][1] - f[0][1], f[2][2] - f[0][2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = Math.hypot(...n) || 1, lit = Math.abs(n[0] * -0.45 + n[1] * -0.65 + n[2] * 0.6) / m;
      g.beginPath(); f.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
      const k = lit * 2 - 1, to = k > 0 ? warm : deep; // facets shift color as they turn, the way a hologram does
      g.fillStyle = "rgba(" + rgb.map((v, j) => Math.round(v + (to[j] - v) * Math.abs(k))) + "," + (i < 4 ? 0.55 : 0.72) + ")"; g.fill(); ink("rgba(255,255,255," + (i < 4 ? 0.25 : 0.9) + ")", i < 4 ? 0.6 : 0.85);
    });
  },
  /* The arc of light from your spot to the answer, standing up off the globe. A faint shadow stays on the ground below it (the "line" layer). */
  showArc(a, b, from, to, h0, h1) {
    this.hideArc();
    if (!this.sky) { this.sky = document.createElement("canvas"); this.sky.className = "sky"; map.getCanvas().after(this.sky); map.on("render", () => { if (this.arc) this.drawArc(performance.now()); }); }
    const ip = d3.geoInterpolate(a, b); this.arc = { pts: Array.from({ length: 65 }, (_, i) => ip(i / 64)), from, to, h0, h1, t0: performance.now() };
    this.run();
  },
  hideArc() { this.arc = null; if (this.sky) this.sky.width = this.sky.height = 0; },
  drawArc(now) {
    const c = this.sky, m = map.getCanvas(), w = m.clientWidth, h = m.clientHeight, px = Math.min(2, devicePixelRatio || 1), A = this.arc, g = c.getContext("2d");
    if (c.width !== Math.round(w * px) || c.height !== Math.round(h * px)) { c.width = Math.round(w * px); c.height = Math.round(h * px); c.style.width = w + "px"; c.style.height = h + "px"; }
    g.setTransform(px, 0, 0, px, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = "round";
    const flat = A.pts.map(p => map.project(p)); let len = 0; for (let i = 1; i < 65; i++) len += Math.hypot(flat[i].x - flat[i - 1].x, flat[i].y - flat[i - 1].y);
    const tall = Math.min(130, len * 0.3), calm = !dur(1), age = calm ? 99 : (now - A.t0) / 1000, seen = A.pts.map(p => this.ahead(p) && !map.transform.isLocationOccluded(new maplibregl.LngLat(p[0], p[1])));
    const P = flat.map((q, i) => { const k = i / 64, u = this.up(A.pts[i]), z = A.h0 + (A.h1 - A.h0) * k + tall * 4 * k * (1 - k); return [q.x + u[0] * z, q.y - u[1] * z]; });
    // Close in, the arc runs far past the screen. Only the pieces that cross it are drawn.
    const on = P.map((b, j) => { const a = P[j - 1]; return !!a && seen[j] && seen[j - 1] && Math.max(a[0], b[0]) > -20 && Math.min(a[0], b[0]) < w + 20 && Math.max(a[1], b[1]) > -20 && Math.min(a[1], b[1]) < h + 20; });
    if (!on.includes(true)) return;
    const col = (k, a, wh = 0) => "rgba(" + A.from.map((v, i) => { const c = v + (A.to[i] - v) * k; return Math.round(c + (255 - c) * wh); }) + "," + a + ")";
    const end = 64 * (1 - Math.pow(1 - Math.min(1, age / 0.9), 3)), n = Math.floor(end);
    const path = (style, lw) => { // short strokes, so the color can run from one end to the other
      g.lineWidth = lw;
      for (let i = 0; i < n; i += 4) { const e = Math.min(n, i + 4); let any = false; g.beginPath(); for (let j = i + 1; j <= e; j++) if (on[j]) { if (!any || !on[j - 1]) g.moveTo(P[j - 1][0], P[j - 1][1]); g.lineTo(P[j][0], P[j][1]); any = true; } if (!any) continue; g.strokeStyle = style((i + 2) / 64); g.stroke(); }
    };
    g.lineCap = "butt"; path(() => "rgba(0,0,0,.28)", 5); path(k => col(k, 0.28), 7); path(k => col(k, 0.95, 0.35), 2.2); g.lineCap = "round";
    if (calm) return;
    const head = age < 0.9 ? end : ((age - 0.9) / 1.9 % 1) * 78; // a spark runs along it, again and again
    for (let i = 0; i < 12; i++) { const j = Math.floor(head - i), k = 1 - i / 12; if (j < 1 || j > 64 || !on[j]) continue; g.beginPath(); g.moveTo(P[j - 1][0], P[j - 1][1]); g.lineTo(P[j][0], P[j][1]); g.strokeStyle = "rgba(255,255,255," + k * 0.95 + ")"; g.lineWidth = 1 + 3 * k; g.stroke(); }
  }
};
const HOT = [255, 90, 54], GREEN = [64, 214, 132], PALE = [225, 236, 255];
const G = {
  pin: null, marks: [],
  src(id, data) { const s = map.getSource(id); if (s) s.setData(data); },
  clear() { if (this.pin) { holo.drop(this.pin._h); this.pin.remove(); } this.pin = null; this.marks.forEach(m => { if (m._h) holo.drop(m._h); m.remove(); }); this.marks = []; this.src("hl", EMPTY); this.noLine(); },
  lineRaf: 0, noLine() { cancelAnimationFrame(this.lineRaf); this.src("line", EMPTY); holo.hideArc(); },
  setPin(ll) {
    if (this.pin) { this.pin.setLngLat(ll); this.pin._h.ll = ll; this.pin._h.t0 = performance.now(); return holo.run(); }
    const h = holo.make([HOT, [255, 214, 120], [214, 16, 120]]), el = mkEl("pin"); el.append(h.c); h.ll = ll;
    this.pin = new maplibregl.Marker({ opacityWhenCovered: "0", element: el, anchor: "center", draggable: true }).setLngLat(ll).addTo(map); this.pin._h = h; holo.add(h);
    const at = () => { const p = this.pin.getLngLat().wrap(); return h.ll = [p.lng, p.lat]; };
    this.pin.on("drag", () => { if (Q && Q.done) this.pin.setLngLat(h.ll); else at(); }); // a finger still down when the answer shows can't carry it off
    this.pin.on("dragend", () => { if (Q && !Q.done) Q.guess = at(); });
  },
  lockPin(ll) { // the answer is showing: the pin stays on the spot that was scored, and dragging it moves the map
    if (!this.pin) return;
    this.pin.setDraggable(false); this.pin.getElement().classList.add("set");
    this.pin.setLngLat(ll); this.pin._h.ll = ll;
  },
  mark(ll, label, kind) { // kind: "hint" (yellow dot), "holo" (the answer to a guess) or a plain green dot
    const el = mkEl("ans", "<span class='dot" + (kind ? " " + kind : "") + "'></span>" + (label ? "<span class='tip'>" + esc(label) + "</span>" : ""));
    const m = new maplibregl.Marker({ opacityWhenCovered: "0", element: el, anchor: "left", offset: [-9, 0] }).setLngLat(ll).addTo(map); this.marks.push(m);
    if (kind === "holo") { const h = m._h = holo.make([GREEN, [190, 255, 150], [0, 132, 190]]); h.ll = ll; h.t0 += dur(650); el.firstChild.append(h.c); holo.add(h); }
  },
  shapes(list) { this.src("hl", { type: "FeatureCollection", features: list.map(([f, c]) => ({ type: "Feature", geometry: f.geometry, properties: { c, w: f.geometry.type === "MultiLineString" ? 1.7 : 1 } })) }); }, // rivers need a bolder line
  line(a, b, lift = 0) { // draws itself from your pin to the answer
    if (!S.opt.line) return;
    holo.showArc(a, b, this.pin ? HOT : PALE, this.pin ? GREEN : PALE, this.pin ? holo.H : 0, lift);
    const ip = d3.geoInterpolate(a, b), pts = []; for (let i = 0; i <= 64; i++) pts.push(ip(i / 64));
    const draw = n => this.src("line", { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: pts.slice(0, n) } });
    cancelAnimationFrame(this.lineRaf);
    const T = dur(900), t0 = performance.now(); if (!T) return draw(65);
    const step = t => { const k = Math.min(1, Math.max(0, (t - t0) / T)); draw(Math.max(2, Math.round(65 * (1 - Math.pow(1 - k, 3))))); if (k < 1) this.lineRaf = requestAnimationFrame(step); };
    this.lineRaf = requestAnimationFrame(step);
  },
  pad() { // room to leave around whatever the camera frames, on top of the map's own left padding
    if (!isPhone()) return { top: 60, bottom: 60, left: 50, right: 90 };
    const at = id => $(id).getBoundingClientRect(), up = view === "play" ? homeUp : 0; // on home the whole map is lifted by this much
    if (view === "play") return { top: at("hhead").bottom + 12 - up, bottom: Math.max(60, innerHeight - at("home").top + 16 + up), left: 30, right: 30 };
    if (view === "result") return { top: 90, bottom: Math.min(innerHeight * 0.7, at("modalBox").height + 40), left: 40, right: 40 };
    const top = Math.max(at("card").bottom, at("searchWrap").bottom, 60) + 16;
    const tall = Q && Q.done && Q.guess && innerHeight > 600 ? 34 : 0; // the hologram stands above its point, and the map buttons sit at the right
    return { top: top + tall, bottom: Math.max(dock() + 20, 60), left: Q && Q.done ? 44 : 24, right: Q && Q.done || view === "explore" ? 84 : 24 };
  },
  fitLL(b, ms = 1300, maxZoom = 16, padOver = null) {
    // On the globe, fitBounds ignores maxZoom, so clamp it here and center the bounds in the open area.
    try {
      const p = Object.assign(this.pad(), padOver), cam = map.cameraForBounds(b, { padding: p });
      if (cam && isFinite(cam.zoom) && cam.zoom > maxZoom) {
        const lb = b instanceof maplibregl.LngLatBounds ? b : new maplibregl.LngLatBounds(b[0], b[1]);
        map.flyTo({ center: lb.getCenter(), zoom: maxZoom, offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2], duration: dur(ms), essential: true });
        return;
      }
      map.fitBounds(b, { padding: p, duration: dur(ms), maxZoom, essential: true });
    }
    catch (e) { map.fitBounds(b, { duration: dur(ms), maxZoom }); }
  },
  ensure(pts) {
    const bnd = map.getBounds(); if (pts.every(p => bnd.contains(p))) return;
    const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
    this.fitLL(lb, 900, Math.max(map.getZoom(), 3));
  },
  pxPerKm(ll) { const a = map.project(ll), b = map.project([ll.lng + 0.01, ll.lat]); return Math.hypot(b.x - a.x, b.y - a.y) / (1.1132 * Math.cos(ll.lat * Math.PI / 180)); }
};
function vis(id, on) { for (const l of [id, id + "-case"]) if (map.getLayer(l)) map.setLayoutProperty(l, "visibility", on ? "visible" : "none"); }
function filt(id, f) { for (const l of [id, id + "-case"]) if (map.getLayer(l)) map.setFilter(l, f); }
// names: whether place names may show now, which decides between Esri's plain tiles and our blank ones.
let landT = null, landDrawn = false;
function applyBase(names) {
  const plain = S.opt.base === "dark", blank = plain && !names;
  if (blank && !landDrawn && landT) { landDrawn = true; G.src("land", { type: "Feature", properties: {}, geometry: topojson.merge(landT, landT.objects.countries.geometries) }); }
  SAT_LAYERS.forEach(id => vis(id, !plain)); vis("dark", plain && !blank); vis("plain-sea", blank); vis("plain-land", blank);
}
function applyLayers() {
  if (!map.getLayer("states")) return;
  relief.sync();
  if (mode === "home") return homeLayers();
  if (mode === "learn") { ownNames.show(false); return lLayers(); }
  const open = mode === "study" || !Q || Q.done; // nothing left to give away: borders may show
  vis("countries", S.opt.borders === "all" || (S.opt.borders === "quiz" && open));
  const st = S.opt.states, co = mode === "study" ? null : Q && Q.done && Q.item.kind !== "country" && Q.item.kind !== "nature" ? Q.item.co : null;
  if (st === "off" || (st === "quiz" && mode !== "study" && !co)) vis("states", false);
  else { vis("states", true); filt("states", st === "quiz" && mode !== "study" ? ["==", ["get", "co"], co] : null); }
  applyNames();
  const study = mode === "study";
  vis("prog-region", study && S.opt.colorStudy); vis("prog-country", study && S.opt.colorStudy && S.set.kinds.includes("country"));
}

function applyNames() {
  const showNames = S.opt.labels === "always" || (S.opt.labels === "auto" && (mode === "study" || (Q && Q.done)));
  const own = showNames && !relief.on && ownNames.wanted();
  vis("ref", showNames && !relief.on && !own); applyBase(showNames); // in 3D the names stand upright instead (relief.names)
  ownNames.show(own);
  vis("dots", mode === "study" ? S.opt.dots : own);
}

/* ================= names for redrawn countries ================= */
// Esri's names are a picture with the old provinces and their borders still in it, which would argue with our lines. So where
// a redrawn country is in view its provinces and cities are named by us. Far out Esri shows no provinces yet, and close in its
// town and street names are worth more, so there Esri's picture stays.
const ownNames = {
  marks: [], on: false,
  wanted() {
    const z = map.getZoom(); if (z < 3.6 || z > 9.6) return false;
    if (mode !== "study" && Q && Q.done && REDRAWN.test(Q.item.co) && map.getBounds().contains(ptOf(Q.item))) return true;
    const l = stageLeft(), w = innerWidth - l, h = innerHeight, steps = [0.5, 0.35, 0.65, 0.2, 0.8];
    return steps.some(x => steps.some(y => { const p = map.unproject([l + w * x, h * y]).wrap().toArray(), f = countryAt(p); return f && REDRAWN.test(f.properties.n); }));
  },
  show(on) {
    if (!on && !this.on) return;
    this.on = on; this.marks.forEach(m => m.remove()); this.marks = [];
    if (!on) return;
    const w = innerWidth, h = innerHeight, card = $("card").hidden || !isPhone() ? 0 : $("card").getBoundingClientRect().bottom + 8, left0 = stageLeft(), top = Math.max(card, isPhone() ? G.pad().top : 60), low = h - G.pad().bottom, bnd = map.getBounds(), taken = [], answer = mode !== "study" && Q && Q.done ? Q.item : null;
    if (answer) { const q = map.project(ptOf(answer)); taken.push([q.x - 90, q.y - 45, q.x + 90, q.y + 20]); } // the answer has its own tag
    const put = (it, ll, cls, wide, up) => {
      const q = map.project(ll), y = q.y - (up ? 16 : 0), box = [q.x - wide / 2, y - 9, q.x + wide / 2, y + 9];
      if (box[0] < left0 + 6 || box[2] > w - 6 || box[1] < top || box[3] > low || taken.some(t => box[0] < t[2] + 6 && box[2] > t[0] - 6 && box[1] < t[3] + 3 && box[3] > t[1] - 3)) return;
      taken.push(box);
      this.marks.push(new maplibregl.Marker({ opacityWhenCovered: "0", element: mkEl(cls, esc(it.n)), anchor: up ? "bottom" : "center", offset: [0, up ? -7 : 0] }).setLngLat(ll).addTo(map));
    };
    const inView = ll => bnd.contains(ll);
    ITEMS.filter(i => i.kind === "region" && i !== answer && i.t !== "city" && REDRAWN.test(i.co) && inView(labelPt(i))).sort((a, b) => areaOf(b) - areaOf(a)).forEach(i => {
      const a = map.project([i.box[0], labelPt(i)[1]]), b = map.project([i.box[2], labelPt(i)[1]]), wide = i.n.length * 8.4;
      if (i === studySel || Math.abs(b.x - a.x) > wide * 0.8) put(i, labelPt(i), "lbl rg", wide);
    });
    let left = isPhone() ? 9 : 22;
    for (const i of ITEMS.filter(i => i.kind === "city" && i !== answer && inView([i.lon, i.lat])).sort((a, b) => b.pop - a.pop)) { const n = this.marks.length; put(i, [i.lon, i.lat], "lbl", i.n.length * 7.6, true); if (this.marks.length > n && --left <= 0) break; }
  }
};
map.on("moveend", () => { if (mode !== "learn" && mode !== "home" && map.getLayer("states") && countryFeatures.length) applyNames(); });

/* ================= 3D mountains ================= */
// The map is only ever tilted when there is nothing left to guess: after a guess, on the Study map and while
// meeting places in a lesson. While a question is open the globe is flat with no elevation loaded, so relief
// can't hint at the answer and every guess tap is exactly the flat-map tap it always was.
const relief = {
  on: false, marks: [],
  allowed() { return mode === "study" || (mode === "learn" ? !!L && L.step === "meet" : !!Q && Q.done); },
  sync() {
    const ok = this.allowed();
    if (!ok && (this.on || map.getTerrain() || map.getPitch())) this.flat();
    $("reliefBtn").hidden = !ok;
  },
  gestures(on) { for (const h of [map.dragRotate, map.touchPitch]) on ? h.enable() : h.disable(); on ? map.touchZoomRotate.enableRotation() : map.touchZoomRotate.disableRotation(); },
  enter() {
    if (this.on || !this.allowed()) return;
    map.stop(); // ends a flight still under way (and its moveend) before 3D counts as on
    this.on = true; this.paint(); this.gestures(true);
    // Mountains are too small to see from far out, so come in close enough for them to stand up.
    const near = map.getZoom() >= 8, stay = near && mode === "study", it = mode === "study" ? studySel : mode === "learn" ? L.screens[L.mi] && L.screens[L.mi].it : Q.item;
    map.setTerrain({ source: "dem", exaggeration: 1.6 });
    map.flyTo({ center: it && !stay ? (it.kind === "nature" ? labelPt(it) : ptOf(it)) : map.getCenter(), zoom: near ? map.getZoom() : 8.5, pitch: isPhone() ? 42 : 50, duration: dur(1600), essential: true });
    applyLayers();
  },
  // Esri's names are part of a flat picture and would bend over the slopes, so in 3D the biggest cities in view get upright labels.
  names() {
    this.marks.forEach(m => m.remove()); this.marks = [];
    if (!this.on || mode === "learn" || S.opt.labels === "off" || map.getZoom() < 5) return;
    const w = innerWidth, h = innerHeight, top = G.pad().top + 20, used = [], cur = mode === "study" ? studySel : Q && Q.item, bnd = map.getBounds();
    const near = ITEMS.filter(i => i.kind === "city" && i !== cur && bnd.contains([i.lon, i.lat])).sort((a, b) => b.pop - a.pop);
    if (cur && isPt(cur)) used.push(map.project([cur.lon, cur.lat]));
    for (const it of near) {
      if (this.marks.length >= (isPhone() ? 7 : 14)) break;
      const q = map.project([it.lon, it.lat]);
      if (q.x < stageLeft() + 50 || q.x > w - 90 || q.y < top || q.y > h - 130 || used.some(u => Math.abs(u.x - q.x) < 130 && Math.abs(u.y - q.y) < 30)) continue;
      used.push(q);
      this.marks.push(new maplibregl.Marker({ opacityWhenCovered: "0", element: mkEl("lbl", esc(it.n)), anchor: "bottom", offset: [0, -7] }).setLngLat([it.lon, it.lat]).addTo(map));
    }
  },
  leave() { // tilt back to flat, then drop the elevation
    if (!this.on) return;
    this.on = false; this.paint(); this.gestures(false); this.names(); applyLayers();
    map.easeTo({ pitch: 0, bearing: 0, duration: dur(900), essential: true });
    if (map.isMoving()) map.once("moveend", () => { if (!this.on) this.flat(); }); else this.flat();
  },
  flat() { // at once, before a question opens
    this.on = false; this.paint(); this.gestures(false); this.names();
    map.stop(); map.setTerrain(null);
    if (map.getPitch() || map.getBearing()) map.jumpTo({ pitch: 0, bearing: 0 });
  },
  paint() { const b = $("reliefBtn"); b.classList.toggle("on", this.on); b.setAttribute("aria-pressed", this.on); }
};
map.on("moveend", () => { if (relief.on && map.getZoom() < 5) relief.leave(); else if (relief.on) relief.names(); }); // zoomed out: back to the globe
// MapLibre looks taps up in a hidden picture of the terrain that it doesn't redraw when elevation arrives, which put
// taps up to 20 km off near high peaks until the map next moved. Mark it out of date at every press.
map.getContainer().addEventListener("pointerdown", () => { const t = relief.on && map.painter && map.painter.terrainFacilitator; if (t) t.dirty = true; }, true);
$("reliefBtn").addEventListener("click", () => relief.on ? relief.leave() : relief.enter());
function paintProgress() {
  for (const it of ITEMS) {
    if (it.kind === "nature" || it.kind === "site") continue;
    const src = it.kind === "city" ? "cities" : it.kind === "region" ? "regions" : "countries";
    const st = status(rec(it.id));
    try { map.setFeatureState({ source: src, id: it.id }, { st }); } catch (e) {}
  }
}

/* ================= learning engine ================= */
const rec = id => S.items[id];
const isDue = (r, now) => r && ((r.dq != null && S.q >= r.dq) || (r.dt && now >= r.dt));
const isKnown = r => !!r && r.s > 0 && r.ls >= 70; // the last answer was right
function status(r) { if (!r || !r.s) return "new"; if (r.iv >= MASTERED_DAYS) return "mastered"; if (r.ls < 40) return "struggling"; return "learning"; }
const DEPTH = { major: 2, large: 3, all: 9 };
function inScope(it) {
  if (!S.set.kinds.includes(it.kind)) return false;
  if (it.kind === "nature") return (!S.set.nat.length || S.set.nat.includes(it.g)) && (!S.set.countries.length || S.set.kinds.length === 1); // a country filter leaves nature out, unless nature is all you play
  if (S.set.countries.length && !S.set.countries.includes(it.co)) return false;
  if (it.kind === "city" && it.tier > DEPTH[S.set.depth || "all"]) return false;
  return true;
}
const recent = [], rnd = a => a[Math.floor(Math.random() * a.length)];
function weakness(it) { const r = rec(it.id); return (100 - (r.ls ?? 0)) / 20 + r.d - Math.log2(1 + r.iv); }
const isWeak = it => { const r = rec(it.id); return r && r.s && (r.ls < 70 || r.m > 0 && r.iv < 7); };
// Asking again hours after a right answer teaches almost nothing, so weak spots rest for half a day first.
const weakReady = (it, now) => isWeak(it) && (rec(it.id).ls < 70 || now - rec(it.id).lt > DAY / 2);
// Endless only ever asks places you haven't been asked yet, easiest first.
// Spaced review lives in its own Review mode, never mixed in here.
function pickEndless() {
  const pool = ITEMS.filter(inScope); if (!pool.length) return null;
  const notRecent = it => !recent.includes(it.id);
  const unseen = pool.filter(it => !rec(it.id));
  if (unseen.length) {
    const kind = rnd([...new Set(unseen.map(i => i.kind))]), ofKind = unseen.filter(i => i.kind === kind);
    const minTier = Math.min(...ofKind.map(i => i.tier));
    return rnd(ofKind.filter(i => i.tier <= minTier + (Math.random() < 0.25 ? 1 : 0)));
  }
  // Every place here has been asked once: keep going with a random one.
  const fresh = pool.filter(notRecent);
  return rnd(fresh.length ? fresh : pool);
}
// Whatever a match or the Daily asked comes back in Review too, even when that kind of place isn't picked in the menu.
// States come from lessons now that Endless leaves them out, so the ones you learned stay in Review, except where they aren't worth knowing (Japan).
const learnedState = it => it.kind === "region" && !!rec(it.id) && !(cityFirst(it.co) && !CITY_FIRST[it.co].bonus);
const inReview = it => inScope(it) || !!(rec(it.id) || {}).mt || learnedState(it) && (!S.set.countries.length || S.set.countries.includes(it.co));
const dueList = now => ITEMS.filter(it => inReview(it) && isDue(rec(it.id), now));
// Review: fresh misses first, then whatever you are closest to forgetting, then weak spots.
function pickReview() {
  const now = Date.now(), notRecent = it => !recent.includes(it.id);
  const urgency = r => r.ls < 70 ? -1 : recall(r, now);
  const due = dueList(now).filter(notRecent).map(it => ({ it, u: urgency(rec(it.id)) })).sort((a, b) => a.u - b.u);
  if (due.length) return { it: due[0].it, why: "due" };
  const weak = ITEMS.filter(it => inReview(it) && weakReady(it, now) && notRecent(it)).sort((a, b) => weakness(b) - weakness(a));
  if (weak.length) return { it: rnd(weak.slice(0, 5)), why: "weak" };
  const any = ITEMS.filter(it => inReview(it) && (isDue(rec(it.id), now) || weakReady(it, now)));
  return any.length ? { it: rnd(any), why: "due" } : null;
}
// How many places come due on each of the next n days (index 0 is today, overdue included).
function forecast(pool, n) {
  const out = Array(n).fill(0), t0 = dayStart(Date.now(), 0);
  for (const it of pool) { const r = rec(it.id); if (!r || !r.dt) continue; const d = Math.max(0, Math.round((dayStart(r.dt, 0) - t0) / DAY)); if (d < n) out[d]++; }
  return out;
}
function learn(it, score, grade = gradeFor(it, score)) {
  const now = Date.now(), r = S.items[it.id] || (S.items[it.id] = { s: 0, c: 0, m: 0 });
  schedule(r, it.id, grade, now);
  S.q++; r.s++; r.ls = score; r.lt = now; delete r.dq;
  if (mode === "match" || mode === "daily" || mode === "train") r.mt = 1;
  if (score >= 70) r.c++;
  else { if (score < 40) r.m++; r.dq = S.q + (score < 40 ? 3 : 4); }
  const day = S.days[localDate(now)] || (S.days[localDate(now)] = { n: 0, sum: 0, ok: 0 });
  day.n++; day.sum += score; if (score >= 70) day.ok++;
  recent.push(it.id); if (recent.length > 6) recent.shift();
  save();
}

/* ================= daily 5 ================= */
function seeded(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
// Five cities a day, one from each list in daily-data.js, so every round is harder than the one before. Each list is shuffled
// once and then worked through day by day, so everyone gets the same five and a city only returns once its list has run out.
let dailyPlan = null;
function dailyItems(date) {
  const had = S.daily[date]; // a day already started keeps its cities, even when the lists change under it
  if (had && had.ids && had.ids.every(id => BYID.has(id))) return had.ids.map(id => BYID.get(id));
  if (dailyPlan && dailyPlan.date === date) return dailyPlan.items;
  const D = window.WF_DAILY, days = Math.max(0, Math.round((Date.parse(date) - Date.parse(D.start)) / DAY));
  const lists = D.rounds.map((round, i) => {
    const r = seeded("wayfinder-five-" + i), l = Object.entries(round).flatMap(([co, names]) => names.split(", ").map(n => ({ co, id: "c-" + slug(co) + "-" + slug(n) })));
    for (let k = l.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [l[k], l[j]] = [l[j], l[k]]; }
    return l;
  });
  let picks;
  for (let d = 0; d <= days; d++) { // five countries, and no more than two from one continent
    const cos = new Set(), conts = {}, contOf = c => (COUNTRY.get(c.co) || {}).cont;
    picks = lists.map(l => {
      const at = Math.max(0, l.findIndex(c => !cos.has(c.co) && (conts[contOf(c)] || 0) < 2)), [c] = l.splice(at, 1);
      l.push(c); cos.add(c.co); conts[contOf(c)] = (conts[contOf(c)] || 0) + 1;
      return c;
    });
  }
  // If the small towns didn't load, the next city on the list that did stands in.
  const items = picks.map((c, i) => BYID.get(c.id) || BYID.get(lists[i].find(x => BYID.has(x.id) && !picks.some(p => p.co === x.co)).id));
  dailyPlan = { date, items };
  return items;
}
const today = () => localDate();
const dayAvg = d => d.pn ? Math.round(d.pts / d.pn) : "–"; // points shown on guesses; lessons have none
let dailyDay = today(); // the day being played: a game that runs past midnight stays on its own day
function dailyState() { return S.daily[dailyDay] || (S.daily[dailyDay] = { ids: dailyItems(dailyDay).map(it => it.id), sc: [], km: [] }); }
const dailyDone = (d = today()) => S.daily[d] && S.daily[d].sc.length >= 5;
function dailyStreak() { let n = 0, t = Date.now(); if (!dailyDone(localDate(t))) t -= DAY; while (dailyDone(localDate(t))) { n++; t -= DAY; } return n; }
function playStreak() { let n = 0, t = Date.now(); if (!S.days[localDate(t)]) t -= DAY; while (S.days[localDate(t)]) { n++; t -= DAY; } return n; }

/* ================= match ================= */
// Five rounds from famous to obscure. Later rounds count double and triple, as in MapTap.
const WEIGHT = [1, 1, 2, 3, 3], WORTH = ["", "", ", counts double", ", counts triple", ", counts triple"];
const matchTotal = sc => sc.reduce((a, x, i) => a + Math.round(x * WEIGHT[i]), 0);
// The points shown after every guess, in every mode, the way MapTap scores: 100 within 22 km, then a slow fall
// with distance. `hit` comes from scoreFor, whose own stricter score is never shown: it decides what goes to Review.
function matchScore(it, g, hit = scoreFor(it, g)) {
  if (hit.inside) return 100;
  const km = hit.dist, base = km <= 22 ? 100 : km > 16250 ? 0 : 100 * Math.exp(-3.5 * km / 16250), at = countryAt(g);
  let lift = 0;
  if (at && it.kind !== "nature") { // on land in the right country or continent
    // A city on a coast or border river can sit just outside its own simplified outline (El Paso in Mexico), so its own country counts, not what is drawn there.
    const home = it.kind === "city" && COUNTRY.has(it.co) ? null : isPt(it) ? countryAt([it.lon, it.lat]) : null, a = at.properties.n, h = home ? home.properties.n : it.kind === "country" ? it.n : it.co, ca = (COUNTRY.get(a) || {}).cont, ch = (COUNTRY.get(h) || {}).cont;
    lift = a === h ? 25 + 0.75 * base : ca && ca === ch ? 10 + 0.9 * base : 0;
  }
  return Math.round(Math.max(base, Math.min(80, lift)));
}
// What each round may ask: [city sizes, landmark levels]. Sizes run from 1 (world cities) to 5 (towns).
const ROUNDS = [[[1, 2], [1]], [[2, 3], [1, 2]], [[3, 4], [2]], [[4, 5], [2, 3]], [[5], [3]]];
const CONT_ODDS = [{ Europe: 45, Asia: 23, "North America": 14, Africa: 7, "South America": 6, Oceania: 5 }, { Asia: 30, Europe: 23, "North America": 18, Africa: 12, "South America": 10, Oceania: 7 }];
function weighted(list, w) { let t = list.reduce((a, x) => a + w(x), 0) * Math.random(); for (const x of list) if ((t -= w(x)) <= 0) return x; return list[list.length - 1]; }
function newMatch() {
  const seen = new Set(S.match.hist.slice(-60).flatMap(h => h.ids)), used = new Set(), ids = [];
  const group = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); } return [...m.entries()]; };
  ROUNDS.forEach(([sizes, levels], i) => {
    const roll = Math.random(), kind = i > 1 && roll < 0.05 ? "nature" : roll < 0.2 ? "site" : "city";
    const ok = it => !seen.has(it.id) && !used.has(it.co) && (kind === "nature" ? it.kind === kind && it.dot : it.kind === kind && (kind === "site" ? levels : sizes).includes(it.tier));
    let pool = ITEMS.filter(ok); if (!pool.length) pool = ITEMS.filter(it => it.kind === "city" && sizes.includes(it.tier) && !used.has(it.co));
    if (kind !== "nature" || pool[0].kind !== "nature") { // a continent, then a country, then a place, so big countries don't crowd out the rest
      const odds = CONT_ODDS[i ? 1 : 0], conts = group(pool, it => (COUNTRY.get(it.co) || {}).cont || "");
      pool = weighted(conts, ([c]) => odds[c] || 1)[1];
      pool = weighted(group(pool, it => it.co), ([, l]) => Math.sqrt(l.length))[1];
    }
    const it = rnd(pool); used.add(it.co); ids.push(it.id);
  });
  S.match.cur = { ids, sc: [], km: [] }; save();
}
const matchDone = () => !!S.match.cur && S.match.cur.sc.length >= 5;
function matchSummary() {
  const m = S.match.cur; if (!matchDone()) return;
  const total = matchTotal(m.sc), h = S.match.hist, past = h.slice(0, -1), best = Math.max(0, ...past.map(x => x.t)), last = h.slice(-10), avg = Math.round(last.reduce((a, x) => a + x.t, 0) / last.length);
  const back = m.ids.filter(id => { const r = rec(id); return r && r.ls < 70; }).length;
  const share = shareWords("Match", today(), m.sc, m.km, total, 1000);
  modal("<div class='hero'><b>" + total.toLocaleString() + "</b><span>out of 1,000</span></div><div class='rounds'>" + m.sc.map((x, i) => "<i style='background:" + scoreCol(x) + ";animation-delay:" + i * 90 + "ms'></i>").join("") + "</div><p>" + (past.length && total > best ? "Your best match yet. " : "") + (past.length ? "You average <strong>" + avg + "</strong> over your last " + plural(last.length, "match").replace("matchs", "matches") + ". " : "") + (back ? plural(back, "place") + " added to Review." : "Nothing to review from this one.") + "</p>" +
    "<table class='dsum'>" + m.ids.map((id, i) => { const it = BYID.get(id) || { n: "", co: "" }; return "<tr><td>" + esc(bareName(it)) + "<small>" + (it.co ? dotted(it.kind === "nature" ? it.t : placeOf(it)) : "") + (m.km[i] == null ? "no guess" : m.km[i] < 1 ? "right on it" : fmtKm(m.km[i]) + " off") + "</small></td><td><span class='muted'>" + (WEIGHT[i] > 1 ? m.sc[i] + " × " + WEIGHT[i] + "</span> " : "</span>") + "<span style='color:" + scoreCol(m.sc[i]) + "'>" + m.sc[i] * WEIGHT[i] + "</span></td></tr>"; }).join("") + "</table>" +
    "<div class='btnrow'><button class='ghost' id='shareBtn'>Share</button><button class='go' id='againBtn'>Play again</button></div>");
  $("shareBtn").onclick = () => shareText(share);
  $("againBtn").onclick = () => { closeModal(); setMode("match"); };
}
// What Share sends: each round's points with a face for how it went, then the total. No city is named, so it spoils nothing.
// The full address comes last: chat apps then show it as a card (the og: tags and og.jpg in index.html).
const FACES = [[100, "🎯"], [97, "🔥"], [94, "🚀"], [91, "🏆"], [88, "🌟"], [84, "😎"], [80, "💪"], [75, "👏"], [70, "🙂"], [60, "🤔"], [50, "😬"], [40, "😅"], [30, "🥶"], [20, "🫣"], [10, "😵"], [1, "💀"], [0, "🪨"]];
const shareWords = (game, day, sc, km, total, max) => "Wayfinder " + game + " · " + new Date(day + "T12:00").toLocaleDateString("en-US", { month: "long", day: "numeric" }) + "\n" +
  sc.map((x, i) => x + (km && km[i] === null ? "🙈" : FACES.find(f => x >= f[0])[1])).join(" ") + "\nFinal score: " + total + "/" + max + "\nhttps://jbaur0219.github.io/wayfinder/";
// A phone opens its share menu. A computer copies, ready to paste. The button itself says so, where you are looking.
async function shareText(text) {
  const b = $("shareBtn");
  try {
    if (navigator.share && !matchMedia("(pointer:fine)").matches) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); b.textContent = "Copied"; setTimeout(() => b.textContent = "Share", 1800); }
  } catch (e) { if (e.name !== "AbortError") { b.textContent = "Try again"; setTimeout(() => b.textContent = "Share", 1800); } }
}

/* ================= game ================= */
let view = "play", tabNow = "play"; // the screen that is up, and the tab it belongs to (see tabs)
let mode = "endless", reviewWhy = "due", Q = null, session = { n: 0, sum: 0, streak: 0 }, autoT = 0, DATA_OK = false, dirtyScope = false;
const MODE_NAME = { home: "Home", endless: "Endless", match: "Match", review: "Review", daily: "Daily 5", study: "Explore", learn: "Learn", train: "Training" };
mode = "home";
const KIND_WORD = { city: "City", region: "State / province", country: "Country", site: "Landmark", nature: "Nature" };
// The camera must never hint at the answer while a question is open: each new
// question returns to the same fixed whole-globe view. It never depends on the
// answer, or on the last answer (which is often in the same country).
const HOME = [15, 20];
// As big as the globe can be while the whole of it stays clear of the question and the dock.
const zoomFor = d => { // the zoom that makes the globe d pixels wide, seen from around 15 degrees north
  const e = d / 2, cam = map.transform.cameraToCenterDistance, r = (e * e + e * Math.hypot(e, cam)) / cam;
  return Math.max(0.5, Math.min(3, Math.log2(2 * Math.PI * r * Math.cos(15 * Math.PI / 180) / 512)));
};
const WORLD_ZOOM = () => zoomFor(isPhone() ? Math.min(innerWidth * 0.9, innerHeight - 255) : Math.min((innerWidth - stageLeft()) * 0.86, innerHeight * 0.84));
function neutralView(ms) {
  const z = WORLD_ZOOM(), c = map.getCenter();
  if (Math.abs(map.getZoom() - z) < 0.05 && Math.abs(c.lat - HOME[1]) < 0.5 && Math.abs(((c.lng - HOME[0] + 540) % 360) - 180) < 0.5) return;
  map.flyTo({ center: HOME, zoom: z, bearing: 0, pitch: 0, duration: dur(ms), essential: true });
}
// After a guess, bring the answer (and your pin) into a useful close view. If you
// were already zoomed in with both on screen, leave the camera alone.
function revealView(pts, it) {
  const bnd = map.getBounds();
  if (map.getZoom() >= 3 && pts.every(p => bnd.contains(p))) return;
  const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
  G.fitLL(lb, 1200, isPt(it) ? 8 : it.dot ? 7 : 6);
}
function answerPts(it) {
  if (isPt(it)) return [[it.lon, it.lat]];
  const [[w, s], [e, n]] = boundsLL(it.box); return [[w, s], [e, n]];
}
// The answer in a line or two, then the tips that help you remember it. On phones only the first tip shows, with a
// "More" button for the rest, so the map stays visible. The open/closed choice sticks across screens.
let msgOpen = false;
function setMsg(html) {
  const m = $("msg"), t = $("tips");
  m.innerHTML = html; t.innerHTML = "";
  m.querySelectorAll(":scope > .tipq, :scope > .spot, :scope > .nmq, :scope > .facts").forEach(el => t.append(el));
  $("tall").scrollTop = 0;
  fitMsg();
}
function fitMsg() {
  const bar = $("bar"), more = t => t.children.length > 1 || (t.children.length === 1 && t.firstChild.className === "facts" && !!$("msg").querySelector(".hook"));
  bar.classList.toggle("clip", isPhone() && more($("tips"))); bar.classList.toggle("fold", !msgOpen);
  $("moreBtn").textContent = msgOpen ? "Less" : "More"; $("moreBtn").setAttribute("aria-expanded", msgOpen);
}
$("moreBtn").addEventListener("click", () => { msgOpen = !msgOpen; fitMsg(); });
let countRaf = 0;
function countUp(el, to) {
  cancelAnimationFrame(countRaf);
  const ring = v => $("score").style.setProperty("--v", v);
  if (reduceMotion() || !to) { el.textContent = to; ring(to); return; }
  ring(0); void $("score").offsetWidth; ring(to);
  const t0 = performance.now(), T = 700;
  const step = t => { const k = Math.min(1, Math.max(0, (t - t0) / T)); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) countRaf = requestAnimationFrame(step); };
  el.textContent = 0; countRaf = requestAnimationFrame(step);
}
// ask: a question is open, so only buttons float over the globe. prompt: a lesson is asking, and says how to answer.
function setBar({ msg, go, goOn = true, hint = false, skip = false, score = null, ask = false, prompt = false }) {
  keep(); // every screen of a game or lesson goes through here
  const b = $("bar"), was = b.className; b.classList.toggle("ask", ask && !prompt); b.classList.toggle("prompt", prompt); b.classList.remove("said", "empty");
  if (!ask && !prompt && was !== b.className) { b.style.animation = "none"; void b.offsetWidth; b.style.animation = ""; }
  $("score").hidden = score == null;
  if (score != null) { $("score").style.setProperty("--c", scoreCol(score)); countUp($("scoreN"), score); }
  setMsg(msg);
  $("goBtn").textContent = go; $("goBtn").disabled = !goOn; $("goBtn").hidden = !go;
  $("hintBtn").hidden = !hint; $("hintBtn").disabled = !!(Q && Q.hint);
  $("skipBtn").hidden = !skip; $("passBtn").hidden = $("closeSel").hidden = true;
  stray(false); measure();
}
// How much of the screen the panels take, for the map buttons, toasts and credits that float beside them.
const dock = () => { const b = $("bar"), e = b.offsetHeight ? b : view === "play" ? $("home") : view === "game" ? null : $("tabs"); return e ? innerHeight - e.offsetTop : 40; };
function measure() {
  if (!isPhone()) return;
  const st = document.documentElement.style, c = $("card"), w = $("searchWrap");
  st.setProperty("--dock", dock() + "px"); st.setProperty("--head", (c.offsetHeight ? c.offsetTop + c.offsetHeight : w.offsetTop + 50) + "px");
}
// Recenter only shows once you have moved the map yourself.
function stray(on) { $("recenterBtn").hidden = !on; }
map.on("movestart", e => { if (e.originalEvent && mode !== "home") stray(true); });
// The question: what kind of round, the name, then what it is and where.
function setCard(name, sub, tag, cls, extra) {
  const c = $("card"), changed = $("qname").textContent !== name;
  $("qtag").textContent = tag; $("qtag").className = "tag " + cls; $("qtag").hidden = !tag;
  $("qkind").textContent = extra || ""; $("qkind").hidden = !extra;
  $("qname").textContent = name; $("qname").className = name.length > 20 || name.split(/[ -]/).some(w => w.length > 12) ? "long" : "";
  $("qsub").textContent = sub;
  if (changed) { c.classList.remove("in"); void c.offsetWidth; c.classList.add("in"); }
  measure();
}
// Places on the country map that aren't countries, and what they are. Palestine, Kosovo and Taiwan count as countries here.
const TERRITORY = new Map(Object.entries({
  "British territory": ["Anguilla", "Bermuda", "British Virgin Islands", "Cayman Islands", "Montserrat", "Turks and Caicos Islands", "Falkland Islands", "South Georgia and the South Sandwich Islands", "British Indian Ocean Territory", "Saint Helena", "Pitcairn Islands"],
  "British Crown dependency": ["Guernsey", "Jersey", "Isle of Man"],
  "US territory": ["Puerto Rico", "U.S. Virgin Islands", "Guam", "American Samoa", "Northern Mariana Islands"],
  "French territory": ["French Polynesia", "New Caledonia", "Wallis and Futuna", "Saint Martin", "Saint Barthélemy", "Saint Pierre and Miquelon", "French Southern and Antarctic Lands"],
  "Dutch autonomous territory": ["Aruba", "Curaçao", "Sint Maarten"],
  "Danish autonomous territory": ["Greenland", "Faroe Islands"],
  "Finnish autonomous region": ["Åland"],
  "Australian territory": ["Norfolk Island", "Christmas and Cocos Islands", "Ashmore and Cartier Islands", "Heard Island and McDonald Islands"],
  "Self-governing state": ["Cook Islands", "Niue"], // in free association with New Zealand
  "Chinese special region": ["Hong Kong", "Macau"],
  "Disputed territory": ["Western Sahara"]
}).flatMap(([k, l]) => l.map(n => [n, k])));
// Specks far from the continent they are filed under.
const OCEAN = { "British Indian Ocean Territory": "the Indian Ocean", "French Southern and Antarctic Lands": "the Indian Ocean", "Heard Island and McDonald Islands": "the Indian Ocean", "Christmas and Cocos Islands": "the Indian Ocean", "Ashmore and Cartier Islands": "the Indian Ocean", "Saint Helena": "the South Atlantic", "South Georgia and the South Sandwich Islands": "the South Atlantic" };
const countryKind = n => TERRITORY.get(n) || "Country", countryLine = n => countryKind(n) + " in " + (OCEAN[n] || COUNTRY.get(n).cont);
const kindWord = it => it.kind === "city" ? (it.cap === 1 ? "Capital city" : it.tier === 5 && it.pop < 50000 ? "Town" : "City") : it.kind === "region" ? cap1(it.t.split("|")[0]) : it.kind === "nature" || it.kind === "site" ? it.t : countryKind(it.n);
// The countries where the real MapTap names the state or province with the place, as in "Pune, Maharashtra, India". Its
// games of September to December 2026 name one in exactly these; in Germany, France, Japan and the rest, only the country.
const NAMES_STATE = new Set(["United States", "Canada", "Mexico", "Brazil", "Argentina", "India", "China", "Australia", "Russia", "Indonesia", "United Kingdom"]);
// Cities that are a province of their own, so naming it would only repeat them, as in "Beijing, Beijing".
const OWN_STATE = new Set(["United-States-Washington-D-C", "Mexico-Mexico-City", "Argentina-Buenos-Aires", "India-Chandigarh", "India-Puducherry", "China-Beijing", "China-Shanghai", "China-Tianjin", "China-Chongqing", "Russia-Moscow", "Russia-St-Petersburg", "Indonesia-Jakarta"].map(x => "c-" + x));
// The United Kingdom has no outlines here, and MapTap goes by its four nations. Everything not listed is in England.
const UK_NATION = new Map(Object.entries({
  Scotland: ["Edinburgh", "Glasgow", "Aberdeen", "Inverness", "Dundee", "Lerwick", "Kirkwall", "Elgin", "Peterhead", "Dumfries", "Edinburgh Castle", "Loch Ness", "Culloden", "Skara Brae", "Callanish Stones"],
  Wales: ["Cardiff", "Swansea", "Newport", "Bangor", "Saint Davids"],
  "Northern Ireland": ["Belfast", "Derry", "Newry", "Giant's Causeway"]
}).flatMap(([k, l]) => l.map(n => [n, k])));
// Landmarks take the state they stand in. These are just offshore of our simplified outlines, or across a river from the right one.
const SITE_STATE = { "Alcatraz": "California", "Banda Islands": "Maluku", "Botany Bay": "New South Wales", "Churchill": "Manitoba", "Dry Tortugas": "Florida", "Exxon Valdez Spill": "Alaska", "Fernando de Noronha": "Pernambuco", "Gateway Arch": "Missouri", "Iguazu Falls": "Paraná", "Jamestown": "Virginia", "Kitty Hawk": "North Carolina", "Krakatoa": "Lampung", "Plains of Abraham": "Quebec", "Point Reyes": "California", "Solovetsky Islands": "Arkhangelsk", "Statue of Liberty": "New York" };
const STATE_NAME = { Federal: "Federal District", Jewish: "Jewish Autonomous Oblast" };
const RU_NOT_OBLAST = /Krai|Republic|Okrug|Oblast|Moscow|Petersburg|Bashkortostan|Karelia|Kabardino/;
// The state shown with a question's place, or "" where MapTap doesn't name one.
function stateLabel(it) {
  if (!isPt(it) || !NAMES_STATE.has(it.co) || OWN_STATE.has(it.id)) return "";
  if (it.co === "United Kingdom") return UK_NATION.get(it.n) || "England";
  if (it.st === undefined) { const f = it.kind === "city" ? stateOf(it) : regionByName(it.co, SITE_STATE[it.n] || "") || regionAt([it.lon, it.lat], it.co); it.st = f ? f.n || f.properties.n : ""; }
  const n = STATE_NAME[it.st] || it.st.replace(" (city)", "");
  return n && it.co === "Russia" && n === it.st && !RU_NOT_OBLAST.test(n) ? n + " Oblast" : n;
}
// Where a place is, as it reads under its name everywhere: "Karnataka, India". A question follows MapTap's list. Screens
// that don't ask anything (Meet, Explore, search, results) name the state in every country, since that is what there is to learn.
function placeOf(it, asking) {
  let st = stateLabel(it);
  if (!st && !asking && it.kind === "city" && it.a1 && !OWN_STATE.has(it.id) && it.a1 !== bareName(it)) st = it.a1.replace(" (city)", "");
  return (st ? st + ", " : "") + it.co;
}
// The state under the name makes the one in the name, "Portland (Maine)", say it twice.
const shownName = (it, asking) => (placeOf(it, asking) === it.co ? it.n : bareName(it)).replace(/\s+/g, " ");
function showCard(it, tagText, tagCls) {
  // A city shows where it is and nothing else. Where city and country are the same word (Singapore), Daily, which only asks
  // cities, shows the continent; the other modes ask countries too, so there it says it's the city.
  const same = it.kind === "city" && it.co.startsWith(bareName(it));
  const sub = it.kind === "country" ? countryLine(it.n) : it.kind === "nature" ? kindWord(it) + ", anywhere in the world" :
    same ? (mode === "daily" ? COUNTRY.get(it.co).cont : kindWord(it) + " in " + it.co) : (it.kind === "city" ? "" : kindWord(it) + " in ") + placeOf(it, true);
  setCard(shownName(it, true), sub, tagText, tagCls);
  paintRounds();
}
// The five rounds of a match or the Daily under the question. A round fills in as soon as it is scored.
function paintRounds() {
  if (mode === "train") return trainSteps();
  if (mode !== "daily" && mode !== "match") { $("dailyDots").hidden = true; return; }
  const { sc } = mode === "match" ? S.match.cur : dailyState();
  paintSteps([0, 1, 2, 3, 4].map(i => i < sc.length ? [1, scoreCol(sc[i])] : [0]));
}
// The rounds of a match or the steps of a lesson: [how full, color]. Bars that stay keep their element, so they fill smoothly.
function paintSteps(l) {
  const dd = $("dailyDots"); dd.hidden = false;
  if (dd.children.length !== l.length) dd.innerHTML = l.map(() => "<i></i>").join("");
  l.forEach(([p, c], i) => { const st = dd.children[i].style; st.setProperty("--p", p); st.setProperty("--c", c || "#fff"); });
}
const pct = p => Math.round(100 * p) + "%";
const scoreCol = s => s >= 70 ? "var(--good)" : s >= 40 ? "var(--mid)" : "var(--bad)";
function nextQuestion() {
  clearTimeout(autoT);
  G.clear(); spotHide();
  if (mode === "train") return trainNext();
  let it;
  if (mode === "daily") {
    const ds = dailyState(); if (ds.sc.length >= 5) return showSummary("daily");
    it = dailyItems(dailyDay)[ds.sc.length];
  } else if (mode === "match") {
    const m = S.match.cur; if (matchDone()) return showSummary("match");
    it = BYID.get(m.ids[m.sc.length]);
  } else if (mode === "review") { const p = pickReview(); it = p && p.it; if (p) reviewWhy = p.why; }
  else it = pickEndless();
  if (!it) {
    Q = null; applyLayers(); $("dailyDots").hidden = true;
    setCard(mode === "review" ? "All caught up" : "Nothing to ask", "", "", "");
    setBar(mode === "review"
      ? { msg: "Nothing is due for review here." + nextUp(), go: "Play Endless" }
      : { msg: "None of the places here match what you've picked. Add more kinds of places.", go: "Choose kinds" });
    hud(); return;
  }
  const r = rec(it.id), i = mode === "match" ? S.match.cur.sc.length : mode === "daily" ? dailyState().sc.length : 0;
  ask(it, mode === "match" ? ["Round " + (i + 1) + " of 5" + WORTH[i], "daily"]
    : mode === "daily" ? ["Round " + (i + 1) + " of 5", "daily"]
    : mode === "review" ? (r.ls < 70 ? ["Missed last time", "miss"] : [reviewWhy === "weak" ? "Weak spot" : "Review", "rev"])
    : ["", "new"]);
}
function ask(it, tag) {
  Q = { item: it, guess: null, done: false, hint: false, t0: Date.now(), tag };
  showCard(it, ...tag);
  setBar({ msg: "", go: isPhone() ? "Tap the map" : "Click the map", goOn: false, hint: mode !== "match" && mode !== "train", skip: true, ask: true });
  applyLayers();
  neutralView(1100);
  hud();
}
function nextUp() {
  const f = forecast(ITEMS.filter(inReview), 60), d = f.findIndex((n, i) => i && n);
  return d > 0 ? " Next up: " + plural(f[d], "place") + " " + inDays(d) + "." : " Places you play come back just before you'd forget them.";
}
function placePin(ll) {
  if (!Q || Q.done) return;
  Q.guess = [ll.lng, ll.lat];
  G.setPin([ll.lng, ll.lat]);
  $("goBtn").disabled = false; $("goBtn").textContent = "Guess";
  keep();
}
function scoreFor(it, g) {
  if (it.kind === "nature") { const dist = natDist(it, g), over = dist - natTol(it), K = Math.max(220, Math.min(500, Math.sqrt(it.area) * 0.4)); return { dist, inside: over <= 0, score: over <= 0 ? 100 : Math.round(90 * Math.exp(-over / K)) }; }
  if (isPt(it)) { const dist = d3.geoDistance(g, [it.lon, it.lat]) * R_EARTH, K = (COUNTRY.get(it.co) || { K: 200 }).K; return { dist, score: Math.round(100 * Math.exp(-Math.max(0, dist - 15) / K)) }; }
  if (it.kind === "region") { const K = (COUNTRY.get(it.co) || { K: 200 }).K, inside = d3.geoContains(it.f, g), dist = inside ? 0 : distToShape(it.f, g); return { dist, inside, score: inside ? 100 : Math.round(60 * Math.exp(-dist / (0.5 * K))) }; }
  const inside = d3.geoContains(it.f, g), dist = inside ? 0 : distToShape(it.f, g);
  if (inside || (it.small && dist < 40)) return { dist, inside: true, score: 100 };
  return { dist, inside: false, score: Math.round(70 * Math.exp(-dist / (it.small ? 250 : 350))) };
}
function guess(giveUp) {
  if (!Q || Q.done) return;
  const it = Q.item, g = Q.guess;
  let res = giveUp || !g ? { score: 0, dist: null } : scoreFor(it, g);
  res.pts = res.dist == null ? 0 : matchScore(it, g, res);
  if (Q.hint) { res.score = Math.min(60, res.score); res.pts = Math.min(60, res.pts); }
  Q.done = true; Q.score = res.score; Q.res = res;
  if (mode === "train") res.score = Q.score = trainScore(it, g, res);
  learn(it, res.score, gradeFor(it, res.score, Date.now() - Q.t0));
  const day = S.days[today()]; day.pn = (day.pn || 0) + 1; day.pts = (day.pts || 0) + res.pts; save();
  session.n++; session.sum += res.pts; session.streak = res.score >= 70 ? session.streak + 1 : 0;
  if (session.streak > S.best) S.best = session.streak;
  if (mode === "train") trainRecord(it, res); else S.items[it.id].pt = res.pts;
  if (mode === "daily") { const ds = dailyState(); ds.sc.push(res.pts); (ds.km = ds.km || []).push(res.dist == null ? null : Math.round(res.dist)); save(); }
  if (mode === "match") {
    const m = S.match.cur;
    res.round = m.sc.length; m.sc.push(res.pts); m.km.push(res.dist == null ? null : Math.round(res.dist));
    if (matchDone()) { S.match.hist.push({ d: today(), t: matchTotal(m.sc), ids: m.ids, sc: m.sc }); S.match.hist = S.match.hist.slice(-300); }
    save();
  }
  reveal(it, g, res);
}
function reveal(it, g, res, again) { // again: the same answer put back on screen, nothing new to record
  if (mode === "daily" || mode === "match") paintRounds();
  if (g) G.lockPin(g);
  const pts = g ? [g] : [];
  let title, line = ""; // how close it was, then what you picked or where it is. The name itself stays at the top.
  if (isPt(it)) {
    const at = [it.lon, it.lat]; pts.push(at);
    if (g) G.line(g, at, holo.H);
    G.mark(at, it.n, "holo");
    title = res.dist == null ? "Here it is" : res.dist < 15 ? "Right on it" : fmtKm(res.dist) + " away";
    if (it.a1 && it.a1 !== it.n && bareName(it) === it.n && (!stateLabel(it) || it.co === "United Kingdom") && !(cityFirst(it.co) && !CITY_FIRST[it.co].bonus)) line = "In " + esc(it.a1) + ".";
  } else if (it.kind === "nature") {
    const tapped = g && !res.inside ? natAt(g, ITEMS.filter(x => x.kind === "nature" && x.g === it.g && x !== it)) : null;
    G.shapes(tapped ? [[tapped.f, "#ff6b57"], [it.f, "#43d39a"]] : [[it.f, "#43d39a"]]);
    G.mark(labelPt(it), it.n, "holo");
    pts.push(...answerPts(it));
    title = res.inside ? "Right on it" : res.dist == null ? "Here it is" : fmtKm(res.dist) + " away";
    if (tapped) line = "You picked " + esc(tapped.n) + ".";
  } else {
    const tapped = g ? (it.kind === "region" ? regionAt(g) : countryAt(g)) : null;
    if (!again && tapped && tapped !== it.f && it.kind === "region" && tapped.properties.co === it.co) noteConfusion(it, tapped.item);
    G.shapes(tapped && tapped !== it.f ? [[tapped, "#ff6b57"], [it.f, "#43d39a"]] : [[it.f, "#43d39a"]]);
    const [[w, s], [e, n]] = boundsLL(it.box); pts.push([w, s], [e, n]);
    title = res.inside ? "Right on it" : res.dist == null ? "Here it is" : fmtKm(res.dist) + " away";
    if (!res.inside && tapped) line = "You picked " + esc(tapped.properties.n) + (it.kind === "region" && tapped.properties.co !== it.co ? " in " + esc(tapped.properties.co) : "") + ".";
  }
  const r = rec(it.id);
  const inRev = mode === "review", tr = mode === "train" && trainRun();
  const next = tr ? (res.ok ? "" : (isPt(it) && res.pts >= 85 ? "Close enough at this level is " + GOAL[tr.lv] + " km" + (res.dist <= GOAL[tr.lv] ? " and the right country" : "") + ". " : "") + (tr.kind === "check" ? "" : res.st === "last" ? "It comes back in your next session." : isPt(it) ? "You'll learn it in a minute." : "It comes back soon.")) : res.score >= 70 ? "Next review " + inDays(r.iv) + "." : res.pts >= 70 ? "Still a miss, so it " + (inRev ? "comes back soon." : "goes to Review.") : inRev ? "Comes back in a few questions." : "Added to Review.";
  const capped = Q.hint ? "Hint used, 60 at most." : "";
  const mt = mode === "match", last = mode === "daily" ? dailyState().sc.length >= 5 : mt && matchDone();
  const w = mt ? WEIGHT[res.round] : 1;
  if (res.score < 70) pts.push(...spotShow(it));
  const worth = w > 1 && res.pts ? res.pts + " × " + w + " = " + res.pts * w + " points." : "";
  setBar({ msg: "<b class='rt'>" + title + "</b><span class='sm'>" + [worth, line, mode === "daily" ? "" : next, capped].filter(Boolean).join(" ") + "</span>" + (res.score < 70 || it.kind === "nature" || it.kind === "site" ? quizTip(it) : "") + nameHtml(it), go: last ? "See results" : "Next", score: res.pts });
  applyLayers();
  revealView(pts, it);
  hud();
  $("goBtn").focus({ preventScroll: true, focusVisible: false });
  if (S.opt.auto && res.score >= 70 && mode !== "daily" && mode !== "match" && mode !== "train") autoT = setTimeout(() => { if (Q && Q.done) nextQuestion(); }, 1800);
}
function useHint() {
  if (!Q || Q.done || Q.hint || mode === "match" || mode === "train") return;
  Q.hint = true; $("hintBtn").disabled = true; keep();
  const it = Q.item, c = COUNTRY.get(it.co);
  let txt;
  if (it.kind === "nature" || it.kind === "site") txt = esc(it.hook);
  else if (it.kind === "city") {
    const st = it.a1 && regionByName(it.co, it.a1), f = st ? st.f : it.a1 ? null : regionAt([it.lon, it.lat], it.co); // the city's own state, even when its dot sits just over a simplified border
    if (f) { G.shapes([[f, "#ffc23d"]]); txt = stateLabel(it) ? "This is <strong>" + esc(stateLabel(it)) + "</strong>." : "It's somewhere in <strong>" + esc(f.properties.n) + "</strong>."; G.fitLL(boundsLL(f.box), 900, 9); }
    else txt = "It's in the <strong>" + compass([it.lon, it.lat], c) + "</strong> of " + esc(it.co) + ".";
  } else if (it.kind === "region") {
    const big = ITEMS.filter(x => x.kind === "city" && x.co === it.co && x.a1 === it.n && norm(x.n) !== norm(it.n)).sort((a, b) => b.pop - a.pop)[0];
    if (big) { G.mark([big.lon, big.lat], bareName(big), "hint"); txt = "Its largest city is <strong>" + esc(bareName(big)) + "</strong> (marked)."; }
    else txt = "It's in the <strong>" + compass(d3.geoCentroid(it.f), c) + "</strong> of " + esc(it.co) + ".";
  } else {
    const nb = COUNTRY.get(it.n).nb.filter(n => n !== it.n);
    txt = nb.length ? "It borders <strong>" + nb.slice(0, 4).map(esc).join(", ") + "</strong>" + (nb.length > 4 ? " and " + (nb.length - 4) + " more" : "") + "." : "It's an <strong>island nation</strong> with no land borders.";
  }
  setMsg("<span class='hook'>" + txt + "</span><span class='sm'>Worth 60 at most now.</span>"); measure(); $("bar").classList.add("said");
}
function compass(p, c) {
  if (!c) return "middle";
  const [[w, s], [e, n]] = boundsLL(c.main); let x = p[0]; if (x < w) x += 360;
  const fx = (x - w) / (e - w || 1), fy = (p[1] - s) / (n - s || 1);
  const ns = fy > 0.62 ? "north" : fy < 0.38 ? "south" : "", ew = fx > 0.62 ? "east" : fx < 0.38 ? "west" : "";
  return ns && ew ? ns + "-" + ew : ns || ew || "middle";
}
function onGo() {
  if (mode === "learn") return lGo();
  if (mode === "study") { if (studySel) studySel.kind === "nature" ? practiceNature(studySel.g) : practiceCountry(studySel.co); return; }
  if (!Q) {
    if (mode === "review") return setMode("endless");
    goHome("play"); return openSheet("play", "kinds");
  }
  if (!Q.done) { if (Q.guess) guess(false); return; }
  nextQuestion();
}
function hud() {
  const st = $("streak"), sum = mode === "match" ? matchTotal(S.match.cur.sc) : mode === "daily" ? dailyState().sc.reduce((a, b) => a + b, 0) : null;
  if (sum != null) { st.hidden = !sum; st.className = "sum"; st.textContent = sum; st.setAttribute("aria-label", plural(sum, "point") + " so far"); return; } // five rounds: the points so far
  st.className = ""; st.hidden = !(session.streak >= 2 && mode !== "study" && mode !== "learn");
  if (!st.hidden) { st.innerHTML = ICON.flame + session.streak; st.setAttribute("aria-label", session.streak + " in a row"); }
}

/* ================= study ================= */
let studySel = null;
function studyClick(e) {
  const ll = e.lngLat.wrap(), p = [ll.lng, ll.lat];
  let best = null;
  if (S.opt.dots) {
    const b = 14, fs = map.queryRenderedFeatures([[e.point.x - b, e.point.y - b], [e.point.x + b, e.point.y + b]], { layers: ["dots"] });
    let bd = Infinity;
    for (const f of fs) { const q = map.project(f.geometry.coordinates), d = Math.hypot(q.x - e.point.x, q.y - e.point.y); if (d < bd) { bd = d; best = BYID.get(f.properties.id); } }
  } else {
    const k = G.pxPerKm(ll); let bd = Infinity;
    for (const it of ITEMS) if (it.kind === "city") { const d = d3.geoDistance(p, [it.lon, it.lat]) * R_EARTH * k; if (d < bd) { bd = d; best = it; } }
    if (bd > 18) best = null;
  }
  if (!best) { const f = regionAt(p); best = f ? f.item : null; }
  if (!best) { const f = countryAt(p); best = f ? f.item || null : null; }
  if (!best) best = natAt(p, ITEMS.filter(x => x.kind === "nature"));
  studySelect(best, false);
}
function studySelect(it, fly) {
  studySel = it; G.clear();
  if (!it) { setBar({ msg: "", go: "" }); $("bar").classList.add("empty"); measure(); return; }
  const r = rec(it.id), st = status(r);
  let t = "<strong class='pname'>" + esc(isPt(it) ? shownName(it) : it.n) + "</strong>";
  if (it.kind === "site") {
    t += esc(it.t) + " in " + esc(placeOf(it)) + ". " + esc(it.hook);
    G.mark([it.lon, it.lat], null);
    if (fly) map.flyTo({ center: [it.lon, it.lat], zoom: 13, duration: dur(1800), essential: true });
  } else if (it.kind === "city") {
    t += (it.cap === 1 ? "Capital of " + esc(it.co) : esc(placeOf(it))) + (it.pop ? SEP + fmtPop(it.pop) + " people" : "");
    G.mark([it.lon, it.lat], null);
    if (fly) map.flyTo({ center: [it.lon, it.lat], zoom: 10, duration: dur(1800), essential: true });
  } else {
    t += it.kind === "nature" ? esc(it.t) + ". " + esc(it.hook) : it.kind === "region" ? esc(cap1(it.t)) + " of " + esc(it.co) : esc(countryLine(it.n));
    G.shapes([[it.f, "#4d94ff"]]); if (it.dot) G.mark(cenOf(it), null);
    if (fly) G.fitLL(boundsLL(it.box), 1400, 9);
  }
  t += "<span class='sm'>" + (r && r.s ? "You: " + r.c + " of " + r.s + " right" + SEP + st + SEP + pct(recall(r, Date.now())) + " likely to know it now" + SEP + (isDue(r, Date.now()) ? "due for review" : r.ls < 70 ? "review soon" : "review " + inDays(Math.round((dayStart(r.dt, 0) - dayStart(Date.now(), 0)) / DAY))) : "Not quizzed yet") + "</span>";
  setBar({ msg: t, go: "Quiz me on " + (it.kind === "nature" ? (it.g === "land" ? "nature" : it.co.toLowerCase()) : it.co.length > 18 ? "this country" : it.co) });
  $("closeSel").hidden = false;
}
function searchItems(q, n = 7) {
  const qn = norm(q.trim()); if (qn.length < 2) return [];
  const sc = i => { const nn = norm(i.n); return (nn === qn ? 8 : nn.startsWith(qn) ? 4 : 0) + (i.kind === "country" ? 3 : i.kind === "city" ? (i.tier <= 2 ? 2 : 1) : 1); };
  return ITEMS.filter(i => norm(i.n).includes(qn)).sort((a, b) => sc(b) - sc(a) || (b.pop || 0) - (a.pop || 0)).slice(0, n);
}
let sresSel = -1;
function renderSearch() {
  const hits = searchItems($("search").value); sresSel = hits.length ? 0 : -1;
  $("sres").innerHTML = hits.map((h, i) => "<button data-id='" + esc(h.id) + "'" + (i === 0 ? " class='kb'" : "") + ">" + esc(isPt(h) ? shownName(h) : h.n) + " <small>" + (h.kind === "city" ? esc(placeOf(h)) : h.kind === "region" || h.kind === "nature" || h.kind === "site" ? esc(h.t) : esc(countryKind(h.n))) + (h.kind === "region" || h.kind === "site" ? ", " + esc(placeOf(h)) : "") + "</small></button>").join("");
}
function pickSearch(id) { $("sres").innerHTML = ""; $("search").value = ""; $("search").blur(); studySelect(BYID.get(id), true); }
$("search").addEventListener("input", renderSearch);
$("search").addEventListener("keydown", e => {
  const bs = [...$("sres").querySelectorAll("button")];
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!bs.length) return; sresSel = (sresSel + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length; bs.forEach((b, i) => b.classList.toggle("kb", i === sresSel)); }
  else if (e.key === "Enter") { e.preventDefault(); if (bs[sresSel]) pickSearch(bs[sresSel].dataset.id); }
  else if (e.key === "Escape") { $("search").value = ""; $("sres").innerHTML = ""; $("search").blur(); }
});
$("sres").addEventListener("click", e => { const b = e.target.closest("button"); if (b) pickSearch(b.dataset.id); });
function practiceCountry(co) { S.set.countries = [co]; if (!S.set.kinds.some(k => k === "city" || k === "region")) S.set.kinds = ["city"]; save(); setMode("endless"); toast("Playing " + co); }

function practiceNature(g) { S.set.kinds = ["nature"]; S.set.nat = g ? [g] : []; save(); setMode("endless"); toast("Playing " + (g ? NAT_GROUPS.find(x => x[0] === g)[1].toLowerCase() : "nature")); }

/* ================= modes ================= */
function setMode(m) {
  if (!DATA_OK) return;
  if (m === "learn" || m === "home") return goHome(m === "learn" ? m : "play");
  if (m === "daily") { dailyDay = today(); if (dailyDone()) return showSummary("daily"); }
  if (m === "train" && !trainRun()) { if (!trainLevel()) return trainIntro(); newRun(); }
  clearTimeout(autoT);
  if (mode === "learn") lClear();
  leaveHome();
  lDone = null; spotHide();
  mode = S.mode = m; save();
  session = { n: 0, sum: 0, streak: 0 };
  if (m === "study") {
    show("explore");
    Q = null; G.clear(); $("sres").innerHTML = "";
    paintProgress(); applyLayers(); studySelect(null); hud();
    return;
  }
  if (m === "match" && (!S.match.cur || matchDone() || S.match.cur.ids.some(id => !BYID.has(id)))) newMatch();
  nextQuestion();
}

/* ================= tabs ================= */
// Four places to be, one tap apart: Play, Learn, Explore and Progress. A round or a lesson takes the whole screen (game) and its
// X leads back to the tab it came from. result is the map with a finished round or lesson on it.
const TABS = ["play", "learn", "explore", "progress"];
function show(v) {
  view = v; document.body.dataset.view = v;
  const i = TABS.indexOf(v);
  if (i >= 0) {
    tabNow = v; $("tabs").style.setProperty("--i", i);
    $("tabs").querySelectorAll("button").forEach(b => { const on = b.dataset.v === v; b.classList.toggle("on", on); on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  }
  measure();
}
// page: a course or a list inside Learn. Tapping the tab you are on goes back to its start, as on any iPhone.
function openTab(v, page) {
  if (!DATA_OK) return;
  if (v === "learn" && page) { learnCo = COUNTRY.has(page) ? page : null; learnPage = learnCo ? null : page; }
  else if (v === view) {
    if (v === "learn" && (learnCo || learnPage)) return learnBack();
    if (v === "play" && S.set.countries.length) return homeWorld();
    const P = $("pane-" + v); if (P) P.scrollTo({ top: 0, behavior: "smooth" });
    if (v !== "explore" || !studySel) return;
  }
  v === "explore" ? setMode("study") : goHome(v);
}
$("tabs").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (b) openTab(b.dataset.v); });
const lessonOn = l => !!l && l.step !== "meet" && !!l.done && (l.done.size >= 3 || l.si >= 2); // far enough in that starting over would hurt
// The X of a round or lesson. Answers in a round are saved as you go; a lesson starts over, so ask once you are into it.
function leaveGame() {
  if (mode !== "learn") return goHome("play");
  if (!lessonOn(L)) return lExit();
  modal("<h2>Leave this lesson?</h2><p>What you got right counts, but the lesson starts over next time.</p><div class='btnrow'><button class='ghost' id='leaveBtn'>Leave</button><button class='go' data-close>Keep going</button></div>");
  $("leaveBtn").onclick = () => { closeModal(); lExit(); };
}
$("homeBtn").addEventListener("click", leaveGame);

/* ================= home ================= */
// The globe, what Play will ask, and today's Daily, Review and Match. Tapping a country on the globe plays just that one.
const courseCo = () => S.learn.cur && COUNTRY.has(S.learn.cur) ? S.learn.cur : "United States";
const homeCos = () => tabNow === "learn" ? [courseCo()] : natOnly() || wholeScope() === "*" ? [] : S.set.countries;
function homeLayers() {
  ["ref", "dots", "dark", "plain-sea", "plain-land", "prog-region", "prog-country", "countries"].forEach(id => vis(id, false));
  SAT_LAYERS.forEach(id => vis(id, true)); vis("lrn-fill", true); vis("lrn-line", true); ownNames.show(false);
  const cos = homeCos().filter(co => tabNow !== "learn" || !cityFirst(co)); vis("states", cos.length > 0 && cos.length < 9); if (cos.length) filt("states", ["in", ["get", "co"], ["literal", cos]]);
}
function goHome(tab = "play", result) {
  if (!DATA_OK) return;
  clearTimeout(autoT); clearTimeout(lTimer);
  const last = Q && Q.done ? ptOf(Q.item) : null, was = view;
  if (relief.on) relief.flat();
  if (mode === "learn") { L = null; lClear(); }
  lDone = null; studySel = null; Q = null; G.clear(); spotHide(); lSetMarks([]);
  mode = "home"; tabNow = tab; closeLayers(); stray(false);
  $("bar").classList.add("empty");
  renderHome();
  if (result) { lift(0); return show("result"); }
  show(tab); save();
  if (tab !== "play") renderPage(was !== tab && "in");
  else if (was !== "play") { const h = $("home"); h.classList.remove("in"); void h.offsetWidth; h.classList.add("in"); setTimeout(() => h.classList.remove("in"), 900); }
  homeLift(); homeView(was === "game" || was === "explore" || was === "result" ? 1300 : 900, last);
}
function leaveHome() {
  drift.stop(); peek(null); lSetMarks([]); G.src("lrn", EMPTY); closeSheet(); show("game");
}
// On phones the globe sits in the middle of the space between the top row and the cards.
let homeUp = 0;
function lift(y) { homeUp = Math.round(y); document.documentElement.style.setProperty("--up", homeUp + "px"); }
function homeLift() {
  if (view !== "play") return;
  const h = $("home").getBoundingClientRect(), t = $("hhead").getBoundingClientRect();
  lift(isPhone() ? (t.bottom + h.top - innerHeight) / 2 : 0);
}
const homeZoom = () => isPhone() ? zoomFor(Math.min(innerWidth * 0.94, $("home").getBoundingClientRect().top - $("hhead").getBoundingClientRect().bottom - 4)) : WORLD_ZOOM();
// The whole Earth, or the countries you picked with their states. In Learn, the states of the next lesson stand out.
function homeView(ms, near) {
  if (mode !== "home" || view === "result") return;
  const cos = homeCos().filter(co => COUNTRY.has(co)), nx = tabNow === "learn" ? nextLesson(courseCo()) : null, shapes = cos.length < 40 ? cos.map(co => [COUNTRY.get(co), "#ffffff", 0.1, "#ffffff", 2, 1]) : [];
  const ng = nx && nx.gi != null ? course(nx.co).groups[nx.gi] : null;
  if (ng) for (const it of ng.items) shapes.push([it, "#4d94ff", 0.38, "#ffffff", 1.6, 1]);
  if (ng && ng.line) shapes.push([{ f: { geometry: ng.line } }, "#4de0d0", 0, "#4de0d0", 3, 0.75]);
  lShapes(shapes); lSetMarks(ng && ng.kind === "c" ? ng.cities.map(c => ({ dot: true, ll: [c.lon, c.lat], text: c.n.replace(/\s+/g, " ") })) : []); homeLayers(); drift.stop();
  if (isPhone() && view !== "play") return; // the page covers the globe
  if (cos.length) {
    const lb = new maplibregl.LngLatBounds(); let ref = null;
    for (const co of cos) { const [[w, s], [e, n]] = boundsLL(COUNTRY.get(co).main), k = ref == null ? 0 : 360 * Math.round((ref - (w + e) / 2) / 360); if (ref == null) ref = (w + e) / 2; lb.extend([w + k, s]).extend([e + k, n]); }
    const wide = lb.getEast() - lb.getWest() > 120, c = lb.getCenter();
    if (wide) map.flyTo({ center: [c.lng, Math.max(-35, Math.min(45, c.lat))], zoom: homeZoom(), bearing: 0, pitch: 0, duration: dur(ms), essential: true });
    else G.fitLL(lb, ms, 6.5);
    return;
  }
  map.flyTo({ center: near ? [near[0], Math.max(-20, Math.min(35, near[1]))] : [map.getCenter().lng, 18], zoom: homeZoom(), bearing: 0, pitch: 0, duration: dur(ms), essential: true });
  if (dur(ms)) drift.start(ms + 200);
}
// The Earth turns slowly for a while when you arrive, then rests to save the battery.
const drift = {
  raf: 0, t: 0,
  start(wait) { this.stop(); this.t = setTimeout(() => { let last = performance.now(); const end = last + 30000; const step = t => { const left = Math.min(1, (end - t) / 4000), c = map.getCenter(); if (left <= 0 || mode !== "home") return; map.jumpTo({ center: [c.lng + (t - last) / 1000 * 1.6 * left, c.lat] }); last = t; this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); }, wait); },
  stop() { clearTimeout(this.t); cancelAnimationFrame(this.raf); }
};
["pointerdown", "wheel"].forEach(ev => map.getContainer().addEventListener(ev, () => drift.stop(), { passive: true, capture: true }));

const leads = () => !dailyDone() ? "daily" : trainedToday() ? null : "train"; // what today still has for you
const dueNow = () => { const now = Date.now(); return { due: dueList(now).length, weak: ITEMS.filter(it => inReview(it) && weakReady(it, now) && !isDue(rec(it.id), now)).length }; };
function renderHome() {
  const cos = S.set.countries, one = cos.length === 1 && !natOnly(), n = ITEMS.filter(inScope).length, { due, weak } = dueNow(), run = playStreak();
  $("whereBtn").innerHTML = (one ? flagHtml(cos[0]) : ICON.globe) + "<b>" + esc(scopeWhere()) + "</b>" + ICON.pick;
  $("kindsBtn").innerHTML = ICON.kinds + "<b>" + esc(scopeKinds()) + "</b><span class='ct'>" + n.toLocaleString() + "</span>" + ICON.pick;
  $("hGo").disabled = !n;
  $("dayStreak").hidden = run < 2; $("dayStreak").innerHTML = ICON.flame + run; $("dayStreak").setAttribute("aria-label", run + " days in a row"); $("dayStreak").title = run + " days in a row";
  const ds = S.daily[today()], dn = ds ? ds.sc.length : 0, left = !dailyDone(), lead = leads(), ran = dailyStreak(), mc = S.match.cur, mh = S.match.hist, on = mc && mc.sc.length > 0 && !matchDone();
  const card = (m, l, c, sub, now) => "<button class='tile2" + (now ? " now" : "") + "' data-m='" + m + "'><span class='gl' style='--c:" + c + "'>" + ICON[m] + "</span><b>" + l + "</b><small>" + sub + "</small></button>";
  // Until today's Daily is finished it leads: its own card on top with the blue button, and Endless steps back to gray. Then today's training does.
  $("today").hidden = !lead; $("home").classList.toggle("lead", !!lead); $("home").classList.toggle("four", !lead);
  $("todayT").textContent = left ? "Today's Daily" : "Today's training"; $("todayIc").style.setProperty("--c", left ? "#f0713a" : "#3d6df0");
  if (lead === "train") { $("todaySub").textContent = trainSub(); $("todayIc").innerHTML = ICON.train; $("todayGo").textContent = trainRun() ? "Continue" : "Start"; }
  if (left) {
    $("todaySub").textContent = dn ? "Round " + (dn + 1) + " of 5 is next" : ran > 1 ? "Five new cities. Keep your " + ran + " day streak" : "Five new cities, easy to hard";
    $("todayIc").innerHTML = ICON.daily;
    $("todayGo").textContent = dn ? "Continue" : "Play";
  }
  $("hGo").className = lead ? "ghost" : "go"; $("hGoT").textContent = lead ? "Play Endless" : "Play";
  $("tiles").innerHTML =
    (left ? "" : card("daily", "Daily", "#f0713a", ds.sc.reduce((a, b) => a + b, 0) + " points")) +
    (lead === "train" ? "" : card("train", "Training", "#3d6df0", trainRun() ? "Continue" : trainLevel() ? "Level " + trainLevel() : "Find your level", trainRun())) +
    card("review", "Review", "#8a5cf6", due ? due.toLocaleString() + " due" : weak ? plural(weak, "weak spot") : "All caught up", due) +
    card("match", "Match", "#169c9c", on ? "Round " + (mc.sc.length + 1) + " of 5" : mh.length ? "Best " + Math.max(...mh.map(h => h.t)) : "Out of 1,000", on);
}
$("tiles").addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (b) setMode(b.dataset.m); });
$("hGo").addEventListener("click", () => setMode("endless"));
$("todayGo").addEventListener("click", () => setMode(leads() || "endless"));
$("whereBtn").addEventListener("click", () => openSheet("play", "where"));
$("kindsBtn").addEventListener("click", () => openSheet("play", "kinds"));
document.addEventListener("click", e => { const b = e.target.closest("[data-sheet]"); if (b) openSheet(b.dataset.sheet); });
const refresh = () => { if (mode !== "home") return; renderHome(); if (view === "learn" || view === "progress") renderPage(); };
const lessonsIn = co => regionsOf(co).length >= 3;
// Tapping a country on the globe is the quickest way to pick it. Tapping one you already picked names what is under your finger.
function homeTap(ll) {
  drift.stop();
  const p = [ll.lng, ll.lat], f = countryAt(p), co = f && f.properties.n, cos = homeCos(), learn = tabNow === "learn";
  if (!co || contOf(co) === "Antarctica") { if (cos.length && !learn) homeWorld(); return; }
  if (cos.includes(co) && !(learn && learnCo !== co)) return peek(p, true);
  if (learn) { if (!lessonsIn(co)) return toast("No lessons for " + co + " yet"); learnCo = co; learnPage = null; renderPage("push"); return; }
  if (natOnly()) S.set.kinds = ["city"];
  S.set.countries = [co]; save(); peek(null); renderHome(); homeView(1300);
}
function homeWorld() { S.set.countries = []; save(); renderHome(); homeView(1300); }
let peekM = null, peekT = 0;
// The name of what is under the pointer: a country from afar, a state or a light once its country is picked.
function peek(p, stay) {
  clearTimeout(peekT);
  const drop = () => { if (peekM) peekM.remove(); peekM = null; };
  if (!p || mode !== "home") return drop();
  const f = countryAt(p); if (!f) return drop();
  const co = f.properties.n, q = map.project(p); let it = null, bd = 16;
  if (homeCos().includes(co)) {
    for (const x of ITEMS) if (x.kind === "city" && x.co === co && isKnown(rec(x.id))) { const a = map.project([x.lon, x.lat]), d = Math.hypot(a.x - q.x, a.y - q.y); if (d < bd) { bd = d; it = x; } }
    if (!it) { const r = regionAt(p, co); it = r && r.item; }
  }
  const r = it && rec(it.id), pool = it ? null : ITEMS.filter(x => x.co === co && (tabNow === "learn" ? x.kind === "region" || x.kind === "city" && x.tier < 5 : S.set.kinds.includes(x.kind)));
  const html = "<span class='tip'>" + esc(it ? it.n : co) + " <small>" + (it ? (r ? (isKnown(r) ? status(r) === "mastered" ? "mastered" : "you know this" : "missed last time") : "new") : pool.filter(x => isKnown(rec(x.id))).length + " of " + pool.length + " known") + "</small></span>";
  if (!peekM) peekM = new maplibregl.Marker({ opacityWhenCovered: "0", element: mkEl("peek"), anchor: "bottom", offset: [0, -12] }).setLngLat(p).addTo(map);
  peekM.getElement().innerHTML = html; peekM.setLngLat(p);
  if (stay) peekT = setTimeout(() => peek(null), 2600);
}
if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
  let raf = 0;
  map.on("mousemove", e => { if (mode !== "home" || raf) return; raf = requestAnimationFrame(() => { raf = 0; const ll = e.lngLat.wrap(); if (!map.isMoving() || drift.raf) peek([ll.lng, ll.lat]); }); });
  map.on("mouseout", () => peek(null));
}
// A finished match or Daily: the map with the five places named.
function showSummary(kind) {
  const list = kind === "match" ? S.match.cur.ids.map(id => BYID.get(id)) : dailyItems(dailyDay), sc = kind === "match" ? S.match.cur.sc : dailyState().sc;
  S.mode = kind; goHome("play", true); homeLayers(); G.src("lrn", EMPTY);
  lSetMarks(list.map((it, i) => it && { dot: true, ll: ptOf(it), text: bareName(it), cls: sc[i] >= 70 ? "ok" : "bad" }).filter(Boolean));
  kind === "match" ? matchSummary() : dailySummary();
  const top = isPhone() ? innerHeight - $("modalBox").offsetHeight - 20 : 0; // phones: the globe fits in what the results leave free
  map.flyTo({ center: [map.getCenter().lng, 15], zoom: top ? zoomFor(Math.max(90, Math.min(innerWidth * 0.9, top - 70))) : WORLD_ZOOM(), bearing: 0, pitch: 0, duration: dur(1200), essential: true });
  lift(top ? (top + 50 - innerHeight) / 2 : 0);
}

/* ================= UI: pages and sheets ================= */
let learnPage = null, sheetTab = null, playPage = null;
const LPAGE = { train: "MapTap training", nature: "Nature", spots: "Landmark tours", names: "Name decoder", mix: "Your mix-ups", method: "How to memorize places" };
// Learn and Progress are pages: a large title that shrinks into the bar as you scroll, and a back button one level down.
function renderPage(anim) {
  const t = tabNow, P = $("pane-" + t), y = P.scrollTop, deep = t === "learn" && !!(learnCo || learnPage);
  $("pane-learn").hidden = t !== "learn"; $("pane-progress").hidden = t !== "progress";
  t === "learn" ? renderLearn() : renderProgress();
  $("pageTitle").textContent = t === "progress" ? "Progress" : learnCo || LPAGE[learnPage] || "Learn";
  $("backPage").hidden = !deep; P.classList.toggle("deep", deep);
  P.scrollTop = anim ? 0 : y; pageScroll();
  // Pages ease in when you arrive on them (in), go deeper (push) or come back (pop), never on a re-render.
  if (anim) { P.classList.remove("in", "push", "pop"); void P.offsetWidth; P.classList.add(anim); setTimeout(() => P.classList.remove(anim), 500); }
}
const pageScroll = () => $("phead").classList.toggle("over", $("pane-" + tabNow).scrollTop > 34);
["learn", "progress"].forEach(t => $("pane-" + t).addEventListener("scroll", pageScroll, { passive: true }));
function learnBack() { learnCo = learnPage = null; renderPage("pop"); $("pane-learn").scrollTop = learnY; pageScroll(); }
$("backPage").addEventListener("click", learnBack);
(() => { // swipe in from the left edge to go back
  let x0 = null, y0 = 0; const pg = $("page");
  pg.addEventListener("touchstart", e => { const t = e.touches[0]; x0 = t.clientX < 28 && !$("backPage").hidden ? t.clientX : null; y0 = t.clientY; }, { passive: true });
  pg.addEventListener("touchend", e => { if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0; x0 = null; if (dx > 60 && Math.abs(t.clientY - y0) < dx) learnBack(); });
})();
// Sheets rise over a tab for a choice (where, what to ask) or settings, and go down again.
const SHEETS = { play: () => renderPlay(), settings: () => renderSettings() };
function openSheet(t, page) {
  sheetTab = t; playPage = t === "play" ? page || "where" : null;
  if (t === "play") { const w = wholeScope(); cfilter = ""; whereCont = w && w !== "*" ? w : null; }
  drift.stop(); closeLayers();
  $("pane-play").hidden = t !== "play"; $("pane-settings").hidden = t !== "settings";
  SHEETS[t](); $("pane-" + t).scrollTop = 0;
  $("sheetTitle").textContent = t === "settings" ? "Settings" : playPage === "kinds" ? "What to ask" : "Where to play";
  $("sheet").classList.add("open"); $("scrim").classList.toggle("on", isPhone());
}
function closeSheet() {
  if (!$("sheet").classList.contains("open")) return;
  $("sheet").classList.remove("open"); $("scrim").classList.remove("on");
  if (document.activeElement && $("sheet").contains(document.activeElement)) document.activeElement.blur();
  if (mode === "home" && view === "play") { renderHome(); if (dirtyScope) homeView(1200); }
  dirtyScope = false;
}
$("closeSheet").addEventListener("click", closeSheet);
$("scrim").addEventListener("click", () => { closeLayers(); closeSheet(); });
for (const id of ["sheet", "layers"]) { // drag a sheet down to close it
  let y0 = null, dy = 0, t0 = 0; const el = $(id);
  el.addEventListener("touchstart", e => { if (!isPhone()) return; const pane = e.target.closest(".pane"); if (pane && pane.scrollTop > 0 || e.target.closest("input")) return; y0 = e.touches[0].clientY; dy = 0; t0 = e.timeStamp; }, { passive: true });
  el.addEventListener("touchmove", e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy > 0) { el.style.transition = "none"; el.style.transform = "translateY(" + dy + "px)"; } }, { passive: true });
  ["touchend", "touchcancel"].forEach(ev => el.addEventListener(ev, e => { if (y0 == null) return; y0 = null; el.style.transition = el.style.transform = ""; if (dy > 110 || dy > 30 && dy / (e.timeStamp - t0) > 0.6) id === "sheet" ? closeSheet() : closeLayers(); }));
}
const svg = (d, c = "") => "<svg class='ic" + c + "' viewBox='0 0 24 24'>" + d + "</svg>";
const ICON = {
  arrow: svg('<path d="M4 12h16M14 6l6 6-6 6"/>', ' to'),
  train: svg('<circle cx="12" cy="12" r="8.7"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r=".6"/>'),
  daily: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M16 3v4M8 3v4M3.5 10.5h17"/>'),
  review: svg('<path d="M3.5 12a8.5 8.5 0 1 0 2.7-6.2L3.5 8.3"/><path d="M3.5 3.5v4.8h4.8"/>'),
  match: svg('<path d="M7 4h10v5.5a5 5 0 0 1-10 0V4ZM7 6H3.8v1a3.2 3.2 0 0 0 3.2 3.2M17 6h3.2v1a3.2 3.2 0 0 1-3.2 3.2M12 14.5V20M8 20.5h8"/>'),
  learn: svg('<path d="M12 6.6C10 5.2 7.4 4.6 3.5 4.6v13.2c3.9 0 6.5.6 8.5 2 2-1.4 4.6-2 8.5-2V4.6c-3.9 0-6.5.6-8.5 2Zm0 0v13.2"/>'),
  pick: svg('<path d="m8 9.5 4-4 4 4M8 14.5l4 4 4-4"/>', " chev"),
  chev: svg('<path d="m9 5.5 6.5 6.5L9 18.5"/>', " chev"),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  x: svg('<path d="m6 6 12 12M18 6 6 18"/>'),
  find: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9s1.3-6.4 3.8-9Z"/>'),
  kinds: svg('<path d="M4 7h16M7 12h10M10 17h4"/>'),
  flame: svg('<path d="M12 2.5c.7 3.2 2.2 4.6 3.8 6.4 1.5 1.7 2.7 3.5 2.7 6a6.5 6.5 0 0 1-13 0c0-1.7.7-3.3 1.9-4.6.3 1.3 1 2.2 2.1 2.7-.3-3.9.5-7.6 2.5-10.5Z"/>'),
  city: svg('<path d="M5 21V5.5L13 3v18M13 9h6v12M3 21h18M9 8.5v.01M9 12.5v.01M9 16.5v.01M16 13v.01M16 17v.01"/>'),
  region: svg('<path d="M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4ZM9 4v13.5M15 6.5V20"/>'),
  country: svg('<path d="M5 21V4M5 4h13l-2.5 4.5L18 13H5"/>'),
  site: svg('<path d="M3 21h18M5.5 21V10.5M10 21V10.5M14 21V10.5M18.5 21V10.5M3.5 10h17L12 4Z"/>'),
  nature: svg('<path d="m3 14 6-9 4 6 2-2.5 6 5.5"/><path d="M3 19c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0"/>'),
  swap: svg('<path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/>'),
  bulb: svg('<path d="M9 18h6M10 21.5h4M12 2.5a7 7 0 0 0-4 12.7V16h8v-.8a7 7 0 0 0-4-12.7Z"/>'),
  tap: svg('<path d="M12 21.5s7.2-6.4 7.2-12a7.2 7.2 0 0 0-14.4 0c0 5.6 7.2 12 7.2 12Z"/><circle cx="12" cy="9.5" r="2.4"/>'),
  letters: svg('<path d="m3 18 4.5-12L12 18M4.5 14h6M15 8.5v9.5M15 14.5a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z"/>')
};
const KIND_COLOR = { city: "#2a76f3", region: "#8a5cf6", country: "#d94f7c", site: "#cf7a1c", nature: "#2f9e62" };
const glyph = (i, c = KIND_COLOR[i]) => "<span class='gl' style='--c:" + c + "'>" + ICON[i] + "</span>";
// Flags come from the browser's own list of country names; these are the ones we spell differently.
const FLAG_FIX = { "Vatican City": "VA", "Micronesia": "FM", "Northern Mariana Islands": "MP", "U.S. Virgin Islands": "VI", "South Georgia and the South Sandwich Islands": "GS", "British Indian Ocean Territory": "IO", "Saint Helena": "SH", "Pitcairn Islands": "PN", "Falkland Islands": "FK", "Cayman Islands": "KY", "British Virgin Islands": "VG", "Turks and Caicos Islands": "TC", "Turkey": "TR", "East Timor": "TL", "Saint Vincent and the Grenadines": "VC", "Saint Lucia": "LC", "Saint Kitts and Nevis": "KN", "Cook Islands": "CK", "Western Sahara": "EH", "Guinea-Bissau": "GW", "Wallis and Futuna": "WF", "Saint Martin": "MF", "Saint Barthélemy": "BL", "Saint Pierre and Miquelon": "PM", "Christmas and Cocos Islands": "CX", "French Polynesia": "PF", "French Southern and Antarctic Lands": "TF", "Åland": "AX", "Faroe Islands": "FO", "Ivory Coast": "CI", "DR Congo": "CD", "Republic of the Congo": "CG", "Macau": "MO", "Hong Kong": "HK", "Myanmar": "MM", "Heard Island and McDonald Islands": "HM" };
let FLAGS = null;
function flag(co) {
  if (!FLAGS) {
    FLAGS = new Map(Object.entries(FLAG_FIX));
    try {
      const dn = new Intl.DisplayNames(["en"], { type: "region" }), key = n => norm(n).replace(/^the /, "").replace(/ & /g, " and ").replace(/\bst\. /g, "st ").replace(/[^a-z ]/g, "");
      const by = new Map(); for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b), n = dn.of(c); if (n && n !== c && new Intl.Locale("und-" + c).region === c) by.set(key(n), c); } // retired codes, like East Germany's, answer with a new country's name
      for (const n of COUNTRY.keys()) if (!FLAGS.has(n) && by.has(key(n))) FLAGS.set(n, by.get(key(n)));
    } catch (e) {}
  }
  const c = FLAGS.get(co); return c ? String.fromCodePoint(...[...c].map(x => 127397 + x.charCodeAt())) : "";
}
const flagHtml = co => "<span class='flag' aria-hidden='true'>" + (flag(co) || "🏳️") + "</span>";
$("closeSel").addEventListener("click", () => studySelect(null));
$("passBtn").addEventListener("click", () => lSkip());
const emptyHtml = t => "<p class='muted'>" + t + "</p>";
function countsByCountry() {
  const m = new Map();
  for (const it of ITEMS) {
    if (it.kind === "nature" || !S.set.kinds.includes(it.kind) || (it.kind === "city" && it.tier > DEPTH[S.set.depth || "all"])) continue;
    const o = m.get(it.co) || { n: 0, mastered: 0 }; o.n++; if (status(rec(it.id)) === "mastered") o.mastered++; m.set(it.co, o);
  }
  return m;
}
let cfilter = "";
function renderPlay() {
  const kindCount = k => k === "nature" ? ITEMS.filter(it => it.kind === k && (!S.set.nat.length || S.set.nat.includes(it.g))).length : ITEMS.filter(it => it.kind === k && (k !== "city" || it.tier <= DEPTH[S.set.depth || "all"]) && (!S.set.countries.length || S.set.countries.includes(it.co))).length;
  const counts = countsByCountry();
  const sel = new Set(S.set.countries);
  const scopeN = ITEMS.filter(inScope).length, P = $("pane-play");
  const foot = "<div class='foot'><button class='go big' id='playBtn'" + (scopeN ? "" : " disabled") + ">" + (scopeN ? "<span>" + "Play " + esc(sel.size ? scopeWhere() : "the whole world") + "</span><small>" + plural(scopeN, "place") + "</small>" : "Nothing matches") + "</button></div>";
  if (playPage === "kinds") {
    const ks = S.set.kinds;
    P.innerHTML = "<div class='clist' id='kindList'>" +
      KINDS.filter(k => ITEMS.some(i => i.kind === k)).map(k => "<div class='pickrow'>" + pickRow(ks.includes(k), "data-k='" + k + "'", KIND_LABEL[k], kindCount(k), glyph(k)) + "<button class='only' data-only='" + k + "' aria-label='Only " + KIND_LABEL[k].toLowerCase() + "'" + (ks.length === 1 && ks[0] === k ? " disabled" : "") + ">Only</button></div>").join("") + "</div>" +
      (ks.includes("city") ? "<h4>City size</h4><div class='seg' id='depthSeg'>" + [["major", "Major"], ["large", "Large"], ["all", "All sizes"]].map(([v, l]) => "<button data-v='" + v + "'" + ((S.set.depth || "all") === v ? " class='on'" : "") + ">" + l + "</button>").join("") + "</div>" : "") +
      (ks.includes("nature") && NAT_SETS.length ? "<h4>Nature to include</h4><div class='toggles' id='natTogs'>" + [["*", "All"]].concat(NAT_GROUPS).map(([g, l]) => { const on = g === "*" ? !S.set.nat.length : S.set.nat.includes(g); return "<button class='tog" + (on ? " on" : "") + "' aria-pressed='" + on + "' data-g='" + g + "'>" + esc(l) + "</button>"; }).join("") + "</div>" + (sel.size && ks.length > 1 ? "<p class='muted'>Nature is left out unless you play the whole world.</p>" : "") : "") + foot;
    return;
  }
  // Where: nothing is ticked while a whole continent (or the world) is playing, so the first tap on a country picks just that one.
  const whole = wholeScope(), q = cfilter.trim(), n = whole === "*" ? counts.size : [...counts.keys()].filter(co => contOf(co) === whole).length;
  const big = [...counts].sort((a, b) => b[1].n - a[1].n), list = q ? findCountries(big.map(x => x[0]), q).map(co => [co, counts.get(co)]) : big.filter(([co]) => !whereCont || contOf(co) === whereCont);
  const cont = (c, l) => "<button class='tog" + (whole === c ? " on" : (whereCont || "*") === c ? " in" : "") + "' aria-pressed='" + (whole === c) + "' data-c='" + c + "'>" + l + "</button>";
  const none = () => { const co = findCountries([...COUNTRY.keys()], q)[0]; return co ? esc(co) + " has none of the kinds of places you've picked." : "No country matches that."; };
  P.innerHTML = "<label class='field'>" + ICON.find + "<input id='cfilter' type='search' placeholder='Find a country' aria-label='Find a country' value='" + esc(cfilter) + "' autocomplete='off' autocorrect='off' enterkeyhint='done'></label>" +
    (q ? "" : "<div class='toggles' id='contTogs'>" + cont("*", "Whole world") + CONTINENTS.map(([c, l]) => cont(c, l)).join("") + "</div>" +
      "<div class='picked'>" + (whole ? "<span class='all'><b>" + (whole === "*" ? "Whole world" : "All of " + whole) + "</b><small>Tap a country to play just that one</small></span><em>" + plural(n, "country") + "</em>" :
        (sel.size > 8 ? "<span class='all'><b>" + plural(sel.size, "country") + " picked</b></span>" : "<div class='chips'>" + [...sel].reverse().map(co => "<button class='chip' data-drop='" + esc(co) + "' aria-label='Remove " + esc(co) + "'>" + esc(co) + ICON.x + "</button>").join("") + "</div>") + "<button class='link' id='clearCos'>Clear" + (sel.size > 1 ? " all" : "") + "</button>") + "</div>") +
    (list.length ? "<div class='clist has' id='clist'>" + list.map(([co, o]) => pickRow(!whole && sel.has(co), "data-co='" + esc(co) + "'", esc(co) + (o.mastered ? "<span class='minibar'><i style='width:" + Math.round(100 * o.mastered / o.n) + "%'></i></span>" : ""), o.n, flagHtml(co))).join("") + "</div>" : emptyHtml(none())) + (q ? "" : foot);
  const cf = $("cfilter");
  cf.addEventListener("input", () => { cfilter = cf.value; const pos = cf.selectionStart; renderPlay(); P.scrollTop = 0; const n = $("cfilter"); n.focus({ preventScroll: true }); n.setSelectionRange(pos, pos); });
  cf.addEventListener("keydown", e => { if (e.key !== "Enter") return; e.preventDefault(); if (q && list.length) tapCountry(list[0][0], true); else cf.blur(); });
}
const KINDS = ["city", "region", "country", "site", "nature"], KIND_LABEL = { city: "Cities", region: "States and provinces", country: "Countries", site: "Landmarks", nature: "Nature" };
const pickRow = (on, attrs, label, n, lead) => "<button class='citem" + (on ? " on" : "") + "' aria-pressed='" + on + "' " + attrs + ">" + lead + "<span class='nm'>" + label + "</span><span class='ct'>" + n.toLocaleString() + "</span><span class='ck'>" + ICON.check + "</span></button>";
const contOf = co => (COUNTRY.get(co) || {}).cont, countriesIn = c => [...COUNTRY.keys()].filter(co => contOf(co) === c);
let whereCont = null; // the continent the country list is narrowed to
// "*" for the whole world, a continent's name when all of it is picked, null when single countries are.
function wholeScope() {
  const l = S.set.countries; if (!l.length) return "*";
  const c = contOf(l[0]), all = countriesIn(c);
  return all.length === l.length && all.every(co => l.includes(co)) ? c : null;
}
// A continent used to be saved as only the countries that had something to ask then. Fill in the ones added since, once.
function fillContinent() {
  if (S.set.v) return; S.set.v = 1;
  const moved = ["United Kingdom", "Denmark"], l = S.set.countries.filter(co => !moved.includes(co)), c = l.length > 1 && contOf(l[0]); // these two used to be filed under the Americas
  if (c && l.every(co => contOf(co) === c) && [...countsByCountry()].every(([co, o]) => contOf(co) !== c || o.n < 4 || l.includes(co) || moved.includes(co))) S.set.countries = countriesIn(c);
}
function tapCountry(co, only) { // only: add, never remove
  const l = S.set.countries;
  if (wholeScope()) S.set.countries = [co];
  else if (!l.includes(co)) l.push(co);
  else if (!only) { l.splice(l.indexOf(co), 1); if (!l.length) return clearCountries(); }
  if (cfilter.trim()) { cfilter = ""; whereCont = null; $("pane-play").scrollTop = 0; }
  scopeChanged();
}
function clearCountries() { S.set.countries = whereCont ? countriesIn(whereCont) : []; scopeChanged(); }
const ALSO = { "United States": "usa us america", "United Kingdom": "uk britain england scotland wales", "United Arab Emirates": "uae emirates", "Turkey": "turkiye", "Myanmar": "burma", "Netherlands": "holland", "Czechia": "czech republic", "Eswatini": "swaziland", "Republic of the Congo": "congo brazzaville congo-brazzaville roc", "East Timor": "timor-leste", "Vatican City": "holy see", "Christmas and Cocos Islands": "keeling australia", "Ivory Coast": "cote d'ivoire", "DR Congo": "drc democratic republic of the congo kinshasa zaire", "Central African Republic": "car", "North Macedonia": "macedonia", "Cape Verde": "cabo verde", "Sri Lanka": "ceylon" };
// Countries matching what was typed, names that start with it first.
function findCountries(cos, q) {
  const qn = norm(q.trim()), sc = co => { const n = norm(co), also = ALSO[co] || ""; return also.split(" ").includes(qn) ? 4 : n.startsWith(qn) ? 3 : n.includes(" " + qn) || (" " + also).includes(" " + qn) ? 2 : n.includes(qn) ? 1 : 0; };
  return cos.map(co => [co, sc(co)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
const natOnly = () => S.set.kinds.length === 1 && S.set.kinds[0] === "nature"; // nature has no countries to pick from
const listWords = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
function scopeWhere() {
  const c = S.set.countries; if (!c.length || natOnly()) return "Whole world";
  return wholeScope() || (c.length <= 2 ? listWords(c) : plural(c.length, "country"));
}
function scopeKinds() {
  const d = S.set.depth || "all", w = { city: d === "all" ? "cities" : d + " cities", region: "states", country: "countries", site: "landmarks", nature: S.set.nat.length === 1 ? NAT_GROUPS.find(x => x[0] === S.set.nat[0])[1].toLowerCase() : "nature" };
  const ks = ["city", "region", "country", "site", "nature"].filter(k => S.set.kinds.includes(k)).map(k => w[k]);
  return ks.length > 4 ? "Everything" : cap1(ks.length > 2 ? ks.join(", ") : ks.join(" and "));
}
$("pane-play").addEventListener("click", e => {
  const t = e.target;
  const ob = t.closest("[data-only]"); if (ob) { S.set.kinds = [ob.dataset.only]; scopeChanged(); return; }
  const kb = t.closest("#kindList .citem"); if (kb) { const k = kb.dataset.k, ks = S.set.kinds, i = ks.indexOf(k); if (i < 0) ks.push(k); else if (ks.length > 1) ks.splice(i, 1); else return toast("Pick at least one"); scopeChanged(); return; }
  const nb = t.closest("#natTogs .tog"); if (nb) { const g = nb.dataset.g, l = S.set.nat, i = l.indexOf(g); if (g === "*") S.set.nat = []; else if (i >= 0) l.splice(i, 1); else l.push(g); scopeChanged(); return; }
  const db = t.closest("#depthSeg button"); if (db) { S.set.depth = db.dataset.v; scopeChanged(); return; }
  const cb = t.closest("#contTogs .tog"); if (cb) { whereCont = cb.dataset.c === "*" ? null : cb.dataset.c; clearCountries(); return; }
  if (t.closest("#clearCos")) return clearCountries();
  const dr = t.closest("[data-drop]"); if (dr) return tapCountry(dr.dataset.drop);
  const ci = t.closest("#clist .citem"); if (ci) return tapCountry(ci.dataset.co, !!cfilter.trim());
  if (t.closest("#playBtn")) { dirtyScope = false; setMode("endless"); }
});
function scopeChanged() { save(); dirtyScope = true; const P = $("pane-play"), y = P.scrollTop; renderPlay(); P.scrollTop = y; if (mode === "home") { renderHome(); if (!isPhone() && playPage === "where") homeView(1200); } }

function renderProgress() {
  const cnt = { mastered: 0, learning: 0, struggling: 0, new: 0 };
  const pool = ITEMS.filter(it => S.set.kinds.includes(it.kind) || learnedState(it));
  pool.forEach(it => cnt[status(rec(it.id))]++);
  const td = S.days[today()] || { n: 0, sum: 0 };
  const total = Object.values(S.days).reduce((a, d) => a + d.n, 0);
  const bars = []; for (let i = 13; i >= 0; i--) { const d = S.days[localDate(Date.now() - i * DAY)]; bars.push(d || { n: 0, sum: 0 }); }
  const mh = S.match.hist, now = Date.now(), seen = pool.map(it => rec(it.id)).filter(r => r && r.s);
  const known = seen.reduce((a, r) => a + recall(r, now), 0), coming = forecast(pool, 14), maxC = Math.max(10, ...coming);
  const week = coming.slice(0, 7).reduce((a, b) => a + b, 0);
  const maxN = Math.max(10, ...bars.map(b => b.n));
  const byCo = new Map();
  for (const it of pool) { const o = byCo.get(it.co) || { co: it.co, n: 0, s: 0, m: 0 }; o.n++; const r = rec(it.id); if (r && r.s) { o.s++; if (status(r) === "mastered") o.m++; } byCo.set(it.co, o); }
  const natRows = NAT_GROUPS.map(([g, l]) => Object.assign({ g }, byCo.get(l))).filter(o => o.s);
  const coRows = [...byCo.values()].filter(o => o.s && COUNTRY.has(o.co)).sort((a, b) => b.s - a.s).slice(0, 25);
  const weak = pool.filter(isWeak).sort((a, b) => weakness(b) - weakness(a)).slice(0, 15);
  const played = pool.length - cnt.new, share = n => 100 * n / (pool.length || 1);
  const part = (k, c) => cnt[k] ? "<i style='width:" + share(cnt[k]).toFixed(2) + "%;background:" + c + "'></i>" : "";
  const leg = (k, l, c) => "<span><i style='background:" + c + "'></i>" + l + "<b>" + cnt[k].toLocaleString() + "</b></span>";
  $("pane-progress").innerHTML = "<h1>Progress</h1>" +
    "<div class='boxed'><div class='hero'><b>" + cnt.mastered.toLocaleString() + "</b><span>of " + pool.length.toLocaleString() + " places mastered. You've seen " + played.toLocaleString() + " and got " + seen.filter(isKnown).length.toLocaleString() + " right last time.</span></div>" +
    "<div class='stack' aria-hidden='true'>" + part("mastered", "var(--good)") + part("learning", "var(--mid)") + part("struggling", "var(--bad)") + "<i style='background:var(--fill2)'></i></div>" +
    "<div class='legend'>" + leg("mastered", "Mastered", "var(--good)") + leg("learning", "Learning", "var(--mid)") + leg("struggling", "Struggling", "var(--bad)") + leg("new", "Not seen", "rgba(255,255,255,.3)") + "</div></div>" +
    (cloud && !cloud.signedIn() && total ? "<div class='group' style='margin-top:10px'><button class='prow' id='saveIt'><span class='nm'>Back up your progress<small>It's only on this device right now</small></span>" + ICON.chev + "</button></div>" : "") +
    "<div class='tiles' style='margin-top:10px'>" + tile(playStreak(), "Day streak") + tile(td.n, "Today") + tile(dayAvg(td), "Today's avg") + tile(total, "All answers") + tile(S.best, "Best run") + tile(dailyStreak(), "Daily streak") + "</div>" +
    (mh.length ? "<h4>Matches</h4><div class='tiles'>" + tile(mh.length, "Played") + tile(Math.round(mh.slice(-10).reduce((a, h) => a + h.t, 0) / Math.min(10, mh.length)), "Last 10 avg") + tile(Math.max(...mh.map(h => h.t)), "Best") + "</div>" + (mh.length > 1 ? "<div class='boxed'><div class='chart'>" + mh.slice(-14).map((h, i) => "<i title='" + h.t + " out of 1,000' style='height:" + Math.max(5, h.t / 10) + "%;animation-delay:" + i * 18 + "ms;background:" + scoreCol(h.t / 10) + "'></i>").join("") + "</div><div class='chartx'><span>Older</span><span>Latest</span></div></div>" : "") : "") +
    (seen.length ? "<h4>Your memory right now</h4><div class='tiles'>" + tile(pct(known / seen.length), "Remembered") + tile(seen.filter(r => isDue(r, now)).length, "Due now") + tile(week, "Due this week") + "</div>" +
      "<h4>Reviews coming up</h4><div class='boxed'><div class='chart'>" + coming.map((n, i) => "<i title='" + plural(n, "review") + " " + (i ? inDays(i) : "today") + "' style='height:" + Math.max(5, 100 * n / maxC) + "%;animation-delay:" + i * 18 + "ms;background:" + (n ? "var(--tint)" : "var(--fill2)") + "'></i>").join("") + "</div><div class='chartx'><span>Today</span><span>In 2 weeks</span></div></div>" : "") +
    "<h4>Last 14 days</h4><div class='boxed'><div class='chart'>" + bars.map((b, i) => "<i title='" + b.n + " answers" + (b.n ? ", " + pct((b.ok || 0) / b.n) + " right" : "") + "' style='height:" + Math.max(5, 100 * b.n / maxN) + "%;animation-delay:" + i * 18 + "ms;background:" + (b.n ? scoreCol(b.sum / b.n) : "var(--fill2)") + "'></i>").join("") + "</div><div class='chartx'><span>2 weeks ago</span><span>Today</span></div></div>" +
    "<h4>Weakest places</h4>" + (weak.length ? "<div class='group'>" + weak.map(it => { const r = rec(it.id); return "<button class='prow' data-study='" + esc(it.id) + "'><span class='nm'>" + esc(isPt(it) ? shownName(it) : it.n) + "<small>" + (it.kind === "country" ? countryKind(it.n) : esc(placeOf(it))) + "</small></span><em>" + r.c + " of " + r.s + " right</em></button>"; }).join("") + "</div><div class='btnrow'><button class='go' id='drillWeak'>Review now</button></div>" : emptyHtml("Nothing missed yet.")) +
    (natRows.length ? "<h4>Nature</h4><div class='group'>" + natRows.map(o => "<button class='prow' data-nat='" + o.g + "'><span class='nm'>" + esc(o.co) + "<span class='minibar'><i style='width:" + Math.round(100 * o.m / o.n) + "%'></i></span></span><em>" + o.m + " of " + o.n + "</em></button>").join("") + "</div>" : "") +
    "<h4>By country</h4>" + (coRows.length ? "<div class='group has'>" + coRows.map(o => "<button class='prow' data-co='" + esc(o.co) + "'>" + flagHtml(o.co) + "<span class='nm'>" + esc(o.co) + "<span class='minibar'><i style='width:" + Math.round(100 * o.m / o.n) + "%'></i></span></span><em>" + o.m + " of " + o.n + "</em></button>").join("") + "</div>" + emptyHtml("Tap a country to practice just that country.") : emptyHtml("Play a few rounds and your countries show up here."));
}
const tile = (v, l, c) => "<div class='tile'><b" + (c ? " style='color:" + c + "'" : "") + ">" + (typeof v === "number" ? v.toLocaleString() : v) + "</b><span>" + l + "</span></div>";
$("pane-progress").addEventListener("click", e => {
  if (e.target.closest("#saveIt")) return openAcct("new");
  const s = e.target.closest("[data-study]"); if (s) { setMode("study"); studySelect(BYID.get(s.dataset.study), true); return; }
  const ng = e.target.closest("[data-nat]"); if (ng) { practiceNature(ng.dataset.nat); return; }
  const c = e.target.closest("[data-co]"); if (c) { practiceCountry(c.dataset.co); return; }
  if (e.target.closest("#drillWeak")) setMode("review");
});

let resetArm = 0;
function renderSettings() {
  const sw = (k, l, sub) => "<div class='row'><span class='lbl'>" + l + (sub ? "<small>" + sub + "</small>" : "") + "</span><button class='sw" + (S.opt[k] ? " on" : "") + "' data-o='" + k + "' role='switch' aria-checked='" + !!S.opt[k] + "' aria-label='" + esc(l) + "'></button></div>";
  $("pane-settings").innerHTML =
    (WFSync.on ? "<h4>Backup and sync</h4><div id='acct'>" + acctHtml() + "</div><h4>Playing</h4>" : "") +
    "<div class='group'>" +
    sw("auto", "Auto-advance", "Move on by itself after a good answer") +
    sw("line", "Distance arc", "Draw an arc of light from your pin to the answer") +
    sw("motion", "Animations", "Fly between places instead of jumping") + "</div>" +
    emptyHtml("Borders, place names and imagery are in the layers button on the map.") +
    (matchMedia("(pointer:fine)").matches ? "<h4>Keyboard</h4><div class='boxed kbd'><kbd>Enter</kbd><span>Guess, then next</span><kbd>H</kbd><span>Hint</span><kbd>S</kbd><span>Show me the answer</span><kbd>R</kbd><span>Recenter</span><kbd>L</kbd><span>Map layers</span><kbd>T</kbd><span>3D mountains (after a guess, in lessons and in Explore)</span><kbd>Esc</kbd><span>Close</span><kbd>+ −</kbd><span>Zoom</span><kbd>1-4</kbd><span>Play, Learn, Explore, Progress</span><kbd>/</kbd><span>Search (Explore)</span></div>" : "") +
    "<h4>Your data</h4><p class='muted' style='margin-top:0'>" + (cloud && cloud.signedIn() ? "Your progress is on this device and in your account. Export gives you a copy as a file." : "Progress is saved on this device. Export gives you a copy as a file.") + "</p>" +
    "<div class='btnrow'><button class='ghost' id='expBtn'>Export</button><button class='ghost' id='impBtn'>Import</button><button class='ghost danger' id='resetBtn'>" + (Date.now() - resetArm < 4000 ? (cloud && cloud.signedIn() ? "Erase everywhere" : "Tap to erase") : "Reset") + "</button></div><input type='file' id='impFile' accept='application/json,.json' hidden>" +
    "<h4>About</h4><p class='muted'>Every place has its own review schedule, set by how close and how quick your answers are and how long you remembered it. It comes back when you have about a 90% chance of still knowing it: easy places wait weeks or months, tricky ones return the next day, misses return within a few questions. A place is mastered once it can wait 3 weeks or more. Timing by FSRS.</p>" +
    "<p class='muted'>The globe is NASA's Blue Marble. Closer in it is <a href='https://cloudless.eox.at' target='_blank' rel='noopener'>Sentinel-2 cloudless</a> by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2024, <a href='https://creativecommons.org/licenses/by-nc-sa/4.0/' target='_blank' rel='noopener'>CC BY-NC-SA 4.0</a>). Street-level photos and names © Esri, Maxar, Earthstar Geographics. Water from OpenStreetMap and <a href='https://www.hydrosheds.org' target='_blank' rel='noopener'>HydroSHEDS</a> (CC BY 4.0). Borders and places from Natural Earth, towns from <a href='https://www.geonames.org' target='_blank' rel='noopener'>GeoNames</a> (<a href='https://creativecommons.org/licenses/by/4.0/' target='_blank' rel='noopener'>CC BY 4.0</a>), with city positions and the provinces of eight countries © <a href='https://www.openstreetmap.org/copyright' target='_blank' rel='noopener'>OpenStreetMap contributors</a>, <a href='https://overturemaps.org' target='_blank' rel='noopener'>Overture Maps Foundation</a>. 3D mountains from <a href='https://mapterhorn.com/attribution' target='_blank' rel='noopener'>Mapterhorn</a>. Globe by MapLibre.</p>" +
    (net.out ? "<p class='muted'>The Sentinel-2 photos can't be reached from here right now, so Esri's are shown instead.</p>" : "") +
    "<div class='btnrow'><button class='ghost' id='introBtn'>Show the welcome tips</button></div>";
}
$("pane-settings").addEventListener("click", e => {
  if (e.target.closest("#acct")) return acctTap(e);
  const s = e.target.closest("[data-o]"); if (s) { S.opt[s.dataset.o] = !S.opt[s.dataset.o]; save(); renderSettings(); if (s.dataset.o === "line" && !S.opt.line) G.noLine(); return; }
  if (e.target.closest("#expBtn")) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" })); a.download = "wayfinder-progress-" + today() + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return; }
  if (e.target.closest("#impBtn")) { $("impFile").click(); return; }
  if (e.target.closest("#resetBtn")) { if (Date.now() - resetArm < 4000) { const o = S.opt; S = DEF(); S.opt = o; S.intro = true; newEra(); save(); resetArm = 0; renderSettings(); toast("Progress erased"); paintProgress(); refresh(); } else { resetArm = Date.now(); renderSettings(); } return; }
  if (e.target.closest("#introBtn")) { closeSheet(); intro(); }
});
$("pane-settings").addEventListener("change", e => {
  if (e.target.id !== "impFile" || !e.target.files[0]) return;
  e.target.files[0].text().then(t => { const raw = JSON.parse(t); if (!raw || !raw.items) throw 0; S = loadState(raw); newEra(); fillContinent(); save(); toast("Progress imported: " + Object.keys(S.items).length + " places"); renderSettings(); paintProgress(); applyLayers(); refresh(); })
    .catch(() => toast("That file isn't a Wayfinder export"));
});

/* ================= backup and sync ================= */
// sync.js does the work; this is the account (who is signed in here), the moment to sync, and the block in Settings.
const ACCT = "wayfinder_account_v1";
let acctForm = null, acctBusy = false, acctNote = "", syncState = "idle";
const account = () => { try { return JSON.parse(localStorage.getItem(ACCT)); } catch (e) { return null; } };
const setAccount = a => a ? localStorage.setItem(ACCT, JSON.stringify(a)) : localStorage.removeItem(ACCT);
// Erased or imported progress replaces what is in the account. Signed out it only concerns this device, so signing in brings the account's back.
function newEra() { delete S.ep; if (cloud && cloud.signedIn()) S.ep = Date.now(); else if (SY.uid) setSY({ ...NO_SYNC(), uid: SY.uid }); }
// Never swap progress under an open round, lesson or result. Settings and the tabs are fine.
const canSync = () => DATA_OK && liveOn && !(L || lDone || mode === "match" || mode === "daily" || mode === "train" || Q && (Q.guess || Q.hint || Q.done) || !$("modal").hidden);
// This device's progress belongs to the player who last signed in here. Someone else starts from their own, and this one is put away until its owner is back.
function adopt(uid) {
  if (SY.uid === uid) return;
  if (SY.uid) {
    localStorage.setItem(LS + "_of_" + SY.uid, stateText());
    const { opt, set } = S, own = LS + "_of_" + uid, kept = JSON.parse(localStorage.getItem(own));
    S = loadState(kept); S.opt = opt; S.set = set; S.intro = true; loadSY(kept && kept.sy);
    if (SY.uid !== uid) setSY({ ...NO_SYNC(), uid });
    unsaved = true; write(); localStorage.removeItem(own);
  } else { setSY({ ...NO_SYNC(), uid }); unsaved = true; write(); }
}
function repaint() { if (mode === "study") paintProgress(); refresh(); hud(); }
function syncText() {
  const a = account(), at = a && a.at;
  return syncState === "busy" ? "Syncing…" : syncState === "waiting" ? "Will catch up after this round" : syncState === "offline" ? "Offline. Syncs when you're back online" : syncState === "error" ? "Couldn't sync. Trying again soon" :
    syncState === "update" ? "Reopen Wayfinder to finish updating" : at ? "Backed up " + (Date.now() - at < 9e4 ? "just now" : Date.now() - at < 36e5 ? Math.round((Date.now() - at) / 6e4) + " min ago" : localDate(at) === today() ? "today" : "on " + new Date(at).toLocaleDateString()) : "Not backed up yet";
}
function acctHtml() {
  const a = account();
  if (a && !a.lost) return acctForm === "del" ?
    "<form class='boxed acct'><p>This deletes your account and the copy of your progress in it. Progress on this device stays. Type your password to confirm.</p>" + passField("current-password") + acctErr() +
      "<div class='btnrow'><button type='button' class='ghost' data-acct='cancel'>Cancel</button><button class='ghost danger'" + (acctBusy ? " disabled" : "") + ">" + (acctBusy ? "One moment…" : "Delete account") + "</button></div></form>" :
    "<div class='group'><div class='row'><span class='lbl who'>" + esc(a.email) + "<small id='syncText' role='status'>" + syncText() + "</small></span><button class='link' data-acct='sync'>Sync now</button></div></div>" +
      "<div class='acctlinks'><button class='link' data-acct='out'>Sign out</button><button class='link danger' data-acct='del'>Delete account</button></div>";
  if (!acctForm && !(a && a.lost)) return "<div class='boxed'><p class='muted' style='margin:0'>Back up your progress and keep it the same on every device.</p><div class='btnrow'><button class='go' data-acct='in'>Sign in</button><button class='ghost' data-acct='new'>Create account</button></div></div>";
  const isNew = acctForm === "new";
  return "<form class='boxed acct'>" + (a && a.lost ? "<p>Please sign in again to keep syncing. Your progress is still here.</p>" : "") +
    "<div class='seg'><button type='button' data-acct='in'" + (isNew ? "" : " class='on'") + ">Sign in</button><button type='button' data-acct='new'" + (isNew ? " class='on'" : "") + ">New account</button></div>" +
    "<label class='field'><input name='email' type='email' placeholder='Email' aria-label='Email' autocomplete='username' autocapitalize='off' autocorrect='off' spellcheck='false' enterkeyhint='next' required value='" + esc(acctMail || a && a.email || "") + "'></label>" +
    passField(isNew ? "new-password" : "current-password") + acctErr() +
    "<button class='go'" + (acctBusy ? " disabled" : "") + ">" + (acctBusy ? "One moment…" : isNew ? "Create account" : "Sign in") + "</button>" +
    (isNew ? "" : "<button type='button' class='link' data-acct='forgot'>Forgot your password?</button>") +
    "<p class='fine'>" + (isNew ? "Your email and progress are kept with Google Firebase, only to sync your devices. " : "") + (SY.uid && !(a && a.lost) ? "A different player starts from their own progress." : "Progress on this device is added to your account, not replaced.") + "</p></form>";
}
let acctMail = "";
function openAcct(k) { acctForm = k; acctNote = ""; openSheet("settings"); }
const passField = ac => "<label class='field'><input name='pass' type='password' placeholder='" + (ac === "new-password" ? "Password, 8 characters or more" : "Password") + "' aria-label='Password' autocomplete='" + ac + "' enterkeyhint='go' required" + (ac === "new-password" ? " minlength='8'" : "") + "></label>";
const acctErr = () => "<p class='err' role='alert'" + (acctNote ? "" : " hidden") + ">" + esc(acctNote) + "</p>";
const ACCT_ERR = {
  OFFLINE: "Can't connect. Check your internet and try again.", EMAIL_EXISTS: "There's already an account with this email. Sign in instead.", INVALID_EMAIL: "That email address doesn't look right.", MISSING_EMAIL: "Type your email first.",
  INVALID_LOGIN_CREDENTIALS: "That email and password don't match.", INVALID_PASSWORD: "That email and password don't match.", EMAIL_NOT_FOUND: "That email and password don't match.",
  WEAK_PASSWORD: "Please pick a longer password.", TOO_MANY_ATTEMPTS_TRY_LATER: "Too many tries. Wait a few minutes and try again.", USER_DISABLED: "This account is turned off.", QuotaExceededError: "This device is out of storage space."
};
function drawAcct(note = "") {
  acctNote = note; const box = $("acct"); if (!box) return;
  const p = box.querySelector("[name=pass]"), had = p ? p.value : ""; box.innerHTML = acctHtml();
  const q = box.querySelector("[name=pass]"); if (q && had) q.value = had;
}
function acctTap(e) {
  const b = e.target.closest("[data-acct]"); if (!b || acctBusy) return;
  const k = b.dataset.acct, m = $("acct").querySelector("[name=email]"); if (m) acctMail = m.value.trim();
  if (k === "sync") return void cloud.sync();
  if (k === "out") { cloud.sync().finally(() => { cloud.signOut(); acctForm = null; renderSettings(); toast("Signed out. Progress stays on this device"); }); return; }
  if (k === "forgot") {
    if (!acctMail) return drawAcct(ACCT_ERR.MISSING_EMAIL);
    cloud.forgot(acctMail).then(() => drawAcct("If that account exists, an email with a reset link is on its way. Check your spam folder too."), x => drawAcct(ACCT_ERR[x.code] || "That didn't work. Try again."));
    return;
  }
  acctForm = k === "cancel" ? null : k; drawAcct();
  const f = $("acct").querySelector("[name=email]") || $("acct").querySelector("[name=pass]"); if (f && !f.value) f.focus();
}
$("pane-settings").addEventListener("submit", async e => {
  e.preventDefault(); if (acctBusy) return;
  const f = e.target, pass = f.elements.pass.value, email = f.elements.email ? f.elements.email.value.trim() : "", what = acctForm; acctMail = email;
  acctBusy = true; drawAcct();
  try {
    if (what === "del") { await cloud.remove(pass); setSY(NO_SYNC()); save(); toast("Account deleted. Progress stays on this device"); }
    else {
      const a = await (what === "new" ? cloud.signUp(email, pass) : cloud.signIn(email, pass));
      const was = account(); if (was && was.lost && was.uid !== a.uid && was.email.toLowerCase() === a.email.toLowerCase()) setSY(NO_SYNC()); // same person, new account
      adopt(a.uid); setAccount(a); toast(what === "new" ? "Account created" : "Signed in");
    }
    acctBusy = false; acctForm = null; acctNote = ""; $("acct").querySelectorAll("input").forEach(i => { i.blur(); i.value = ""; });
    renderSettings(); repaint(); cloud.sync();
  } catch (x) { acctBusy = false; if (!x.code) console.error(x); drawAcct(ACCT_ERR[x.code] || ACCT_ERR[x.name] || "That didn't work. Try again."); }
});
if (WFSync.on) {
  cloud = WFSync.client({
    version: DEF().v, ready: canSync, account: a => a === undefined ? account() : setAccount(a),
    get: () => S, load: loadState, meta: m => m === undefined ? SY : setSY(m), persist: () => { unsaved = true; write(); },
    set(s, m, joined) {
      const had = Object.keys(S.items).length;
      S = loadState(s); setSY({ ...SY, ...m }); unsaved = true; write(); fillContinent(); repaint();
      if (!joined && had) toast("Your progress is now together"); 
    },
    onStatus(s) {
      syncState = s;
      if (s === "reload") return void location.reload();
      if (s === "gone" || s === "lost") { if (!acctBusy) renderSettings(); return; }
      const el = $("syncText"); if (el) el.textContent = syncText();
      if (s === "waiting" || s === "error") cloud.soon(s === "waiting" ? 5000 : 60000);
    }
  });
  if (account()) try { adopt(account().uid); } catch (e) { console.error(e); setAccount(null); }
  document.addEventListener("visibilitychange", () => cloud.sync());
  addEventListener("online", () => cloud.sync());
  setInterval(() => { if (!document.hidden) cloud.sync(); }, 60000); // picks up what another open device did
}

/* ================= UI: layers popover ================= */
function renderLayers() {
  const seg = (k, opts) => "<div class='seg' data-k='" + k + "'>" + opts.map(([v, l]) => "<button data-v='" + v + "'" + (S.opt[k] === v ? " class='on'" : "") + ">" + l + "</button>").join("") + "</div>";
  const sw = (k, l) => "<div class='row'><span class='lbl'>" + l + "</span><button class='sw" + (S.opt[k] ? " on" : "") + "' data-o='" + k + "' role='switch' aria-checked='" + !!S.opt[k] + "' aria-label='" + l + "'></button></div>";
  $("layers").innerHTML = "<span class='grab'></span>" +
    "<div class='basemaps'>" +
    "<button class='bm" + (S.opt.base === "sat" ? " on" : "") + "' data-b='sat'><i style='background-image:url(data/earth/2/2/1.webp?v=4)'></i><span>Satellite</span></button>" +
    "<button class='bm" + (S.opt.base === "dark" ? " on" : "") + "' data-b='dark'><i style='background-image:url(" + ESRI + "Canvas/World_Dark_Gray_Base/MapServer/tile/3/3/4)'></i><span>Plain</span></button></div>" +
    "<h4>Country borders</h4>" + seg("borders", [["off", "Off"], ["quiz", "After guess"], ["all", "Always"]]) +
    "<h4>State & province lines</h4>" + seg("states", [["off", "Off"], ["quiz", "After guess"], ["all", "Always"]]) +
    "<h4>Place names</h4>" + seg("labels", [["off", "Off"], ["auto", "After guess"], ["always", "Always"]]) +
    "<h4>In Explore</h4>" + sw("dots", "City dots") + sw("colorStudy", "Color by my progress");
}
function openLayers() { renderLayers(); if (isPhone()) $("scrim").classList.add("on"); $("layers").classList.remove("closed"); }
function closeLayers() { if ($("layers").classList.contains("closed")) return; $("layers").classList.add("closed"); if (!$("sheet").classList.contains("open")) $("scrim").classList.remove("on"); }
$("layersBtn").addEventListener("click", e => { e.stopPropagation(); $("layers").classList.contains("closed") ? openLayers() : closeLayers(); });
$("layers").addEventListener("click", e => {
  e.stopPropagation();
  const b = e.target.closest(".bm"); if (b) S.opt.base = b.dataset.b;
  const s = e.target.closest(".seg button"); if (s) S.opt[s.parentNode.dataset.k] = s.dataset.v;
  const o = e.target.closest("[data-o]"); if (o) S.opt[o.dataset.o] = !S.opt[o.dataset.o];
  if (b || s || o) { save(); renderLayers(); applyLayers(); if (o && mode === "study") paintProgress(); }
});
document.addEventListener("pointerdown", e => { if (!$("layers").classList.contains("closed") && !e.target.closest("#layers,#layersBtn,#map,#scrim")) closeLayers(); });

/* ================= UI: misc ================= */
let toastT = 0;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 2200); }
let modalBack = null;
function modal(html) { modalBack = document.activeElement; $("modalBox").innerHTML = html; $("modal").hidden = false; const h = $("modalBox").querySelector("h2"); $("modal").setAttribute("aria-label", h ? h.textContent : "Results"); const b = $("modalBox").querySelector(".go"); if (b) b.focus({ preventScroll: true, focusVisible: false }); }
function closeModal() { if ($("modal").hidden) return; $("modal").hidden = true; if (view === "result") goHome(tabNow); if (modalBack && modalBack.isConnected && modalBack.offsetParent) modalBack.focus({ preventScroll: true }); modalBack = null; lDone = null; }
$("modal").addEventListener("click", e => { if (e.target === $("modal") || e.target.closest("[data-close]")) closeModal(); });
function intro() {
  const step = (k, h, t) => "<div>" + k + "<span><strong>" + h + "</strong><br>" + t + "</span></div>", gl = (c, i) => "<span class='gl' style='--c:" + c + "'>" + ICON[i] + "</span>";
  modal("<h2>Know where everything is</h2><div class='steps'>" +
    step(gl("var(--hot)", "tap"), "Drop a pin", "You get a name. " + (matchMedia("(pointer:fine)").matches ? "Click" : "Tap") + " where you think it is and press Guess.") +
    step(gl("#2f9e62", "learn"), "Learn it properly", "Short lessons teach a few neighbors at a time, with a trick to remember each one.") +
    step(gl("#8a5cf6", "review"), "Keep it", "What you miss comes back in Review, right before you'd forget it.") +
    "</div>" + (cloud && !cloud.signedIn() ? "<p>Already play on another device? <button class='link' id='introIn'>Sign in</button></p>" : "") + "<div class='btnrow'><button class='ghost' data-close>Look around</button><button class='go' id='introGo'>Play the Daily</button></div>");
  if ($("introIn")) $("introIn").onclick = () => { closeModal(); openAcct("in"); };
  $("introGo").onclick = () => { closeModal(); setMode("daily"); };
  S.intro = true; save();
}
function dailySummary() {
  const ds = S.daily[dailyDay]; if (!ds || ds.sc.length < 5) return;
  const items = dailyItems(dailyDay), back = items.filter(it => { const r = rec(it.id); return r && r.ls < 70; }).length, total = ds.sc.reduce((a, b) => a + b, 0);
  const share = shareWords("Daily", dailyDay, ds.sc, ds.km, total, 500);
  modal("<div class='hero'><b>" + total + "</b><span>out of 500 in today's Daily 5</span></div><div class='rounds'>" + ds.sc.map((s, i) => "<i style='background:" + scoreCol(s) + ";animation-delay:" + i * 90 + "ms'></i>").join("") + "</div><p>" + (total >= 475 ? "Outstanding. " : total >= 440 ? "Strong round. " : total >= 375 ? "Solid. " : "") + (back ? plural(back, "city") + " added to Review." : "Nothing to review.") + " Daily streak: <strong>" + dailyStreak() + "</strong>.</p>" +
    "<table class='dsum'>" + items.map((it, i) => "<tr><td>" + esc(bareName(it)) + "<small>" + (!ds.km || ds.km[i] === undefined ? esc(placeOf(it)) : dotted(placeOf(it)) + (ds.km[i] == null ? "no guess" : ds.km[i] < 1 ? "right on it" : fmtKm(ds.km[i]) + " off")) + "</small></td><td style='color:" + scoreCol(ds.sc[i]) + "'>" + ds.sc[i] + "</td></tr>").join("") + "</table>" +
    "<p class='muted'>Five new cities at midnight.</p><div class='btnrow'><button class='ghost' id='shareBtn'>Share</button><button class='go' id='keepBtn'>Play Endless</button></div>");
  $("shareBtn").onclick = () => shareText(share);
  $("keepBtn").onclick = () => { closeModal(); setMode("endless"); };
}
$("goBtn").addEventListener("click", onGo);
$("hintBtn").addEventListener("click", useHint);
$("skipBtn").addEventListener("click", () => { if (mode === "learn") return lSkip(); if (Q && !Q.done) guess(true); });
$("backBtn").addEventListener("click", () => lBack());
$("recenterBtn").addEventListener("click", recenter);
function recenter() {
  stray(false);
  if (mode === "home") return homeView(900);
  if (mode === "learn") return lFit(900);
  if (mode === "study") { if (studySel) studySelect(studySel, true); else map.flyTo({ center: HOME, zoom: WORLD_ZOOM(), duration: dur(1200) }); return; }
  if (!Q) return;
  if (!Q.done) return neutralView(900);
  const pts = answerPts(Q.item).concat(Q.guess ? [Q.guess] : []);
  const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
  G.fitLL(lb, 900, isPt(Q.item) ? 9 : Q.item.dot ? 7 : 6);
}
function homeClick(e) {
  if (!$("modal").hidden) return;
  if ($("sheet").classList.contains("open")) { // with the country list open, the globe picks countries too
    if (isPhone() || sheetTab !== "play" || playPage !== "where") return closeSheet();
    const f = countryAt(e.lngLat.wrap().toArray()); if (f && contOf(f.properties.n) !== "Antarctica") tapCountry(f.properties.n);
    return;
  }
  homeTap(e.lngLat.wrap());
}
map.on("click", e => {
  if (!$("layers").classList.contains("closed")) return closeLayers();
  if (!DATA_OK) return;
  if (mode === "home") return homeClick(e);
  if (mode === "study") return studyClick(e);
  if (mode === "learn") return lTap(e);
  placePin(e.lngLat.wrap());
});
document.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if (e.key === "Escape") { if (!$("modal").hidden) closeModal(); else if (!$("layers").classList.contains("closed")) closeLayers(); else if ($("sheet").classList.contains("open")) closeSheet(); else if (view === "game") leaveGame(); return; }
  if (typing) return;
  if (!$("modal").hidden) { if (e.key === "Enter") { e.preventDefault(); const b = $("modalBox").querySelector(".go"); if (b) b.click(); } return; }
  const k = e.key.toLowerCase();
  if (k === "+" || k === "=") return map.zoomIn({ duration: dur(350) });
  if (k === "-") return map.zoomOut({ duration: dur(350) });
  if (view !== "game" && TABS[k - 1]) return openTab(TABS[k - 1]);
  if (mode === "home") { if (view === "play" && e.key === "Enter" && e.target.tagName !== "BUTTON" && !$("sheet").classList.contains("open")) setMode(leads() || "endless"); return; }
  if (e.key === "Enter" || e.key === " ") { if (e.target.tagName === "BUTTON" && e.target !== $("goBtn")) return; e.preventDefault(); if (!$("goBtn").disabled && !$("goBtn").hidden) onGo(); }
  else if (k === "h") useHint();
  else if (k === "s") { if (mode === "learn") lSkip(); else if (Q && !Q.done) guess(true); }
  else if ((e.key === "ArrowLeft" || e.key === "Backspace") && mode === "learn") lBack();
  else if (k === "r") recenter();
  else if (k === "t" && !$("reliefBtn").hidden) $("reliefBtn").click();
  else if (k === "l") $("layers").classList.contains("closed") ? openLayers() : closeLayers();
  else if (k === "m") leaveGame();
  else if (k === "/" && mode === "study") { e.preventDefault(); $("search").focus(); }
});
addEventListener("resize", () => {
  measure(); if (view === "play") homeLift();
  $("scrim").classList.toggle("on", isPhone() && ($("sheet").classList.contains("open") || !$("layers").classList.contains("closed"))); fitMsg();
  if (Math.round(map.getPadding().left) !== stageLeft()) { map.setPadding({ left: stageLeft(), top: 0, right: 0, bottom: 0 }); if (DATA_OK) recenter(); }
});

/* ================= learn: courses ================= */
// Learning method: small groups of neighbors (chunking), anchor first then each new place by what it
// touches (relational encoding), a memory hook per place, then Meet -> Find (recognition) -> Recall
// (free recall, interleaved with earlier groups) -> spaced review in Review mode. Mix-ups are tracked and drilled.
const LEARN = window.WF_LEARN || {};
const TYPE_WORD = { France: "region", Italy: "region", Spain: "region", Philippines: "region", "New Zealand": "region", Poland: "province", Japan: "prefecture", Canada: "province", Vietnam: "province", Norway: "county", Ukraine: "oblast", Russia: "region", India: "state", China: "province", Colombia: "department", Peru: "department", Chile: "region", Indonesia: "province", Kazakhstan: "region", Mongolia: "province", Belgium: "province", Pakistan: "province", Venezuela: "state", "South Korea": "province", Portugal: "district", Ethiopia: "region", "DR Congo": "province", Mexico: "state", Brazil: "state", Australia: "state" };
const COURSES = new Map(), LCOL = ["#5cc8ff", "#ffc23d", "#ff7ab6", "#8be36b", "#b49cff", "#ff9a4d", "#4de0d0", "#f0e86a", "#7fa8ff"];
const pl = w => w.endsWith("y") && !/[aeiou]y$/.test(w) ? w.slice(0, -1) + "ies" : w + "s";
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const short = n => n.replace(/ (Prefecture|Voivodeship|State|Region|Province|Oblast|Department|Governorate|Departament)$/, "").replace(/^Free Hanseatic /, "");
const gdist = (a, b) => d3.geoDistance(a, b) * R_EARTH;
const cenOf = it => it.cen || (it.cen = isPt(it) ? [it.lon, it.lat] : d3.geoCentroid(it.f));
const areaOf = it => it.area || (it.area = d3.geoArea(it.f) * R_EARTH * R_EARTH);
function dir8(a, b) { // direction of b as seen from a
  const dx = (b[0] - a[0] + 540) % 360 - 180, dy = b[1] - a[1];
  const ang = (Math.atan2(dx * Math.cos((a[1] + b[1]) * Math.PI / 360), dy) * 180 / Math.PI + 360) % 360;
  return ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][Math.round(ang / 45) % 8];
}
function where(p, box, name) { const c = compass(p, { main: box }); return c === "middle" ? "in the middle of " + name : "in the " + c + " of " + name; }
function labelPt(it) { // a point inside the main polygon, for labels
  if (it.lp) return it.lp;
  if (isPt(it)) return (it.lp = [it.lon, it.lat]);
  if (it.line) { const c = cenOf(it); return (it.lp = it.f.geometry.coordinates.flat().reduce((a, b) => d3.geoDistance(b, c) < d3.geoDistance(a, c) ? b : a)); } // the point on the river closest to its middle
  if (it.kind === "nature" && it.dot) return (it.lp = cenOf(it));
  const polys = polysOf(it.f.geometry).map(c => ({ type: "Polygon", coordinates: c }));
  const big = polys.sort((a, b) => d3.geoArea(b) - d3.geoArea(a))[0] || it.f.geometry;
  const c = d3.geoCentroid(big);
  if (d3.geoContains(big, c)) return (it.lp = c);
  const [w, s, e, n] = bboxOf(big), ring = big.coordinates ? big.coordinates[0] : [];
  let best = c, bd = -1;
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const p = [w + (e - w) * i / 16, s + (n - s) * j / 16]; if (!d3.geoContains(big, p)) continue;
    let m = Infinity; for (let k = 0; k < ring.length; k += 2) { const d = Math.hypot(ring[k][0] - p[0], ring[k][1] - p[1]); if (d < m) m = d; }
    if (m > bd) { bd = m; best = p; }
  }
  return (it.lp = best);
}
const regionsOf = co => (REGIONS_BY_CO.get(co) || []).map(f => f.item).filter((it, i, a) => it && a.indexOf(it) === i);
const regionByName = (co, n) => BYID.get("r-" + slug(co) + "-" + slug(n));
function typeWord(co) {
  if (TYPE_WORD[co]) return TYPE_WORD[co];
  const c = {}; for (const it of regionsOf(co)) { const t = it.t.split("|")[0]; c[t] = (c[t] || 0) + 1; }
  return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || "region";
}
function bfsOrder(items) {
  if (!items.length) return [];
  const set = new Set(items), out = [], seen = new Set();
  const start = [...items].sort((a, b) => areaOf(b) - areaOf(a))[0];
  const q = [start]; seen.add(start);
  while (q.length) { const it = q.shift(); out.push(it); for (const n of [...(it.nb || [])].filter(n => set.has(n) && !seen.has(n)).sort((a, b) => areaOf(b) - areaOf(a))) { seen.add(n); q.push(n); } }
  return out.concat(items.filter(i => !seen.has(i)).sort((a, b) => areaOf(b) - areaOf(a)));
}
function kcluster(regs, k, depth = 0) {
  if (depth > 4 || regs.length <= 8) return [regs];
  const seeds = [[...regs].sort((a, b) => areaOf(b) - areaOf(a))[0]];
  while (seeds.length < k) { let best = null, bd = -1; for (const r of regs) { const d = Math.min(...seeds.map(s => gdist(cenOf(s), cenOf(r)))); if (d > bd) { bd = d; best = r; } } seeds.push(best); }
  let C = seeds.map(cenOf), asg = [];
  for (let n = 0; n < 12; n++) {
    asg = regs.map(r => { let j = 0, m = Infinity; C.forEach((c, i) => { const d = gdist(c, cenOf(r)); if (d < m) { m = d; j = i; } }); return j; });
    C = C.map((c, j) => { const m = regs.filter((r, i) => asg[i] === j); return m.length ? d3.geoCentroid({ type: "MultiPoint", coordinates: m.map(cenOf) }) : c; });
  }
  let out = C.map((c, j) => regs.filter((r, i) => asg[i] === j)).filter(x => x.length);
  if (out.length === 1) { const s2 = [...regs].sort((a, b) => cenOf(a)[0] - cenOf(b)[0]), h = Math.ceil(s2.length / 2); out = [s2.slice(0, h), s2.slice(h)]; }
  out = out.flatMap(cl => cl.length > 8 ? kcluster(cl, Math.ceil(cl.length / 6), depth + 1) : [cl]);
  for (let guard = 0; guard < 10; guard++) { // fold tiny groups into their nearest neighbor group
    const i = out.findIndex(cl => cl.length < 3 && out.length > 1); if (i < 0) break;
    const cl = out[i], c = d3.geoCentroid({ type: "MultiPoint", coordinates: cl.map(cenOf) });
    let j = -1, m = Infinity; out.forEach((o, x) => { if (x === i || o.length + cl.length > 9) return; const d = gdist(c, d3.geoCentroid({ type: "MultiPoint", coordinates: o.map(cenOf) })); if (d < m) { m = d; j = x; } });
    if (j < 0) break; out[j] = out[j].concat(cl); out.splice(i, 1);
  }
  return out;
}
function autoGroups(co, regs) {
  const c = COUNTRY.get(co), box = c ? c.main : [-180, -90, 180, 90], tw = typeWord(co);
  if (regs.length <= 8) { const items = bfsOrder(regs); return [{ name: "All of " + co, tip: "Start with " + items[0].n + ", the biggest, then add the rest one at a time. Each new one touches one you already have.", items }]; }
  let cls = kcluster(regs, Math.max(2, Math.round(regs.length / 5.5)));
  const capCity = ITEMS.find(i => i.kind === "city" && i.co === co && i.cap === 1);
  const capReg = capCity && regs.find(r => r.n === capCity.a1);
  const gc = cl => d3.geoCentroid({ type: "MultiPoint", coordinates: cl.map(cenOf) });
  let cur = cls.find(cl => capReg && cl.includes(capReg)) || cls.sort((a, b) => b.length - a.length)[0];
  const ordered = [];
  while (cur) { ordered.push(cur); const p = gc(cur); cur = cls.filter(x => !ordered.includes(x)).sort((a, b) => gdist(p, gc(a)) - gdist(p, gc(b)))[0]; }
  const used = {};
  return ordered.map(cl => {
    const items = bfsOrder(cl), w = compass(gc(cl), { main: box }), base = w === "middle" ? "Central" : cap1(w);
    used[base] = (used[base] || 0) + 1;
    return { base, items, tip: "Anchor on " + items[0].n + ", the biggest " + tw + " here, " + where(gc(cl), box, co) + ". Then add the others one at a time: each touches one you already know, so learn it by direction (\"just north of...\")." };
  }).map(g => (g.name = used[g.base] > 1 ? g.base + ": around " + short(g.items[0].n) : g.base, g));
}
// The cities a group teaches: one for every state that has any (its capital or biggest), then the group's biggest,
// leaving out suburbs that would sit on top of a city already picked.
function pickCities(co, regs) {
  const names = new Set(regs.map(i => i.n)), rank = c => (c.cap === 1 ? 3e9 : 0) + c.pop * (c.cap === 2 ? 1.6 : 1);
  const all = ITEMS.filter(c => c.kind === "city" && c.tier < 5 && c.co === co && names.has(c.a1)).sort((a, b) => rank(b) - rank(a));
  const has = new Set(), out = all.filter(c => !has.has(c.a1) && has.add(c.a1)), max = Math.max(out.length, Math.min(9, Math.max(4, regs.length + 3)));
  for (const c of all) {
    if (out.length >= max) break;
    if ((c.cap || c.tier <= 3) && !out.includes(c) && out.every(o => gdist([o.lon, o.lat], [c.lon, c.lat]) >= 60)) out.push(c);
  }
  return out.sort((a, b) => b.pop - a.pop);
}
// Japan and Russia: cities first, in groups of their own, and their states only as a bonus (Russia) or not at all (Japan).
// Their groups have a kind: "i" islands, "c" cities, "r" states.
const CITY_FIRST = window.WF_CITY_FIRST || {};
const cityFirst = co => !!CITY_FIRST[co];
const cityByName = (co, n) => BYID.get("c-" + slug(co) + "-" + slug(n));
function cityCourse(C, D) {
  const { co } = C, at = s => Array.isArray(s) ? s : (c => c && [c.lon, c.lat])(cityByName(co, s));
  const line = l => { const nat = typeof l === "string" && ITEMS.find(i => i.kind === "nature" && i.line && i.n === l), p = Array.isArray(l) ? l.map(at).filter(Boolean) : []; return nat ? nat.f.geometry : p.length > 1 ? { type: "LineString", coordinates: p } : null; };
  C.cf = true; C.intro = D.intro; C.bonus = D.bonus || ""; C.guess = D.guess; C.cityHooks = new Map();
  const gs = D.groups.map(([name, tip, cs, l]) => ({ name, tip, kind: "c", items: [], line: line(l), stops: Array.isArray(l) ? l.filter(x => !Array.isArray(x)).map(n => cityByName(co, n)).filter(Boolean) : [],
    cities: cs.map(([n, h]) => { const c = cityByName(co, n); if (c) C.cityHooks.set(c.id, h); return c; }).filter(Boolean) }));
  const isles = ISLES.get(co);
  if (isles) gs.unshift({ name: D.isles[0], tip: D.isles[1], kind: "i", items: isles, cities: [] });
  C.groups = gs.concat(C.bonus ? C.groups.map(g => ({ ...g, kind: "r", cities: [] })) : []);
}
// The islands a course starts with, each cut out of the states on it. They are only for lessons, so they are not in ITEMS.
const ISLES = new Map();
function buildIsles(T) {
  for (const co in CITY_FIRST) {
    const D = CITY_FIRST[co].isles; if (!D) continue;
    const list = D[2].map(([n, hook, regs]) => {
      const on = new Set(regs), geo = topojson.merge(T, T.objects.regions.geometries.filter(g => g.properties.co === co && on.has(short(g.properties.n))));
      const polys = geo.coordinates.map(c => ({ type: "Polygon", coordinates: c })).sort((a, b) => d3.geoArea(b) - d3.geoArea(a)); if (!polys.length) return null;
      // One big island is just itself; a chain of small ones is all of them.
      const geometry = d3.geoArea(polys[0]) * R_EARTH * R_EARTH > 5000 ? polys[0] : geo, f = { type: "Feature", geometry, properties: {} };
      return { id: "i-" + slug(co) + "-" + slug(n), kind: "isle", n, co, t: "Island", hook, f, box: bboxOf(f) };
    }).filter(Boolean);
    list.forEach(it => { it.f.item = it; BYID.set(it.id, it); });
    if (list.length) ISLES.set(co, list);
  }
}
const isleAt = it => { const p = [it.lon, it.lat], l = ISLES.get(it.co); return l.find(i => d3.geoContains(i.f, p)) || l.map(i => [distToShape(i.f, p), i]).sort((a, b) => a[0] - b[0])[0][1]; };
function course(co) {
  if (COURSES.has(co)) return COURSES.get(co);
  const H = LEARN[co], regs = regionsOf(co), tw = typeWord(co);
  const hooks = new Map();
  let groups;
  if (H) {
    groups = H.groups.map(([name, tip, rs]) => ({ name, tip, items: rs.map(([n, h]) => { const it = regionByName(co, n); if (it) hooks.set(it.id, h); return it; }).filter(Boolean) }));
    const inG = new Set(groups.flatMap(g => g.items)), rest = regs.filter(r => !inG.has(r));
    if (rest.length) groups.push({ name: "The rest", tip: "", items: bfsOrder(rest) });
  } else groups = autoGroups(co, regs);
  const order = new Map(); groups.forEach((g, gi) => g.items.forEach((it, k) => order.set(it.id, gi * 100 + k)));
  for (const g of groups) g.cities = pickCities(co, g.items);
  const n = regs.length, sizes = groups.map(g => g.items.length);
  // "17 regions and 3 cities": the redrawn countries have clean types, the others don't.
  const other = {}; if (REDRAWN.test(co)) for (const r of regs) if (r.t !== tw) other[r.t] = (other[r.t] || 0) + 1;
  const odd = Object.entries(other), has = listWords([plural(n - odd.reduce((a, [, k]) => a + k, 0), tw), ...odd.map(([t, k]) => plural(k, t))]);
  const lo = Math.min(...sizes), hi = Math.max(...sizes), split = groups.length < 2 ? "Learn them as one group" : "Instead of all " + n + " at once, you'll learn " + groups.length + " groups of " + (lo === hi ? lo : lo + " to " + hi) + " neighbors";
  const intro = H ? H.intro : co + " has " + has + ". " + split + ", starting " + (groups[0].items.some(i => ITEMS.some(c => c.kind === "city" && c.cap === 1 && c.co === co && c.a1 === i.n)) ? "around the capital" : "with the biggest") + ". Learn each " + tw + " by what it touches and where it sits: a place you can describe (\"west of X, on the coast\") is a place you can find.";
  const C = { co, hand: !!H, intro, tw, groups, hooks, order, n };
  if (CITY_FIRST[co]) cityCourse(C, CITY_FIRST[co]);
  COURSES.set(co, C); return C;
}
function groupOf(it) {
  const C = course(it.co);
  if (C.cf && it.kind === "city") { // its own lesson, or the one with the closest city
    let gi = -1, bd = Infinity; C.groups.forEach((g, i) => g.cities.forEach(c => { const d = c === it ? -1 : gdist([c.lon, c.lat], [it.lon, it.lat]); if (d < bd) { bd = d; gi = i; } }));
    return { C, gi };
  }
  const gi = it.kind === "city" ? C.groups.findIndex(g => g.items.some(r => r.n === it.a1)) : C.groups.findIndex(g => g.items.includes(it));
  return { C, gi };
}
function relHook(C, it) { // "Just north of X": relate to a neighbor learned earlier in the course
  const o = C.order.get(it.id);
  const prev = (it.nb || []).filter(n => n.co === it.co && C.order.get(n.id) < o).sort((a, b) => C.order.get(a.id) - C.order.get(b.id))[0];
  if (prev) return "Just " + dir8(labelPt(prev), labelPt(it)) + " of " + prev.n;
  const regs = regionsOf(it.co).sort((a, b) => areaOf(b) - areaOf(a)), r = regs.indexOf(it) + 1;
  return r === 1 ? "The biggest " + C.tw + " in " + it.co : r <= 3 ? "The " + ["", "", "2nd", "3rd"][r] + " biggest " + C.tw + " in " + it.co : "";
}
const seatWord = co => co === "Philippines" ? "regional center" : "capital"; // Philippine regions aren't governments, so they have no capital
function regionInfo(it) {
  const C = course(it.co), c = COUNTRY.get(it.co);
  const rel = relHook(C, it), pos = cap1(where(labelPt(it), c ? c.main : it.box, it.co));
  const capC = ITEMS.find(x => x.kind === "city" && x.co === it.co && x.a1 === it.n && x.cap === 1) || ITEMS.find(x => x.kind === "city" && x.co === it.co && x.a1 === it.n && x.cap === 2);
  const big = ITEMS.filter(x => x.kind === "city" && x.co === it.co && x.a1 === it.n).sort((a, b) => b.pop - a.pop)[0];
  const same = (it.nb || []).filter(n => n.co === it.co).sort((a, b) => (C.order.get(a.id) || 0) - (C.order.get(b.id) || 0)).map(n => short(n.n));
  const abroad = [...new Set((it.nb || []).filter(n => n.co !== it.co).map(n => n.co))];
  const facts = [];
  if (capC && norm(capC.n) !== norm(it.n)) facts.push((capC.cap === 1 ? "National capital: " : cap1(seatWord(it.co)) + ": ") + bareName(capC).replace(/\s+/g, " "));
  if (big && big !== capC && norm(big.n) !== norm(it.n)) facts.push("Biggest city: " + bareName(big).replace(/\s+/g, " "));
  if (same.length) facts.push("Touches " + same.slice(0, 6).join(", ") + (same.length > 6 ? " +" + (same.length - 6) : ""));
  if (abroad.length) facts.push("Borders " + abroad.join(", "));
  const hook = C.hooks.get(it.id);
  return { hook: hook || (rel ? rel + ". " + pos + "." : pos + "."), rel: hook && rel ? rel + "." : "", facts };
}
function cityInfo(it) {
  const C = cityFirst(it.co) && course(it.co), own = C && C.cityHooks.get(it.id);
  const st = it.a1 && regionByName(it.co, it.a1), c = COUNTRY.get(it.co);
  const taught = new Set(regionsOf(it.co).length ? citiesOf(it.co) : []), known = taught.size ? x => taught.has(x) : () => true; // measure from a city the lessons teach
  const bigger = ITEMS.filter(x => x.kind === "city" && x.co === it.co && known(x) && x !== it && (C && !own || x.pop > it.pop && (x.tier <= 2 || x.cap))).sort((a, b) => gdist([a.lon, a.lat], [it.lon, it.lat]) - gdist([b.lon, b.lat], [it.lon, it.lat]))[0];
  const hook = own ? own.replace(/\.$/, "") : C && ISLES.get(it.co) ? (i => cap1(where([it.lon, it.lat], i.box, i.n)))(isleAt(it)) : st ? cap1(where([it.lon, it.lat], st.box, st.n)) : cap1(where([it.lon, it.lat], c ? c.main : [it.lon - 1, it.lat - 1, it.lon + 1, it.lat + 1], it.co));
  const rel = bigger ? Math.round(gdist([bigger.lon, bigger.lat], [it.lon, it.lat]) / 10) * 10 + " km " + dir8([bigger.lon, bigger.lat], [it.lon, it.lat]) + " of " + bigger.n.replace(/\s+/g, " ") : "The biggest city in " + it.co;
  const facts = [it.cap === 1 ? "Capital of " + it.co : it.cap === 2 && it.a1 && !(C && !C.bonus) ? cap1(seatWord(it.co)) + " of " + it.a1 : "", it.pop ? fmtPop(it.pop) + " people" : ""].filter(Boolean);
  return { hook: hook + ".", rel: rel + ".", facts };
}
const infoOf = it => { const inf = baseInfo(it), t = isPt(it) && (L && L.train || mode === "train") && anchorText(it); return t ? { ...inf, rel: t } : inf; }; // training measures from a place you know
const baseInfo = it => it.kind === "nature" || it.kind === "site" || it.kind === "isle" ? { hook: it.hook, rel: "", facts: [it.t] } : it.kind === "city" ? cityInfo(it) : regionInfo(it);
const lessonKey = (co, g, k) => co + "|" + g.name + "|" + k;
const lessonRec = (co, g, k) => S.learn.les[lessonKey(co, g, k)];
// Cities you already know from playing don't need their lesson in a cities-first course.
const lessonDone = (co, g, k) => lessonRec(co, g, k) || (k === "c" && g.kind === "c" && g.cities.length && g.cities.every(c => isKnown(rec(c.id))) ? { known: true } : null);
const cityTestKey = co => co + "|c", cityLessons = co => course(co).groups.filter(g => g.cities.length);
const citiesOf = co => course(co).groups.flatMap(g => g.cities);
function nextLesson(co) {
  const C = course(co);
  if (C.cf) {
    const gi = C.groups.findIndex(g => g.kind !== "r" && !lessonDone(co, g, g.kind)), t = S.learn.test[cityTestKey(co)];
    return gi >= 0 ? { co, gi, kind: C.groups[gi].kind } : !t || t.best < 90 ? { co, kind: "ctest" } : null;
  }
  let gi = C.groups.findIndex(g => !lessonRec(co, g, "r"));
  if (gi >= 0) return { co, gi, kind: "r" };
  const t = S.learn.test[co];
  if (!t || t.best < 90) return { co, kind: "test" };
  gi = C.groups.findIndex(g => g.cities.length && !lessonRec(co, g, "c"));
  if (gi >= 0) return { co, gi, kind: "c" };
  const ct = S.learn.test[cityTestKey(co)];
  return cityLessons(co).length && (!ct || ct.best < 90) ? { co, kind: "ctest" } : null;
}
function confPairs() {
  const out = [];
  for (const [a, m] of Object.entries(S.learn.conf)) for (const [b, n] of Object.entries(m)) { const A = BYID.get(a), B = BYID.get(b); if (A && B) out.push({ a: A, b: B, n }); }
  const merged = new Map();
  for (const p of out) { const k = [p.a.id, p.b.id].sort().join("~"), o = merged.get(k); if (o) o.n += p.n; else merged.set(k, p); }
  return [...merged.values()].filter(p => p.n > 0).sort((x, y) => y.n - x.n);
}
function noteConfusion(target, tapped) {
  if (!target || !tapped || target === tapped || target.kind !== "region" || tapped.kind !== "region") return;
  const m = S.learn.conf[target.id] || (S.learn.conf[target.id] = {});
  m[tapped.id] = (m[tapped.id] || 0) + 1; save();
}
function clearConfusion(target) { // a correct first-try answer weakens its mix-ups
  const m = S.learn.conf[target.id]; if (!m) return;
  for (const k in m) { m[k] = Math.max(0, m[k] - 1); if (!m[k]) delete m[k]; }
  if (!Object.keys(m).length) delete S.learn.conf[target.id];
  save();
}

/* ================= learn: landmark tips ("Spot it") ================= */
// Hand-written tips (spot-data.js) for finding a place by what you can see on the satellite map.
// Shown in Meet, after a miss (lessons and quiz) and in landmark tours, with teal markers on the map.
const SPOT = window.WF_SPOT || {}, SPOT_BY = new Map();
function spotIndex() {
  if (SPOT_BY.size || !BYID.size) return;
  const put = (id, t) => { if (BYID.has(id)) SPOT_BY.set(id, t); };
  for (const [co, o] of Object.entries(SPOT.regions || {})) for (const [n, t] of Object.entries(o)) put("r-" + slug(co) + "-" + slug(n), t);
  for (const [n, t] of Object.entries(SPOT.countries || {})) put("k-" + slug(n), t);
  for (const [co, o] of Object.entries(SPOT.cities || {})) for (const [n, t] of Object.entries(o)) put("c-" + slug(co) + "-" + slug(n), t);
}
const spotOf = it => { spotIndex(); return (it && SPOT_BY.get(it.id)) || null; };
const spotItems = test => { spotIndex(); return [...SPOT_BY.keys()].map(id => BYID.get(id)).filter(it => it && test(it)); };
// Name clues (names-data.js): what a place's name means, when the meaning helps you place it.
const NAMES = window.WF_NAMES || {}, NAME_BY = new Map();
function nameIndex() {
  if (NAME_BY.size || !BYID.size) return;
  const put = (id, t) => { if (BYID.has(id)) NAME_BY.set(id, t); };
  for (const [co, o] of Object.entries(NAMES.regions || {})) for (const [n, t] of Object.entries(o)) put("r-" + slug(co) + "-" + slug(n), t);
  for (const [co, o] of Object.entries(NAMES.cities || {})) for (const [n, t] of Object.entries(o)) put("c-" + slug(co) + "-" + slug(n), t);
}
// An entry is its text, or [text, marks] with spot-style marks (a river or lake the name refers to).
const nameTip = it => { nameIndex(); const t = it && NAME_BY.get(it.id); return t ? (Array.isArray(t) ? t : [t, []]) : null; };
const nameOf = it => (nameTip(it) || [null])[0];
const nameHtml = (it, cls = "nmq") => { const s = nameOf(it); return s ? "<span class='" + cls + "'><b>Its name</b> " + esc(s) + "</span>" : ""; };
// Places a Name decoder covers, in its order (states first, then the cities it lists).
const decoderItems = d => (d.places || []).map(([co, n]) => BYID.get("r-" + slug(co) + "-" + slug(n)) || BYID.get("c-" + slug(co) + "-" + slug(n))).filter(Boolean);
const nameRegions = co => regionsOf(co).filter(nameOf).sort((a, b) => (course(co).order.get(a.id) ?? 1e9) - (course(co).order.get(b.id) ?? 1e9));
const spotHtml = (it, cls = "spot") => { const s = spotOf(it); return s ? "<span class='" + cls + "'><b>Spot it</b> " + esc(s[0]) + "</span>" : ""; };
/* Labels of nearby markers move above, below or to the left of their dots until none covers another. */
const PUT = ["", "up", "dn", "lf"];
function untangle() {
  if (map.isMoving()) return;
  const all = [...document.querySelectorAll(".lm,.cd")].filter(el => el.querySelector("span") && el.style.opacity !== "0"); if (!all.length) return;
  const taken = [...document.querySelectorAll(".ans .tip,.ans .dot")].map(el => el.getBoundingClientRect()), L0 = stageLeft(), W = innerWidth;
  const read = all.map(el => { const i = el.querySelector("i").getBoundingClientRect(), s = el.querySelector("span"); return { el, x: i.left + i.width / 2, y: i.top + i.height / 2, w: s.offsetWidth, h: s.offsetHeight }; });
  read.forEach(m => {
    const at = { "": [m.x + 11, 0], up: [m.x + 11, -17], dn: [m.x + 11, 17], lf: [m.x - 11 - m.w, 0] };
    let best = "", low = Infinity;
    for (const k of PUT) {
      const l = at[k][0], t = m.y + at[k][1] - m.h / 2, r = l + m.w, b = t + m.h;
      let over = Math.max(0, r - W + 6) * m.h + Math.max(0, L0 - l) * m.h;
      for (const o of taken) over += Math.max(0, Math.min(r, o.right) - Math.max(l, o.left)) * Math.max(0, Math.min(b, o.bottom) - Math.max(t, o.top));
      if (over < low - 1) { low = over; best = k; }
      if (!over) break;
    }
    PUT.forEach(k => k && m.el.classList.toggle(k, k === best));
    const l = at[best][0], t = m.y + at[best][1] - m.h / 2; taken.push({ left: l, right: l + m.w, top: t, bottom: t + m.h });
  });
}
map.on("moveend", untangle);
let spotMarks = [];
function spotHide() { spotMarks.forEach(m => m.remove()); spotMarks = []; G.src("spot", EMPTY); }
function spotShow(it, s = spotOf(it)) { // draws the landmarks; returns their points so the camera can include them
  spotHide();
  if (!s || !s[1]) return [];
  const pts = [], lines = [];
  const add = (ll, text) => { const el = mkEl("lm", "<i></i><span>" + esc(text) + "</span>"); spotMarks.push(new maplibregl.Marker({ opacityWhenCovered: "0", element: el, anchor: "left", offset: [-6, 0] }).setLngLat(ll).addTo(map)); };
  for (const m of s[1]) {
    if (typeof m[0] === "string") {
      const cs = m[1]; lines.push({ type: "Feature", geometry: { type: "LineString", coordinates: cs }, properties: {} });
      const a = cs[0], b = cs[cs.length - 1]; add([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m[0]); pts.push(...cs);
    } else { add([m[0], m[1]], m[2]); pts.push([m[0], m[1]]); }
  }
  G.src("spot", { type: "FeatureCollection", features: lines });
  requestAnimationFrame(untangle);
  return pts;
}
const SPOT_CONTS = ["North America", "South America", "Europe", "Africa", "Asia", "Oceania"];
function spotTourItems(spec) {
  if (spec.cities) return spotItems(it => it.kind === "city").sort((a, b) => a.co.localeCompare(b.co) || b.pop - a.pop);
  if (spec.cont) return spotItems(it => it.kind === "country" && (COUNTRY.get(it.n) || {}).cont === spec.cont).sort((a, b) => cenOf(a)[0] - cenOf(b)[0]);
  const C = course(spec.co);
  return spotItems(it => it.kind === "region" && it.co === spec.co).sort((a, b) => (C.order.get(a.id) ?? 1e9) - (C.order.get(b.id) ?? 1e9));
}

/* ================= learn: the Learn tab ================= */
let learnY = 0, learnCo = null, learnFilter = "", courseFlown = null; // the course the globe last flew to
const METHOD = [
  ["Small groups, not lists.", "You hold about 4 to 7 new things at once, so every country is split into named groups of neighbors."],
  ["Anchor, then neighbors.", "Each group starts with its biggest or best-known place. Every next one is learned by what it touches: \"Vermont is just west of New Hampshire.\""],
  ["A picture for each shape.", "Michigan is a mitten, Oklahoma a frying pan, Italy a boot. The stranger the picture, the better it sticks."],
  ["Say the sequence.", "Rows and coastlines become chains: Washington, Oregon, California down the coast. Short phrases lock the order in."],
  ["Test early.", "Trying to recall, even when you miss, builds memory faster than rereading. Each lesson goes Meet, Find (outlines on), Recall (outlines off)."],
  ["Mix in old groups.", "Recall slips in places from earlier groups, so you learn to tell them apart, not just repeat the last few."],
  ["Fix mix-ups directly.", "Wayfinder notices which places you confuse and drills them side by side."],
  ["Use landmarks.", "Borders often follow things you can see from above: rivers, lakes, coasts, ruler-straight survey lines. Spot it tips point them out with teal markers, so you find the place by looking, not guessing."],
  ["Hang cities on states.", "In a country's course, learn the states first. City lessons then ask which state each city is in before you place it, so the two stick together. Japan and Russia skip the states and go straight to the cities, along lines like the Volga."],
  ["Review right before you forget.", "Learned places come back in Review after 1, 3, 7, 21 and 60 days."]
];
const natKey = ni => "~nature|" + NAT_SETS[ni].n;
function lessonLabel(spec) {
  if (spec.kind === "nat") return NAT_SETS[spec.ni].n;
  if (spec.kind === "test") return "Map test";
  if (spec.kind === "ctest") return "City map test";
  const C = course(spec.co), g = C.groups[spec.gi];
  return g.name + (spec.kind === "c" && !C.cf ? " cities" : "");
}
function renderLearn() {
  const P = $("pane-learn");
  if (learnCo && COUNTRY.has(learnCo)) return renderCourse(P, learnCo);
  learnCo = null;
  const pairs = confPairs().slice(0, 5);
  const cos = [...REGIONS_BY_CO.keys()].filter(co => regionsOf(co).length >= 3);
  const prog = co => { const C = COURSES.get(co); if (!C) return { done: 0, total: 0 }; if (C.cf) { const l = C.groups.filter(g => g.kind !== "r"); return { done: l.filter(g => lessonDone(co, g, g.kind)).length, total: l.length }; } const cl = C.groups.filter(g => g.cities.length); return { done: C.groups.filter(g => lessonRec(co, g, "r")).length + cl.filter(g => lessonRec(co, g, "c")).length, total: C.groups.length + cl.length }; };
  const masteredIn = co => { const rs = cityFirst(co) ? citiesOf(co) : regionsOf(co); return [rs.filter(r => status(rec(r.id)) === "mastered").length, rs.length]; };
  const started = co => Object.keys(S.learn.les).some(k => k.startsWith(co + "|")) || S.learn.test[co];
  cos.forEach(co => course(co));
  cos.sort((a, b) => (!!started(b) - !!started(a)) || (!!LEARN[b] - !!LEARN[a]) || (REGION_TIER1.has(b) - REGION_TIER1.has(a)) || regionsOf(b).length - regionsOf(a).length);
  const list = learnFilter.trim() ? findCountries(cos, learnFilter) : cos;
  if (learnPage) {
    const body = { train: trainSection, nature: natSection, spots: spotSection, names: nameSection, mix: mixSection, method: methodSection }[learnPage];
    P.innerHTML = "<h1>" + LPAGE[learnPage] + "</h1>" + body();
    return;
  }
  const nav = (id, key, t, d, n) => "<button class='item' data-lpage='" + id + "'>" + key + "<span class='nm'>" + t + "<small>" + d + "</small></span>" + (n ? "<em>" + n + "</em>" : "") + ICON.chev + "</button>";
  const searching = !!learnFilter.trim(), cc = courseCo(), nx = nextLesson(cc), cp = prog(cc);
  const next = searching || !lessonsIn(cc) ? "" : "<div class='upnext'><div class='top'><span class='flag' aria-hidden='true'>" + flag(cc) + "</span><span><small>" + esc(cc) + ", " + (nx ? cp.done + " of " + cp.total + " lessons done" : "course complete") + "</small><b>" + (nx ? esc(lessonLabel(nx)) : "All done here") + "</b></span></div>" +
    "<span class='minibar'><i style='width:" + Math.round(100 * cp.done / (cp.total || 1)) + "%'></i></span>" +
    "<div class='acts'><button class='go' " + (nx ? "id='lNext'>" + (nx.kind === "test" || nx.kind === "ctest" ? "Start test" : "Start lesson") : "data-open='" + esc(cc) + "'>Open course") + "</button>" + (nx ? "<button class='ghost' data-open='" + esc(cc) + "'>All lessons</button>" : "") + "</div></div>";
  const row = co => { const p = prog(co), t = S.learn.test[cityFirst(co) ? cityTestKey(co) : co], [m, n] = masteredIn(co); return "<button class='crow' data-open='" + esc(co) + "'>" + flagHtml(co) + "<span class='nm'>" + esc(co) + "<small>" + (p.done ? p.done + " of " + p.total + " lessons" + (t ? ", test best " + t.best + "%" : "") : n + " " + (cityFirst(co) ? "cities" : pl(course(co).tw))) + "</small></span>" + (m ? "<em>" + Math.round(100 * m / n) + "%</em>" : "") + ICON.chev + "</button>"; };
  const part = (t, l) => l.length ? "<h4>" + t + "</h4><div class='group has'>" + l.map(row).join("") + "</div>" : "";
  P.innerHTML = "<h1>Learn</h1><label class='field'>" + ICON.find + "<input id='lfilter' type='search' placeholder='Find a country' aria-label='Find a country' value='" + esc(learnFilter) + "' autocomplete='off' autocorrect='off'></label>" + (searching ? "" : "<div class='group withgl' style='margin-top:14px'>" + nav("train", glyph("train", "#3d6df0"), "MapTap training", trainLevel() ? "Level " + trainLevel() + ", " + LEVELS[trainLevel()][0].toLowerCase() : "Find your level and train it daily") + "</div>") + next +
    (searching ? (list.length ? "<div class='group has' style='margin-top:14px'>" + list.map(row).join("") + "</div>" : emptyHtml("No course matches that.")) :
    part("Started", list.filter(started)) + "<h4>Memory tools</h4><div class='group withgl'>" +
    (NAT_SETS.length ? nav("nature", glyph("nature"), "Nature", "Rivers, seas and mountains", NAT_SETS.filter((x, i) => S.learn.les[natKey(i)]).length + "/" + NAT_SETS.length) : "") +
    (pairs.length ? nav("mix", glyph("swap", "#d94f7c"), "Your mix-ups", "Places you confuse, side by side", confPairs().length) : "") +
    nav("spots", glyph("region", "#169c9c"), "Landmark tours", "Find places by rivers, lakes and coasts") +
    (NAMES.decoders ? nav("names", glyph("letters", "#cf7a1c"), "Name decoder", "Names that say where they are") : "") +
    nav("method", glyph("bulb", "#2a76f3"), "How to memorize places", "The method behind every lesson") + "</div>" +
    part("With memory tricks", list.filter(co => !started(co) && LEARN[co])) + part("More countries", list.filter(co => !started(co) && !LEARN[co])));
  const lf = $("lfilter"); lf.addEventListener("input", () => { learnFilter = lf.value; const pos = lf.selectionStart, y = P.scrollTop; renderLearn(); P.scrollTop = y; const n = $("lfilter"); n.focus({ preventScroll: true }); n.setSelectionRange(pos, pos); });
}
const methodSection = () => "<ol class='boxed method'>" + METHOD.map(([a, b]) => "<li><b>" + a.replace(/\.$/, "") + "</b>" + b + "</li>").join("") + "</ol>";
function nameSection() {
  const ds = (NAMES.decoders || []).map((d, i) => [d, i, decoderItems(d).length]).filter(x => x[2]);
  if (!ds.length) return "";
  return "<p class='intro'>Many names spell out where they are: Uttar Pradesh is the Northern Province, Hebei is North of the River. Learn a word part once and it places dozens of states for you.</p><div class='group'>" +
    ds.map(([d, i, n]) => "<button class='crow' data-names='" + i + "'><span class='nm'>" + esc(d.t) + "</span><em>" + n + "</em>" + ICON.chev + "</button>").join("") + "</div>";
}
function mixSection() {
  if (!confPairs().length) return emptyHtml("Nothing mixed up right now.");
  return "<p class='intro'>Wayfinder notices which places you swap. See each pair side by side, then practice telling them apart.</p><div class='group'>" +
    confPairs().slice(0, 12).map(p => "<div class='crow'><span class='nm'>" + esc(short(p.a.n)) + " and " + esc(short(p.b.n)) + "<small>" + esc(p.a.co) + "</small></span><em>" + (p.n === 1 ? "once" : p.n + " times") + "</em></div>").join("") + "</div><div class='btnrow'><button class='go' id='lMix'>Practice my mix-ups</button></div>";
}
function natSection() {
  return "<p class='intro'>Seas, straits, deserts and islands: the map underneath the borders. Each place comes with a line to remember it by.</p><div class='group'>" +
    NAT_SETS.map((x, i) => { const d = S.learn.les[natKey(i)]; return "<button class='crow' data-natset='" + i + "'><span class='nm'>" + esc(x.n) + "<small>" + plural(x.items.length, "place") + "</small></span>" + (d ? "<em>" + d.acc + "%</em>" : "") + ICON.chev + "</button>"; }).join("") + "</div>";
}
function spotSection() {
  const row = (attrs, label, n) => n ? "<button class='crow' " + attrs + ">" + (COUNTRY.has(label) ? flagHtml(label) : "") + "<span class='nm'>" + esc(label) + "</span><em>" + n + "</em>" + ICON.chev + "</button>" : "";
  const regCos = Object.keys(SPOT.regions || {}).filter(co => COUNTRY.has(co));
  return "<p class='intro'>Borders often follow something you can see from above: a river, a lake, a ruler-straight line. Take a tour, and the same tips return whenever you miss one.</p>" +
    "<h4>States and provinces</h4><div class='group has'>" + regCos.map(co => row("data-tour-co='" + esc(co) + "'", co, spotTourItems({ co }).length)).join("") + "</div>" +
    "<h4>Countries and cities</h4><div class='group'>" + SPOT_CONTS.map(c => row("data-tour-cont='" + esc(c) + "'", c, spotTourItems({ cont: c }).length)).join("") + row("data-tour-cities", "Cities", spotTourItems({ cities: true }).length) + "</div>";
}
function renderCourse(P, co) {
  if (courseFlown !== co || S.learn.cur !== co) { courseFlown = S.learn.cur = co; save(); homeView(1300); }
  const C = course(co), nx = nextLesson(co), t = S.learn.test[co];
  const rs = regionsOf(co);
  const mast = l => l.filter(i => status(rec(i.id)) === "mastered").length + " of " + l.length;
  const cl = cityLessons(co), cs = citiesOf(co), ct = S.learn.test[cityTestKey(co)];
  const bar = (name, gs, k, l, t) => "<div class='boxed'><span class='legend' style='display:block'><span>" + name + "<b>" + mast(l) + " mastered</b></span></span><span class='minibar'><i style='width:" + Math.round(100 * l.filter(i => status(rec(i.id)) === "mastered").length / (l.length || 1)) + "%'></i></span>" + (t ? "<p class='muted' style='padding:0'>Best map test " + t.best + "%</p>" : "") + "</div>";
  const btn = (gi, k, l, r, n, pri) => "<button data-les='" + gi + "' data-k='" + k + "'" + (pri ? " class='pri'" : "") + ">" + l + " <em" + (r ? " class='ok'" : "") + ">" + (r ? r.acc + "%" : n) + "</em></button>";
  const tool = (attrs, cls, label, n, w) => n ? "<button class='item' " + attrs + ">" + (cls ? glyph("region", "#169c9c") : glyph("letters", "#cf7a1c")) + "<span class='nm'>" + label + "</span><em>" + plural(n, w) + "</em>" + ICON.chev + "</button>" : "";
  const tools = tool("data-tour-co='" + esc(co) + "'", " sp", "Landmark tour", spotTourItems({ co }).length, "tip") + tool("data-names-co='" + esc(co) + "'", "", "What the names mean", nameRegions(co).length, "name");
  if (C.cf) {
    const row = (g, gi) => { const r = lessonDone(co, g, g.kind), up = nx && nx.gi === gi, all = g.kind === "c" ? g.cities : g.items, n = C.groups.slice(0, gi).filter(x => (x.kind === "r") === (g.kind === "r")).length + 1;
      return "<div class='lesson" + (up ? " nextup" : "") + "'><div class='lh'><span class='num" + (r ? " done" : "") + "'>" + (r ? ICON.check : n) + "</span><span class='lt'>" + esc(g.name) + "<small>" + all.map(i => esc(short(bareName(i).replace(/\s+/g, " ")))).join(", ") + "</small></span></div><div class='lb'><button data-les='" + gi + "' data-k='" + g.kind + "'" + (up ? " class='pri'" : "") + ">" + (r ? r.known ? "You know these" : "Again" : "Learn") + " <em" + (r ? " class='ok'" : "") + ">" + (r && !r.known ? r.acc + "%" : all.length) + "</em></button></div></div>"; };
    const list = k => C.groups.map((g, gi) => (g.kind === "r") === k ? row(g, gi) : "").join("");
    P.innerHTML = "<h1>" + (flag(co) ? flag(co) + " " : "") + esc(co) + "</h1><p class='intro'>" + esc(C.intro) + "</p>" +
      (nx ? "<button class='go big' id='lNext' style='margin-bottom:14px'>" + (nx.kind === "ctest" ? "Take the city test" : "Start " + esc(lessonLabel(nx))) + "</button>" : "") +
      bar("Cities", cl, "c", cs, ct) + "<h4>Lessons</h4><div class='group'>" + list(false) + "</div>" +
      "<h4>Never heard of it?</h4><p class='muted' style='margin-top:0'>" + esc(C.guess[0]) + "</p><div class='group' style='margin-top:12px'>" + C.guess[1].map(([a, b, d]) => "<div class='crow'><span class='nm'>" + esc(a) + (d ? "<small>" + esc(d) + "</small>" : "") + "</span><em>" + esc(b) + "</em></div>").join("") + "</div>" +
      "<h4>Check yourself</h4><p class='muted' style='margin-top:0'>The city test asks for all " + cs.length + " cities in random order and fills the map in as you go. Aim for 90% on the first try.</p>" +
      "<div class='btnrow'><button class='ghost' id='lCTest'>City test</button><button class='ghost' id='lPractice'>Play Endless here</button></div>" +
      (C.bonus ? "<h4>Bonus: the " + esc(pl(C.tw)) + "</h4><p class='muted' style='margin-top:0'>" + esc(C.bonus) + "</p><div class='group'>" + list(true) + "</div>" +
        (tools ? "<div class='group withgl' style='margin-top:14px'>" + tools + "</div>" : "") + "<div class='btnrow'><button class='ghost' id='lTest'>Map test, all " + rs.length + " " + esc(pl(C.tw)) + "</button></div>" : "");
    return;
  }
  P.innerHTML = "<h1>" + (flag(co) ? flag(co) + " " : "") + esc(co) + "</h1><p class='intro'>" + esc(C.intro) + "</p>" +
    (nx ? "<button class='go big' id='lNext' style='margin-bottom:14px'>" + (nx.kind === "test" ? "Take the map test" : nx.kind === "ctest" ? "Take the city test" : "Start " + esc(lessonLabel(nx))) + "</button>" : "") +
    "<div style='display:grid;gap:10px'>" + bar(cap1(pl(C.tw)), C.groups, "r", rs, t) + (cl.length ? bar("Cities", cl, "c", cs, ct) : "") + "</div>" +
    "<h4>Lessons</h4><div class='group'>" + C.groups.map((g, gi) => {
      const r = lessonRec(co, g, "r"), c = lessonRec(co, g, "c"), up = nx && nx.gi === gi, all = r && (c || !g.cities.length);
      return "<div class='lesson" + (up ? " nextup" : "") + "'><div class='lh'><span class='num" + (all ? " done" : "") + "'>" + (all ? ICON.check : gi + 1) + "</span><span class='lt'>" + esc(g.name) + "<small>" + g.items.map(i => esc(short(i.n))).join(", ") + "</small></span></div>" +
        "<div class='lb'>" + btn(gi, "r", cap1(pl(C.tw)), r, g.items.length, up && nx.kind === "r") + (g.cities.length ? btn(gi, "c", "Cities", c, g.cities.length, up && nx.kind === "c") : "") + "</div></div>";
    }).join("") + "</div>" +
    (tools ? "<h4>Memory tools</h4><div class='group withgl'>" + tools + "</div>" : "") +
    "<h4>Check yourself</h4><p class='muted' style='margin-top:0'>The map test asks for all " + rs.length + " " + esc(pl(C.tw)) + " in random order and fills the map in as you go. " + (cl.length ? "The city test does the same for " + cs.length + " cities. " : "") + "Aim for 90% on the first try.</p>" +
    "<div class='btnrow'><button class='" + "ghost" + "' id='lTest'>Map test</button>" + (cl.length ? "<button class='" + "ghost" + "' id='lCTest'>City test</button>" : "") + "</div><div class='btnrow' style='margin-top:8px'><button class='ghost' id='lPractice'>Play Endless here</button></div>";
}
$("pane-learn").addEventListener("click", e => {
  const t = e.target, P = $("pane-learn");
  const op = t.closest("[data-open]"); if (op) { learnY = P.scrollTop; learnCo = op.dataset.open; renderPage("push"); return; }
  if (t.closest("#lNext")) { startLesson(nextLesson(learnCo || courseCo())); return; }
  const pg = t.closest("[data-lpage]"); if (pg) { learnY = P.scrollTop; learnPage = pg.dataset.lpage; renderPage("push"); return; }
  if (t.closest("#lMix")) { startLesson({ kind: "mix" }); return; }
  const nt = t.closest("[data-names],[data-names-co]");
  if (nt) { startLesson(nt.dataset.namesCo ? { kind: "names", co: nt.dataset.namesCo } : { kind: "names", di: +nt.dataset.names }); return; }
  const ns = t.closest("[data-natset]"); if (ns) { startLesson({ kind: "nat", ni: +ns.dataset.natset }); return; }
  const tr = t.closest("[data-tour-co],[data-tour-cont],[data-tour-cities]");
  if (tr) { startLesson(tr.dataset.tourCo ? { kind: "spot", co: tr.dataset.tourCo } : tr.dataset.tourCont ? { kind: "spot", cont: tr.dataset.tourCont } : { kind: "spot", cities: true }); return; }
  const l = t.closest("[data-les]"); if (l) { startLesson({ co: learnCo, gi: +l.dataset.les, kind: l.dataset.k }); return; }
  if (t.closest("#lTest")) { startLesson({ co: learnCo, kind: "test" }); return; }
  if (t.closest("#lCTest")) { startLesson({ co: learnCo, kind: "ctest" }); return; }
  if (t.closest("#lPractice")) { const co = learnCo; S.set.countries = [co]; if (!S.set.kinds.includes("city")) S.set.kinds.push("city"); save(); setMode("endless"); toast("Playing " + co); }
});

/* ================= learn: running a lesson ================= */
let L = null, lDone = null, lMarks = [], lTimer = 0;
const STEP_NAME = { meet: "Meet", state: "Which state", find: "Find", recall: "Recall", test: "Map test" };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function startLesson(spec) {
  if (!DATA_OK || !spec) return;
  leaveHome(); closeLayers();
  clearTimeout(autoT); clearTimeout(lTimer);
  Q = null; G.clear(); lClear(true);
  mode = S.mode = "learn"; studySel = null; session = { n: 0, sum: 0, streak: 0 };
  let items, title, sub, steps, C = null, g = null, review = [], screens = null;
  if (spec.kind === "mix") {
    const pairs = confPairs().slice(0, 4); if (!pairs.length) { goHome(); return toast("No mix-ups yet"); }
    items = [...new Set(pairs.flatMap(p => [p.a, p.b]))];
    title = "Mix-ups"; sub = "Tell them apart"; steps = ["meet", "find", "recall"];
    screens = pairs.map(p => ({ pair: p }));
  } else if (spec.kind === "train") {
    const R = trainRun(); if (!R) return goHome("play");
    items = R.miss.map(id => BYID.get(id)); title = "New places"; sub = R.name || R.reg; steps = ["meet", "recall"];
  } else if (spec.kind === "test") {
    C = course(spec.co); items = shuffle(regionsOf(spec.co)); title = spec.co; sub = "Map test"; steps = ["test"];
  } else if (spec.kind === "ctest") {
    C = course(spec.co); items = citiesOf(spec.co); title = spec.co + " cities"; sub = "City map test"; steps = ["test"];
  } else if (spec.kind === "spot") {
    if (spec.co) C = course(spec.co);
    items = spotTourItems(spec); title = "Landmark tour"; sub = spec.co || (spec.cont ? "Countries in " + spec.cont : "Cities"); steps = ["meet"];
  } else if (spec.kind === "names") {
    const d = spec.co ? null : (NAMES.decoders || [])[spec.di]; if (!spec.co && !d) return;
    if (spec.co) C = course(spec.co);
    items = spec.co ? nameRegions(spec.co) : decoderItems(d); title = "Name decoder"; sub = spec.co || d.lang; steps = ["meet"];
  } else if (spec.kind === "nat") {
    const set = NAT_SETS[spec.ni]; if (!set) return;
    items = spec.items || set.items; title = set.n; sub = spec.items ? "Your misses" : "Nature"; steps = ["meet", "find", "recall"];
  } else if (spec.kind === "miss") {
    C = course(spec.co); items = spec.items; title = "Your misses"; sub = spec.co; steps = ["meet", "find", "recall"];
  } else {
    C = course(spec.co); g = C.groups[spec.gi]; if (!g) return;
    items = spec.kind === "c" ? g.cities : g.items; title = lessonLabel(spec); sub = spec.co; steps = ["meet", "find", "recall"];
    // interleave up to 3 places from earlier finished groups into Recall
    const earlier = C.groups.slice(0, spec.gi).filter(x => lessonDone(spec.co, x, spec.kind));
    let old = earlier.flatMap(x => spec.kind === "c" ? x.cities : x.items);
    if (C.cf && spec.kind === "c") { const d = new Map(old.map(c => [c, Math.min(...items.map(i => gdist(cenOf(i), cenOf(c))))])); old = old.sort((a, b) => d.get(a) - d.get(b)).slice(0, 6); } // from nearby, or the view would zoom out to all of Russia
    review = shuffle(old).slice(0, 3);
  }
  if (!items.length) { goHome(); return toast("Nothing to learn here yet"); }
  // City lessons first tie each city to its state, which also brings the group's states back to mind.
  const cf = !!(C && C.cf) && items[0].kind === "city"; // these cities don't hang on states
  const states = items[0].kind === "city" && spec.kind !== "train" && !cf ? [...new Set((g ? g.items : []).concat(items.map(stateOf)).filter(Boolean))] : [];
  if (!cf && steps.includes("find") && new Set(items.map(stateOf).filter(Boolean)).size > 1) steps.splice(1, 0, "state");
  if (spec.co) { S.learn.cur = spec.co; save(); }
  // Alaska and Hawaii would shrink the other Pacific states to nothing, so practice frames the mainland and says what's off screen.
  const main = spec.co && COUNTRY.get(spec.co).main, off = main ? states.filter(s => !inBox(main, labelPt(s))) : [], far = off.length < states.length ? off : [];
  L = { cf, spec, C, g, items, states, far, review, title, sub, steps, si: -1, screens, isCity: items[0].kind === "city" || spec.kind === "train", train: spec.kind === "train", isCountry: items[0].kind === "country" || items[0].kind === "nature" || items[0].kind === "isle", tour: spec.kind === "spot" || spec.kind === "names", names: spec.kind === "names", co: spec.co || null, t0: Date.now(), first: new Map(), misses: [] };
  lOpen();
  lNextStep();
}
function lOpen() { lDone = null; leaveHome(); }
const listOf = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
// "Charleston (West Virginia)" names its state because South Carolina has a bigger one. Where the state is already said, or is the question, leave it out.
const bareName = c => c.kind === "city" && c.a1 && c.n.endsWith(" (" + c.a1 + ")") ? c.n.slice(0, -c.a1.length - 3) : c.n;
// "Which state is Charleston in?" has no fair answer when the lesson has both Charlestons.
const askState = (c, all) => stateOf(c) && !all.some(o => o !== c && bareName(o) === bareName(c));
const stateOf = c => c.kind === "city" && c.a1 ? regionByName(c.co, c.a1) : null;
function lClear(keepMode) {
  clearTimeout(lTimer);
  lMarks.forEach(m => m.remove()); lMarks = []; spotHide(); whereShow(null);
  G.src("lrn", EMPTY);
  $("backBtn").hidden = true;
  $("skipBtn").textContent = "Show me"; G.noLine();
  if (!keepMode) L = null;
}
function lExit() { goHome(L && L.train ? "play" : "learn"); }
function lNextStep() {
  L.si++;
  if (L.si >= L.steps.length) return lFinish();
  L.step = L.steps[L.si];
  relief.sync(); // practice is always on the flat globe
  if (L.step === "meet") {
    L.screens = L.screens && L.screens[0] && L.screens[0].pair ? L.screens : [{ overview: true }].concat(L.items.map(it => ({ it })));
    if (L.spec.kind === "miss" || L.train) L.screens = L.items.map(it => ({ it }));
    L.mi = 0; return lMeet();
  }
  L.queue = L.step === "recall" ? shuffle(L.items.concat(L.review)) : shuffle(L.step === "state" ? L.items.filter(c => askState(c, L.items)) : L.items);
  L.first = new Map(); L.misses = [];
  L.total = L.queue.length; L.done = new Set(); L.fb = null; L.cur = null;
  if (L.step === "test") L.t0 = Date.now();
  lFit(1100);
  lAsk();
}
function lFitBounds() {
  const pts = [];
  // Alaska's box crosses the date line, so shift each box to the same side of the world as the first one.
  const addBox = b => { const [[w, s], [e, n]] = boundsLL(b), ref = pts.length ? (pts[0][0] + pts[1 % pts.length][0]) / 2 : 0, k = pts.length ? 360 * Math.round((ref - (w + e) / 2) / 360) : 0; pts.push([w + k, s], [e + k, n]); };
  const add = it => addBox(it.kind === "city" ? [it.lon, it.lat, it.lon, it.lat] : it.box);
  const near = c => !L.far.includes(stateOf(c));
  if (L.train) regionPoints(regOf(L.cur || L.items[0])).forEach(([x, y]) => addBox([x, y, x, y]));
  else if (L.cf && L.step !== "test") L.items.concat(L.step === "recall" ? L.review : []).forEach(c => addBox([c.lon - 1.5, c.lat - 1, c.lon + 1.5, c.lat + 1])), L.step === "meet" && lStops().forEach(m => addBox([...m.ll, ...m.ll]));
  else if (L.isCity && L.step === "recall") { L.items.concat(L.review).filter(near).forEach(c => { add(c); const st = stateOf(c); if (st) add(st); }); }
  else if (L.step === "test" || L.step === "recall") {
    const cos = [...new Set(L.items.concat(L.review).map(i => i.co))];
    cos.forEach(co => { const c = COUNTRY.get(co); if (c) addBox(c.main); });
    if (L.step === "recall") L.items.concat(L.review).forEach(add);
  } else if (L.step === "meet" && L.screens[L.mi] && L.screens[L.mi].pair) { const p = L.screens[L.mi].pair; add(p.a); add(p.b); }
  else {
    const all = !L.isCity;
    L.items.filter(c => all || near(c)).forEach(add);
    if (L.isCity) L.states.filter(s => all || !L.far.includes(s)).forEach(add);
  }
  const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
  return lb;
}
function lFit(ms) { if (!L) return; G.fitLL(lFitBounds(), ms, L.isCity ? 10 : 8); }
function lLayers() {
  ["ref", "dots", "prog-region", "prog-country"].forEach(id => vis(id, false));
  applyBase(false); vis("countries", S.opt.borders !== "off");
  const cityClose = L && L.isCity && !L.train && !L.cf && L.step === "meet" && L.screens && L.screens[L.mi] && L.screens[L.mi].it; // zoomed into one city: the simplified state lines would cut through it
  const showLines = L && !L.isCountry && !cityClose && (L.step === "meet" || L.step === "state" || L.step === "find" || L.step === "test" || (L.isCity && L.step === "recall"));
  vis("lrn-fill", !cityClose); vis("lrn-line", !cityClose);
  if (showLines && L.cf) vis("states", false);
  else if (showLines && L.co) { vis("states", true); filt("states", ["==", ["get", "co"], L.co]); }
  else if (showLines) { vis("states", true); filt("states", L.train ? ["in", ["get", "co"], ["literal", L.items.map(c => c.co).filter(co => NAMES_STATE.has(co))]] : null); }
  else vis("states", false);
}
function lSetMarks(list) {
  lMarks.forEach(m => m.remove()); lMarks = [];
  for (const m of list) {
    let el;
    if (m.dot) { el = mkEl("cd" + (m.cls ? " " + m.cls : ""), "<i></i>" + (m.text ? "<span>" + esc(m.text) + "</span>" : "")); lMarks.push(new maplibregl.Marker({ opacityWhenCovered: "0", element: el, anchor: "left", offset: [-7, 0] }).setLngLat(m.ll).addTo(map)); }
    else { el = mkEl("lbl" + (m.cls ? " " + m.cls : ""), esc(m.text)); const mk = new maplibregl.Marker({ opacityWhenCovered: "0", element: el, anchor: "center" }).setLngLat(m.ll).addTo(map); mk._lbl = true; lMarks.push(mk); }
  }
  declutter(); untangle();
}
// Keep lesson labels from piling on top of each other: city dots stay put; place names slide just above or
// below their spot, highlighted ones first, and a label with no free room hides until you zoom in.
function declutter() {
  const box = el => el.getBoundingClientRect(), placed = [], pad = 3;
  const hit = r => placed.some(q => r.left < q.right + pad && r.right > q.left - pad && r.top < q.bottom + pad && r.bottom > q.top - pad);
  for (const m of lMarks) if (!m._lbl) placed.push(box(m.getElement()));
  for (const m of spotMarks) placed.push(box(m.getElement()));
  const lbls = lMarks.filter(m => m._lbl).sort((a, b) => (/chip|lg/.test(b.getElement().className) ? 1 : 0) - (/chip|lg/.test(a.getElement().className) ? 1 : 0));
  for (const m of lbls) { m.setOffset([0, 0]); m.getElement().style.visibility = ""; }
  for (const m of lbls) {
    const el = m.getElement(), r0 = box(el), h = r0.height + 2;
    let ok = false;
    for (const dy of [0, -h, h, -2 * h, 2 * h]) {
      const r = { left: r0.left, right: r0.right, top: r0.top + dy, bottom: r0.bottom + dy };
      if (!hit(r)) { m.setOffset([0, dy]); placed.push(r); ok = true; break; }
    }
    if (!ok && !/chip/.test(el.className)) el.style.visibility = "hidden";
  }
}
map.on("moveend", () => { if (lMarks.length) declutter(); });
function lShapes(list) { // [item, fill color, fill opacity, line color, line width]
  G.src("lrn", { type: "FeatureCollection", features: list.map(([it, c, o, lc, w, lo]) => ({ type: "Feature", geometry: it.f.geometry, properties: { c, o, lc: lc || c, w: w || 2, lo: lo == null ? 0.95 : lo } })) });
}
function lCard(name, tagText, at) { // at: where the place is; without it, the name of the lesson
  setCard(name, at || L.sub, tagText === L.sub ? "" : tagText, "lrn");
  const part = L.step === "meet" ? L.mi / Math.max(1, L.screens.length - 1) : L.done ? L.done.size / (L.total || 1) : 0;
  if (L.train) return trainSteps((L.si + (L.step === "meet" ? L.mi / L.screens.length : part)) / L.steps.length);
  paintSteps(L.steps.map((s, i) => [i < L.si ? 1 : i === L.si ? part : 0, i < L.si ? "var(--tint)" : "#fff"]));
}
function lBar({ msg, go, back = false, pass = false, ask = false }) {
  setBar({ msg, go, goOn: !!go, ask, prompt: ask, skip: ask });
  $("backBtn").hidden = !back; $("passBtn").hidden = !pass;
  hud();
}
const SEP = "<i class='sep'></i>";
const dotted = s => esc(s).replace(/\S+$/, w => "<span style='white-space:nowrap'>" + w + SEP + "</span>"); // text and its dot; a line never starts with the dot
function infoHtml(it, opts = {}) {
  const inf = infoOf(it);
  return "<span class='hook'>" + esc(inf.hook) + "</span>" + spotHtml(it) + nameHtml(it) + (opts.noFacts ? "" : "<span class='facts'>" + [inf.rel].concat(inf.facts).filter(Boolean).map(f => esc(f.replace(/\.$/, ""))).join(SEP) + "</span>");
}
// Opens a city lesson from the states it hangs on.
function cityIntro() {
  if (L.cf) return L.g.tip;
  const big = L.items[0], known = L.g && lessonRec(L.co, L.g, "r"), w = L.states.length === 1 ? L.C.tw : pl(L.C.tw);
  return (known ? "You know " + (L.states.length === 1 ? "this " : "these ") + w + ". Now hang the cities on them" : "Each city hangs on one of these " + w) + ", starting with the biggest, " + big.n.replace(/\s+/g, " ") + (stateOf(big) && short(stateOf(big).n) !== big.n ? " in " + short(stateOf(big).n) : "") + ".";
}
// Close up on a city its state no longer fits on screen, so a small map keeps showing where in the state you are.
function whereShow(it) {
  const st = it && !(L && L.cf) && stateOf(it), el = $("where"); el.hidden = !st; if (!st) return;
  const p = d3.geoMercator().rotate([-labelPt(st)[0], 0]).fitExtent([[8, 8], [92, 92]], st.f), [x, y] = p([it.lon, it.lat]);
  const ring = r => "M" + r.map(c => p(c).map(v => v.toFixed(1)).join(" ")).join("L") + "Z", g = st.f.geometry;
  const d = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map(q => q.map(ring).join("")).join("");
  el.innerHTML = "<svg viewBox='0 0 100 100' aria-hidden='true'><path d='" + d + "'/><circle cx='" + x.toFixed(1) + "' cy='" + y.toFixed(1) + "' r='5.5'/></svg><span>" + esc(short(st.n)) + "</span>";
}
// The river or railway a group of cities is strung on, and the stops on it that other lessons teach.
const lLine = () => L.cf && L.g && L.g.line ? [[{ f: { geometry: L.g.line } }, "#4de0d0", 0, "#4de0d0", 3, 0.75]] : [];
const lStops = () => L.cf && L.g ? (L.g.stops || []).filter(c => !L.items.includes(c)).map(c => ({ dot: true, ll: [c.lon, c.lat], text: c.n.replace(/\s+/g, " "), cls: "ok" })) : [];
/* --- Meet: preview the whole group, then each place with its hook --- */
function lMeet() {
  const sc = L.screens[L.mi], n = L.screens.length;
  const ofItems = L.items;
  const colorOf = it => LCOL[ofItems.indexOf(it) % LCOL.length];
  const metUpTo = sc.overview ? ofItems.length : sc.it ? ofItems.indexOf(sc.it) + 1 : 0;
  let shapes = [], marks = [];
  if (sc.pair) {
    const { a, b } = sc.pair;
    shapes = [[a, "#5cc8ff", 0.45, "#5cc8ff", 3], [b, "#ffc23d", 0.45, "#ffc23d", 3]];
    marks = [{ ll: labelPt(a), text: short(a.n), cls: "lg chip" }, { ll: labelPt(b), text: short(b.n), cls: "lg chip" }];
    const d = dir8(labelPt(b), labelPt(a)), ia = infoOf(a), ib = infoOf(b);
    lCard(short(a.n) + " vs " + short(b.n), "Mix-up " + (L.mi + 1) + " of " + n);
    lBar({ msg: "<strong>" + esc(a.n) + "</strong> is the one to the <strong>" + d + "</strong>." + "<span class='facts'><b style='color:#5cc8ff'>" + esc(short(a.n)) + ":</b> " + esc(ia.hook) + "</span><span class='facts'><b style='color:#ffc23d'>" + esc(short(b.n)) + ":</b> " + esc(ib.hook) + "</span>", go: L.mi < n - 1 ? "Next" : "Practice", back: L.mi > 0 });
    lShapes(shapes); lSetMarks(marks); applyLayers(); G.fitLL(lFitBounds(), 1000, 8); return;
  }
  if (L.tour) return lTour(sc, n);
  if (L.train) return trainMeet(sc, n);
  if (L.isCity) {
    const it = sc.it;
    const st = it && regionByName(it.co, it.a1);
    const states = L.states;
    shapes = L.cf ? lLine() : states.map(s => [s, "#ffffff", s === st ? 0.16 : 0.04, s === st ? "#5cc8ff" : "#ffffff", s === st ? 3 : 1, s === st ? 1 : 0.4]);
    marks = L.cf ? lStops() : it ? [] : states.map(s => ({ ll: labelPt(s), text: short(s.n) })); // close up, the small state map names it
    ofItems.slice(0, metUpTo).forEach(c => marks.push({ dot: true, ll: [c.lon, c.lat], text: c.n.replace(/\s+/g, " "), cls: c === it ? "cur" : "" }));
  } else {
    shapes = ofItems.map((it, i) => i < metUpTo ? [it, colorOf(it), sc.it === it ? 0.5 : 0.22, sc.it === it ? "#ffffff" : colorOf(it), sc.it === it ? 3.2 : 1.6] : [it, "#ffffff", 0.05, "#ffffff", 1, 0.5]);
    marks = ofItems.slice(0, metUpTo).map(it => it.dot && sc.it === it ? { dot: true, ll: cenOf(it), text: it.n, cls: "cur" } : { ll: labelPt(it), text: short(it.n), cls: sc.it === it ? "lg chip" : "" });
    ofItems.slice(0, metUpTo).forEach(it => { if (it.dot && sc.it !== it) marks.push({ dot: true, ll: cenOf(it) }); });
  }
  lShapes(shapes); lSetMarks(marks); applyLayers();
  if (sc.overview) {
    lCard(L.title, "New lesson");
    const known = L.C ? L.C.groups.slice(0, L.spec.gi).filter(x => lessonRec(L.co, x, "r")).length : 0;
    lBar({ msg: "<strong>" + ofItems.length + " " + (L.isCity ? "cities" : L.spec.kind === "i" ? "islands" : pl(L.C ? L.C.tw : "place")) + " in this lesson.</strong>" + (L.isCity ? "<span class='hook'>" + esc(cityIntro()) + "</span>" : L.g && L.g.tip ? "<span class='hook'>" + esc(L.g.tip) + "</span>" : "") + (L.cf ? lStops().length ? "<span class='facts'>Green dots are stops from other lessons.</span>" : "" : L.isCity ? "<span class='facts'>Each city is placed inside its " + esc(L.C.tw) + " and measured from a bigger city nearby.</span>" : known ? "<span class='facts'>Recall will also mix in places from earlier groups.</span>" : ""), go: "Start", pass: true });
  } else {
    const it = sc.it;
    lCard(isPt(it) ? shownName(it) : it.n, "Meet " + L.mi + " of " + (n - 1), isPt(it) ? placeOf(it, L.cf) : "");
    lBar({ msg: infoHtml(it), go: L.mi < n - 1 ? "Next" : "Start practice", back: L.mi > 0, pass: true });
  }
  if (sc.it) spotShow(sc.it); else spotHide();
  whereShow(L.isCity ? sc.it : null);
  if (sc.it) lFlyToPlace(sc.it);
  else G.fitLL(lFitBounds(), 1000, L.isCity ? 9 : 8);
}
// Meet takes you to the place it is talking about: a state is framed with a ring of its
// neighbors around it, a city is flown in close enough to see it on the satellite, with
// its state outline around it when the state is small enough to fit.
function lFlyToPlace(it) {
  if (it.kind === "city" && L.cf) { // close enough to study, far enough out to see the city before it
    const i = L.items.indexOf(it), from = L.items[i - 1] || L.items[1] || it, pad = 1.2, lb = new maplibregl.LngLatBounds([it.lon - pad, it.lat - pad], [it.lon + pad, it.lat + pad]);
    lb.extend([from.lon, from.lat]); return G.fitLL(lb, 1400, 7.5);
  }
  if (it.kind === "city") {
    const st = regionByName(it.co, it.a1), lb = new maplibregl.LngLatBounds([it.lon, it.lat], [it.lon, it.lat]);
    if (st) { const [[w, s], [e, n]] = boundsLL(st.box); lb.extend([w, s]).extend([e, n]); }
    let z = 8;
    try { const cam = map.cameraForBounds(lb, { padding: G.pad() }); if (cam && isFinite(cam.zoom)) z = cam.zoom; } catch (e) {}
    z = Math.min(9, Math.max(isPhone() ? 7.5 : 8, z));
    return lFlyTo([it.lon, it.lat], z, 1400);
  }
  const [[w, s], [e, n]] = boundsLL(it.box), mx = Math.max((e - w) * 0.45, 0.4), my = Math.max((n - s) * 0.45, 0.3);
  const lb = new maplibregl.LngLatBounds([w - mx, Math.max(-85, s - my)], [e + mx, Math.min(85, n + my)]);
  G.fitLL(lb, 1300, it.kind === "nature" ? 6.5 : 8);
}
// flyTo that keeps the target centered in the open area between the card and the bar.
function lFlyTo(center, zoom, ms) {
  const p = G.pad();
  map.flyTo({ center, zoom, offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2], duration: dur(ms), essential: true });
}
/* --- Landmark tour: one place per screen, zoomed to it and its landmarks --- */
function lTour(sc, n) {
  if (sc.overview) {
    spotHide(); lShapes([]); lSetMarks([]); applyLayers();
    lCard(L.title, L.sub);
    if (L.names) {
      const d = L.co ? null : (NAMES.decoders || [])[L.spec.di];
      lCard(d ? d.t : "What the names mean", "Overview");
      lBar({ msg: d ? "<strong>" + L.items.length + " places, " + esc(d.lang) + "</strong><span class='hook gloss'>" + d.parts.map(([w, m]) => "<span><b>" + esc(w) + "</b> = " + esc(m) + "</span>").join(" ") + "</span><span class='facts'>Learn these word parts, then watch how each name gives its position away.</span>"
        : "<strong>" + L.items.length + " names in " + esc(L.co) + " that mean something.</strong><span class='hook'>Read each name as a sentence (North of the River, Land of Five Rivers) and it points you to the right spot.</span><span class='facts'>The meaning also shows after every guess on these places.</span>", go: "Start" });
      G.fitLL(lFitBounds(), 1000, 6); return;
    }
    lBar({ msg: "<strong>" + L.items.length + " places you can find by a landmark.</strong><span class='hook'>For each one, look for the teal markers: the river, lake, coast or straight line that tells you where it starts.</span><span class='facts'>These tips also show up whenever you miss one of these places.</span>", go: "Start tour" });
    G.fitLL(lFitBounds(), 1000, 6); return;
  }
  const it = sc.it, nm = it.n.replace(/\s+/g, " ");
  let shapes = [], marks = [];
  if (it.kind === "city") {
    const st = regionByName(it.co, it.a1);
    if (st) { shapes.push([st, "#ffffff", 0.08, "#5cc8ff", 2.4, 0.9]); }
    marks.push({ dot: true, ll: [it.lon, it.lat], text: nm, cls: "cur" });
  } else {
    shapes.push([it, L.names ? "#ffc23d" : "#4de0d0", 0.2, "#ffffff", 3]);
    marks.push({ ll: labelPt(it), text: short(nm), cls: "lg chip" });
  }
  lShapes(shapes); lSetMarks(marks); applyLayers();
  lCard(nm, (L.names ? "Name " : "Tip ") + L.mi + " of " + (n - 1));
  const s = spotOf(it), sub = it.kind === "city" ? placeOf(it) : it.kind === "region" ? it.co : (COUNTRY.get(it.n) || {}).cont || "";
  const shape = it.kind === "region" && L.C && L.C.hooks.get(it.id);
  $("qsub").textContent = sub;
  lBar({ msg: "<span class='hook'>" + esc(L.names ? nameOf(it) || "" : s ? s[0] : "") + "</span>" + (shape ? "<span class='facts'><b>Shape:</b> " + esc(shape) + "</span>" : ""), go: L.mi < n - 1 ? "Next" : "Finish", back: L.mi > 1 });
  const pts = answerPts(it).concat(L.names ? spotShow(it, nameTip(it)) : spotShow(it));
  const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
  G.fitLL(lb, 1100, it.kind === "city" ? 10 : it.kind === "region" ? 7.5 : 6.5);
}
/* --- Find / Recall / Test --- */
function lAsk() {
  clearTimeout(lTimer); spotHide(); whereShow(null);
  L.fb = null;
  if (L.zoomed) { L.zoomed = false; lFit(700); }
  if (!L.queue.length) return lNextStep();
  L.cur = L.queue.shift();
  if (L.train) { if (regOf(L.cur) !== (L.reg || regOf(L.items[0]))) lFit(900); L.reg = regOf(L.cur); }
  lPrompt();
}
function lPrompt() {
  const it = L.cur, off = L.isCity && L.step !== "test" && L.far.length ? listOf(L.far.map(s => short(s.n))) + (L.far.length > 1 ? " are" : " is") + " farther away. Zoom out to reach " + (L.far.length > 1 ? "them." : "it.") : "";
  if (L.isCity && L.far.includes(stateOf(it))) L.zoomed = true; // back to the main view for the next one
  const isRev = L.review.includes(it);
  const k = L.done.size + 1, tot = L.total;
  lCard(L.step === "state" ? bareName(it).replace(/\s+/g, " ") : L.isCity ? shownName(it, true) : it.n.replace(/\s+/g, " "), (L.step === "state" ? "Which " + L.C.tw : STEP_NAME[L.step]) + " " + Math.min(k, tot) + " of " + tot + (isRev ? ", from before" : ""), L.isCity && L.step !== "state" ? placeOf(it, true) : ""); // "Which state" must not name it
  const wide = it.kind === "nature" && (b => (b[1][0] - b[0][0]) > 110)(lFitBounds().toArray()); // more than one side of the globe shows at once
  const how = L.step === "state" ? "Which " + L.C.tw + " is it in? Tap it." : L.step === "find" ? (L.isCity ? "Tap its dot." : it.kind === "nature" ? "Tap it among the highlighted places." : "Tap it among the outlined areas.") : L.step === "test" ? "Tap it on the map." : L.isCity ? "No dots now. Tap where it is." : "No outlines now. Tap where it is.";
  lBar({ msg: "<strong>" + how + (wide ? " Spin the globe if you need to." : "") + "</strong><span class='sm'>" + (off ? esc(off) : L.step === "find" ? "Recognize it first; recall comes next." : L.step === "state" ? "Place the " + esc(L.C.tw) + " first, then the city inside it." : L.step === "test" ? "First-try answers count. Misses come back at the end." : isRev ? "From an earlier group: keeps old ones fresh." : "Wrong answers come back after two more.") + "</span>", go: "", ask: true });
  lDraw();
}
function lDraw() {
  const shapes = [], marks = [];
  const okIt = it => L.done.has(it.id);
  if (L.isCity) {
    const states = [...new Set(L.items.map(stateOf).filter(Boolean))];
    if (L.cf && L.step === "find") shapes.push(...lLine());
    else if (L.step === "find") states.forEach(s => shapes.push([s, "#ffffff", 0.03, "#ffffff", 1, 0.35]));
    if (L.step === "state") {
      const got = new Set(L.items.filter(okIt).map(stateOf));
      for (const s of L.states) {
        const bad = L.fb && L.fb.tapped === s, now = L.fb && stateOf(L.fb.it) === s;
        shapes.push(now ? [s, "#ffc23d", 0.4, "#ffffff", 3] : bad ? [s, "#ff6b57", 0.4, "#ff6b57", 2.5] : [s, "#ffffff", 0.07, "#ffffff", 1.8]);
        if (now || bad || got.has(s)) marks.push({ ll: labelPt(s), text: short(s.n), cls: now ? "chip" : bad ? "bad chip" : "" });
      }
    }
    for (const c of L.items.concat(L.review)) {
      if (okIt(c)) marks.push({ dot: true, ll: [c.lon, c.lat], text: c.n.replace(/\s+/g, " "), cls: "ok" });
      else if (L.step === "find") marks.push({ dot: true, ll: [c.lon, c.lat] });
    }
    if (L.fb) {
      const { it, guess } = L.fb, tapped = L.step === "state" ? null : L.fb.tapped;
      marks.push({ dot: true, ll: [it.lon, it.lat], text: it.n.replace(/\s+/g, " "), cls: "cur" });
      if (tapped && tapped !== it) marks.push({ dot: true, ll: [tapped.lon, tapped.lat], text: tapped.n.replace(/\s+/g, " "), cls: "bad" });
      const st = !L.cf && stateOf(it); if (st && L.step !== "state") shapes.push([st, "#5cc8ff", 0.12, "#5cc8ff", 2.5]);
      if (guess) G.line(guess, [it.lon, it.lat]);
    }
  } else {
    const pool = L.step === "test" ? L.items : L.items.concat(L.review);
    for (const it of pool) {
      if (okIt(it)) shapes.push([it, "#43d39a", 0.32, "#43d39a", 1.4]);
      else if (L.step === "find") shapes.push([it, "#ffffff", 0.07, "#ffffff", 1.8]);
    }
    pool.filter(okIt).forEach(it => marks.push({ ll: labelPt(it), text: short(it.n), cls: "ok" }));
    if (L.step === "find") pool.filter(it => it.dot && !okIt(it)).forEach(it => marks.push({ dot: true, ll: cenOf(it) }));
    if (L.fb) {
      const { it, tapped } = L.fb;
      if (tapped && tapped !== it) { shapes.push([tapped, "#ff6b57", 0.4, "#ff6b57", 2.5]); marks.push({ ll: labelPt(tapped), text: short(tapped.n), cls: "bad chip" }); }
      shapes.push([it, "#ffc23d", 0.5, "#ffffff", 3]); marks.push({ ll: labelPt(it), text: short(it.n), cls: "lg chip" });
    }
  }
  lShapes(shapes); lSetMarks(marks); applyLayers();
}
function lTap(e) {
  if (!L) return;
  if (L.step === "meet") return;
  if (!L.cur || L.fb || L.wait) return;
  const ll = e.lngLat.wrap(), p = [ll.lng, ll.lat], it = L.cur, k = G.pxPerKm(ll);
  let ok = false, tapped = null;
  if (L.isCity) {
    const pool = L.items.concat(L.review);
    if (L.step === "state") {
      tapped = L.states.find(x => d3.geoContains(x.f, p)) || L.states.find(x => distToShape(x.f, p) * k < 9);
      if (!tapped) return toast("Tap one of the outlined areas");
      ok = tapped === stateOf(it);
    } else if (L.step === "find") {
      // dots too close together to pick apart: zoom in on the tap and let them tap again
      const near = pool.filter(c => !L.done.has(c.id)).map(c => map.project([c.lon, c.lat])).filter(q => Math.hypot(q.x - e.point.x, q.y - e.point.y) < 26);
      if (near.length > 1 && near.some(q => Math.hypot(q.x - near[0].x, q.y - near[0].y) < 22 && q !== near[0]) && map.getZoom() < 9) { L.zoomed = true; lFlyTo(p, Math.min(9.5, map.getZoom() + 2), 700); return toast("Zoomed in. Tap your dot."); }
      let bd = Infinity; for (const c of pool) { if (L.done.has(c.id) && c !== it) continue; const q = map.project([c.lon, c.lat]), d = Math.hypot(q.x - e.point.x, q.y - e.point.y); if (d < bd) { bd = d; tapped = c; } }
      if (bd > 34) return toast("Tap one of the dots");
      ok = tapped === it;
    } else {
      const dist = gdist(p, [it.lon, it.lat]), K = (COUNTRY.get(it.co) || { K: 200 }).K;
      const tol = Math.max(L.train ? 0.35 * GOAL[(trainRun() || { lv: 5 }).lv] : 25, 15 + 0.16 * K);
      ok = dist <= tol || (dist * k < 16 && dist <= tol * 1.5); // a finger's width, but not half a country when zoomed out
      if (L.cf && ok && dist > 40 && dist * k > 16 && pool.some(c => c !== it && gdist(p, [c.lon, c.lat]) < dist)) ok = false; // closer to another city of the lesson: in Russia the margin is wide
      L.lastDist = dist;
      if (!ok) { tapped = pool.filter(c => c !== it).sort((a, b) => gdist(p, [a.lon, a.lat]) - gdist(p, [b.lon, b.lat]))[0]; if (tapped && gdist(p, [tapped.lon, tapped.lat]) > 60) tapped = null; }
    }
  } else {
    const nat = it.kind === "nature";
    const near = f => nat ? natDist(f.item, p) * k < (f.item.line || f.item.dot ? 24 : 9) : d3.geoContains(f, p) || distToShape(f, p) * k < 9;
    if (L.step === "find") {
      tapped = nat ? L.items.filter(x => near(x.f)).sort((a, b) => natDist(a, p) - natDist(b, p) || a.area - b.area)[0] : L.items.find(x => d3.geoContains(x.f, p)) || L.items.find(x => near(x.f));
      if (!tapped) return toast(nat ? "Tap one of the highlighted places" : "Tap one of the outlined areas");
      ok = tapped === it;
    } else if (nat) {
      ok = near(it.f) || natDist(it, p) <= natTol(it);
      if (!ok) tapped = natAt(p, NAT_SETS[L.spec.ni].items.filter(x => x !== it));
    } else {
      ok = near(it.f);
      if (!ok && it.kind === "isle") tapped = L.items.find(x => x !== it && near(x.f)) || null;
      else if (!ok) { const f = regionAt(p, L.co); tapped = f ? f.item : null; if (!tapped && !L.co) { const f2 = regionAt(p); tapped = f2 ? f2.item : null; } }
    }
  }
  lAnswer(ok, tapped, p);
}
function lAnswer(ok, tapped, guessPt) {
  const it = L.cur, first = !L.first.has(it.id);
  if (first) {
    L.first.set(it.id, ok);
    if (!ok) L.misses.push(it);
    if ((L.step === "recall" || L.step === "test") && it.kind !== "isle") learn(it, ok ? 100 : 15, ok ? GOOD : AGAIN);
    if (ok && L.step !== "find") clearConfusion(L.step === "state" ? stateOf(it) : it);
  }
  if (!ok && tapped) noteConfusion(L.step === "state" ? stateOf(it) : it, tapped);
  G.noLine();
  if (ok) {
    L.done.add(it.id);
    lDraw();
    const msgs = ["Yes.", "Got it.", "Right.", "Nice.", "Exactly."];
    setBar({ msg: "<strong style='color:var(--good)'>" + rnd(msgs) + "</strong> " + esc((L.step === "state" ? bareName(it) : it.n).replace(/\s+/g, " ")) + (L.step === "state" ? (short(stateOf(it).n) === it.n ? "" : " is in " + esc(short(stateOf(it).n)) + ".") : L.isCity && L.lastDist != null && L.step !== "find" ? " <span class='muted'>(" + fmtKm(L.lastDist) + " off)</span>" : ""), go: "", ask: true, prompt: true });
    L.wait = true;
    lTimer = setTimeout(() => { L && (L.wait = false, lAsk()); }, dur(650) || 250);
    return;
  }
  // wrong: show both, explain, and bring it back soon
  L.fb = { it, tapped, guess: L.isCity && L.step !== "find" && L.step !== "state" ? guessPt : null, pt: guessPt };
  L.queue.splice(Math.min(2, L.queue.length), 0, it);
  lMiss();
}
function lMiss() {
  const { it, tapped, pt: guessPt } = L.fb;
  lDraw();
  const inf = infoOf(it);
  let head;
  if (L.step === "state") head = (tapped ? "That's <strong>" + esc(tapped.n) + "</strong>. " : "") + "<strong>" + esc(bareName(it).replace(/\s+/g, " ")) + "</strong> is " + (short(stateOf(it).n) === it.n ? "the highlighted one." : "in <strong>" + esc(stateOf(it).n) + "</strong>, highlighted.");
  else if (!tapped && !guessPt) head = "<strong>" + esc(it.n) + "</strong> is highlighted.";
  else if (L.isCity) head = (tapped ? "That's near <strong>" + esc(tapped.n.replace(/\s+/g, " ")) + "</strong>. " : "") + "<strong>" + esc(it.n.replace(/\s+/g, " ")) + "</strong> is " + (guessPt ? fmtKm(gdist(guessPt, [it.lon, it.lat])) + " away" : "here") + ".";
  else head = tapped ? "That's <strong>" + esc(tapped.n) + "</strong>. " + esc(short(it.n)) + " is the highlighted one, " + dir8(labelPt(tapped), labelPt(it)) + " of it." : (it.kind === "nature" ? "Not quite" : "That's outside " + esc(L.co || "the area")) + ". <strong>" + esc(it.n) + "</strong> is highlighted.";
  const sp = spotShow(it);
  setBar({ msg: head + (sp.length ? spotHtml(it, "tipq spotq") : "<span class='tipq'><b>Remember</b> " + esc(inf.hook) + (L.isCity ? " " + esc(inf.rel) : !tapped && inf.rel ? " " + esc(inf.rel) : "") + "</span>") + nameHtml(it), go: "Got it" });
  G.ensure(answerPts(it).concat(guessPt && L.isCity ? [guessPt] : [], sp));
}
function lGo() {
  if (!L) return;
  if (L.step === "meet") { if (L.mi < L.screens.length - 1) { L.mi++; lMeet(); } else lNextStep(); return; }
  if (L.fb) { L.fb = null; G.noLine(); lAsk(); }
}
function lBack() { if (L && L.step === "meet" && L.mi > 0) { L.mi--; lMeet(); } }
function lSkip() {
  if (!L) return;
  if (L.step === "meet") return lNextStep();
  if (L.cur && !L.fb && !L.wait) lAnswer(false, null, null);
}
function lFinish() {
  if (L.train) return lessonOver();
  const sp = L.spec, final = L.steps[L.steps.length - 1];
  const assessed = [...L.first.entries()];
  const right = assessed.filter(([, ok]) => ok).length, acc = assessed.length ? Math.round(100 * right / assessed.length) : 100;
  const secs = Math.round((Date.now() - L.t0) / 1000), misses = L.misses.filter((x, i, a) => a.indexOf(x) === i);
  let title, body = "";
  if (sp.kind === "spot" || sp.kind === "names") return lResults({ spec: sp, co: L.co, n: L.items.length });
  if (sp.kind === "test" || sp.kind === "ctest") {
    const key = sp.kind === "test" ? sp.co : cityTestKey(sp.co), t = S.learn.test[key] || { best: 0 }; const isBest = acc > (t.best || 0);
    S.learn.test[key] = { best: Math.max(acc, t.best || 0), last: acc, t: Date.now(), secs };
    title = esc(sp.co) + (sp.kind === "test" ? "" : " city") + " map test";
    body = "<p>" + right + " of " + assessed.length + " on the first try in " + Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0") + "." + (isBest && t.best ? " New best." : "") + (acc >= 90 ? " That's mastery. Keep it with Review." : " Aim for 90%.") + "</p>";
  } else {
    if (sp.kind === "nat" && !sp.items) S.learn.les[natKey(sp.ni)] = { t: Date.now(), acc };
    if (L.g) S.learn.les[lessonKey(sp.co, L.g, sp.kind)] = { t: Date.now(), acc };
    title = (sp.kind === "mix" ? "Mix-ups drilled" : esc(L.title) + " done");
    body = "<p>" + (final === "recall" ? "Recall: " + right + " of " + assessed.length + " on the first try." : "") + (sp.kind === "i" ? "" : " These come back in Review, so they stick.") + "</p>";
  }
  save();
  lResults({ spec: sp, co: L.co, title, body, acc, secs, misses, lit: assessed.filter(([, ok]) => ok).map(([id]) => BYID.get(id)) });
}
// The closing screen of a lesson, tour or map test: over the map of what you just did, right in green and missed in red.
function lOver(d, co) {
  if (co) S.learn.cur = co;
  goHome("learn", true); lDone = d;
}
function lPaint(d) {
  const all = [...(d.lit || []).map(it => [it, true]), ...(d.misses || []).map(it => [it, false])].filter(([it]) => it); if (!all.length) return homeView(1200);
  lShapes(all.filter(([it]) => !isPt(it)).map(([it, ok]) => [it, ok ? "#43d39a" : "#ff6b57", 0.34, ok ? "#43d39a" : "#ff6b57", 1.6]));
  lSetMarks(all.length > 24 ? [] : all.map(([it, ok]) => isPt(it) || it.dot ? { dot: true, ll: ptOf(it), text: bareName(it), cls: ok ? "ok" : "bad" } : { ll: labelPt(it), text: short(it.n), cls: ok ? "ok" : "bad" }));
  let ref = null; const lb = new maplibregl.LngLatBounds();
  for (const [it] of all) { const [[w, s], [e, n]] = isPt(it) ? [ptOf(it), ptOf(it)] : boundsLL(it.box), k = ref == null ? 0 : 360 * Math.round((ref - (w + e) / 2) / 360); if (ref == null) ref = (w + e) / 2; lb.extend([w + k, s]).extend([e + k, n]); }
  G.fitLL(lb, 1200, 7);
}
function lResults(d) {
  const { spec, co, n, title, body, acc, secs, misses } = d, sp = spec;
  let next = null;
  if (sp.kind === "spot" || sp.kind === "names") {
    lOver(d, co);
    modal((sp.kind === "names" ? "<h2>Name tour done</h2><p>" + n + " names decoded. The meaning shows again after every guess on these places, and in their lessons.</p>" :
      "<h2>Landmark tour done</h2><p>" + n + " landmark tricks. You'll see them again, with the markers, whenever you miss one of these places.</p>") +
      "<div class='btnrow'><button class='ghost' id='lmAgain'>Again</button><button class='go' id='lmDone'>Done</button></div>");
    $("lmAgain").onclick = () => { closeModal(); startLesson(spec); };
    $("lmDone").onclick = closeModal;
    return;
  }
  if (sp.co) {
    next = nextLesson(sp.co); const C = course(sp.co);
    if (C.cf && sp.kind === "r") { const gi = C.groups.findIndex(g => g.kind === "r" && !lessonRec(co, g, "r")); if (gi >= 0) next = { co, gi, kind: "r" }; } // you chose the bonus, so go on with it
  }
  if (sp.kind === "nat") { const ni = NAT_SETS.findIndex((x, i) => !S.learn.les[natKey(i)]); if (ni >= 0) next = { kind: "nat", ni }; }
  const res = "<div class='tiles'>" + tile(acc + "%", "First try") + tile(misses.length, "Missed") + tile(Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0"), "Time") + "</div>";
  const missList = misses.length ? "<p class='mlist'>To work on: " + misses.slice(0, 12).map(m => "<b>" + esc(short(m.n)) + "</b>").join(", ") + (misses.length > 12 ? " and " + (misses.length - 12) + " more" : "") + "</p>" : "";
  const missItems = misses;
  lOver(d, co);
  modal("<h2>" + title + "</h2>" + body + res + missList +
    "<div class='btnrow'>" + (next ? "<button class='go' id='lmNext'>" + (next.kind === "test" ? "Take the map test" : next.kind === "ctest" ? "Take the city test" : "Next: " + esc(lessonLabel(next))) + "</button>" : "<button class='go' id='lmDone'>Done</button>") + "</div>" +
    "<div class='btnrow'>" + (missItems.length && spec.kind !== "mix" ? "<button class='ghost' id='lmMiss'>Practice " + plural(missItems.length, "miss").replace("misss", "misses") + "</button>" : "<button class='ghost' id='lmAgain'>Again</button>") + "<button class='ghost' id='lmCourse'>" + (sp.kind === "nat" || !co ? "All lessons" : "Course") + "</button></div>");
  lPaint(d);
  const go = s => { closeModal(); startLesson(s); };
  if ($("lmMiss")) $("lmMiss").onclick = () => go(spec.kind === "nat" ? { kind: "nat", ni: spec.ni, items: missItems } : { co, kind: "miss", items: missItems });
  if ($("lmAgain")) $("lmAgain").onclick = () => go(spec);
  if ($("lmNext")) $("lmNext").onclick = () => go(next);
  const toCourse = () => { closeModal(); openTab("learn", sp.kind === "nat" ? "nature" : co); };
  $("lmCourse").onclick = toCourse;
  if ($("lmDone")) $("lmDone").onclick = closeModal;
}
// In the regular quiz: after a miss, show the memory hook and a way into the right lesson.
function quizTip(it) {
  if (it.kind === "nature") return "<span class='tipq'><b>Remember</b> " + esc(it.hook) + " <button class='link' data-learn='" + esc(it.id) + "'>Learn this set</button></span>";
  if (it.kind === "site") return "<span class='tipq'><b>Remember</b> " + esc(it.hook) + "</span>";
  if (it.kind === "country") return spotHtml(it, "tipq spotq");
  try {
    const inf = infoOf(it);
    const txt = it.kind === "city" ? inf.hook + " " + inf.rel : inf.hook;
    return (spotOf(it) ? spotHtml(it, "tipq spotq").replace(/<\/span>$/, "") : "<span class='tipq'><b>Remember</b> " + esc(txt)) + (mode !== "train" && groupOf(it).gi >= 0 ? " <button class='link' data-learn='" + esc(it.id) + "'>Learn this area</button>" : "") + "</span>";
  } catch (e) { return ""; }
}
$("bar").addEventListener("click", e => {
  const b = e.target.closest("[data-learn]"); if (!b) return;
  const it = BYID.get(b.dataset.learn); if (!it) return;
  if (it.kind === "nature") return startLesson({ kind: "nat", ni: it.set });
  const { C, gi } = groupOf(it);
  if (gi >= 0) startLesson({ co: it.co, gi, kind: it.kind === "city" && C.groups[gi].cities.length ? "c" : "r" });
});

/* ================= training: the guided path ================= */
// One button a day for getting good at MapTap. Its six levels follow MapTap's five rounds (level 1 is what round 1 asks, and so on), then
// everything else. A session: places due for review, new places you try before anything is explained, a short lesson on only the ones you
// missed, and those again from the whole globe, as MapTap asks them. What you already know is never taught, so a strong player moves fast.
// Saved in S.train, one entry per thing with its time t: check (the level check), pick (a level you chose), pass|3 (level cleared),
// day|2026-12-30 (that day's first tries), run (the session under way). What you know of each place stays in S.items.
const LEVELS = [null,
  ["World famous", "What round 1 asks"], ["Well known", "What round 2 asks"], ["Heard of it", "Round 3, counts double"],
  ["Hard", "Round 4, counts triple"], ["Obscure", "Round 5, counts triple"], ["Deep cuts", "Everything else"]];
const TOP = 6, GOAL = [0, 350, 300, 250, 200, 150, 150]; // how close, in km, counts as knowing it: about 93 to 97 MapTap points
const TEACH = 5, TRIES = 12, WARM = 8, PER_LEVEL = 3, CLEAR = 90; // places taught, first tries and reviews in a session; guesses and average points per level of the check
const REGIONS = {
  "Western Europe": "United Kingdom|Ireland|France|Belgium|Netherlands|Luxembourg|Germany|Switzerland|Austria|Liechtenstein|Monaco|Jersey|Guernsey|Isle of Man",
  "Northern Europe": "Norway|Sweden|Denmark|Finland|Iceland|Estonia|Latvia|Lithuania|Åland|Faroe Islands",
  "Southern Europe": "Spain|Portugal|Italy|Greece|Malta|Andorra|San Marino|Vatican City|Gibraltar",
  "Eastern Europe": "Poland|Czechia|Slovakia|Hungary|Ukraine|Belarus|Moldova|Romania|Bulgaria|Serbia|Croatia|Slovenia|Bosnia and Herzegovina|Montenegro|Kosovo|North Macedonia|Albania",
  "Russia and Central Asia": "Russia|Kazakhstan|Uzbekistan|Turkmenistan|Kyrgyzstan|Tajikistan|Georgia|Armenia|Azerbaijan",
  "Middle East": "Turkey|Syria|Lebanon|Israel|Palestine|Jordan|Iraq|Iran|Kuwait|Saudi Arabia|Yemen|Oman|United Arab Emirates|Qatar|Bahrain|Cyprus",
  "South Asia": "India|Pakistan|Bangladesh|Nepal|Bhutan|Sri Lanka|Maldives|Afghanistan|British Indian Ocean Territory",
  "Southeast Asia": "Thailand|Vietnam|Cambodia|Laos|Myanmar|Malaysia|Singapore|Indonesia|Philippines|Brunei|East Timor|Christmas and Cocos Islands",
  "East Asia": "China|Japan|South Korea|North Korea|Taiwan|Mongolia|Hong Kong|Macau",
  "North Africa": "Morocco|Algeria|Tunisia|Libya|Egypt|Sudan|Western Sahara",
  "West Africa": "Nigeria|Ghana|Ivory Coast|Senegal|Mali|Burkina Faso|Niger|Togo|Benin|Guinea|Guinea-Bissau|Sierra Leone|Liberia|The Gambia|Mauritania|Cape Verde",
  "East Africa": "Ethiopia|Eritrea|Djibouti|Somalia|Kenya|Uganda|Tanzania|Rwanda|Burundi|South Sudan|Madagascar|Comoros|Mauritius|Seychelles",
  "Central and Southern Africa": "Cameroon|Central African Republic|Chad|DR Congo|Republic of the Congo|Gabon|Equatorial Guinea|Sao Tome and Principe|Angola|Zambia|Zimbabwe|Malawi|Mozambique|Botswana|Namibia|South Africa|Lesotho|Eswatini|Saint Helena|French Southern and Antarctic Lands",
  "United States": "United States",
  "Canada and Greenland": "Canada|Greenland|Saint Pierre and Miquelon",
  "Mexico and Central America": "Mexico|Guatemala|Belize|Honduras|El Salvador|Nicaragua|Costa Rica|Panama",
  "Caribbean": "Cuba|Jamaica|Haiti|Dominican Republic|Puerto Rico|Trinidad and Tobago|Dominica|Barbados|Saint Vincent and the Grenadines|Saint Lucia|Saint Kitts and Nevis|Grenada|Antigua and Barbuda|Bermuda|The Bahamas|Curaçao|Sint Maarten|Anguilla|Turks and Caicos Islands|Aruba|British Virgin Islands|Montserrat|Saint Martin|Saint Barthélemy|Cayman Islands|U.S. Virgin Islands|Martinique",
  "South America": "Venezuela|Ecuador|Colombia|Uruguay|Paraguay|Chile|Brazil|Argentina|Peru|Bolivia|Guyana|Suriname|French Guiana|Falkland Islands|South Georgia and the South Sandwich Islands",
  "Oceania": "Australia|New Zealand|Papua New Guinea|Micronesia|Marshall Islands|Tuvalu|Palau|Kiribati|Vanuatu|Solomon Islands|Fiji|Tonga|Samoa|Nauru|New Caledonia|Norfolk Island|French Polynesia|Wallis and Futuna|Cook Islands|Niue|Guam|American Samoa|Northern Mariana Islands|Pitcairn Islands"
};
const REG_CONT = ["Europe", "Europe", "Europe", "Europe", "Asia", "Asia", "Asia", "Asia", "Asia", "Africa", "Africa", "Africa", "Africa", "North America", "North America", "North America", "North America", "South America", "Oceania"];
const REG_OF = new Map(Object.entries(REGIONS).flatMap(([r, l]) => l.split("|").map(co => [co, r]))), REG_NAMES = Object.keys(REGIONS);
const regOf = it => REG_OF.get(it.co), regCont = r => REG_CONT[REG_NAMES.indexOf(r)];
let LV = null; // LV.of: place id to level; LV[1] to LV[6]: the places
function levels() {
  if (LV) return LV;
  LV = [0, 1, 2, 3, 4, 5, 6].map(() => []); LV.of = new Map();
  const put = (it, k) => { if (it && !LV.of.has(it.id) && regOf(it)) { LV.of.set(it.id, k); LV[k].push(it); } };
  window.WF_DAILY.rounds.forEach((round, i) => { for (const co in round) for (const n of round[co].split(", ")) put(BYID.get("c-" + slug(co) + "-" + slug(n)), i + 1); });
  for (const it of ITEMS) if (it.kind === "site") put(it, it.tier + 2);
  for (const it of ITEMS) if (it.kind === "city") put(it, TOP);
  return LV;
}
const T = () => S.train, dayKey = (d = today()) => "day|" + d;
const dayEntry = () => T()[dayKey()] || (T()[dayKey()] = { t: Date.now(), done: 0, cold: [], regs: [] });
const trainedToday = () => (T()[dayKey()] || {}).done > 0;
const dayEntries = () => Object.keys(T()).filter(k => k.startsWith("day|")).sort().map(k => T()[k]);
// The level you are on: where the check or your own choice put you, whichever is later, and up from there with every level cleared since.
const baseLevel = () => { const a = T().check, b = T().pick; return a && b ? (b.t > a.t ? b : a) : a || b || null; };
function trainLevel() { const b = baseLevel(); if (!b) return 0; let k = b.lv; while (k < TOP && (T()["pass|" + k] || {}).t > b.t) k++; return k; }
const knownIn = l => l.filter(it => isKnown(rec(it.id))).length;
// Cleared: 9 of your last 10 first tries there were close enough, or you know nearly all of it.
function clearsLevel(k) {
  const b = baseLevel(), last = dayEntries().flatMap(d => d.cold).filter(c => c[2] === k && (!c[3] || !b || c[3] > b.t)).slice(-10), l = levels()[k];
  return k < TOP && (last.length >= 10 && last.filter(c => c[1]).length >= 9 || knownIn(l) >= l.length * 0.85);
}
// A session left half done can be continued the same day.
const trainRun = () => { const r = T().run; return r && !r.over && (localDate(r.t) === today() || Date.now() - r.t < 6 * 36e5) && [...r.q, ...r.miss].every(id => BYID.has(id)) ? r : null; };
// Today's Daily must stay a surprise until it is played.
const unplayed = () => { if (dailyDone()) return new Set(); const sc = (S.daily[today()] || { sc: [] }).sc.length; return new Set(dailyItems(today()).slice(sc).map(it => it.id)); };

/* --- where you lose points --- */
// Your latest MapTap points on each place, from every mode. Answers right after a lesson don't count: they only show it was just taught.
function lastPoints() {
  const m = new Map(), add = (ids, sc) => (ids || []).forEach((id, i) => { if (sc && sc[i] != null) m.set(id, sc[i]); });
  for (const h of S.match.hist) add(h.ids, h.sc);
  for (const d of Object.keys(S.daily).sort()) add(S.daily[d].ids, S.daily[d].sc);
  for (const id in S.items) if (S.items[id].pt != null) m.set(id, S.items[id].pt);
  return m;
}
function averages(key) { // [name, average points, places], for places that are one point on the map
  const m = new Map();
  for (const [id, p] of lastPoints()) { const it = BYID.get(id), k = it && isPt(it) && key(it); if (!k) continue; const o = m.get(k) || [k, 0, 0]; o[1] += p; o[2]++; m.set(k, o); }
  return [...m.values()].map(([k, s, n]) => [k, s / n, n]);
}
// What you'd score in MapTap: your average in each of the five rounds, from your last ten Daily and Match games and the level check.
// A round you haven't been tested on is guessed from the one before it.
function estimate() {
  const games = [...Object.entries(S.daily).filter(([, d]) => d && d.sc && d.sc.length >= 5).map(([d, x]) => [d, x.sc]), ...S.match.hist.filter(h => h.sc && h.sc.length >= 5).map(h => [h.d, h.sc])].sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-10).map(x => x[1]);
  const by = [0, 1, 2, 3, 4].map(i => games.map(g => g[i])), c = T().check;
  if (c && c.res && games.length < 10) for (const [k, , p] of c.res) if (k <= 5) by[k - 1].push(p);
  if (!by.some(l => l.length)) return null;
  const avg = by.map(l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
  for (let i = 3; i >= 0; i--) if (avg[i] == null && avg[i + 1] != null) avg[i] = (avg[i + 1] + 100) / 2;
  for (let i = 1; i < 5; i++) if (avg[i] == null) avg[i] = Math.max(0, avg[i - 1] - 6);
  return { v: Math.round(matchTotal(avg) / 5) * 5, n: games.length };
}

/* --- building a session --- */
// The region where practice is worth most: what MapTap asks often, you score low on, and still has places you don't know.
function pickRegion(k) {
  const pool = levels()[k], avg = new Map(averages(regOf).map(([r, p, n]) => [r, (p * n + 85 * 3) / (n + 3)])), lately = dayEntries().flatMap(d => d.regs || []).slice(-3);
  const perCont = {}; for (const it of pool) { const c = regCont(regOf(it)); perCont[c] = (perCont[c] || 0) + 1; }
  let best = null, top = -1;
  for (const r of REG_NAMES) {
    const l = pool.filter(it => regOf(it) === r), left = l.length - knownIn(l); if (!left) continue;
    const often = CONT_ODDS[1][regCont(r)] * l.length / perCont[regCont(r)], v = often * (103 - (avg.get(r) ?? 85)) * Math.min(1, left / 5) * (lately.includes(r) ? 0.3 : 1);
    if (v > top) { top = v; best = r; }
  }
  return best;
}
// New places to try: the region's, then its continent's when it has few left, landmarks at most one in four, and one from a
// level you skipped, which finds holes.
function newPlaces(k, reg, not = []) {
  const no = unplayed(), ok = it => !isKnown(rec(it.id)) && !no.has(it.id) && !not.includes(it.id), all = levels()[k].filter(ok);
  let own = all.filter(it => regOf(it) === reg);
  if (k === TOP) own = own.sort((a, b) => a.tier - b.tier || b.pop - a.pop).slice(0, 40);
  own = shuffle(own);
  let name = reg;
  if (own.length < 8) {
    const near = all.filter(it => regOf(it) !== reg && regCont(regOf(it)) === regCont(reg)), mid = own[0] ? cenOf(own[0]) : null;
    if (near.length) name = regCont(reg);
    own = own.concat(mid ? near.sort((a, b) => gdist(mid, cenOf(a)) - gdist(mid, cenOf(b))) : shuffle(near));
  }
  const sites = own.filter(it => it.kind === "site"), cities = own.filter(it => it.kind === "city"), q = [];
  while (q.length < TRIES * 2 && (cities.length || sites.length)) q.push((q.length % 4 === 3 && sites.length || !cities.length ? sites : cities).shift());
  const gaps = levels().slice(1, k).flat().filter(it => it.kind === "city" && !rec(it.id) && !no.has(it.id) && !not.includes(it.id)), gap = gaps.filter(it => regOf(it) === reg);
  if (gaps.length && q.length > 2) q.splice(2, 0, rnd(gap.length ? gap : gaps));
  return { q: q.map(it => it.id), name };
}
function newRun(reg) {
  const k = trainLevel(), now = Date.now(), no = unplayed(), urgency = it => { const r = rec(it.id); return r.ls < 70 ? -1 : recall(r, now); };
  const warm = dueList(now).filter(it => !no.has(it.id)).map(it => [it, urgency(it)]).sort((a, b) => a[1] - b[1]).slice(0, WARM).map(([it]) => it.id);
  T().run = { t: now, kind: "day", lv: k, reg: reg || pickRegion(k) || REG_NAMES[0], st: warm.length ? "warm" : "try", warm: warm.length, q: warm, i: 0, miss: [], a: {}, b: {} };
  if (!warm.length) startTries(T().run);
  save();
}
function startTries(R) { const p = newPlaces(R.lv, R.reg, Object.keys(R.a)); Object.assign(R, { st: "try", q: p.q, i: 0, name: p.name }); }
// The level check: three guesses a round, starting at round 2. It goes on to harder rounds while you do well, or back to round 1.
function newCheck() { T().run = { t: Date.now(), kind: "check", lv: 2, st: "check", q: checkPlaces(2), i: 0, miss: [], a: {}, b: {}, res: [] }; save(); }
function checkPlaces(k, not = []) {
  const no = unplayed(), used = new Set(not.map(id => BYID.get(id).co)), conts = new Set(), out = [];
  for (let i = 0; i < PER_LEVEL; i++) {
    let l = levels()[k].filter(it => it.kind === "city" && !no.has(it.id) && !used.has(it.co) && !conts.has(contOf(it.co))); if (l.some(it => !rec(it.id))) l = l.filter(it => !rec(it.id));
    const c = weighted([...new Set(l.map(it => contOf(it.co)))], x => CONT_ODDS[1][x] || 1), it = rnd(l.filter(x => contOf(x.co) === c));
    conts.add(c); used.add(it.co); out.push(it.id);
  }
  return out;
}
/* --- playing it --- */
// Close enough for your level: within its goal, and in the right country unless you are right next door.
function closeEnough(it, g, res, k) {
  if (!isPt(it)) return res.score >= 70;
  if (res.dist == null || res.dist > GOAL[k]) return false;
  const at = res.dist > 100 && COUNTRY.has(it.co) && countryAt(g);
  return !at || at.properties.n === it.co;
}
function trainNext() {
  const R = trainRun(); if (!R) return goHome("play");
  if (R.kind === "check") {
    if (R.i >= R.q.length) {
      const mine = R.res.filter(x => x[0] === R.lv), pass = mine.reduce((a, x) => a + x[2], 0) / mine.length >= CLEAR, was = R.res.map(x => x[1]);
      const down = !pass && R.lv === 2, up = pass && R.lv > 1 && R.lv < 5;
      if (!down && !up) return checkDone(R, pass ? Math.min(5, R.lv + 1) : R.lv === 1 ? 1 : R.lv);
      R.lv += up ? 1 : -1; R.q = checkPlaces(R.lv, was); R.i = 0;
    }
    return trainAsk(R, "Guess " + (R.res.length + 1), "rev");
  }
  if (R.st === "warm" && R.i >= R.q.length) startTries(R);
  if (R.st === "try") {
    if (!R.up && clearsLevel(R.lv)) { // too easy: move on right away
      T()["pass|" + R.lv] = { t: Date.now() }; R.up = R.lv; R.lv = trainLevel(); startTries(R);
      toast("Level " + R.up + " cleared. On to level " + R.lv);
    }
    const n = R.i;
    if (R.miss.length >= TEACH || n >= TRIES || n >= R.q.length) { R.st = R.miss.length ? "learn" : "over"; R.i = 0; }
  }
  save();
  if (R.st === "learn") return startLesson({ kind: "train" });
  if (R.st === "last" && R.i >= R.q.length) R.st = "over";
  if (R.st === "over") return trainDone(R);
  const n = R.i + 1;
  trainAsk(R, ...(R.st === "warm" ? ["Review " + n + " of " + R.q.length, "rev"] : R.st === "try" ? ["New place " + n, "new"] : ["Final check " + n + " of " + R.q.length, "daily"]));
}
function trainAsk(R, tag, cls) { R.cur = R.q[R.i]; save(); ask(BYID.get(R.cur), [tag, cls]); }
// Called for every guess before it is recorded. Returns what Review should make of it.
function trainScore(it, g, res) {
  const R = trainRun(), ok = res.ok = closeEnough(it, g, res, R.lv);
  return ok ? Math.max(70, res.score) : Math.min(69, res.score);
}
function trainRecord(it, res) {
  const R = trainRun(), got = [res.pts, res.dist == null ? null : Math.round(res.dist)];
  R.i++; R.t = Date.now(); res.st = R.st;
  if (R.st === "last") { R.b[it.id] = got; save(); return; }
  R.a[it.id] = got; rec(it.id).pt = res.pts;
  if (R.kind === "check") R.res.push([R.lv, it.id, res.pts, got[1]]);
  else {
    if (!res.ok && isPt(it) && R.miss.length < TEACH + 1) R.miss.push(it.id);
    if (R.st === "try") { const d = dayEntry(); d.cold.push([it.id, res.ok ? 1 : 0, levels().of.get(it.id), Date.now()]); d.t = Date.now(); }
  }
  save();
}
// Bars under the question: reviews, first tries, lesson, final check. part: how far into the lesson.
function trainSteps(part) {
  const R = trainRun(); if (!R) return;
  if (R.kind === "check") return paintSteps([0, 1, 2, 3].map(i => [Math.max(0, Math.min(1, R.res.length / PER_LEVEL - i)), "var(--tint)"]));
  const all = ["warm", "try", "learn", "last"].slice(R.warm ? 0 : 1), at = all.indexOf(R.st);
  const p = R.st === "try" ? Math.min(1, Math.max(R.i / TRIES, R.miss.length / TEACH)) : R.st === "learn" ? part || 0 : R.i / (R.q.length || 1);
  paintSteps(all.map((s, i) => [i < at ? 1 : i === at ? p : 0, i < at ? "var(--tint)" : "#fff"]));
}
function lessonOver() { // back from the lesson: everything taught, then the shakiest of today, up to five
  const R = trainRun(); if (!R) return goHome("play");
  const extra = Object.keys(R.a).filter(id => !R.miss.includes(id) && isPt(BYID.get(id)) && R.a[id][1] > 60).sort((x, y) => R.a[x][0] - R.a[y][0]);
  R.st = "last"; R.i = 0; R.q = shuffle([...R.miss, ...extra.slice(0, Math.max(0, 3 - R.miss.length))]); save();
  setMode("train");
}
/* --- the lesson: each place hung on one you know --- */
// The closest place worth measuring from: one you know, or a more famous one, and not so close that both are the same dot.
function anchorOf(it) {
  if (it.anc && it.ancQ === S.q) return it.anc;
  const k = levels().of.get(it.id) || TOP, p = cenOf(it); let best = null, bd = 1600;
  for (let i = 1; i <= Math.max(k, 3); i++) for (const c of LV[i]) { // never one more obscure than the place itself
    if (c === it || c.kind !== "city") continue; const known = isKnown(rec(c.id)); if (!known && i >= k) continue;
    if (Math.abs(c.lat - it.lat) > 15) continue;
    const d = gdist(p, [c.lon, c.lat]), w = d * (known ? 1 : 1.35) * (c.co === it.co ? 1 : 1.2); if (d > 40 && w < bd) { bd = w; best = { c, d, known }; }
  }
  it.anc = best; it.ancQ = S.q; return best;
}
function anchorText(it) {
  const a = anchorOf(it); if (!a) return "";
  return Math.round(a.d / 10) * 10 + " km " + dir8([a.c.lon, a.c.lat], [it.lon, it.lat]) + " of " + bareName(a.c).replace(/\s+/g, " ") + (a.c.co === it.co ? "" : " in " + a.c.co) + (a.known ? ", which you know" : "") + ".";
}
function trainMeet(sc, n) {
  const it = sc.it, R = trainRun(), a = anchorOf(it), c = COUNTRY.get(it.co), st = NAMES_STATE.has(it.co) ? (it.kind === "city" ? stateOf(it) : regionAt([it.lon, it.lat], it.co)?.item) : null, inf = infoOf(it);
  lShapes([c && [c, "#ffffff", 0.05, "#ffffff", 1.8, 0.8], st && [st, "#5cc8ff", 0.16, "#5cc8ff", 2.6]].filter(Boolean));
  const was = L.items.slice(0, L.mi).filter(x => !a || x !== a.c), dot = (x, cls) => ({ dot: true, ll: [x.lon, x.lat], text: bareName(x).replace(/\s+/g, " "), cls });
  lSetMarks([dot(it, "cur"), a && dot(a.c, "ok"), ...was.map(x => dot(x, ""))].filter(Boolean)); applyLayers();
  lCard(shownName(it), "Learn " + (L.mi + 1) + " of " + n, placeOf(it));
  const off = R && R.a[it.id];
  lBar({ msg: "<span class='hook'>" + esc(inf.rel || inf.hook) + "</span>" + (inf.rel ? "<span class='sm'>" + esc(inf.hook) + "</span>" : "") + spotHtml(it) + nameHtml(it) +
    "<span class='facts'>" + [off ? off[1] == null ? "You skipped it" : "Your guess was " + fmtKm(off[1]) + " off" : "", ...inf.facts].filter(Boolean).map(esc).join(SEP) + "</span>", go: L.mi < n - 1 ? "Next" : "Practice", back: L.mi > 0, pass: true });
  G.noLine(); if (a) G.line([a.c.lon, a.c.lat], [it.lon, it.lat]);
  // Far enough out to see where in the country it is, and what it is measured from.
  const lb = new maplibregl.LngLatBounds([it.lon - 4, it.lat - 3], [it.lon + 4, it.lat + 3]), near = x => it.lon + ((x - it.lon + 540) % 360 - 180);
  if (a) lb.extend([near(a.c.lon), a.c.lat]);
  if (c) { const [[w, s], [e, no]] = boundsLL(c.main); if (e - w < 26) { const k = near((w + e) / 2) - (w + e) / 2; lb.extend([w + k, s]).extend([e + k, no]); } }
  G.fitLL(lb, 1300, 5.6);
}
// Practice frames the whole region, so the view says nothing about where in it the place is.
const regionPoints = r => levels().slice(1, 5).flat().filter(it => it.kind === "city" && regOf(it) === r).map(it => [it.lon, it.lat]);

/* --- results --- */
const kmOff = x => !x ? "" : x[1] == null ? "no guess" : x[1] < 15 ? "right on it" : fmtKm(x[1]) + " off";
function overMap(ids, okOf) {
  goHome("play", true); homeLayers(); G.src("lrn", EMPTY);
  lSetMarks(ids.map(id => BYID.get(id)).map(it => ({ dot: true, ll: ptOf(it), text: bareName(it), cls: okOf(it.id) ? "ok" : "bad" })));
}
function fitUnder() { // phones: the globe fits in what the results leave free
  const top = isPhone() ? innerHeight - $("modalBox").offsetHeight - 20 : 0, p = lMarks[0] && lMarks[0].getLngLat();
  map.flyTo({ center: [p ? p.lng : map.getCenter().lng, 15], zoom: top ? zoomFor(Math.max(90, Math.min(innerWidth * 0.9, top - 70))) : WORLD_ZOOM(), bearing: 0, pitch: 0, duration: dur(1200), essential: true });
  lift(top ? (top + 50 - innerHeight) / 2 : 0);
}
function trainIntro() {
  modal("<h2>Find your level</h2><p>6 to 12 quick guesses. The cities get harder while you do well and easier if you don't, so just take your best guess. Training then starts where you begin to lose points.</p>" +
    "<div class='btnrow'><button class='go' id='trCheck'>Start</button></div>");
  $("trCheck").onclick = () => { closeModal(); newCheck(); setMode("train"); };
}
function checkDone(R, k) {
  const first = !T().check; T().check = { t: Date.now(), lv: k, res: R.res }; R.over = 1;
  const e = estimate(); T().check.est = first || !e ? e && e.v : T().check.est; save();
  const rounds = [...new Set(R.res.map(x => x[0]))].sort();
  overMap(R.res.map(x => x[1]), id => R.res.find(x => x[1] === id)[2] >= CLEAR);
  modal("<div class='hero'><b>Level " + k + "</b><span>" + LEVELS[k][0] + ". " + LEVELS[k][1] + ".</span></div>" +
    "<p>" + (k >= 4 ? "You already have the famous ones. What's left is where most of MapTap's points are." : k === 3 ? "You know the big names. The next ones count double." : "You'll start with the cities MapTap asks most, a few at a time.") + (e ? " In a real game you'd score about <strong>" + e.v + "</strong> of 1,000." : "") + "</p>" +
    "<table class='dsum'>" + rounds.map(r => { const l = R.res.filter(x => x[0] === r), a = Math.round(l.reduce((s, x) => s + x[2], 0) / l.length); return "<tr><td>" + LEVELS[r][0] + "<small>" + l.map(x => esc(bareName(BYID.get(x[1])))).join(", ") + "</small></td><td style='color:" + scoreCol(a) + "'>" + a + "</td></tr>"; }).join("") + "</table>" +
    "<div class='btnrow'><button class='ghost' id='trPage'>All levels</button><button class='go' id='trGo'>Start training</button></div>");
  $("trPage").onclick = () => { closeModal(); openTab("learn", "train"); };
  $("trGo").onclick = () => { closeModal(); setMode("train"); };
  fitUnder();
}
function trainDone(R) {
  const d = dayEntry(); d.done = (d.done || 0) + 1; d.t = Date.now(); (d.regs = d.regs || []).push(R.reg); R.over = 1;
  if (!R.up && clearsLevel(R.lv)) { T()["pass|" + R.lv] = { t: Date.now() }; R.up = R.lv; }
  save();
  const ids = Object.keys(R.b), avg = o => Math.round(ids.reduce((a, id) => a + (o[id] || [0])[0], 0) / ids.length), k = trainLevel(), all = Object.keys(R.a), l = levels()[k];
  overMap(ids.length ? ids : all.filter(id => isPt(BYID.get(id))), id => (R.b[id] || R.a[id])[0] >= CLEAR);
  modal((ids.length ? "<div class='hero'><b>" + avg(R.a) + ICON.arrow + avg(R.b) + "</b><span>points a guess, before and after the lesson</span></div>" : "<h2>Nothing to teach you here</h2>") +
    "<p>" + (R.up ? "<strong>Level " + R.up + " cleared.</strong> You're on level " + k + " now, " + LEVELS[k][0].toLowerCase() + ". " : ids.length ? "" : "You placed all " + all.length + " close enough. ") + (ids.length ? "They come back tomorrow. " : "") + "You know " + knownIn(l).toLocaleString() + " of " + l.length.toLocaleString() + " in level " + k + ".</p>" +
    (ids.length ? "<table class='dsum'>" + ids.map(id => { const it = BYID.get(id), a = R.a[id], b = R.b[id]; return "<tr><td>" + esc(shownName(it)) + "<small>First try " + kmOff(a) + "</small></td><td style='color:" + scoreCol(b[0]) + "'>" + cap1(kmOff(b)) + "</td></tr>"; }).join("") + "</table>" : "") +
    "<div class='btnrow'><button class='ghost' id='trPage'>All levels</button><button class='go' id='trGo'>Keep going</button></div>");
  $("trPage").onclick = () => { closeModal(); openTab("learn", "train"); };
  $("trGo").onclick = () => { closeModal(); setMode("train"); };
  fitUnder();
}
const trainSub = () => { const R = trainRun(), k = trainLevel(); return R ? R.kind === "check" ? "Your level check is half done" : "Pick up where you left off" : k ? "Level " + k + ", " + pickRegion(k) : "Find your level, 6 to 12 guesses"; };
/* --- its page in Learn --- */
function trainSection() {
  const k = trainLevel(), e = estimate(), R = trainRun(), c = T().check;
  if (!k && !(R && R.kind === "day")) return "<p class='intro'>A daily session made for MapTap: it finds where you lose points, teaches just those places and tests them the way MapTap asks. The levels follow MapTap's five rounds, from world famous to obscure.</p><button class='go big' id='trStart'>" + (R ? "Continue the level check" : "Find my level") + "</button>";
  const reg = R ? R.name || R.reg : pickRegion(k), up = e && c && c.est && e.n ? e.v - c.est : 0, due = Math.min(WARM, dueList(Date.now()).length);
  const rows = averages(regOf).filter(x => x[2] >= 3).sort((a, b) => a[1] - b[1]), states = averages(it => NAMES_STATE.has(it.co) && lessonsIn(it.co) && !cityFirst(it.co) ? it.co : null).filter(x => x[2] >= 3 && x[1] < 92).sort((a, b) => a[1] - b[1]).slice(0, 3);
  const pts = x => "<em style='color:" + (x >= 94 ? "var(--good)" : x >= 85 ? "var(--mid)" : "var(--bad)") + "'>" + Math.round(x) + "</em>";
  return (e ? "<div class='boxed'><div class='hero'><b>" + e.v + "</b><span>of 1,000 is about what you'd score in MapTap today" + (up > 0 ? ", up " + up + " since your level check" : "") + "</span></div><span class='minibar'><i style='width:" + e.v / 10 + "%'></i></span><p class='muted' style='padding:8px 0 0;margin:0'>An estimate from " + (e.n ? "your last " + (e.n > 1 ? e.n + " Daily and Match games" : "game") + (e.n < 10 && c && c.res ? " and the level check" : "") : "your level check") + ".</p></div>" : "") +
    "<div class='upnext'><div class='top'><span class='gl' style='--c:#3d6df0'>" + ICON.train + "</span><span><small>Level " + (R ? R.lv : k) + "</small><b>" + esc(reg) + "</b></span></div><p class='muted' style='padding:0;margin:0 0 14px'>" + (R ? "You're in the middle of this one." : (due ? plural(due, "review") + ", then up" : "Up") + " to " + TEACH + " new places and a final check. Close enough at this level is " + GOAL[k] + " km.") + "</p><div class='acts'><button class='go' id='trStart'>" + (R ? "Continue" : trainedToday() ? "Train again" : "Start today's training") + "</button></div></div>" +
    "<h4>Levels</h4><div class='group'>" + LEVELS.slice(1).map(([n, d], i) => { const x = i + 1, l = levels()[x], kn = knownIn(l); return "<button class='crow lev' data-level='" + x + "'" + (x === k ? " aria-current='true'" : "") + "><span class='num" + (x < k ? " done" : x === k ? " now" : "") + "'>" + (x < k ? ICON.check : x) + "</span><span class='nm'>" + n + "<small>" + d + "</small></span><em>" + kn.toLocaleString() + " of " + l.length.toLocaleString() + "</em></button>"; }).join("") + "</div><p class='muted'>Tap a level to train there instead.</p>" +
    (rows.length ? "<h4>Where you lose points</h4><div class='group'>" + rows.map(([r, p, n]) => "<button class='crow' data-reg='" + esc(r) + "'><span class='nm'>" + esc(r) + "<small>" + plural(n, "place") + "</small></span>" + pts(p) + ICON.chev + "</button>").join("") + "</div><p class='muted'>Your average MapTap points on each place's latest guess. Tap a region to train it now.</p>" : "") +
    (states.length ? "<h4>States worth learning</h4><div class='group has'>" + states.map(([co, p]) => "<button class='crow' data-open='" + esc(co) + "'>" + flagHtml(co) + "<span class='nm'>" + esc(co) + "<small>MapTap names the " + esc(course(co).tw) + " here</small></span>" + pts(p) + ICON.chev + "</button>").join("") + "</div>" : "") +
    "<div class='btnrow'><button class='ghost' id='trAgain'>Retake the level check</button></div>";
}
$("pane-learn").addEventListener("click", e => {
  const lv = e.target.closest("[data-level]"), rg = e.target.closest("[data-reg]");
  if (e.target.closest("#trStart")) return setMode("train");
  if (e.target.closest("#trAgain")) { newCheck(); return setMode("train"); }
  if (lv) { const k = +lv.dataset.level; if (k === trainLevel()) return; T().pick = { t: Date.now(), lv: k }; if (T().run) T().run.over = 1; save(); renderPage(); toast("Training level " + k + " from now on"); }
  if (rg) { newRun(rg.dataset.reg); setMode("train"); }
});

/* ================= picking up where you left off ================= */
// Phones drop a page they can't see to free memory, and a new version reloads it. Either way the app starts over, so the open
// question, match, lesson or map test is written down as you go (write) and put back at the next start (resume).
const LIVE_DAYS = 7;
// Places are saved by id. Sets and maps, which JSON can't hold, are tagged.
function pack(v) {
  if (!v || typeof v !== "object") return v;
  if (v.id && BYID.get(v.id) === v) return { $: v.id };
  if (v instanceof Set) return { $s: [...v].map(pack) };
  if (v instanceof Map) return { $m: [...v].map(pack) };
  if (Array.isArray(v)) return v.map(pack);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pack(x)]));
}
function unpack(v) {
  if (!v || typeof v !== "object") return v;
  if (v.$) { const it = BYID.get(v.$) || BYID.get(newId(v.$)); if (!it) throw new Error("place is gone: " + v.$); return it; }
  if (v.$s) return new Set(v.$s.map(unpack));
  if (v.$m) return new Map(v.$m.map(unpack));
  if (Array.isArray(v)) return v.map(unpack);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unpack(x)]));
}
let hidAt = 0;
function freeze() {
  const now = Date.now(), c = map.getCenter(), open = $("sheet").classList.contains("open");
  // Mid-flight there is no view worth keeping: the screen flies to its own again, as home always does.
  const cam = map.isMoving() || mode === "home" ? null : { center: c, zoom: map.getZoom() };
  return pack({
    v: 1, t: now, day: mode === "daily" ? dailyDay : today(), mode, session, recent, cam: cam && { center: [cam.center.lng, cam.center.lat], zoom: cam.zoom }, Q,
    L: L && { ...L, C: null, g: null, group: L.g && L.g.name, t0: 0, ms: (hidAt || now) - L.t0 }, lDone,
    sel: mode === "study" ? studySel : null, sum: !$("modal").hidden,
    tab: tabNow, learnCo, learnPage, sheet: open ? { tab: sheetTab, page: playPage } : null
  });
}
// Coming back on a new day with today's Daily still to play. A short lock around midnight doesn't count.
const newDay = t => localDate(t) !== today() && Date.now() - t > 18e5 && !dailyDone();
// Puts the saved spot back on screen. False when there is none, it is old, or the data has changed under it.
function resume() {
  still = true;
  try {
    const raw = JSON.parse(localStorage.getItem(LIVE));
    if (!raw || raw.v !== 1 || !MODE_NAME[raw.mode] || Date.now() - raw.t > LIVE_DAYS * DAY) return false;
    const v = unpack(raw);
    if (newDay(raw.t) && !lessonOn(v.L)) return false; // the day starts at home, with the Daily on top
    if (v.learnCo && COUNTRY.has(newCo(v.learnCo))) learnCo = newCo(v.learnCo); else if (LPAGE[v.learnPage]) learnPage = v.learnPage;
    if (v.mode === "home") return resumeHome(v) && (openSaved(v), true);
    leaveHome();
    if (!(v.mode === "learn" ? resumeLesson(v) : resumeQuiz(v))) return false;
    if (v.cam) map.jumpTo({ ...v.cam, bearing: 0, pitch: 0 });
    return true;
  } catch (e) { console.error(e); L = null; mode = "home"; $("modal").hidden = true; return false; }
  finally { still = false; }
}
function openSaved({ sheet: s }) {
  if (s && SHEETS[s.tab]) openSheet(s.tab, s.page);
}
function resumeHome(v) {
  goHome(TABS.includes(v.tab) && v.tab !== "explore" ? v.tab : "play");
  if (v.lDone) lResults(v.lDone);
  else if (v.sum && S.mode === "match" && matchDone()) showSummary("match");
  else if (v.sum && S.mode === "daily" && dailyDone()) showSummary("daily");
  return true;
}
function resumeQuiz(v) {
  if (v.mode === "study") { setMode("study"); if (v.sel) studySelect(v.sel, false); return true; }
  const m = v.mode === "match" ? S.match.cur : null, q = v.Q;
  if (v.mode === "match" && (!m || m.ids.some(id => !BYID.has(id)))) return false;
  if (v.mode === "daily" && v.day !== today()) return false;
  if (!q) {
    setMode(v.mode); session = v.session; hud();
    return true;
  }
  if (v.mode === "train" && (!trainRun() || trainRun().cur !== q.item.id)) return false;
  // An open round has to be the one the match or the Daily 5 is up to.
  const at = m ? m.ids[m.sc.length] : v.mode === "train" ? (trainRun() || {}).cur : v.mode === "daily" ? (dailyItems(dailyDay)[dailyState().sc.length] || {}).id : q.item.id;
  if (q.done ? v.mode === "daily" && !dailyItems(dailyDay).includes(q.item) : q.item.id !== at) { setMode(v.mode); return true; }
  mode = v.mode; session = v.session; recent.push(...v.recent);
  ask(q.item, q.tag);
  if (q.done) { Q = q; if (q.guess) G.setPin(q.guess); reveal(q.item, q.guess, q.res, true); return true; }
  Q.t0 = q.t0;
  if (q.guess) placePin({ lng: q.guess[0], lat: q.guess[1] });
  if (q.hint) useHint();
  return true;
}
function resumeLesson(v) {
  if (!v.L && !v.lDone) return false;
  const l = v.L, C = l && l.spec.co ? course(l.spec.co) : null, g = l && l.group ? C.groups[l.spec.gi] : null;
  if (l && l.group && (!g || g.name !== l.group)) return false; // the course was regrouped since
  mode = "learn"; session = v.session; recent.push(...v.recent);
  if (l && l.train && !trainRun()) return false;
  if (!l) { lResults(v.lDone); return true; }
  L = { ...l, C, g, t0: Date.now() - l.ms, wait: false };
  lOpen();
  if (L.step === "meet") { lMeet(); return true; }
  lFit(0);
  if (L.fb) { const fb = L.fb; L.fb = null; lPrompt(); L.fb = fb; lMiss(); return true; }
  if (L.cur && !l.wait) L.queue.unshift(L.cur); // still unanswered, so ask it again
  lAsk();
  return true;
}
map.on("moveend", keep);
// Time with the phone locked doesn't count toward a lesson's or map test's time.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hidAt = Date.now();
  else if (hidAt) {
    const t = hidAt; hidAt = 0;
    if (L) L.t0 += Date.now() - t;
    if (DATA_OK && newDay(t) && !lessonOn(L)) { closeSheet(); $("modal").hidden = true; goHome("play"); }
  }
});
// In the middle of something a new version shouldn't interrupt. An untouched question isn't: it comes back as it was.
const busy = () => !!(L || lDone || mode === "study" || Q && (Q.guess || Q.hint || Q.done) || mode === "match" && S.match.cur?.sc.length || mode === "daily" || !$("modal").hidden || $("sheet").classList.contains("open"));

/* ================= boot ================= */
if (/[?&]debug\b/.test(location.search)) window.__wf = { infoOf, groupOf, quizTip, trainLevel, trainRun, levels, estimate, pickRegion, newPlaces, anchorText, regOf, clearsLevel, newRun, renderHome, isPt, stateLabel, placeOf, goHome, openTab, homeTap, lResults, flag, lAnswer, lGo, showSummary, map, BYID, labelPt, startLesson, openSheet, setMode, newMatch, matchScore, dailyItems, placePin, guess, onGo, ITEMS, pickEndless, pickReview, citiesOf, COUNTRY, REGIONS_BY_CO, studySelect, neutralView, course, lAsk, nextQuestion, get Q() { return Q; }, set Q(v) { Q = v; }, get L() { return L; }, get S() { return S; } };
if ("serviceWorker" in navigator && location.protocol === "https:") addEventListener("load", () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {}));
/* Live updates: GitHub Pages lets browsers (and the iPhone app's web view) cache files for 10 minutes, so ask
   the server directly whether index.html or app.js changed. Opening the app on a stale copy reloads at once,
   coming back to it reloads too unless you are in the middle of something, and then a small button offers it.
   Every reload puts you back where you were (resume). */
if (location.protocol === "https:") (() => {
  // The script URLs exactly as index.html loads them (with any ?v=), so the cache checks below match them.
  const src = n => { const el = document.querySelector('script[src*="' + n + '"]'); return el ? el.getAttribute("src") : n; };
  const files = ["./", src("app.js"), src("sync.js"), src("fsrs.js"), src("learn-data.js"), src("spot-data.js"), src("names-data.js"), src("daily-data.js")], seen = {};
  const tagOf = r => r.ok && (r.headers.get("etag") || r.headers.get("last-modified"));
  let stale = false;
  const check = async (list = files) => {
    await Promise.all(list.map(async f => {
      try {
        const tag = tagOf(await fetch(f, { method: "HEAD", cache: "no-store" }));
        if (!tag) return;
        if (!(f in seen)) seen[f] = tag; else if (seen[f] !== tag) stale = true;
      } catch (e) {}
    }));
    return stale;
  };
  // Refill the browser cache with the new files first, so the reload can't pick up the old copies again.
  const reload = async () => {
    save();
    $("updBtn").hidden = true;
    try { await Promise.all(files.map(f => fetch(f, { cache: "reload" }))); } catch (e) {}
    location.reload();
  };
  $("updBtn").onclick = reload;
  (async () => {
    // Tags of the copies this page was actually built from (what the cache holds), then compare with the server.
    await Promise.all(files.map(async f => { try { const t = tagOf(await fetch(f, { cache: "force-cache" })); if (t) seen[f] = t; } catch (e) {} }));
    const key = "wayfinder_fresh_reload", last = +sessionStorage.getItem(key) || 0;
    if (await check() && Date.now() - last > 30000) { sessionStorage.setItem(key, Date.now()); reload(); }
  })();
  document.addEventListener("visibilitychange", async () => { if (!document.hidden && await check()) busy() ? $("updBtn").hidden = false : reload(); });
  // GitHub Pages gives every file a new tag on each deploy, so one tiny request for the page itself is enough here.
  setInterval(async () => { if (!document.hidden && (stale || await check(["./"]))) $("updBtn").hidden = false; }, 10000);
})();
const bootDone = () => $("boot").classList.add("off");
setTimeout(bootDone, 12000);
if (window.ResizeObserver) { const ro = new ResizeObserver(measure); ["bar", "card", "home"].forEach(id => ro.observe($(id))); }
document.addEventListener("touchstart", () => {}, { passive: true }); // without this iPhones never show a button as pressed
const natP = fetch("data/nature.json?v=2").then(r => r.ok ? r.json() : null).catch(() => null); // the app works without it
const placeP = fetch("data/places.json?v=7").then(r => r.ok ? r.json() : null).catch(() => null); // small towns and landmarks
const dataP = fetch("data/geo.json?v=16").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
Promise.all([dataP, mapReady, natP, placeP]).then(([D, , N, P]) => {
  if (P) D.cities.push(...P.towns);
  const { cityFeats } = buildData(D);
  if (P) buildSites(P.sites);
  if (N) buildNature(N);
  else { S.set.kinds = S.set.kinds.filter(k => k !== "nature"); if (!S.set.kinds.length) S.set.kinds = ["city"]; }
  G.src("countries", { type: "FeatureCollection", features: countryFeatures.map(f => ({ type: "Feature", geometry: f.geometry, properties: { id: f.properties.id } })) });
  G.src("regions", { type: "FeatureCollection", features: regionFeatures.map(f => ({ type: "Feature", geometry: f.geometry, properties: { id: f.properties.id, co: f.properties.co } })) });
  G.src("cities", { type: "FeatureCollection", features: cityFeats });
  const T = D.borders || D.regions, cObj = (D.borders || D.countries).objects.countries, rObj = T.objects.regions;
  G.src("bline", { type: "Feature", properties: {}, geometry: topojson.mesh(D.borders || D.countries, cObj, (a, b) => a !== b) });
  G.src("sline", { type: "FeatureCollection", features: [...REGIONS_BY_CO.keys()].map(co => ({ type: "Feature", properties: { co }, geometry: topojson.mesh(T, rObj, (a, b) => a !== b && a.properties.co === co && b.properties.co === co) })) });
  landT = D.borders || D.countries;
  buildIsles(T);
  DATA_OK = true;
  S.set.countries = S.set.countries.filter(co => COUNTRY.has(co) && contOf(co) !== "Other"); fillContinent();
  if (S.mode === "weak") S.mode = "review"; if (!MODE_NAME[S.mode]) S.mode = "endless";
  const params = new URLSearchParams(location.search), pm = params.get("mode") === "weak" ? "review" : params.get("mode");
  if (MODE_NAME[pm] || !resume()) setMode(MODE_NAME[pm] ? pm : "home");
  liveOn = true; keep(); bootDone();
  if (cloud) cloud.sync();
  if (!S.intro) intro();
}).catch(err => {
  console.error(err); bootDone(); show("game"); setCard("Can't connect", "", "", "");
  setBar({ msg: "The map didn't load. Check your connection and try again.", go: "Try again" });
  $("goBtn").onclick = () => location.reload();
});
})();
