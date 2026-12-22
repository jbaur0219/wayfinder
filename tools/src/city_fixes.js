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
  "Japan|Hakodate": "Hokkaidō", "Egypt|Hurghada": "Red Sea", "Morocco|Ad Dakhla": "Dakhla-Oued Ed-Dahab", "France|Cayenne": "French Guiana",
  "Colombia|San Andrés": "San Andrés y Providencia", "DR Congo|Goma": "North Kivu",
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
  // Ivory Coast's 14 districts (since 2011) in place of the 19 old regions.
  "Ivory Coast|Bouaflé": "Sassandra-Marahoué", "Ivory Coast|Daloa": "Sassandra-Marahoué", "Ivory Coast|Divo": "Gôh-Djiboua", "Ivory Coast|Gagnoa": "Gôh-Djiboua",
  "Ivory Coast|Man": "Montagnes", "Ivory Coast|Séguéla": "Woroba", "Ivory Coast|Agboville": "Lagunes", "Ivory Coast|Dimbokro": "Lacs",
  "Ivory Coast|Abengourou": "Comoé", "Ivory Coast|Yamoussoukro": "Yamoussoukro", "Ivory Coast|Abidjan": "Abidjan",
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
  "China|Fushun", "China|Zhaotang", "Cuba|Manzanillo", "DR Congo|Mwene-Ditu", "DR Congo|Uvira",
  "Ethiopia|Arba Minch", "Ethiopia|Asela", "Ethiopia|Debre Markos", "Ethiopia|Dese", "Ethiopia|Gondar", "Ethiopia|Jima", "Ethiopia|Nekemte",
  "France|Metz", "Greece|Alexandroupoli", "Greece|Chalkida", "Greece|Hania", "Greece|Kalamata", "Greece|Katerini", "Greece|Kavala", "Greece|Rodos",
  "Greece|Seres", "Greece|Volos", "Greece|Xanthi", "Guinea|Gueckedou", "Guinea|Kissidougou", "Guinea|Siguiri", "Indonesia|Sumenep", "Indonesia|Tuban",
  "Iraq|Samarra", "Ivory Coast|Agboville", "Ivory Coast|Bouaflé", "Ivory Coast|Divo", "Ivory Coast|Soubré", "Japan|Kitakyūshū", "Japan|Tomakomai", "Kazakhstan|Shymkent",
  "Malaysia|Kelang", "Morocco|Kenitra", "Morocco|Meknes", "Morocco|Safi", "Morocco|Settat", "Morocco|Taza", "Mozambique|Maxixe", "Nepal|Bhairawa", "Nepal|Dhangarhi", "Nepal|Nepalganj", "New Zealand|Hastings", "New Zealand|Tauranga",
  "Nigeria|Gashua", "Nigeria|Onitsha", "Norway|Bærum", "Norway|Trondheim", "Poland|Elbląg", "Russia|Komsomolsk na Amure", "Russia|Sevastopol",
  "Rwanda|Butare", "Rwanda|Gisenyi", "Rwanda|Gitarama", "Rwanda|Ruhengeri", "South Sudan|Yei", "Sudan|El Manaqil", "Sudan|Kosti", "Sudan|Omdurman",
  "Tajikistan|Kulob", "Togo|Bassar", "Togo|Kpalimé", "Turkmenistan|Türkmenbaşy", "Uganda|Entebbe", "Uruguay|Punta del Este",
  "Vietnam|Châu Đốc", "Vietnam|Quảng Trị", "Vietnam|Vung Tau",
  // capitals of provinces merged away in 2025, or whose new province is run from another city
  "Vietnam|Bạc Liêu", "Vietnam|Bến Tre", "Vietnam|Cao Lãnh", "Vietnam|Hai Duong", "Vietnam|Hoa Binh", "Vietnam|Kon Tum", "Vietnam|Lào Cai", "Vietnam|Long Xuyen",
  "Vietnam|Phan Rang", "Vietnam|Phan Thiet", "Vietnam|Play Ku", "Vietnam|Sóc Trăng", "Vietnam|Tây Ninh", "Vietnam|Thái Bình", "Vietnam|Thu Dau Mot", "Vietnam|Tra Vinh", "Vietnam|Tuy Hòa",
  "Zambia|Livingstone"
];
const CAPITAL = [
  "DR Congo|Kolwezi", "DR Congo|Tshikapa", "France|Strasbourg", "Indonesia|Gorontalo", "Japan|Fukuoka", "Japan|Sapporo",
  // regional centers. Bacolod shares Negros with Dumaguete; Bangsamoro is still run from Cotabato while its new seat in Parang is built (August 2026).
  "Philippines|Bacolod", "Philippines|Baguio", "Philippines|Cagayan de Oro", "Philippines|Cebu", "Philippines|Cotabato", "Philippines|Davao", "Philippines|Iloilo", "Philippines|Legazpi", "Philippines|Tacloban"
];

// Ghosts and strays: the whole row is replaced, or dropped when null. Columns as in cities.json.
const ROW = {
  "Brazil|Natal": ["Natal", "Brazil", "Rio Grande do Norte", -5.795, -35.209, 1088000, 3, 2],
  "Brazil|Vila Velha": ["Vila Velha", "Brazil", "Espírito Santo", -20.33, -40.293, 1209091, 3, 0],
  "Mexico|Mazatlán": ["Mazatlán", "Mexico", "Sinaloa", 23.222, -106.419, 368204, 4, 0],
  "Niger|Niamey": ["Niamey", "Niger", "Niamey", 13.514, 2.11, 915000, 2, 1],
  "Mauritania|Saint-Louis": ["Saint-Louis", "Senegal", "Saint-Louis", 16.018, -16.49, 220792, 4, 2],
  // Old, renamed or garbled city names. app.js moves saved progress to the new names (RENAMED).
  "Kazakhstan|Nur-Sultan": ["Astana", "Kazakhstan", "Astana", 51.181, 71.428, 345604, 2, 1],
  "Kazakhstan|Mangyshlak": ["Aktau", "Kazakhstan", "Mangystau", 43.65, 51.167, 147443, 4, 2],
  "Kazakhstan|Oostanay": ["Kostanay", "Kazakhstan", "Kostanay", 53.221, 63.628, 236901, 4, 2],
  "Vietnam|Lao Chi": ["Lào Cai", "Vietnam", "Lào Cai", 22.486, 103.971, 67206, 4, 0],
  "Vietnam|Truc Giang": ["Bến Tre", "Vietnam", "Vĩnh Long", 10.241, 106.376, 59442, 4, 0],
  "Vietnam|Hong Gai": ["Hạ Long", "Vietnam", "Quảng Ninh", 20.95, 107.073, 172915, 4, 2],
  "Ethiopia|Awasa": ["Hawassa", "Ethiopia", "Sidama", 7.06, 38.477, 133097, 4, 2],
  "Ethiopia|Nazret": ["Adama", "Ethiopia", "Oromia", 8.55, 39.27, 476892, 4, 0],
  "Indonesia|Bandjarmasin": ["Banjarmasin", "Indonesia", "South Kalimantan", -3.33, 114.58, 603576, 3, 2],
  "Indonesia|Pakalongan": ["Pekalongan", "Indonesia", "Central Java", -6.88, 109.67, 272000, 4, 0],
  "Indonesia|Palangkaraya": ["Palangka Raya", "Indonesia", "Central Kalimantan", -2.21, 113.91, 148289, 4, 2],
  "Pakistan|Sheikhu Pura": ["Sheikhupura", "Pakistan", "Punjab", 31.72, 73.99, 361303, 4, 0],
  "Pakistan|Sialkote": ["Sialkot", "Pakistan", "Punjab", 32.52, 74.56, 477396, 4, 0],
  "Pakistan|Saidu": ["Mingora", "Pakistan", "Khyber Pakhtunkhwa", 34.78, 72.363, 279914, 4, 0], // the big city beside Saidu Sharif, which had the whole Swat district's population
  "Algeria|Arak": null, // a desert hamlet carrying the population of Arak, Iran
  "Saudi Arabia|Al Hillah": null // a village carrying the population of Al Hillah, Iraq
};
const ADD = [
  ["Maradi", "Niger", "Maradi", 13.5, 7.102, 232555, 4, 2], // was hidden behind the ghost Niamey
  // Capitals missing from the source, for the countries redrawn in 2026 (positions and populations from GeoNames, 0 = unknown).
  ["Cao Bằng", "Vietnam", "Cao Bằng", 22.666, 106.258, 41112, 4, 2], ["Lai Châu", "Vietnam", "Lai Châu", 22.396, 103.458, 0, 4, 2],
  ["Điện Biên Phủ", "Vietnam", "Điện Biên", 21.386, 103.023, 40282, 4, 2], ["Sơn La", "Vietnam", "Sơn La", 21.326, 103.919, 19054, 4, 2],
  ["Hưng Yên", "Vietnam", "Hưng Yên", 20.646, 106.051, 40273, 4, 2], ["Tuyên Quang", "Vietnam", "Tuyên Quang", 21.824, 105.214, 36430, 4, 2],
  ["Béni Mellal", "Morocco", "Béni Mellal-Khénifra", 32.337, -6.35, 166399, 4, 2], ["Errachidia", "Morocco", "Drâa-Tafilalet", 31.931, -4.427, 92374, 4, 2],
  ["Laâyoune", "Morocco", "Laâyoune-Sakia El Hamra", 27.142, -13.188, 196331, 4, 2],
  ["Kenge", "DR Congo", "Kwango", -4.806, 17.042, 0, 4, 2], ["Inongo", "DR Congo", "Mai-Ndombe", -1.928, 18.288, 40113, 4, 2],
  ["Kabinda", "DR Congo", "Lomami", -6.138, 24.482, 59004, 4, 2], ["Lusambo", "DR Congo", "Sankuru", -4.975, 23.444, 41416, 4, 2],
  ["Bunia", "DR Congo", "Ituri", 1.559, 30.252, 96764, 4, 2], ["Isiro", "DR Congo", "Haut-Uélé", 2.774, 27.616, 127076, 4, 2],
  ["Buta", "DR Congo", "Bas-Uélé", 2.786, 24.73, 50130, 4, 2], ["Gbadolite", "DR Congo", "Nord-Ubangi", 4.279, 21.003, 50493, 4, 2],
  ["Lisala", "DR Congo", "Mongala", 2.151, 21.517, 70087, 4, 2], ["Gemena", "DR Congo", "Sud-Ubangi", 3.257, 19.772, 117639, 4, 2],
  ["Boende", "DR Congo", "Tshuapa", -0.282, 20.881, 32091, 4, 2], ["Kalemie", "DR Congo", "Tanganyika", -5.947, 29.195, 146974, 4, 2],
  ["Kamina", "DR Congo", "Haut-Lomami", -8.735, 24.998, 73557, 4, 2],
  ["Bodø", "Norway", "Nordland", 67.28, 14.405, 34073, 4, 2], ["Hamar", "Norway", "Innlandet", 60.795, 11.068, 29479, 4, 2],
  ["Molde", "Norway", "Møre og Romsdal", 62.738, 7.159, 18594, 4, 2], ["Sarpsborg", "Norway", "Østfold", 59.284, 11.11, 52159, 4, 2],
  ["Steinkjer", "Norway", "Trøndelag", 64.015, 11.495, 20000, 4, 2], ["Tønsberg", "Norway", "Vestfold", 59.268, 10.408, 38914, 4, 2],
  ["Vadsø", "Norway", "Finnmark", 70.073, 29.749, 5139, 4, 2],
  ["Qonaev", "Kazakhstan", "Almaty Region", 43.867, 77.063, 42167, 4, 2], ["Turkistan", "Kazakhstan", "Turkistan", 43.297, 68.252, 97360, 4, 2],
  ["Asosa", "Ethiopia", "Benishangul-Gumuz", 10.067, 34.533, 30512, 4, 2], ["Bahir Dar", "Ethiopia", "Amhara", 11.594, 37.391, 168899, 4, 2],
  ["Bonga", "Ethiopia", "South West Ethiopia", 7.283, 36.233, 18973, 4, 2], ["Gambela", "Ethiopia", "Gambela", 8.25, 34.583, 42366, 4, 2],
  ["Hosaena", "Ethiopia", "Central Ethiopia", 7.55, 37.854, 75963, 4, 2], ["Semera", "Ethiopia", "Afar", 11.793, 41.006, 0, 4, 2],
  ["Wolaita Sodo", "Ethiopia", "South Ethiopia", 6.86, 37.762, 86050, 4, 2],
  ["Tanjungpinang", "Indonesia", "Riau Islands", 0.917, 104.458, 192493, 4, 2], ["Pangkalpinang", "Indonesia", "Bangka Belitung Islands", -2.129, 106.114, 125933, 4, 2],
  ["Serang", "Indonesia", "Banten", -6.115, 106.154, 164767, 4, 2], ["Mamuju", "Indonesia", "West Sulawesi", -2.681, 118.886, 15000, 4, 2],
  ["Sofifi", "Indonesia", "North Maluku", 0.737, 127.559, 36197, 4, 2], ["Tanjung Selor", "Indonesia", "North Kalimantan", 2.838, 117.365, 0, 4, 2],
  ["Manokwari", "Indonesia", "West Papua", -0.863, 134.064, 53190, 4, 2], ["Sorong", "Indonesia", "Southwest Papua", -0.88, 131.261, 125535, 4, 2],
  ["Nabire", "Indonesia", "Central Papua", -3.36, 135.501, 43898, 4, 2], ["Wamena", "Indonesia", "Highland Papua", -4.096, 138.948, 0, 4, 2],
  ["Merauke", "Indonesia", "South Papua", -8.5, 140.406, 0, 4, 2],
  ["Muzaffarabad", "Pakistan", "Azad Kashmir", 34.37, 73.471, 0, 4, 2],
  ["San Fernando (La Union)", "Philippines", "Ilocos", 16.616, 120.317, 83003, 4, 2], ["San Fernando (Pampanga)", "Philippines", "Central Luzon", 15.034, 120.684, 251248, 4, 2],
  ["Tuguegarao", "Philippines", "Cagayan Valley", 17.616, 121.723, 115105, 4, 2], ["Calamba", "Philippines", "CALABARZON", 14.212, 121.165, 316612, 4, 2],
  ["Calapan", "Philippines", "MIMAROPA", 13.412, 121.18, 66008, 4, 2], ["Pagadian", "Philippines", "Zamboanga Peninsula", 7.826, 123.437, 186852, 4, 2],
  ["Koronadal", "Philippines", "SOCCSKSARGEN", 6.503, 124.847, 125502, 4, 2], ["Butuan", "Philippines", "Caraga", 8.949, 125.544, 309709, 4, 2],
  ["Dumaguete", "Philippines", "Negros Island Region", 9.306, 123.308, 113541, 4, 2],
  // US states that had no city at all: the biggest city and the capital (Charleston is both). A name another US city already has
  // gets its state in brackets, or the two would share an id; the app drops the brackets where they give the answer away (bareName).
  ["Billings", "United States", "Montana", 45.783, -108.501, 110263, 4, 0], ["Helena", "United States", "Montana", 46.593, -112.036, 30581, 4, 2],
  ["Burlington", "United States", "Vermont", 44.476, -73.212, 42452, 4, 0], ["Montpelier", "United States", "Vermont", 44.26, -72.575, 7592, 4, 2],
  ["Manchester", "United States", "New Hampshire", 42.996, -71.455, 110229, 4, 0], ["Concord", "United States", "New Hampshire", 43.208, -71.538, 42620, 4, 2],
  ["Portland (Maine)", "United States", "Maine", 43.657, -70.259, 66881, 4, 0], ["Augusta (Maine)", "United States", "Maine", 44.311, -69.779, 18471, 4, 2],
  ["Sioux Falls", "United States", "South Dakota", 43.55, -96.7, 171544, 4, 0], ["Pierre", "United States", "South Dakota", 44.368, -100.351, 14002, 4, 2],
  ["Charleston (West Virginia)", "United States", "West Virginia", 38.35, -81.633, 49736, 4, 2]
];

// Dots more than 12 km from the city itself, moved to the GeoNames position [lat, lon].
// (Left alone: Xinxiang, Xuzhou and Yining, where GeoNames points at the county of the same name.)
const MOVE = {
  "Afghanistan|Bamian": [34.822, 67.827], "China|Liuzhou": [24.324, 109.407], "China|Maoming": [21.666, 110.914], "China|Shuangyashan": [46.677, 131.133], "China|Tianshui": [34.58, 105.742], "China|Tongchuan": [34.899, 108.951],
  "China|Yongzhou": [26.424, 111.613], "China|Zhuozhou": [39.484, 116.005], "India|Bhatpara": [22.866, 88.401], "India|Bhuj": [23.254, 69.669],
  "Iran|Kashan": [34.002, 51.439], "Japan|Sendai": [38.267, 140.867], "Mexico|Irapuato": [20.671, -101.356], "Norway|Bærum": [59.891, 10.528], "Russia|Tolyatti": [53.53, 49.346], "Tunisia|Kasserine": [35.168, 8.837], "Venezuela|Mérida": [8.579, -71.169]
};

// Region names that are wrong or misspelled in borders.json. Key "Country|Old name". app.js moves saved progress to the new names (RENAMED).
const REGION_NAME = {
  "Peru|Cusco Departament": "Cusco", "Czechia|Plzeň-": "Plzeň",
  "Ecuador|Napo": "Tungurahua", "Ecuador|Tungurahua": "Napo" // the two outlines had each other's name
};
module.exports = { REGION, NOT_CAPITAL, CAPITAL, ROW, ADD, MOVE, REGION_NAME };
