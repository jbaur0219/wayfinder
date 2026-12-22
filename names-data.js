/* Wayfinder "Name clue" tips: what a place's name means, when the meaning helps you remember where it is
   (direction words, rivers, mountains, the sea) or makes the place stick.
   regions: { country: { region name as in data/geo.json: text } }
   cities:  { country: { city name as in data/geo.json: text } }
   decoders: word parts that repeat across many names, each with the places that use them (for a Name tour).
   Keep every meaning to well-attested etymologies; say "probably" where scholars disagree. */
window.WF_NAMES = {
decoders: [
  { t: "India: north, middle, province", lang: "Hindi and Sanskrit",
    parts: [["Uttar", "north"], ["Madhya", "middle"], ["Pradesh", "province"], ["-khand", "land, region"], ["-sthan", "place of"], ["Himachal", "snowy mountain slopes"], ["Arunachal", "dawn-lit mountains"], ["-alaya", "home of"]],
    places: [["India", "Uttar Pradesh"], ["India", "Uttarakhand"], ["India", "Madhya Pradesh"], ["India", "Himachal Pradesh"], ["India", "Arunachal Pradesh"], ["India", "Meghalaya"], ["India", "Rajasthan"], ["India", "Jharkhand"], ["India", "Maharashtra"], ["Pakistan", "Punjab"]] },
  { t: "China: the compass is in the name", lang: "Mandarin",
    parts: [["bei", "north"], ["nan", "south"], ["dong", "east"], ["xi", "west"], ["he", "the (Yellow) River"], ["hu", "lake"], ["shan", "mountain"], ["jiang", "river"], ["hai", "sea"], ["jing", "capital"]],
    places: [["China", "Hebei"], ["China", "Henan"], ["China", "Hubei"], ["China", "Hunan"], ["China", "Shandong"], ["China", "Shanxi"], ["China", "Guangdong"], ["China", "Guangxi"], ["China", "Jiangxi"], ["China", "Yunnan"], ["China", "Hainan"], ["China", "Beijing"], ["China", "Nanjing"]] },
  { t: "Japan and Korea", lang: "Japanese and Korean",
    parts: [["to", "east"], ["kyo", "capital"], ["hoku", "north"], ["shima", "island"], ["yama", "mountain"], ["saki", "cape"], ["oka", "hill"], ["Gyeong-", "capital"], ["-do", "province"]],
    places: [["Japan", "Tokyo"], ["Japan", "Kyōto Prefecture"], ["Japan", "Hokkaidō"], ["Japan", "Hiroshima Prefecture"], ["Japan", "Nagasaki Prefecture"], ["Japan", "Yamaguchi Prefecture"], ["Japan", "Kagoshima Prefecture"], ["South Korea", "Gyeonggi"], ["South Korea", "North Gyeongsang"], ["South Korea", "South Jeolla"], ["South Korea", "North Chungcheong"], ["South Korea", "Gangwon"]] },
  { t: "Thailand and Vietnam", lang: "Thai and Vietnamese",
    parts: [["Samut", "sea"], ["Buri", "town"], ["Nakhon", "city"], ["Chiang", "walled city (north)"], ["Thani", "city"], ["Hà", "river"], ["Bắc", "north"], ["Nam", "south"], ["Tây", "west"]],
    places: [["Thailand", "Samut Prakan"], ["Thailand", "Samut Sakhon"], ["Thailand", "Samut Songkhram"], ["Thailand", "Chiang Mai"], ["Thailand", "Chiang Rai"], ["Thailand", "Nakhon Ratchasima"], ["Thailand", "Kanchanaburi"], ["Vietnam", "Hanoi"], ["Vietnam", "Tây Ninh"], ["Vietnam", "Bắc Ninh"], ["Vietnam", "Haiphong"]] },
  { t: "Mongolia: east Gobi, south Gobi", lang: "Mongolian",
    parts: [["Dornod / Dorno-", "east"], ["Ömnö- / Övör-", "south (the front)"], ["Ar-", "north (the back)"], ["Dund-", "middle"], ["Govi", "the Gobi desert"], ["Khangai", "the Khangai mountains"], ["Ulaan", "red"], ["Baatar", "hero"]],
    places: [["Mongolia", "Dornod"], ["Mongolia", "Dornogovi"], ["Mongolia", "Ömnögovi"], ["Mongolia", "Dundgovi"], ["Mongolia", "Govi-Altai"], ["Mongolia", "Övörkhangai"], ["Mongolia", "Arkhangai"], ["Mongolia", "Ulaanbaatar"]] },
  { t: "Persian and Turkic: -stan, Khorasan", lang: "Persian and Turkish",
    parts: [["-stan / -estan", "land of"], ["Khorasan", "where the sun rises (the east)"], ["-abad", "town of"], ["shehir / şehir", "city"], ["kara", "black"], ["ak", "white"], ["-kent / -kand", "town"]],
    places: [["Iran", "Razavi Khorasan"], ["Iran", "North Khorasan"], ["Iran", "South Khorasan"], ["Iran", "Khuzestan"], ["Iran", "Kurdistan"], ["Iran", "Sistan and Baluchestan"], ["Iran", "Lorestan"], ["Pakistan", "Balochistan"], ["Pakistan", "Islamabad"], ["Turkey", "Eskişehir"], ["Turkey", "Afyonkarahisar"], ["Turkey", "Kırşehir"]] },
  { t: "Spanish and Portuguese", lang: "Spanish and Portuguese",
    parts: [["Norte / Sur / Sul", "north / south"], ["Río / Rio", "river"], ["Grande", "big"], ["Baja", "lower"], ["Nuevo", "new"], ["Mato Grosso", "thick forest"], ["Entre", "between"], ["Los Lagos", "the lakes"], ["Tierra", "land"]],
    places: [["Brazil", "Rio Grande do Sul"], ["Brazil", "Rio Grande do Norte"], ["Brazil", "Mato Grosso"], ["Brazil", "Mato Grosso do Sul"], ["Brazil", "Minas Gerais"], ["Mexico", "Baja California"], ["Mexico", "Baja California Sur"], ["Mexico", "Aguascalientes"], ["Argentina", "Entre Ríos"], ["Argentina", "Río Negro"], ["Argentina", "Tierra del Fuego"], ["Chile", "Los Lagos"], ["Chile", "Los Ríos"], ["Colombia", "Norte de Santander"]] },
  { t: "Lower means downstream", lang: "German, Dutch and Scandinavian",
    parts: [["Nieder / Lower", "downstream, toward the sea"], ["Ober / Upper", "upstream, toward the mountains"], ["Nord / Norr", "north"], ["Sør / Söder", "south"], ["Väster / Vest", "west"], ["Öster / Øst", "east"], ["-botten", "the bottom (head) of the Gulf of Bothnia"], ["Zee / Sjø", "sea"]],
    places: [["Germany", "Lower Saxony"], ["Austria", "Lower Austria"], ["Austria", "Upper Austria"], ["Netherlands", "Zeeland"], ["Sweden", "Norrbotten"], ["Sweden", "Västerbotten"], ["Sweden", "Västra Götaland"], ["Sweden", "Östergötland"], ["Sweden", "Södermanland"], ["Norway", "Nordland"], ["Norway", "Vestland"], ["Norway", "Østfold"], ["Norway", "Vestfold"], ["France", "Hauts-de-France"]] },
  { t: "Slavic: beyond, by the sea, lower", lang: "Russian, Ukrainian and Polish",
    parts: [["Za-", "beyond"], ["Po-", "along, by"], ["Primorsky", "by the sea"], ["Nizhny", "lower"], ["Novo- / Nov-", "new"], ["-grad / -gorod", "town"], ["more", "sea"]],
    places: [["Russia", "Zabaykalsky Krai"], ["Russia", "Primorsky Krai"], ["Russia", "Nizhny Novgorod"], ["Russia", "Novgorod"], ["Russia", "Novosibirsk"], ["Russia", "Kaliningrad"], ["Ukraine", "Zakarpattia"], ["Ukraine", "Zaporizhzhia"], ["Poland", "Pomeranian Voivodeship"], ["Poland", "West Pomeranian Voivodeship"], ["Poland", "Lesser Poland Voivodeship"], ["Poland", "Greater Poland Voivodeship"]] },
  { t: "Native names across the US and Canada", lang: "Indigenous languages",
    parts: [["Missi- / Michi-", "big, great"], ["-sepi / -sippi", "river"], ["Kanata", "village"], ["Ontario", "great lake"], ["Kebec", "where the river narrows"], ["Nunavut", "our land"]],
    places: [["United States", "Mississippi"], ["United States", "Michigan"], ["United States", "Connecticut"], ["United States", "Massachusetts"], ["United States", "Minnesota"], ["United States", "Ohio"], ["United States", "Wyoming"], ["Canada", "Ontario"], ["Canada", "Quebec"], ["Canada", "Saskatchewan"], ["Canada", "Manitoba"], ["Canada", "Yukon"], ["Canada", "Nunavut"]] }
],

regions: {
"India": {
  "Uttar Pradesh": "'Uttar' = north, 'Pradesh' = province: the Northern Province. It's the big state across the top of the Ganges plain, right under Nepal.",
  "Uttarakhand": "'Uttar' = north, 'khand' = land: the Northern Land. Even further north than Uttar Pradesh, up in the Himalaya against Tibet and Nepal.",
  "Madhya Pradesh": "'Madhya' = middle: the Middle Province. It sits in the very heart of India, the state everything else wraps around.",
  "Himachal Pradesh": "'Him' = snow (as in Himalaya), 'achal' = mountain slopes: the Snowy Slopes Province, up in the mountains north of Punjab.",
  "Arunachal Pradesh": "'Aruna' = dawn, 'achal' = mountains: Land of the Dawn-Lit Mountains. It's India's far north-east tip, where the sun rises first.",
  "Andhra Pradesh": "Named for the Andhra people, an ancient Telugu-speaking kingdom. Remember it as the long east coast state, south of Odisha.",
  "Rajasthan": "'Raja' = king, 'sthan' = place: Land of Kings, the Rajput kingdoms. It's the big desert state on the Pakistan border.",
  "Maharashtra": "'Maha' = great, 'rashtra' = nation: the Great Nation. Fittingly, it's huge: the west-coast giant with Mumbai.",
  "Meghalaya": "'Megha' = cloud, 'alaya' = home: Abode of the Clouds. It's one of the wettest places on Earth, just north of Bangladesh.",
  "Jharkhand": "'Jhar' = forest, 'khand' = land: Land of Forests, carved out of southern Bihar.",
  "Chhattisgarh": "'Chhattis' = thirty-six, 'garh' = forts: Thirty-Six Forts. It's the state just east of Madhya Pradesh.",
  "Punjab": "Persian 'panj' = five, 'ab' = waters: Land of Five Rivers, the Indus tributaries. Split between India and Pakistan.",
  "Tamil Nadu": "'Nadu' = land: Land of the Tamils, the south-east tip of India.",
  "Kerala": "Probably 'kera' = coconut palm: Land of Coconuts. The thin, palm-lined strip on the south-west coast.",
  "Karnataka": "Probably 'kar' + 'nadu' = high land, after the Deccan plateau it sits on. West side, between Goa and Kerala.",
  "Odisha": "From the ancient Odra people. Find it on the Bay of Bengal coast, between West Bengal and Andhra Pradesh.",
  "West Bengal": "The western half of Bengal; the eastern half became Bangladesh. That's why it wraps around Bangladesh's west side.",
  "Haryana": "Probably 'Hari' (God) + 'ayana' (home): Abode of God. It wraps around Delhi on three sides.",
  "Tripura": "Named for the goddess Tripura Sundari. It's almost surrounded by Bangladesh on three sides.",
  "Mizoram": "'Mizo' people + 'ram' = land: Land of the Mizo, at the bottom of the north-east finger.",
  "Bihar": "From 'vihara', a Buddhist monastery: the region was full of them. The Buddha reached enlightenment here, at Bodh Gaya.",
  "Gujarat": "Land of the Gurjars, a people who ruled here. Look for the Kutch and Kathiawar bulges on the west coast.",
  "Telangana": "'Land of the Telugus', the Telugu-speaking inland half split from Andhra Pradesh in 2014.",
},
"Pakistan": {
  "Punjab": "Persian 'panj' = five, 'ab' = waters: Land of Five Rivers. The rivers come down from Kashmir and meet the Indus here.",
  "Sindh": "From 'Sindhu', the old name of the Indus River (which also gives us 'India' and 'Hindu'). It's the province at the Indus mouth.",
  "Balochistan": "'Land of the Baloch' people. The huge, dry south-west, against Iran and Afghanistan.",
  "Khyber Pakhtunkhwa": "'Pakhtunkhwa' = land of the Pashtuns; the Khyber Pass to Afghanistan is in it. The north-west province.",
  "Islamabad Capital Territory": "'Islamabad' = City of Islam ('-abad' = town). A planned capital built in the 1960s, beside Rawalpindi.",
  "Gilgit-Baltistan": "Named for the Gilgit valley and the land of the Balti people. The far north, with K2."
},
"China": {
  "Hebei": ["'He' = the (Yellow) River, 'bei' = north: North of the River. It wraps around Beijing.", [[114.4, 35.0, "Yellow River"]]],
  "Henan": ["'He' = the (Yellow) River, 'nan' = south: South of the River. Hebei is north of the same river.", [[114.4, 35.0, "Yellow River"]]],
  "Hubei": ["'Hu' = lake, 'bei' = north: North of the Lake (Dongting Lake). Wuhan is its capital.", [[112.9, 29.3, "Dongting Lake"]]],
  "Hunan": ["'Hu' = lake, 'nan' = south: South of the Lake. Hubei is directly above it, across Dongting Lake.", [[112.9, 29.3, "Dongting Lake"]]],
  "Shandong": ["'Shan' = mountain, 'dong' = east: East of the Mountains (the Taihang range). It's the peninsula poking into the Yellow Sea.", [[113.9, 36.6, "Taihang Mountains"]]],
  "Shanxi": ["'Shan' = mountain, 'xi' = west: West of the Mountains, the same Taihang range. Shandong is the east side.", [[113.9, 36.6, "Taihang Mountains"]]],
  "Shaanxi": "'Shaan' = the Shaan pass, 'xi' = west: West of the Shaan pass. Don't mix it up with Shanxi, its neighbor to the east. Xi'an is here.",
  "Guangdong": "'Guang' = vast (the old Guang region), 'dong' = east: Guang East. Guangxi is Guang West, right next door.",
  "Guangxi": "'Guang' = vast, 'xi' = west: Guang West. Guangdong (with Hong Kong) is its east half.",
  "Jiangxi": "'Jiang' = the (Yangtze) river, 'xi' = west: from an old Tang circuit, 'Jiangnan West' (south of the river, west half). Inland from Fujian.",
  "Jiangsu": "From two old cities, Jiangning (Nanjing) and Suzhou. The coastal province at the Yangtze mouth, beside Shanghai.",
  "Yunnan": "'Yun' = cloud, 'nan' = south: South of the Clouds. It's China's far south-west corner, against Myanmar, Laos and Vietnam.",
  "Hainan": "'Hai' = sea, 'nan' = south: South of the Sea. The big island at China's southern tip.",
  "Sichuan": "'Si' = four, 'chuan' = river: often read as Four Rivers (strictly, four old Chuan circuits). The big basin in the south-west, with Chengdu.",
  "Heilongjiang": ["'Black Dragon River', the Chinese name of the Amur, which is its border with Russia. The far north-east.", [[130.5, 48.2, "Amur River"]]],
  "Zhejiang": "Named for the old name of the Qiantang River, 'Zhe Jiang' (crooked river), which zigzags through Hangzhou.",
  "Fujian": "From its two old cities Fuzhou and Jianzhou. The coast facing Taiwan.",
  "Qinghai": ["'Qing' = blue-green, 'hai' = sea: Blue Sea, after Qinghai Lake, China's biggest lake.", [[100.2, 36.9, "Qinghai Lake"]]],
  "Xinjiang": "'Xin' = new, 'jiang' = frontier: New Frontier. China's huge north-west.",
  "Beijing": "'Bei' = north, 'jing' = capital: Northern Capital. Nanjing was the Southern Capital.",
  "Shanghai": "'Shang' = on, 'hai' = sea: On the Sea. It's on the coast at the mouth of the Yangtze.",
  "Tianjin": "'Heavenly Ford', the river crossing where an emperor crossed. Beijing's port city.",
  "Gansu": "From two old prefectures, Ganzhou and Suzhou (today's Zhangye and Jiuquan). The long thin corridor reaching north-west."
},
"Japan": {
  "Tokyo": "'To' = east, 'kyo' = capital: Eastern Capital. It took over from Kyoto, the old capital to the west, in 1868.",
  "Kyōto Prefecture": "'Kyo' + 'to' both mean capital: Capital City. The emperor's home for a thousand years, inland from Osaka.",
  "Hokkaidō": "'Hoku' = north, 'kai' = sea, 'do' = circuit: North Sea Circuit. Japan's big northernmost island.",
  "Hiroshima Prefecture": "'Hiro' = broad, 'shima' = island: Broad Island, after the river delta islands the city is built on.",
  "Nagasaki Prefecture": "'Naga' = long, 'saki' = cape: Long Cape. Kyushu's ragged north-west corner.",
  "Yamaguchi Prefecture": "'Yama' = mountain, 'guchi' = mouth: Mountain Mouth. The far west tip of Honshu.",
  "Kagoshima Prefecture": "'Shima' = island. The southern tip of Kyushu, with the volcano island Sakurajima in its bay.",
  "Okinawa Prefecture": "Often read as 'offshore rope': the long, thin island chain trailing south-west toward Taiwan.",
  "Fukuoka Prefecture": "'Fuku' = fortune, 'oka' = hill: Fortune Hill. The top of Kyushu, closest to Korea.",
  "Ōsaka Prefecture": "'O' = big, 'saka' = slope: Big Slope. On the bay east of Kobe.",
  "Yamagata Prefecture": "'Yama' = mountain, 'gata' = side: Mountain Side. On the Sea of Japan side of the north.",
  "Fukushima Prefecture": "'Fuku' = fortune, 'shima' = island: Fortune Island. The southern end of the Tohoku region.",
  "Shimane Prefecture": "'Island root', on the Sea of Japan coast of western Honshu.",
  "Kanagawa Prefecture": "'Kana' = metal, 'gawa' = river. Just south of Tokyo, with Yokohama.",
  "Shizuoka Prefecture": "'Shizu' = quiet, 'oka' = hill: Quiet Hill. The coast under Mount Fuji.",
  "Nagano Prefecture": "'Naga' = long, 'no' = field: Long Field. The mountain heart of Honshu, the Japanese Alps.",
  "Aomori Prefecture": "'Ao' = blue-green, 'mori' = forest: Green Forest. The very top of Honshu."
},
"South Korea": {
  "Gyeonggi": "'Gyeong' = capital, 'gi' = surrounding area: Around the Capital. It rings Seoul completely.",
  "North Gyeongsang": "Gyeongsang = Gyeongju + Sangju, its two old cities. Korea joins the first syllables of two cities to name a province.",
  "South Gyeongsang": "Gyeongsang = Gyeongju + Sangju. The south-east corner, with Busan beside it.",
  "North Jeolla": "Jeolla = Jeonju + Naju, its two old cities. The south-west of the peninsula.",
  "South Jeolla": "Jeolla = Jeonju + Naju. The very south-west tip, with hundreds of islands.",
  "North Chungcheong": "Chungcheong = Chungju + Cheongju. The only landlocked province, in the middle.",
  "South Chungcheong": "Chungcheong = Chungju + Cheongju. The west coast below Gyeonggi.",
  "Gangwon": "Gangwon = Gangneung + Wonju, its two old cities. The mountainous north-east, on the Sea of Japan.",
  "Jeju": "'Je' = across, 'ju' = district: the district across the water. The big island south of the peninsula.",
  "Seoul": "An old Korean word meaning 'capital'. It sits on the Han River.",
  "Busan": "'Bu' = cauldron, 'san' = mountain: Cauldron Mountain, after a hill shaped like one. The south-east port."
},
"Vietnam": {
  "Hanoi": "'Hà' = river, 'nội' = inside: Inside the River, in a bend of the Red River.",
  "Tây Ninh": "'Tây' = west, 'Ninh' = peace: Pacified West. It lies west of Ho Chi Minh City, along the Cambodian border.",
  "Bắc Ninh": "'Bắc' = north. Just north-east of Hanoi.",
  "Quảng Ninh": "'Broad peace'. The north-east coast, with Ha Long Bay.",
  "Ho Chi Minh": "Named in 1976 for the revolutionary leader. Before that, Saigon. The big city near the Mekong delta.",
  "Da Nang": "Probably from the Cham word 'da nak', river mouth. The middle of the coast, just south of Hue.",
  "Haiphong": "'Hải' = sea, 'phòng' = defense: Sea Defense. Hanoi's port, on the coast to the east."
},
"Thailand": {
  "Samut Prakan": "'Samut' = sea, 'prakan' = wall: Sea Fortress. Every 'Samut' province is on the coast, at the top of the Gulf of Thailand.",
  "Samut Sakhon": "'Samut' = sea, 'sakhon' = ocean. Coastal, just west of Bangkok.",
  "Samut Songkhram": "'Samut' = sea, 'songkhram' = war: Sea of War. The smallest Samut, at the top of the gulf.",
  "Chiang Mai": "'Chiang' = walled city, 'mai' = new: New City (founded 1296). In the far north, like most 'Chiang' cities.",
  "Chiang Rai": "'Chiang' = walled city, Rai = King Mangrai, who founded it. Thailand's northernmost province.",
  "Nakhon Ratchasima": "'Nakhon' = city, 'ratchasima' = royal frontier: the gateway to the north-east plateau (Isan).",
  "Nakhon Si Thammarat": "'Nakhon' = city, 'Si Thammarat' = holy king of dharma. On the east side of the southern peninsula.",
  "Kanchanaburi": "'Kanchana' = gold, 'buri' = town: Gold Town. West of Bangkok, on Myanmar (the River Kwai).",
  "Ubon Ratchathani": "'Ubon' = lotus, 'Ratchathani' = royal city. The far east corner, where Laos meets Cambodia.",
  "Bangkok": "Its Thai name, Krung Thep, means City of Angels. 'Bangkok' was a village of wild plums (makok).",
  "Phuket": "From Malay 'bukit' = hill. The big island off the west coast."
},
"Mongolia": {
  "Dornod": "'Dornod' = east. It's the eastern end of Mongolia, poking toward China.",
  "Dornogovi": "'Dorno' = east, 'govi' = Gobi: East Gobi, on the China border.",
  "Ömnögovi": "'Ömnö' = south, 'govi' = Gobi: South Gobi, the biggest province, on the southern edge.",
  "Dundgovi": "'Dund' = middle, 'govi' = Gobi: Middle Gobi, right in the center-south.",
  "Govi-Altai": "Where the Gobi meets the Altai mountains, in the south-west.",
  "Övörkhangai": "'Övör' = south side, Khangai = the mountains: South of the Khangai.",
  "Arkhangai": "'Ar' = north side: North of the Khangai mountains. Övörkhangai is the south side.",
  "Ulaanbaatar": "'Ulaan' = red, 'baatar' = hero: Red Hero, the 1924 name of the capital.",
  "Khövsgöl": "Named for Lake Khövsgöl, the big lake at the top of the country, against Russia."
},
"Indonesia": {
  "East Nusa Tenggara": "'Nusa' = islands, 'tenggara' = southeast: the South-East Islands, the chain east of Bali ending at Timor.",
  "West Nusa Tenggara": "'Nusa Tenggara' = south-east islands. This is the west end: Lombok and Sumbawa, right after Bali.",
  "Jakarta": "From Jayakarta, 'victorious city'. On Java's north-west coast.",
  "East Kalimantan": "Kalimantan is the Indonesian name for Borneo, probably from 'kali' = river, for the island's great rivers.",
  "West Kalimantan": "Kalimantan is the Indonesian name for Borneo, probably from 'kali' = river, for the island's great rivers.",
  "Central Kalimantan": "Kalimantan is the Indonesian name for Borneo, probably from 'kali' = river, for the island's great rivers.",
  "South Kalimantan": "Kalimantan is the Indonesian name for Borneo, probably from 'kali' = river, for the island's great rivers.",
  "North Sumatra": "Sumatra probably comes from Samudra ('ocean'), an old port kingdom on its north tip.",
  "West Sumatra": "Sumatra probably comes from Samudra ('ocean'), an old port kingdom on its north tip.",
  "South Sumatra": "Sumatra probably comes from Samudra ('ocean'), an old port kingdom on its north tip."
},
"Malaysia": {
  "Negeri Sembilan": "'Sembilan' = nine: Nine States, a union of nine small chiefdoms. Just south of Kuala Lumpur.",
  "Kuala Lumpur": "'Kuala' = river mouth or confluence, 'lumpur' = mud: Muddy Confluence, where two rivers meet.",
  "Penang": "From 'Pulau Pinang', Island of the Betel Nut Palm. The island off the north-west coast.",
  "Melaka": "Named for the melaka tree. It gave its name to the Strait of Malacca it sits on.",
  "Putrajaya": "'Putra' = prince, 'jaya' = success. The new government city south of Kuala Lumpur.",
  "Johor": "Probably from Arabic 'jauhar' = jewel. The southern tip, facing Singapore."
},
"Philippines": {
  "Ilocos": "From 'i-looc', people of the bays. The north-west coast of Luzon.",
  "Cagayan Valley": "The valley of the Cagayan, the longest river in the Philippines, in north-east Luzon.",
  "Central Luzon": "Luzon probably comes from 'lusong', the wooden mortar used to pound rice.",
  "Western Visayas": "Visayas is the middle band of islands between Luzon and Mindanao."
},
"Myanmar": {
  "Ayeyarwady": "Named for the Ayeyarwady (Irrawaddy) River, whose delta it covers.",
  "Tanintharyi": "The long thin tail running down the peninsula toward Thailand's south.",
  "Yangon": "'Yan' = enemies, 'koun' = run out of: End of Strife.",
  "Shan State": "Land of the Shan people, a Tai people related to the Thai. The big plateau on the east.",
  "Kachin State": "Land of the Kachin people; the far north, against China and India."
},
"Iran": {
  "Razavi Khorasan": "'Khorasan' = where the sun rises: the East. Razavi is for the shrine of Imam Reza in Mashhad.",
  "North Khorasan": "'Khorasan' = where the sun comes from, the East. The northern third of that eastern land.",
  "South Khorasan": "'Khorasan' = the land of the rising sun. The southern part of Iran's east, on Afghanistan.",
  "Khuzestan": "'Land of the Khuzi', the old name of the people of Susa. The oil-rich south-west lowland on Iraq.",
  "Kurdistan": "'Land of the Kurds', on the Iraq border in the west.",
  "Lorestan": "'Land of the Lurs', in the Zagros mountains of the west.",
  "Sistan and Baluchestan": "Sistan = land of the Saka (Scythians); Baluchestan = land of the Baloch. The south-east corner.",
  "Golestan": "'Land of flowers'. Just east of the Caspian's south-east corner.",
  "Mazandaran": "The green strip along the Caspian's south shore, below the Alborz mountains.",
  "Hormozgan": "Named for Hormuz, the strait it guards on the Persian Gulf.",
  "Markazi": "'Markazi' = central: the Central Province, south-west of Tehran.",
  "Fars": "The heartland that gave us 'Persia' and 'Farsi'. Shiraz is here.",
  "West Azerbaijan": "Azerbaijan is the name of the historic region on both sides of today's border; this is its western part, around Lake Urmia.",
  "East Azerbaijan": "The eastern half of Iranian Azerbaijan, with Tabriz."
},
"Kazakhstan": {
  "Almaty Region": "'Almaty' = place of apples; wild apples first grew in these mountains.",
  "Mangystau": "Probably 'thousand winter camps'. The peninsula on the Caspian Sea.",
  "Kyzylorda": "'Kyzyl' = red, 'orda' = camp or capital: Red Capital. On the Syr Darya river.",
  "Aktobe": "'Ak' = white, 'tobe' = hill: White Hill. In the north-west.",
  "Karaganda": "Named for the 'karagan' shrub (pea tree) that grows on the steppe there. The big middle province.",
  "Astana": "Simply 'capital' in Kazakh. It was called Nur-Sultan from 2019 to 2022.",
  "Jetisu": "'Jeti' = seven, 'su' = water: Seven Rivers, the streams that run down to Lake Balkhash. The south-east, on China.",
  "Ulytau": "'Uly' = great, 'tau' = mountain: Great Mountain, after a range on the steppe. The very middle of the country.",
  "Abai": "For Abai Kunanbaiuly, Kazakhstan's national poet, who was born there. The east, around Semey, just before East Kazakhstan."
},
"Turkey": {
  "Eskişehir": "'Eski' = old, 'şehir' = city: Old City. Halfway between Istanbul and Ankara.",
  "Afyonkarahisar": "'Afyon' = opium, 'kara' = black, 'hisar' = castle: Opium Black Castle. Poppies are grown there.",
  "Kırşehir": "'Kır' = countryside, 'şehir' = city. In the middle of Anatolia.",
  "Istanbul": "From Greek 'eis tin polin', '(going) into the city'. It's the one on both sides of the Bosporus.",
  "Trabzon": "From the Greek Trapezous, 'table', after the flat-topped hill above the port. The Black Sea coast in the north-east.",
  "Antalya": "Named for King Attalos II, who founded it. The Mediterranean coast in the middle of the south.",
  "Kocaeli": "'Land of Koca', for Akçakoca, the Ottoman commander who took it. Wrapped around the Gulf of Izmit, east of Istanbul.",
  "Karabük": "'Kara' = black. A small province in the north, inland from the Black Sea.",
  "Ankara": "Probably from Greek 'ankyra', anchor. The capital in the middle of Anatolia."
},
"Russia": {
  "Zabaykalsky Krai": ["'Za' = beyond, 'Baykal' = Lake Baikal: the Land Beyond Baikal. It's on the far (east) side of the lake.", [[107.8, 53.2, "Lake Baikal"]]],
  "Primorsky Krai": "'Primorsky' = by the sea: the Maritime Territory, Russia's Pacific corner with Vladivostok.",
  "Nizhny Novgorod": ["'Nizhny' = lower, 'Novgorod' = new town: Lower New Town, downstream on the Volga from the older Novgorod.", [[44.0, 56.33, "Volga"]]],
  "Novgorod": "'Novy' = new, 'gorod' = town: New Town. Ironically one of Russia's oldest cities.",
  "Novosibirsk": "'Novo' = new, 'Sibirsk' = Siberia: New Siberia. The biggest city in Siberia, on the Ob river.",
  "Kaliningrad": "'Kalinin's city', named for a Soviet leader in 1946; before that it was German Königsberg. The exclave on the Baltic.",
  "Murmansk": "Probably from 'Murman', the old Russian word for Normans or Norwegians, whose coast it faces.",
  "Arkhangelsk": "'Archangel', after the Archangel Michael monastery. On the White Sea.",
  "Krasnoyarsk Krai": "'Krasny' = red or beautiful, 'yar' = steep bank: Red Bank. The huge territory down the middle of Siberia.",
  "Khabarovsk Krai": "Named for the explorer Yerofey Khabarov. Along the Pacific coast above Primorsky.",
  "Sakha Republic": "'Sakha' is what the Yakut people call themselves. The biggest region of all, in north-east Siberia.",
  "Chukotka Autonomous Okrug": "Land of the Chukchi people. The tip that almost touches Alaska.",
  "Kamchatka Krai": "The volcanic peninsula dangling south into the Pacific.",
  "Yamalo-Nenets Autonomous Okrug": "'Yamal' = end of the land (in Nenets). The peninsula poking into the Arctic.",
  "Jewish": "The Jewish Autonomous Oblast, set up by Stalin in 1934 on the Amur, near Khabarovsk.",
  "Saint Petersburg": "Named for Peter the Great's patron saint. At the head of the Gulf of Finland.",
  "Komi Republic": "Land of the Komi people, west of the northern Urals.",
  "Stavropol Krai": "Greek 'stauros' = cross, 'polis' = city: City of the Cross. North of the Caucasus.",
  "Krasnodar Krai": "'Krasny' = red, 'dar' = gift: Red Gift. The Black Sea corner by Crimea.",
  "Leningrad": "Still called Leningrad, Lenin's city, although the city itself went back to St Petersburg. It surrounds it.",
  "Moscow (city)": "Named for the Moskva River it sits on."
},
"Ukraine": {
  "Zakarpattia": ["'Za' = beyond, 'Karpaty' = Carpathians: Beyond the Carpathians. The far west tip, on the other side of the mountains.", [[23.6, 48.7, "Carpathians"]]],
  "Zaporizhzhia": ["'Za' = beyond, 'porohy' = rapids: Beyond the Rapids of the Dnipro.", [[35.1, 47.85, "Dnipro"]]],
  "Kyiv Oblast": "Named for Kyi, legendary founder of Kyiv.",
  "Dnipropetrovsk": "'Dnipro' (the river) + Petrovsky, a Soviet leader. The Dnipro bends through it.",
  "Mykolaiv": "Named for St Nicholas. On the Southern Bug estuary near the Black Sea.",
  "Volyn": "The historic Volhynia region in the north-west corner, on Poland and Belarus.",
  "Odessa": "Named after Odessos, an ancient Greek colony. Ukraine's big Black Sea port in the south-west."
},
"Poland": {
  "Pomeranian Voivodeship": "'Po' = by, 'more' = sea: Land by the Sea. It's on the Baltic coast, around Gdańsk.",
  "West Pomeranian Voivodeship": "'Pomorze' = by the sea. The western half of the Baltic coast, around Szczecin.",
  "Lesser Poland Voivodeship": "Lesser (Małopolska) is the south, around Kraków. Greater Poland is the old heartland in the west.",
  "Greater Poland Voivodeship": "Wielkopolska, 'Greater Poland': the original Polish heartland around Poznań, in the west.",
  "Lower Silesian Voivodeship": "Lower = downstream on the Oder. It's the south-west, around Wrocław.",
  "Masovian Voivodeship": "Masovia, the land of the Mazovians, around Warsaw in the middle.",
  "Podkarpackie Voivodeship": "'Pod' = under, 'Karpaty' = Carpathians: Below the Carpathians. The south-east corner.",
  "Podlaskie Voivodeship": "'Pod' = near, 'Lachy' = Poles: the land next to Poland (it was once Lithuania's border). The north-east.",
  "Świętokrzyskie Voivodeship": "'Holy Cross', after the Holy Cross Mountains in it. South of Masovia.",
  "Warmian-Masurian Voivodeship": "Masuria is the land of a thousand lakes, in the north-east on Russia's Kaliningrad."
},
"Czechia": {
  "Ústí nad Labem": ["'Ústí' = river mouth, 'nad Labem' = on the Elbe. The Elbe flows out of Czechia here, into Germany.", [[14.05, 50.67, "Elbe"]]],
  "Moravian-Silesian": "Moravia is named for the Morava river; Silesia is the north-east corner on Poland.",
  "Vysočina": "'Highlands': the hills between Bohemia and Moravia.",
  "Karlovy Vary": "'Charles's Baths', after Emperor Charles IV. The spa town in the far west."
},
"Germany": {
  "Lower Saxony": "'Lower' = downstream, toward the North Sea. That's why Lower Saxony is NORTH of Saxony-Anhalt, on the coast.",
  "Bavaria": "Land of the Bavarii, a tribe whose name probably means 'people from Bohemia'. The big south-east state.",
  "Mecklenburg-Western Pomerania": "Pomerania = 'by the sea' (Slavic po + more). The Baltic coast in the north-east.",
  "Schleswig-Holstein": "Holstein = 'forest dwellers'; Schleswig is the town on the Schlei inlet. The neck of land up to Denmark.",
  "Rhineland-Palatinate": "Rhineland = the land of the Rhine. Palatinate (Pfalz) is from the 'palace' of the counts. In the west on France.",
  "North Rhine-Westphalia": "Westphalia = 'western plains'. The Rhine runs through its west side, past Cologne and Düsseldorf.",
  "Saarland": "Named for the Saar river, which flows through this little state on France.",
  "Hesse": "Land of the Chatti tribe, an old Germanic people. In the middle, with Frankfurt.",
  "Thuringia": "Land of the Thuringii tribe. The green middle of Germany.",
  "Brandenburg": "Probably from a Slavic 'Brenna' or 'burnt place' + 'burg' (castle). It wraps around Berlin.",
  "Free Hanseatic Bremen": "Hanseatic = a member of the Hanseatic League of medieval trading towns.",
  "Hamburg": "'Hamm' = marshy riverside, 'burg' = castle. On the Elbe, upstream of the North Sea."
},
"Austria": {
  "Lower Austria": ["'Lower' = downstream on the Danube. The Danube flows east, so Lower Austria is EAST of Upper Austria, around Vienna.", [[15.6, 48.35, "Danube (flows east)"]]],
  "Upper Austria": ["'Upper' = upstream on the Danube, so it's west of Lower Austria, against Germany. Linz is its capital.", [[14.3, 48.3, "Danube (flows east)"]]],
  "Burgenland": "'Land of castles', the thin strip on Hungary in the east.",
  "Vorarlberg": "'Vor' = before, 'Arlberg' = the Arlberg pass: the land in front of the Arlberg. The far west tip.",
  "Carinthia": "From the Carantanians, an old Slavic people. The south, on Italy and Slovenia.",
  "Salzburg": "'Salz' = salt, 'burg' = castle: Salt Castle. Salt mines made it rich.",
  "Styria": "Named for the town of Steyr. The green south-east."
},
"Switzerland": {
  "Ticino": "Named for the Ticino river. The Italian-speaking canton on Italy's side of the Alps.",
  "Grisons": "French for 'the grey ones', the Grey League. The big eastern canton.",
  "Valais": "From Latin 'vallis' = valley: it's the long valley of the upper Rhône in the south-west.",
  "Schwyz": "Gave Switzerland its name. One of the three founding cantons on Lake Lucerne.",
  "Basel-Stadt": "'Stadt' = city. The city canton on the Rhine where Switzerland meets France and Germany.",
  "Basel-Landschaft": "'Landschaft' = countryside: the countryside around the city of Basel.",
  "Appenzell Innerrhoden": "'Abbot's cell' (abbatis cella). Innerrhoden is the inner part, wrapped by Ausserrhoden.",
  "Appenzell Ausserrhoden": "'Abbot's cell'. Ausserrhoden is the outer ring around Innerrhoden.",
  "Nidwalden": "'Nid' = below, 'walden' = the forest: Below the Forest. Obwalden is Above the Forest.",
  "Obwalden": "'Ob' = above, 'walden' = the forest: Above the Forest. Nidwalden is Below.",
  "Jura": "From a Celtic word for forest. The Jura mountains on the French border, in the north-west."
},
"Netherlands": {
  "Zeeland": "'Sea land': islands and peninsulas at the delta in the south-west. New Zealand is named after it.",
  "Friesland": "Land of the Frisians. The north, across the IJsselmeer dam.",
  "Flevoland": "Named for Flevo, the Roman name of a lake here. Pumped dry from the sea in the 1950s-60s.",
  "North Holland": "'Holt land' = wooded land. North Holland is the peninsula north of Amsterdam.",
  "South Holland": "The southern half of Holland, with Rotterdam and The Hague.",
  "Gelderland": "Named for the town of Geldern (now in Germany). The big eastern province.",
},
"Belgium": {
  "West Flanders": "Flanders probably means 'flooded land'. West Flanders is Belgium's whole coast.",
  "East Flanders": "The eastern half of old Flanders, with Ghent.",
  "Luxembourg": "'Little castle' (lucilinburhuc). Belgium's biggest province, next to the country of the same name."
},
"France": {
  "Hauts-de-France": "'Upper France' = the far north (the top of the map), against Belgium.",
  "Nouvelle-Aquitaine": "From Latin 'aqua' = water, probably: the land of waters, the whole south-west Atlantic coast.",
  "Occitanie": "Land of the 'langue d'oc', where people said 'oc' for yes. The south, along the Mediterranean.",
  "Provence-Alpes-Côte-d'Azur": "Provence = the Roman 'Provincia', Rome's first province beyond the Alps. Côte d'Azur = blue coast.",
  "Normandy": "Land of the Normans, the 'north men' (Vikings) who settled here. The Channel coast.",
  "Brittany": "Named for Britons who sailed over from Britain in the 400s-500s. The peninsula on the west tip.",
  "Grand Est": "'Big East': the whole eastern border with Germany, Belgium, Luxembourg and Switzerland.",
  "Centre-Val de Loire": "Centre = the middle of France, along the Loire valley.",
  "Île-de-France": "'Island of France': Paris and the land around it, ringed by rivers.",
  "Pays de la Loire": "'Lands of the Loire': where the Loire reaches the Atlantic, at Nantes.",
  "Corsica": "The island south-east of the mainland, birthplace of Napoleon."
},
"Spain": {
  "Andalusia": "From Arabic 'al-Andalus', the Muslim name for Iberia. The south, with Seville and Granada.",
  "Extremadura": "Probably 'extreme of the Douro': the land beyond the Douro river. The west, on Portugal.",
  "Castile and León": "Castile = land of castles. The big plateau north of Madrid.",
  "Castilla–La Mancha": "La Mancha from Arabic 'manya', dry land. South of Madrid: Don Quixote country.",
  "Cantabria": "From a Celtic 'kant' = rock or mountain. On the north coast.",
  "Galicia": "Land of the Gallaeci, a Celtic people. The north-west corner.",
  "Aragon": "Named for the Aragón river. In the north-east, under the Pyrenees.",
  "Canary Islands": "From Latin 'Insulae Canariae', islands of the dogs. The birds are named after the islands.",
  "Balearic Islands": "Probably from a Phoenician word for slingers. The islands off the east coast.",
  "Valencian Community": "From Latin 'Valentia', strength. The east coast.",
},
"Portugal": {
  "Porto": "'Port'. It gave Portugal (Portus Cale) its name.",
  "Faro": "'Lighthouse'. The southern Algarve coast.",
  "Castelo Branco": "'White Castle'. Inland, on Spain.",
  "Vila Real": "'Royal Town'. In the north.",
  "Azores": "Probably from 'açor', the goshawk. The islands in the mid-Atlantic."
},
"Italy": {
  "Piedmont": "'Pie di monte' = foot of the mountains. It's in the north-west, right at the foot of the Alps.",
  "Lombardy": "Land of the Lombards ('long beards'). The north, with Milan.",
  "Marche": "'The Marches', the borderlands. On the Adriatic coast in the middle.",
  "Campania": "From Latin 'campus', open countryside. The coast around Naples.",
  "Emilia-Romagna": "Emilia from the Roman road Via Aemilia that crosses it; Romagna = land of the Romans.",
  "Aosta Valley": "From Augusta, the Roman emperor Augustus. The tiny valley in the north-west corner.",
  "Tuscany": "Land of the Etruscans (Tusci). With Florence.",
  "Lazio": "From Latium, the land of the Latins, where Latin came from. Rome is here.",
  "Veneto": "Land of the Veneti people, around Venice.",
  "Friuli-Venezia Giulia": "Friuli from 'Forum Julii', Julius Caesar's market town. The north-east corner.",
  "Trentino-South Tyrol": "Trento + the South of Tyrol, an Austrian region until 1919. The Alps in the north."
},
"Norway": {
  "Nordland": "'North land'. The long coastal stretch north of Trøndelag.",
  "Finnmark": "'Land of the Finns' (meaning the Sámi). The very top of Norway.",
  "Trøndelag": "The land under the law ('lag') of the Trønder people. Norway's narrow middle, around Trondheim.",
  "Innlandet": "'The inland'. The big county in the east with no coast at all, along the Swedish border.",
  "Vestland": "'West land'. The fjord coast around Bergen, home to the Sognefjord, Norway's longest fjord.",
  "Østfold": "'Øst' = east. Across the Oslofjord on the east side.",
  "Vestfold": "'Vest' = west. Across the Oslofjord on the west side."
},
"Sweden": {
  "Södermanland": "'Söder' = south: the land of the people south of Lake Mälaren. Just south-west of Stockholm.",
  "Norrbotten": "'Norr' = north, 'botten' = the bottom (head) of the Gulf of Bothnia: the far north.",
  "Västerbotten": "'Väster' = west: the west side of the Gulf of Bothnia, just below Norrbotten.",
  "Västra Götaland": "'Västra' = western, Götaland = land of the Geats: the west coast with Gothenburg.",
  "Östergötland": "'Öster' = eastern Götaland, on the Baltic side.",
  "Västernorrland": "'West of Norrland', on the Gulf of Bothnia coast.",
  "Skåne": "The southern tip, facing Denmark. The name 'Scandinavia' comes from it.",
  "Dalarna": "'The valleys'. In the middle, on Norway."
},
"United States": {
  "Vermont": "French 'vert mont' = Green Mountain. The Green Mountains run right up its spine.",
  "Montana": "Spanish 'montaña' = mountain. Funny, since most of it is flat plains; the Rockies are only in the west.",
  "Colorado": "Spanish 'red colored', after the red Colorado River. That river actually starts here.",
  "Nevada": "Spanish 'snow-covered', after the Sierra Nevada (most of which is in California).",
  "Florida": "Spanish 'flowery', named at Easter (Pascua Florida) 1513.",
  "Mississippi": "Ojibwe 'misi-ziibi' = great river. The state is named after the river that forms its west edge.",
  "Michigan": "Ojibwe 'mishigami' = great water, after Lake Michigan.",
  "Minnesota": "Dakota 'mni sota' = cloudy (sky-tinted) water, after the Minnesota River.",
  "Connecticut": "Mohegan 'long tidal river', after the Connecticut River that splits the state.",
  "Massachusetts": "'At the great hill', after the Blue Hills south of Boston.",
  "Ohio": "Seneca 'great river'. The Ohio River is its whole south edge.",
  "Wyoming": "From a Lenape word meaning 'at the big river flat'. Borrowed from a valley in Pennsylvania.",
  "Idaho": "An invented name, promoted as meaning 'gem of the mountains'. Its true origin is unknown.",
  "Oregon": "Origin uncertain, possibly a mapmaker's misreading of 'Ouisconsink'. Its river gave the state the name.",
  "Pennsylvania": "'Penn's woods' (Latin silva = forest), for William Penn's father.",
  "Virginia": "For Elizabeth I, the 'Virgin Queen'. West Virginia split off in the Civil War.",
  "West Virginia": "The western mountains that broke away from Virginia in 1863.",
  "Kentucky": "Probably Iroquoian 'on the meadow' or 'land of tomorrow'.",
  "Tennessee": "From the Cherokee town of Tanasi on the Tennessee River.",
  "Alabama": "From the Alabama people; the name may mean 'thicket clearers'.",
  "Arizona": "Probably O'odham 'ali sonak', small spring.",
  "Texas": "Caddo 'taysha' = friends.",
  "Kansas": "Named for the Kansa people, 'people of the south wind'.",
  "Arkansas": "A French spelling of the Illinois name for the Quapaw people. Not pronounced like Kansas.",
  "Iowa": "Named for the Ioway people.",
  "Illinois": "From the Illinois confederation, 'those who speak normally'.",
  "Indiana": "'Land of the Indians'.",
  "Wisconsin": "A French spelling of a Miami word, probably 'river running through a red place'.",
  "Missouri": "Named for the Missouri people, 'people with wooden canoes'.",
  "Nebraska": "Oto 'flat water', after the Platte River.",
  "North Dakota": "Dakota = 'friends' or 'allies' in Sioux.",
  "South Dakota": "Dakota = 'friends' or 'allies'. Under North Dakota.",
  "Oklahoma": "Choctaw 'okla' = people, 'humma' = red: Red People.",
  "Utah": "Named for the Ute people.",
  "New Mexico": "Named after Mexico, which comes from the Mexica (Aztec) people.",
  "California": "From a 1510 Spanish novel's imaginary island of gold.",
  "Washington": "For George Washington. The only state named after a president.",
  "Maryland": "For Queen Henrietta Maria, wife of Charles I.",
  "Georgia": "For King George II.",
  "North Carolina": "Carolina from 'Carolus', Latin for Charles (Charles I and II).",
  "South Carolina": "'Carolus' = Charles. The southern half of the Carolinas.",
  "Louisiana": "For Louis XIV of France.",
  "Delaware": "For Lord De La Warr, the first governor of Virginia, via the Delaware River and Bay.",
  "New Jersey": "For the island of Jersey in the English Channel.",
  "New Hampshire": "For the county of Hampshire in England.",
  "New York": "For the Duke of York (later James II).",
  "Rhode Island": "Probably Dutch 'roodt eylandt', red island, for its red clay.",
  "Maine": "Probably 'the mainland', to tell it apart from its islands.",
  "Alaska": "Aleut 'alaxsxaq' = the mainland, the land the sea breaks against.",
  "Hawaii": "Probably from Hawaiki, the Polynesian homeland.",
  "District of Columbia": "Columbia was a poetic name for America, after Columbus."
},
"Canada": {
  "Ontario": "Iroquoian 'great lake', after Lake Ontario, on its southern edge.",
  "Quebec": "Algonquin 'kebec' = where the river narrows. The St Lawrence narrows at Quebec City.",
  "Saskatchewan": "Cree 'kisiskāciwani-sīpiy' = swift-flowing river, the Saskatchewan River.",
  "Manitoba": "Probably Cree or Ojibwe 'strait of the spirit', after narrows in Lake Manitoba.",
  "Yukon": "Gwich'in 'great river', the Yukon River.",
  "Nunavut": "Inuktitut 'our land'.",
  "Nova Scotia": "Latin for New Scotland.",
  "New Brunswick": "For the Duchy of Brunswick-Lüneburg, home of King George III's family.",
  "Prince Edward Island": "For Prince Edward, Queen Victoria's father.",
  "British Columbia": "Columbia from the Columbia River. 'British' was added to tell it from the American Columbia.",
  "Alberta": "For Princess Louise Caroline Alberta, Queen Victoria's daughter.",
  "Newfoundland and Labrador": "Newfoundland = the 'new found land'. Labrador probably from João Fernandes Lavrador, a Portuguese explorer.",
  "Northwest Territories": "Exactly what it says: the territories in the north-west of the old Canada."
},
"Mexico": {
  "Baja California": "'Baja' = lower: Lower California, the long peninsula below the US state of California.",
  "Baja California Sur": "'Sur' = south: the south half of the Baja peninsula.",
  "Aguascalientes": "'Hot waters', after its hot springs. A tiny state in the middle.",
  "Nuevo León": "'New León', after the kingdom of León in Spain. On the Texas border, with Monterrey.",
  "Veracruz": "'True Cross', founded on Good Friday 1519. The long Gulf coast state.",
  "Quintana Roo": "For Andrés Quintana Roo, a poet of Mexican independence. The east coast of the Yucatán.",
  "Yucatán": "A popular story says it's Mayan for 'I don't understand you', the reply the first Spaniards got. Scholars doubt it, but it sticks.",
  "Oaxaca": "From Nahuatl 'huaxyacac', the place of the guaje trees.",
  "Guerrero": "'Warrior', for Vicente Guerrero, independence hero and president.",
  "Chihuahua": "Probably Nahuatl 'dry, sandy place'. Mexico's biggest state, below Texas and New Mexico.",
  "Zacatecas": "Nahuatl 'people of the grass place'.",
  "Michoacán": "Nahuatl 'place of the fishermen', for Lake Pátzcuaro.",
  "Jalisco": "Nahuatl 'sandy place'. Guadalajara is here.",
  "Tabasco": "The hot sauce is named after the state.",
  "Morelos": "For José María Morelos, independence hero. Just south of Mexico City.",
  "Coahuila": "Origin unclear, possibly 'flying snake'. On the Texas border.",
  "Sinaloa": "Probably 'round pitaya cactus'. On the Gulf of California."
},
"Brazil": {
  "Rio Grande do Sul": "'Big River of the South'. It's Brazil's southernmost state.",
  "Rio Grande do Norte": "'Big River of the North'. It's the north-east corner where Brazil bulges into the Atlantic.",
  "Mato Grosso": "'Thick forest'. The huge middle-west state.",
  "Mato Grosso do Sul": "'Thick forest of the south': the southern piece split from Mato Grosso in 1977.",
  "Minas Gerais": "'General Mines', for its gold and gem mines. Inland from Rio and São Paulo.",
  "Espírito Santo": "'Holy Spirit'. The little coastal state above Rio.",
  "Amazonas": "For the Amazon river, which crosses it. The biggest state.",
  "Pará": "Tupi 'sea' or 'big river', for the Pará river at the Amazon mouth.",
  "Paraná": "Tupi 'like the sea', after the Paraná River.",
  "Paraíba": "Tupi 'bad river', or 'river of hard navigation'.",
  "Santa Catarina": "'Saint Catherine'. Between Paraná and Rio Grande do Sul.",
  "Rio de Janeiro": "'January River': Portuguese sailors reached the bay in January 1502 and took it for a river mouth.",
  "Tocantins": "For the Tocantins River, which runs straight down the state.",
  "Roraima": "Probably Pemon 'blue-green mountain', for Mount Roraima on the Venezuelan border.",
  "Bahia": "'Bay', for the Bay of All Saints at Salvador.",
  "Piauí": "Tupi 'river of the piau fish'.",
  "Acre": "For the Aquiry river. The far west tip, on Peru and Bolivia."
},
"Argentina": {
  "Entre Ríos": ["'Between rivers': it's squeezed between the Paraná and Uruguay rivers.", [[-60.6, -31.8, "Paraná River"], [-58.1, -31.5, "Uruguay River"]]],
  "Río Negro": "'Black River', for the river that crosses it. The start of Patagonia.",
  "Tierra del Fuego": "'Land of Fire', for the campfires Magellan's crew saw along the shore in 1520. The southern tip.",
  "Misiones": "'Missions', after the Jesuit missions. The finger poking north-east between Paraguay and Brazil.",
  "La Pampa": "'The Pampas', the flat grass plains. Right in the middle.",
  "Buenos Aires Province": "'Good airs' or 'fair winds', for the sailors' Madonna of Good Air.",
  "Santiago del Estero": "'Santiago of the estuary (marsh)'. North-central.",
  "Santa Cruz": "'Holy Cross'. The big southern Patagonian province.",
  "Formosa": "Old Spanish for 'beautiful'. On the Paraguay border in the north."
},
"Chile": {
  "Los Lagos": "'The Lakes', for its many lakes in the south.",
  "Los Ríos": "'The Rivers'. Just north of Los Lagos.",
  "Antofagasta": "The northern desert province, around the big copper port.",
  "Atacama": "For the Atacama Desert, the driest place on Earth.",
  "Valparaíso": "'Paradise Valley'. Santiago's port.",
  "Araucanía": "Land of the Araucanians (the Mapuche). The start of the south.",
  "Magellan and the Chilean Antarctic": "For Ferdinand Magellan, whose strait crosses it. The very south.",
  "Biobío": "For the Biobío River, which crosses it."
},
"Peru": {
  "Madre de Dios": "'Mother of God', for the river. The jungle south-east on Bolivia and Brazil.",
  "Loreto": "For the shrine of Loreto in Italy. The huge Amazon north.",
  "La Libertad": "'Freedom'. On the north coast, with Trujillo.",
},
"Bolivia": {
  "La Paz": "'Peace', for the end of a Spanish civil war in 1548.",
  "Santa Cruz": "'Holy Cross'. The big lowland east.",
  "Beni": "For the Beni river, in the Amazon north."
},
"Colombia": {
  "Norte de Santander": "'North Santander': the part of Santander up north, on Venezuela.",
  "Valle del Cauca": "'Valley of the Cauca' river, with Cali.",
  "Magdalena": "For the Magdalena River, Colombia's main river.",
  "Cundinamarca": "Probably Quechua 'land of the condor'. Around Bogotá."
},
"Venezuela": {
  "Delta Amacuro": "The delta of the Orinoco river, in the east.",
  "Nueva Esparta": "'New Sparta', for the islanders' bravery in the war of independence. Margarita island.",
},
"Ecuador": {
  "Esmeraldas": "'Emeralds'. The north-west coast.",
  "El Oro": "'Gold'. The south coast, on Peru.",
  "Galápagos": "Old Spanish for tortoises. The islands 1,000 km out.",
  "Los Ríos": "'The Rivers'. In the coastal lowland."
},
"South Africa": {
  "Mpumalanga": "Zulu/Swazi 'where the sun rises': it's in the north-east, the sunrise side.",
  "Gauteng": "Sotho 'place of gold', for the Johannesburg gold fields.",
  "KwaZulu-Natal": "'Kwa' = place of: the land of the Zulu. Natal = Christmas, when Vasco da Gama sailed by in 1497.",
  "Limpopo": "For the Limpopo River on the north border.",
  "Free State": "From the Orange Free State, a Boer republic.",
  "Western Cape": "The western part of the Cape (of Good Hope) region, with Cape Town.",
  "Eastern Cape": "The eastern part of the old Cape Colony, on the south-east coast.",
  "Northern Cape": "The dry north-west part of the old Cape Colony, the biggest province."
},
"Nigeria": {
  "Rivers State": "For the many rivers of the Niger Delta. Port Harcourt.",
  "Delta State": "Part of the Niger Delta.",
  "Plateau State": "On the Jos Plateau in the middle.",
  "Cross River State": "For the Cross River, on Cameroon.",
  "Niger State": "For the Niger River, which crosses it.",
  "Benue State": "For the Benue River, which crosses it.",
  "Lagos": "Portuguese 'lakes', for its lagoons.",
  "Abia State": "From the initials of its four main groups: Aba, Bende, Isuikwuato and Afikpo.",
  "Akwa Ibom State": "For the Qua Iboe River."
},
"Ethiopia": {
  "Addis Ababa": "Amharic 'new flower'.",
  "Sidama": "Land of the Sidama people, who voted for their own region in 2019. Small, in the south, around Hawassa.",
  "South West Ethiopia": "Exactly what it says: the forested south-west corner, toward South Sudan. Split off in 2021.",
  "Central Ethiopia": "Just south-west of Addis Ababa. Until 2023 it was the northern part of the old Southern Nations region.",
  "South Ethiopia": "The far south, down to Kenya. Until 2023 it was the southern part of the old Southern Nations region.",
  "Somali": "Where the Somali people live, in the east on Somalia.",
  "Afar": "Land of the Afar people, around the Danakil depression in the north-east."
},
"Egypt": {
  "Alexandria": "For Alexander the Great, who founded it in 331 BC.",
  "New Valley": "The huge western desert, an irrigation project of 'new valleys'.",
  "Port Said": "For Sa'id Pasha, who backed the Suez Canal. At the north end of the canal."
},
"DR Congo": {
  "Équateur": "'Equator': the equator really runs through it.",
  "Kasaï": "For the Kasai River, which runs through it. The westernmost of the three Kasaïs, on Angola.",
  "Kasaï-Central": "The middle one of the three Kasaïs, around Kananga.",
  "Kasaï-Oriental": "Eastern Kasai: the tiny one, little more than the diamond city of Mbuji-Mayi.",
  "Haut-Uélé": "'Haut' = upper: the upper Uele River, before it reaches Bas-Uélé. The far north-east corner.",
  "Bas-Uélé": "'Bas' = lower: the lower Uele River, downstream (west) of Haut-Uélé. On the northern border.",
  "Nord-Ubangi": "'Nord' = north. On the Ubangi River, the border with the Central African Republic.",
  "Sud-Ubangi": "'Sud' = south: further down the Ubangi River than Nord-Ubangi. The north-west corner.",
  "Mai-Ndombe": "'Black water', after its big dark lake. In the west, north-east of Kinshasa.",
  "Tanganyika": "For Lake Tanganyika, its whole eastern edge.",
  "Haut-Katanga": "'Haut' = upper: Upper Katanga, the far south-east corner around Lubumbashi, poking into Zambia.",
  "Haut-Lomami": "'Haut' = upper: where the Lomami River begins, south of the province called Lomami.",
  "Lualaba": "For the Lualaba River, the start of the Congo. The south, on Angola and Zambia.",
  "Kongo Central": "The only strip on the Atlantic, at the Congo mouth.",
  "North Kivu": "For Lake Kivu on the Rwanda border."
},
"Morocco": {
  "Oriental": "'Eastern'. The north-east, on Algeria.",
  "Casablanca-Settat": "Its two main cities. Casablanca is 'white house' in Spanish. On the Atlantic, south of Rabat.",
  "Marrakesh-Safi": "Its two main cities: Marrakesh under the High Atlas, Safi on the Atlantic.",
  "Fez-Meknes": "Its two old imperial cities. Inland in the north.",
  "Drâa-Tafilalet": "The Drâa valley and the Tafilalet oasis: the desert side of the Atlas, on Algeria.",
  "Souss-Massa": "The Souss and Massa rivers, which reach the Atlantic near Agadir.",
  "Dakhla-Oued Ed-Dahab": "'Oued Ed-Dahab' = river of gold (Río de Oro in Spanish). The far south, in Western Sahara."
},
"Saudi Arabia": {
  "Riyadh": "Arabic 'gardens', for oases.",
  "Makkah": "Mecca. The holiest city of Islam.",
  "Al Madinah": "'The City', short for 'City of the Prophet'.",
  "Al-Jowf": "'The hollow', a low basin in the north."
},
"Australia": {
  "Queensland": "For Queen Victoria.",
  "Victoria": "For Queen Victoria.",
  "New South Wales": "For Wales, from James Cook's 1770 voyage.",
  "Tasmania": "For Abel Tasman, Dutch explorer.",
},
"New Zealand": {
  "Bay of Plenty": "Named by James Cook for the food the Māori gave him.",
  "Canterbury": "For the Archbishop of Canterbury.",
},
},

cities: {
"China": {
  "Beijing": "'Bei' = north, 'jing' = capital: Northern Capital.",
  "Nanjing": "'Nan' = south, 'jing' = capital: Southern Capital. On the Yangtze, upstream of Shanghai.",
  "Shanghai": "'Shang' = on, 'hai' = sea: On the Sea, at the mouth of the Yangtze.",
  "Xiamen": "'Xia' = mansion, 'men' = gate. On the coast facing Taiwan.",
},
"Japan": {
  "Tokyo": "'To' = east, 'kyo' = capital: Eastern Capital.",
  "Kyoto": "'Capital city'. The old capital, west of Tokyo.",
  "Hiroshima": "'Broad island', after its river delta.",
  "Nagasaki": "'Long cape'.",
  "Sapporo": "Ainu 'dry, big river'. On Hokkaido.",
  "Yokohama": "'Yoko' = side, 'hama' = beach: Side Beach. Just south of Tokyo."
},
"India": {
  "Jaipur": "'Jai' = victory, 'pur' = city: City of Victory. '-pur' means city all over India.",
  "Hyderabad": "'-abad' = city: Hyder's City.",
  "Ahmedabad": "'-abad' = city: Ahmed's City, for Sultan Ahmed Shah.",
  "Mumbai": "For the goddess Mumbadevi.",
  "Bengaluru": "'Town of guards'.",
  "Kanpur": "'-pur' = city. On the Ganges."
},
"Pakistan": {
  "Islamabad": "'City of Islam'.",
},
"Russia": {
  "Vladivostok": "'Ruler of the East'. Russia's Pacific port.",
  "Novosibirsk": "'New Siberia'.",
  "Yekaterinburg": "For Catherine (Yekaterina) I. On the east side of the Urals."
},
"United States": {
  "Los Angeles": "Spanish 'the angels'.",
  "Philadelphia": "Greek 'brotherly love'.",
  "Las Vegas": "Spanish 'the meadows'.",
  "Chicago": "Probably Miami-Illinois 'wild onion'.",
  "Milwaukee": "Probably Algonquian 'good land' or 'gathering place by the water'.",
  "Boise": "French 'boisé' = wooded.",
  "Baton Rouge": "French 'red stick', a marker pole.",
  "Sacramento": "Spanish 'sacrament'.",
  "Seattle": "For Chief Si'ahl of the Duwamish and Suquamish."
},
"Argentina": {
  "Buenos Aires": "'Good airs' or 'fair winds'.",
  "Mar del Plata": "'Sea of the (River) Plate'."
},
"Uruguay": {
  "Montevideo": "Probably 'I saw a mountain', or 'Monte VI de Este a Oeste', a mapmaker's note."
},
"Brazil": {
  "Rio de Janeiro": "'January River'.",
  "Belo Horizonte": "'Beautiful Horizon'.",
  "Porto Alegre": "'Happy Port'.",
  "Natal": "'Christmas', founded on Christmas Day 1599."
},
"Morocco": {
  "Casablanca": "'White House'."
},
"Ethiopia": {
  "Addis Ababa": "'New Flower'."
},
"Sudan": {
  "Khartoum": "Probably 'elephant's trunk', for the thin strip of land where the Blue and White Nile meet."
},
"Malaysia": {
  "Kuala Lumpur": "'Muddy Confluence'."
},
"Mongolia": {
  "Ulaanbaatar": "'Red Hero'."
},
"Tanzania": {
  "Dar es Salaam": "Arabic 'house of peace'."
},
"Uzbekistan": {
  "Tashkent": "'Stone city' (Turkic tash = stone, kent = town)."
},
"Thailand": {
  "Chiang Mai": "'New walled city'."
},
"Vietnam": {
  "Hanoi": "'Inside the river'."
}
}
};
