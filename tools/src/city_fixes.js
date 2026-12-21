// Corrections to the Natural Earth city list, applied by tools/build_data.js.
// Natural Earth gives some cities the wrong state or province (Kathmandu in Bhaktapur), calls some cities a capital
// that aren't, and has a few "ghost" cities: a second Natal deep in the Amazon with the real Natal's population.
// Each entry was checked against GeoNames; tools/check_cities.js repeats the comparison.
// Keys are "Country|City" as in cities.json, except where noted.

// State / province (shown as "in ..." and used for lessons and hints).
const REGION = {
  // Countries whose provinces are drawn on the map: the name must match a region in borders.json where one exists.
  "Argentina|Viedma": "Río Negro", "China|Zhuozhou": "Hebei", "Ecuador|Ambato": "Tungurahua", "India|Pathankot": "Punjab",
  "Indonesia|Bekasi": "West Java", "Russia|Abakan": "Republic of Khakassia", "Russia|Podolsk": "Moscow Oblast", "Russia|Sevastopol": "Sevastopol",
  "Venezuela|Los Teques": "Miranda", "Vietnam|Can Tho": "Cần Thơ", "Myanmar|Naypyidaw": "Naypyidaw Union Territory",
  "Philippines|Tacloban": "Eastern Visayas", "New Zealand|Wellington": "Wellington", "Peru|Callao": "Callao",
  "Japan|Hakodate": "Hokkaidō", "Egypt|Hurghada": "Red Sea", "Morocco|Ad Dakhla": "Oued Ed-Dahab", "France|Cayenne": "French Guiana",
  "Colombia|San Andrés": "San Andrés y Providencia",
  // Everywhere else: wrong region.
  "Nepal|Kathmandu": "Bagmati", "Nepal|Lalitpur": "Bagmati", "Nepal|Pokhara": "Gandaki", "Nepal|Biratnagar": "Koshi", "Nepal|Nepalganj": "Lumbini",
  "Nepal|Dhangarhi": "Sudurpashchim", "Romania|Tulcea": "Tulcea", "Albania|Tirana": "Tirana", "Tunisia|L'Ariana": "Ariana", "Vatican|Vatican City": "",
  "United Kingdom|London": "Greater London", "United Kingdom|Reading": "Berkshire", "United Kingdom|Middlesbrough": "Middlesbrough",
  "Paraguay|San Lorenzo": "Central", "Syria|Douma": "Rif Dimashq", "Lebanon|Zahlé": "Beqaa", "Moldova|Tiraspol": "Transnistria",
  "Eritrea|Asmara": "Maekel", "Eritrea|Keren": "Anseba", "Eritrea|Mendefera": "Debub", "Eritrea|Massawa": "Semenawi Keyih Bahri",
  "The Gambia|Brikama": "West Coast", "Chad|N'Djamena": "N'Djamena", "Chad|Sarh": "Moyen-Chari", "Chad|Moundou": "Logone Occidental",
  "Congo (Brazzaville)|Brazzaville": "Brazzaville", "Congo (Brazzaville)|Pointe-Noire": "Pointe-Noire", "Benin|Cotonou": "Littoral",
  "Guyana|Georgetown": "Demerara-Mahaica", "Iceland|Reykjavík": "Capital Region", "Papua New Guinea|Port Moresby": "National Capital District",
  "Solomon Islands|Honiara": "Honiara", "Turkmenistan|Ashgabat": "Ashgabat", "Tajikistan|Dushanbe": "Dushanbe", "North Macedonia|Skopje": "Skopje",
  "Uganda|Mbale": "Mbale", "Uganda|Arua": "Arua", "Libya|Tripoli": "Tripoli", "Libya|Darnah": "Derna", "Libya|Gharyan": "Jabal al Gharbi",
  // Regions that have since been split, renamed or abolished.
  "Bangladesh|Rangpur": "Rangpur", "Bangladesh|Mymensingh": "Mymensingh", "Bangladesh|Jamalpur": "Mymensingh", "Ghana|Sunyani": "Bono",
  "Kenya|Nyeri": "Nyeri", "Kenya|Embu": "Embu", "Kenya|Kakamega": "Kakamega", "Kenya|Garissa": "Garissa", "Kenya|Nakuru": "Nakuru",
  "Kenya|Kisumu": "Kisumu", "Kenya|Mombasa": "Mombasa", "Kenya|Eldoret": "Uasin Gishu",
  "Finland|Helsinki": "Uusimaa", "Finland|Vaasa": "Ostrobothnia", "Finland|Kuopio": "North Savo",
  "Madagascar|Antananarivo": "Analamanga", "Madagascar|Antsirabe": "Vakinankaratra", "Madagascar|Toamasina": "Atsinanana", "Madagascar|Antsiranana": "Diana",
  "Madagascar|Fianarantsoa": "Haute Matsiatra", "Madagascar|Mahajanga": "Boeny", "Madagascar|Toliara": "Atsimo-Andrefana",
  "Tajikistan|Khujand": "Sughd", "Tajikistan|Konibodom": "Sughd", "Turkmenistan|Türkmenabat": "Lebap", "Turkmenistan|Daşoguz": "Daşoguz",
  "Iraq|Kirkuk": "Kirkuk", "Kuwait|Kuwait City": "Al Asimah", "Cuba|Havana": "La Habana",
  // Garbled, misspelled or missing in the source.
  "Tunisia|Medenine": "Medenine", "Tunisia|Kasserine": "Kasserine", "Algeria|Tébessa": "Tébessa", "Algeria|Sétif": "Sétif", "Algeria|Tamanrasset": "Tamanrasset",
  "Azerbaijan|Ganca": "Ganja", "Azerbaijan|Saki": "Shaki", "Palestine|Al Khalil": "West Bank", "Palestine|Gaza City": "Gaza Strip",
  "Syria|Dar'a": "Daraa", "Syria|Al Hasakah": "Al-Hasakah", "Syria|Latakia": "Latakia", "Syria|Homs": "Homs", "Syria|Aleppo": "Aleppo",
  "Iraq|Samarra": "Salah ad-Din", "Iraq|As Samawah": "Al-Muthanna", "Paraguay|Ciudad del Este": "Alto Paraná", "Mozambique|Lichinga": "Niassa",
  "Cambodia|Prey Veng": "Prey Veng", "Guatemala|Quetzaltenango": "Quetzaltenango"
};

// Marked "Admin-1 capital" in the source, but the region's capital is another city.
const NOT_CAPITAL = [
  "Afghanistan|Baghlan", "Bangladesh|Jamalpur", "Botswana|Francistown", "Botswana|Lobatse", "Brazil|Niterói", "Brazil|Timon", "Chile|San Fernando",
  "China|Fushun", "China|Zhaotang", "Cuba|Manzanillo", "DR Congo|Kolwezi", "DR Congo|Mwene-Ditu", "DR Congo|Uvira",
  "Ethiopia|Arba Minch", "Ethiopia|Asela", "Ethiopia|Debre Markos", "Ethiopia|Dese", "Ethiopia|Gondar", "Ethiopia|Jima", "Ethiopia|Nekemte",
  "France|Metz", "Greece|Alexandroupoli", "Greece|Chalkida", "Greece|Hania", "Greece|Kalamata", "Greece|Katerini", "Greece|Kavala", "Greece|Rodos",
  "Greece|Seres", "Greece|Volos", "Greece|Xanthi", "Guinea|Gueckedou", "Guinea|Kissidougou", "Guinea|Siguiri", "Indonesia|Sumenep", "Indonesia|Tuban",
  "Iraq|Samarra", "Ivory Coast|Soubré", "Japan|Kitakyūshū", "Japan|Tomakomai", "Kazakhstan|Semey", "Kazakhstan|Shymkent", "Kazakhstan|Zhezqazghan",
  "Malaysia|Kelang", "Mozambique|Maxixe", "Nepal|Bhairawa", "Nepal|Dhangarhi", "Nepal|Nepalganj", "New Zealand|Hastings", "New Zealand|Tauranga",
  "Nigeria|Gashua", "Nigeria|Onitsha", "Norway|Bærum", "Poland|Elbląg", "Russia|Komsomolsk na Amure", "Russia|Sevastopol",
  "Rwanda|Butare", "Rwanda|Gisenyi", "Rwanda|Gitarama", "Rwanda|Ruhengeri", "South Sudan|Yei", "Sudan|El Manaqil", "Sudan|Kosti", "Sudan|Omdurman",
  "Tajikistan|Kulob", "Togo|Bassar", "Togo|Kpalimé", "Turkmenistan|Türkmenbaşy", "Uganda|Entebbe", "Uruguay|Punta del Este",
  "Vietnam|Châu Đốc", "Vietnam|Quảng Trị", "Vietnam|Vung Tau", "Zambia|Livingstone"
];
const CAPITAL = ["France|Strasbourg", "Japan|Fukuoka", "Japan|Sapporo"];

// Ghosts and strays: the whole row is replaced, or dropped when null. Columns as in cities.json.
const ROW = {
  "Brazil|Natal": ["Natal", "Brazil", "Rio Grande do Norte", -5.795, -35.209, 1088000, 3, 2],
  "Brazil|Vila Velha": ["Vila Velha", "Brazil", "Espírito Santo", -20.33, -40.293, 1209091, 3, 0],
  "Mexico|Mazatlán": ["Mazatlán", "Mexico", "Sinaloa", 23.222, -106.419, 368204, 4, 0],
  "Niger|Niamey": ["Niamey", "Niger", "Niamey", 13.514, 2.11, 915000, 2, 1],
  "Mauritania|Saint-Louis": ["Saint-Louis", "Senegal", "Saint-Louis", 16.018, -16.49, 220792, 4, 2],
  "Algeria|Arak": null, // a desert hamlet carrying the population of Arak, Iran
  "Saudi Arabia|Al Hillah": null // a village carrying the population of Al Hillah, Iraq
};
const ADD = [["Maradi", "Niger", "Maradi", 13.5, 7.102, 232555, 4, 2]]; // was hidden behind the ghost Niamey

// Dots more than 12 km from the city itself, moved to the GeoNames position [lat, lon].
// (Left alone: Xinxiang, Xuzhou and Yining, where GeoNames points at the county of the same name.)
const MOVE = {
  "Afghanistan|Bamian": [34.822, 67.827], "China|Liuzhou": [24.324, 109.407], "China|Maoming": [21.666, 110.914], "China|Shuangyashan": [46.677, 131.133], "China|Tianshui": [34.58, 105.742], "China|Tongchuan": [34.899, 108.951],
  "China|Yongzhou": [26.424, 111.613], "China|Zhuozhou": [39.484, 116.005], "India|Bhatpara": [22.866, 88.401], "India|Bhuj": [23.254, 69.669],
  "Iran|Kashan": [34.002, 51.439], "Japan|Sendai": [38.267, 140.867], "Mexico|Irapuato": [20.671, -101.356], "Norway|Bærum": [59.891, 10.528], "Russia|Tolyatti": [53.53, 49.346], "Tunisia|Kasserine": [35.168, 8.837], "Venezuela|Mérida": [8.579, -71.169]
};

// Region names that are wrong or misspelled in borders.json. Key "Country|Old name". app.js moves saved progress to the new names (RENAMED).
const REGION_NAME = {
  "Vietnam|Đông Nam Bộ": "Đồng Nai", "Vietnam|Northeast Vietnam": "Bắc Kạn", "Vietnam|Red River Delta": "Hưng Yên", // named after multi-province areas
  "Peru|Cusco Departament": "Cusco", "Morocco|Fès-méknas-boulmane": "Fès-Boulemane", "Czechia|Plzeň-": "Plzeň",
  "Ecuador|Napo": "Tungurahua", "Ecuador|Tungurahua": "Napo", // the two outlines had each other's name
  "Philippines|Dinagat Islands": "Caraga" // the outline is the whole region
};
module.exports = { REGION, NOT_CAPITAL, CAPITAL, ROW, ADD, MOVE, REGION_NAME };
