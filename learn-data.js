/* Wayfinder Learn: hand-written courses. Each country: intro (the big-picture strategy) and ordered
   groups of neighbors. Group = [name, how to remember the group, [[region, memory hook], ...]].
   Region names must match data/geo.json exactly. Countries not listed here get generated courses. */
window.WF_LEARN = {
"United States": {
  intro: "Don't learn 50 states. Learn 10 neighborhoods of 4 to 7. Lock in the frame first (the Pacific coast, the big Mountain boxes, Texas, the Great Lakes) and save the tiny Northeast states for last, once their bigger neighbors are solid.",
  groups: [
    ["Pacific", "Down the coast: Washington, Oregon, California, W-O-C. Alaska and Hawaii float off on their own.", [
      ["California", "The long coast state, bent like an elbow at the Nevada corner. LA in the south, San Francisco in the middle."],
      ["Oregon", "The middle of the coast stack: a near-rectangle between Washington and California. The Columbia River is its north edge."],
      ["Washington", "Top-left corner of the lower 48, with Canada directly north. Seattle sits on Puget Sound."],
      ["Alaska", "The giant in the far north-west, attached to Canada, not to the other states. Bigger than Texas, California and Montana combined."],
      ["Hawaii", "The island chain alone in the middle of the Pacific, about 3,800 km south-west of California."]]],
    ["Mountain West", "Two rows of boxes. Top row on Canada: Idaho (the tall chimney) and Montana (the big one). Below, west to east: Nevada, Utah, Colorado, with Wyoming sitting on top of Colorado.", [
      ["Montana", "The big wide box on the Canadian border, with a jagged west edge along the Rockies. Its name is Spanish for 'mountain'."],
      ["Idaho", "The tall, narrow chimney: its skinny panhandle pokes up to Canada between Washington and Montana."],
      ["Wyoming", "A plain rectangle stacked right on top of Colorado. Yellowstone fills its north-west corner."],
      ["Colorado", "A near-perfect rectangle, the anchor of the Mountain West. Denver sits where the plains hit the Rockies."],
      ["Utah", "A rectangle with a bite out of its top-right corner, where Wyoming slots in. Salt Lake City in the north."],
      ["Nevada", "A slanted shape whose bottom tip funnels down into the California-Arizona corner. Las Vegas is at that tip."]]],
    ["Southwest", "The Four Corners is the one spot where four states meet: Utah and Colorado above, Arizona and New Mexico below. Texas and Oklahoma lean against New Mexico's east side.", [
      ["Texas", "The huge one on the Gulf and the Mexican border, with a panhandle sticking up into Oklahoma."],
      ["Arizona", "The box under Utah, bottom-left of the Four Corners. The Grand Canyon is in its north, Phoenix in the middle."],
      ["New Mexico", "The box under Colorado, east of Arizona. Its bottom edge has a little step where it meets Texas and Mexico."],
      ["Oklahoma", "A frying pan: the long handle runs west above the Texas panhandle. The Red River is its border with Texas."]]],
    ["Great Plains", "The stack in the middle of the map, top to bottom: North Dakota, South Dakota, Nebraska, Kansas. Oklahoma (already learned) finishes the column.", [
      ["Kansas", "Bottom of the stack and almost a perfect rectangle, in the exact middle of the lower 48."],
      ["Nebraska", "Third in the stack. A skinny panhandle runs west over Colorado; the Missouri River makes its wavy east edge."],
      ["South Dakota", "Second in the stack, under North Dakota. Mount Rushmore is in its south-west corner (the Black Hills)."],
      ["North Dakota", "Top of the stack: a rectangle on Canada between Montana and Minnesota."]]],
    ["Great Lakes", "Michigan's mitten is the one you can always find. Wisconsin is across Lake Michigan to its left, Minnesota beyond that. Under the lakes, west to east: Illinois, Indiana, Ohio (I-I-O).", [
      ["Michigan", "The mitten (Lower Peninsula) plus the Upper Peninsula above it, surrounded by four of the five Great Lakes."],
      ["Wisconsin", "Left of Lake Michigan, like a left-hand mitten with its thumb (Door Peninsula) poking into the lake."],
      ["Minnesota", "Big state on Canada with Lake Superior at its north-east tip. The Mississippi starts here."],
      ["Illinois", "Tall, from Chicago on Lake Michigan down to a point where the Ohio meets the Mississippi. First of I-I-O."],
      ["Indiana", "The narrow upright rectangle between Illinois and Ohio, with a tiny bit of Lake Michigan shore."],
      ["Ohio", "Last of I-I-O: a rough square with Lake Erie on top and the Ohio River curving along its bottom."]]],
    ["Mississippi west bank", "Under Minnesota, the river's west bank reads top to bottom: Iowa, Missouri, Arkansas, Louisiana. 'I Must Ask Louise.'", [
      ["Iowa", "Between two rivers: the Mississippi on its east, the Missouri on its west. Right under Minnesota."],
      ["Missouri", "Under Iowa, with a little 'bootheel' poking down at its south-east corner. St. Louis east, Kansas City west."],
      ["Arkansas", "A square under Missouri, west of the river, on top of Louisiana."],
      ["Louisiana", "The boot on the Gulf, its toe pointing east at the Mississippi delta. New Orleans is in the toe."]]],
    ["The South", "Two rows. Along the Gulf: Mississippi, Alabama, Georgia, with Florida hanging below. On top: Tennessee (long and flat) and Kentucky above it.", [
      ["Florida", "The peninsula you can't miss, pointing at Cuba, with its panhandle running west along the Gulf."],
      ["Georgia", "Big square above Florida. Atlanta in the north-west, Savannah on the Atlantic."],
      ["Alabama", "Mississippi's mirror twin, a tall rectangle with a small foot touching the Gulf at Mobile."],
      ["Mississippi", "Across the river from Louisiana and Arkansas; the left twin, next to Alabama."],
      ["Tennessee", "Long, thin and flat, from the Mississippi to the Appalachians. It touches eight states."],
      ["Kentucky", "Sits on Tennessee, with the wiggly Ohio River as its north border."]]],
    ["Mid-Atlantic", "Up the coast from Georgia: South Carolina, North Carolina, Virginia. West Virginia is the jagged piece broken off Virginia's west. Maryland wraps Chesapeake Bay, with tiny Delaware and DC beside it.", [
      ["Virginia", "A triangle pointing west, above North Carolina. Chesapeake Bay cuts into its east side."],
      ["North Carolina", "Long and wide, from the Appalachians out to the Outer Banks. Under Virginia."],
      ["South Carolina", "The upside-down triangle wedged under North Carolina, next to Georgia."],
      ["West Virginia", "The jagged, octopus-like state that split off Virginia in the Civil War. Two panhandles stick out north and east."],
      ["Maryland", "Thin and wiggly around Chesapeake Bay, with a long skinny arm running west above West Virginia."],
      ["Delaware", "Small, on the east side of the Delmarva Peninsula, next to Maryland and across the bay from New Jersey."],
      ["District of Columbia", "Washington DC: a tiny diamond on the Potomac, cut from Maryland, across the river from Virginia."]]],
    ["New York & Pennsylvania", "Pennsylvania is the wide rectangle; New York sits on top of it and reaches the Atlantic at New York City; New Jersey is squeezed between them and the ocean.", [
      ["Pennsylvania", "A wide rectangle under New York, with a little chimney touching Lake Erie. Philadelphia east, Pittsburgh west."],
      ["New York", "Big state between the Great Lakes and New England, with Long Island pointing out to sea from NYC at the bottom-right."],
      ["New Jersey", "The S-shaped coast state between Pennsylvania and the Atlantic, across the Hudson from New York City."]]],
    ["New England", "Maine is the big one at the top-right. Vermont and New Hampshire are flipped twins: Vermont is wide at the top and narrow at the bottom like a V; New Hampshire is the opposite. Under them Massachusetts runs sideways, with Connecticut and tiny Rhode Island below.", [
      ["Maine", "The big one in the far north-east, mostly surrounded by Canada. It touches only one state: New Hampshire."],
      ["Massachusetts", "Runs sideways under Vermont and New Hampshire, with Cape Cod curling into the Atlantic like a flexed arm."],
      ["Vermont", "Wide on the Canadian border, narrow at the bottom, like a V. No coastline."],
      ["New Hampshire", "Narrow at the top, wide at the bottom, between Vermont and Maine. A tiny bit of coast."],
      ["Connecticut", "Small rectangle under Massachusetts, between New York and Rhode Island, on Long Island Sound."],
      ["Rhode Island", "The smallest state, a tiny square right of Connecticut around Narragansett Bay."]]]
  ]
},
"Canada": {
  intro: "Canada is one row. West to east: British Columbia, Alberta, Saskatchewan, Manitoba, Ontario, Quebec, then the four Atlantic provinces. 'Big Animals Snooze, Most Others Quietly' gives BC, Alberta, Saskatchewan, Manitoba, Ontario, Quebec. The three territories sit on top.",
  groups: [
    ["The West", "The four western provinces left to right: British Columbia (mountains and coast), Alberta, Saskatchewan, Manitoba. The prairie three look like ruled boxes.", [
      ["British Columbia", "The Pacific province, all mountains and fjords, above Washington State. Vancouver in its south-west corner."],
      ["Alberta", "Tall rectangle with a crooked west edge that follows the Rockies. Above Montana. Calgary south, Edmonton north."],
      ["Saskatchewan", "The only province with no natural borders: a ruled trapezoid between Alberta and Manitoba."],
      ["Manitoba", "Third prairie province, with Hudson Bay at its north-east corner. Winnipeg is just above North Dakota."]]],
    ["The East", "Ontario wraps the Great Lakes; Quebec is the giant beyond it along the St. Lawrence. The Atlantic four: New Brunswick (on Maine), Nova Scotia (the peninsula), PEI (the little island) and Newfoundland and Labrador.", [
      ["Ontario", "Huge, and wraps around the Great Lakes. Toronto and Ottawa are in its southern tip, between Michigan and New York."],
      ["Quebec", "The biggest province, east of Ontario between Hudson Bay and the St. Lawrence. Montreal and Quebec City sit on the river."],
      ["New Brunswick", "The square-ish one east of Maine, joined to Nova Scotia by a thin isthmus."],
      ["Nova Scotia", "The long peninsula hanging into the Atlantic below New Brunswick. Halifax on the south coast."],
      ["Prince Edward Island", "The small crescent island in the Gulf of St. Lawrence above Nova Scotia."],
      ["Newfoundland and Labrador", "Two parts: the triangular island of Newfoundland in the Atlantic, and Labrador on the mainland against Quebec."]]],
    ["The North", "The three territories left to right: Yukon (small, next to Alaska), Northwest Territories, Nunavut (the Arctic islands). Y-N-N.", [
      ["Yukon", "The left-most territory, a triangle between Alaska and the Northwest Territories, above British Columbia."],
      ["Northwest Territories", "The middle territory, above Alberta and Saskatchewan, with Great Bear and Great Slave lakes."],
      ["Nunavut", "The biggest: most of the Arctic islands plus the mainland north of Manitoba, west of Hudson Bay."]]]
  ]
},
"Mexico": {
  intro: "Mexico is a funnel. The US border row is wide and easy; the Pacific coast runs down the west and the Gulf coast down the east; they squeeze together in the crowded center around Mexico City. The Yucatán hooks out to the east at the end.",
  groups: [
    ["US border", "West to east along the US: Baja California, Sonora, Chihuahua, Coahuila, Nuevo León, Tamaulipas. Chihuahua is the biggest state in Mexico.", [
      ["Chihuahua", "Mexico's largest state, a big block under New Mexico and West Texas. Ciudad Juárez faces El Paso."],
      ["Sonora", "Big state under Arizona, across the Gulf of California from Baja. Hermosillo."],
      ["Baja California", "The top half of the Baja peninsula, under California. Tijuana and Mexicali."],
      ["Coahuila", "Under Texas's Big Bend, east of Chihuahua. Saltillo and Torreón."],
      ["Nuevo León", "Thin wedge that just touches the US border with a tiny strip. Monterrey."],
      ["Tamaulipas", "Long Gulf coast state under South Texas, from the Rio Grande mouth south. Matamoros, Tampico."]]],
    ["Northwest", "Below Sonora the Pacific strip continues: Sinaloa on the coast with Durango behind it in the mountains, then little Nayarit. Baja California Sur is the bottom half of the peninsula.", [
      ["Baja California Sur", "The bottom half of the Baja peninsula, ending at Cabo San Lucas. La Paz."],
      ["Sinaloa", "Long, thin coastal strip on the Gulf of California below Sonora. Culiacán, Mazatlán."],
      ["Durango", "Big inland state behind Sinaloa in the Sierra Madre, below Chihuahua."],
      ["Nayarit", "Small Pacific state where Sinaloa's coast ends, just north of Puerto Vallarta."]]],
    ["The Bajío", "The high central plateau: Jalisco on the Pacific with Guadalajara; Zacatecas sprawling above it with tiny Aguascalientes as a bite out of it; San Luis Potosí to the east; Guanajuato and Querétaro in the middle.", [
      ["Jalisco", "Big Pacific state with Guadalajara, Mexico's second city, and Puerto Vallarta."],
      ["Zacatecas", "Oddly shaped central state that nearly surrounds tiny Aguascalientes."],
      ["Aguascalientes", "Tiny state almost swallowed by Zacatecas, with Jalisco below."],
      ["San Luis Potosí", "Center-east, between Zacatecas and the Gulf states."],
      ["Guanajuato", "Compact state in the center, east of Jalisco. León and colonial Guanajuato."],
      ["Querétaro", "Small, oddly shaped state between Guanajuato and Hidalgo."]]],
    ["Southern Pacific", "Down the southern Pacific coast in order: Colima, Michoacán, Guerrero, Oaxaca, Chiapas. 'Come Meet Gary On Christmas.'", [
      ["Colima", "Tiny coastal state tucked between Jalisco and Michoacán."],
      ["Michoacán", "Wide Pacific state below Guanajuato. Morelia; monarch butterflies."],
      ["Guerrero", "Pacific coast south of Mexico City. Acapulco."],
      ["Oaxaca", "Big southern state where the coast bends east toward the narrow Isthmus of Tehuantepec."],
      ["Chiapas", "The southernmost state, on Guatemala. Palenque's jungle ruins."]]],
    ["Around Mexico City", "Mexico City is wrapped by the State of Mexico like a horseshoe. Hidalgo is above, Morelos below, and Puebla to the east with tiny Tlaxcala tucked into its top.", [
      ["Mexico City", "The capital: a small district almost encircled by the State of Mexico."],
      ["State of Mexico", "Wraps around Mexico City on the west, north and east. Toluca."],
      ["Hidalgo", "Directly north of Mexico City, between Querétaro and Veracruz."],
      ["Morelos", "Small state directly south of Mexico City. Cuernavaca."],
      ["Puebla", "Tall diagonal state east of Mexico City, wrapping around Tlaxcala."],
      ["Tlaxcala", "The smallest state, a little piece tucked into Puebla's upper side."]]],
    ["Gulf & Yucatán", "Veracruz is the long crescent down the Gulf. Tabasco sits at the bend, then the Yucatán peninsula: Campeche on the Gulf side, Yucatán on top, Quintana Roo on the Caribbean (Cancún).", [
      ["Veracruz", "Long thin crescent along the Gulf of Mexico from Tamaulipas down to Tabasco."],
      ["Tabasco", "Swampy lowland at the bottom of the Gulf, where the coast turns toward Yucatán. Villahermosa."],
      ["Campeche", "West (Gulf) side of the Yucatán peninsula."],
      ["Yucatán", "The top of the peninsula. Mérida, Chichén Itzá."],
      ["Quintana Roo", "The Caribbean side of the peninsula: Cancún, Playa del Carmen, Tulum."]]]
  ]
},
"Brazil": {
  intro: "Brazil has five official regions; learn it that way. The North is the giant Amazon block. The Northeast is the bulge into the Atlantic, packed with nine small coastal states. The Southeast holds São Paulo, Rio and Minas Gerais; the South is three stacked states; the Center-West is the interior plateau around Brasília.",
  groups: [
    ["South", "Three stacked states, bottom to top: Rio Grande do Sul, Santa Catarina (the thin one), Paraná.", [
      ["Rio Grande do Sul", "The southernmost state, on Uruguay and Argentina. Porto Alegre."],
      ["Santa Catarina", "The thin middle of the southern stack. Florianópolis on its island."],
      ["Paraná", "Top of the southern stack, under São Paulo. Curitiba; Iguaçu Falls at its western tip."]]],
    ["Southeast", "São Paulo on the coast above Paraná, little Rio de Janeiro where the coast turns north, Espírito Santo above Rio, and big landlocked Minas Gerais behind all three.", [
      ["São Paulo", "Richest, most populous state, above Paraná."],
      ["Rio de Janeiro", "Small coastal state east of São Paulo, where the coast turns north."],
      ["Minas Gerais", "The big landlocked state behind Rio and São Paulo. Belo Horizonte."],
      ["Espírito Santo", "Small coastal state between Rio and Bahia, on Minas Gerais' east."]]],
    ["Center-West", "'Mato Grosso' means thick woods: the big one in the middle, with Mato Grosso do Sul ('of the south') below it. Goiás is to the east, with Brasília's little box cut out of it.", [
      ["Mato Grosso", "Huge central state south of the Amazon. Cuiabá; the Pantanal starts here."],
      ["Mato Grosso do Sul", "Directly below Mato Grosso, on Paraguay and Bolivia. Campo Grande."],
      ["Goiás", "East of Mato Grosso, wrapped around the Federal District. Goiânia."],
      ["Federal", "The Federal District: the small rectangle holding Brasília, the capital, cut out of Goiás."]]],
    ["North (Amazon)", "Amazonas is the giant on the west, Pará the giant on the east. Smaller ones hug them: Acre and Rondônia below Amazonas, Roraima above it, Amapá above Pará. Tocantins is the tall newer state south-east of Pará.", [
      ["Amazonas", "Brazil's biggest state, the heart of the rainforest in the north-west. Manaus."],
      ["Pará", "The second giant, east of Amazonas, where the Amazon meets the sea at Belém."],
      ["Acre", "The far-western tip, wedged against Peru and Bolivia."],
      ["Rondônia", "Below Amazonas, between Acre and Mato Grosso, on Bolivia."],
      ["Roraima", "The northern bump above Amazonas, poking up between Venezuela and Guyana."],
      ["Amapá", "Small Atlantic state above Pará, next to French Guiana."],
      ["Tocantins", "Long vertical state in the middle, split from Goiás in 1988."]]],
    ["Northeast: north coast", "Along the north coast west to east: Maranhão, Piauí (long and thin, barely touching the sea), Ceará, then Rio Grande do Norte at the corner.", [
      ["Maranhão", "The western start of the Northeast, next to Pará. São Luís."],
      ["Piauí", "Long, thin state reaching far inland with only a tiny strip of coast. Teresina."],
      ["Ceará", "North coast at the top of the bulge. Fortaleza."],
      ["Rio Grande do Norte", "The north-east corner of Brazil, where the coast turns south. Natal."]]],
    ["Northeast: the horn", "Down the coast from the corner: Paraíba, Pernambuco, Alagoas, Sergipe, then big Bahia. 'Please Pass All Spicy Bananas.'", [
      ["Bahia", "The big one at the bottom of the Northeast. Salvador."],
      ["Paraíba", "Just below the corner; Brazil's easternmost point. João Pessoa."],
      ["Pernambuco", "Long, thin east-west state below Paraíba. Recife."],
      ["Alagoas", "Small coastal state below Pernambuco. Maceió."],
      ["Sergipe", "Brazil's smallest state, between Alagoas and Bahia. Aracaju."]]]
  ]
},
"Australia": {
  intro: "Only eight. Western Australia is the left third. The middle splits in two: Northern Territory on top, South Australia below. The east goes Queensland, New South Wales, Victoria from top to bottom, with Tasmania below and the tiny ACT inside New South Wales.",
  groups: [
    ["Australia", "Left third, middle two, east three, plus the island and the capital. Clockwise from the west: WA, NT, QLD, NSW, VIC, SA.", [
      ["Western Australia", "The whole western third of the continent. Perth on the south-west coast."],
      ["Northern Territory", "Top middle. Darwin on the north coast, Uluru near its southern edge."],
      ["South Australia", "Bottom middle, under the Northern Territory. Adelaide."],
      ["Queensland", "The north-east, with Cape York pointing up and the Great Barrier Reef offshore. Brisbane in its south-east corner."],
      ["New South Wales", "Under Queensland on the east coast. Sydney."],
      ["Victoria", "The small south-east corner. Melbourne."],
      ["Tasmania", "The heart-shaped island south of Victoria."],
      ["Australian Capital Territory", "A tiny enclave inside New South Wales holding Canberra."]]]
  ]
},
"India": {
  intro: "Picture India as a diamond. Rajasthan fills the west, Uttar Pradesh the northern plain, Madhya Pradesh the heart and Maharashtra the waist; the south tapers to Tamil Nadu. The Seven Sisters hang off to the east, joined by a thin corridor above Bangladesh. 'Pradesh' just means state.",
  groups: [
    ["Himalayan north", "The crown of India, west to east: Jammu and Kashmir, Ladakh (the high desert), then Himachal Pradesh and Uttarakhand stepping down the mountains.", [
      ["Jammu and Kashmir", "The western part of the crown: the Kashmir valley (Srinagar) and Jammu, against Pakistan."],
      ["Ladakh", "The high, dry eastern part of the crown, against Tibet. Leh."],
      ["Himachal Pradesh", "Mountain state just below Kashmir. Shimla, Manali."],
      ["Uttarakhand", "East of Himachal, against Nepal and Tibet. Source of the Ganges."]]],
    ["Northern plains", "From the Pakistan border east along the Ganges: Punjab, Haryana around Delhi, then Uttar Pradesh and Bihar under Nepal.", [
      ["Uttar Pradesh", "The most populous state: the big swath of the Ganges plain under Nepal. Lucknow, Agra, Varanasi."],
      ["Punjab", "The 'five rivers' state on the Pakistan border, under Kashmir. Amritsar."],
      ["Haryana", "Wraps around Delhi on three sides, between Punjab and Uttar Pradesh."],
      ["Delhi", "The capital territory: a small dot wrapped by Haryana, with Uttar Pradesh on its east."],
      ["Chandigarh", "Tiny territory between Punjab and Haryana; it is the capital of both."],
      ["Bihar", "East of Uttar Pradesh, under Nepal, on the Ganges. Patna."]]],
    ["West & center", "Rajasthan (desert) sits over Gujarat (the two peninsulas); Maharashtra is below Gujarat with Goa at its foot. Madhya Pradesh, 'central state', is the heart behind them.", [
      ["Rajasthan", "The largest state: the Thar desert on Pakistan. Jaipur, Jodhpur, Udaipur."],
      ["Gujarat", "West coast state with two peninsulas (Kutch and Kathiawar) jutting into the Arabian Sea. Ahmedabad."],
      ["Madhya Pradesh", "'Central state': the big heart of India. Bhopal, Indore."],
      ["Maharashtra", "Big west coast state under Gujarat and Madhya Pradesh. Mumbai, Pune."],
      ["Goa", "Tiny coastal state under Maharashtra, above Karnataka."],
      ["Dadra and Nagar Haveli and Daman and Diu", "Tiny coastal enclaves on the Gujarat-Maharashtra border, plus Diu off Kathiawar."]]],
    ["East", "Behind the Bay of Bengal: Chhattisgarh inland, Jharkhand under Bihar, Odisha on the coast, and West Bengal running from the Himalayas to Kolkata. Sikkim is the tiny Himalayan state at West Bengal's top.", [
      ["West Bengal", "Long thin state from the Himalayas down to the Bay of Bengal, along Bangladesh's west. Kolkata."],
      ["Odisha", "East coast on the Bay of Bengal, under Jharkhand. Bhubaneswar, Puri."],
      ["Jharkhand", "South of Bihar, which it split from in 2000. Ranchi, Jamshedpur."],
      ["Chhattisgarh", "Tall inland state east of Madhya Pradesh. Raipur."],
      ["Sikkim", "Tiny Himalayan state between Nepal and Bhutan."]]],
    ["South", "Two coasts that meet at the tip. West: Karnataka then thin Kerala. East: Andhra Pradesh then Tamil Nadu. Telangana sits inland at the top; the Andamans are far out in the Bay.", [
      ["Karnataka", "West side of the south, under Goa and Maharashtra. Bengaluru, Mysuru."],
      ["Kerala", "The thin strip along the south-west coast. Kochi, Thiruvananthapuram."],
      ["Tamil Nadu", "The southern tip and south-east coast. Chennai."],
      ["Andhra Pradesh", "Long east coast state wrapping Telangana's south and east. Visakhapatnam."],
      ["Telangana", "Inland state on the Deccan, split from Andhra Pradesh in 2014. Hyderabad."],
      ["Puducherry", "Small former French enclaves on Tamil Nadu's coast."],
      ["Andaman and Nicobar Islands", "Island chain far out in the Bay of Bengal, closer to Myanmar than to India."]]],
    ["Seven Sisters", "Assam is the hub, along the Brahmaputra. Arunachal is above it on Tibet; down the Myanmar border: Nagaland, Manipur, Mizoram. Meghalaya and Tripura sit on Bangladesh.", [
      ["Assam", "The hub of the north-east, along the Brahmaputra valley. Guwahati."],
      ["Arunachal Pradesh", "The northernmost sister, on the Tibet border."],
      ["Nagaland", "Hill state on Assam's east, against Myanmar. Kohima."],
      ["Manipur", "Below Nagaland, against Myanmar. Imphal."],
      ["Mizoram", "The southern tip, between Bangladesh and Myanmar. Aizawl."],
      ["Meghalaya", "Directly above Bangladesh, under Assam. Shillong."],
      ["Tripura", "Small state nearly surrounded by Bangladesh. Agartala."]]]
  ]
},
"China": {
  intro: "The west is easy: three giants (Xinjiang, Tibet, Qinghai) and Inner Mongolia's long arc across the top. The work is the crowded east. Names help a lot: bei = north, nan = south, dong = east, xi = west, he = river, hu = lake, shan = mountain. Henan is 'south of the river', Hubei 'north of the lake'.",
  groups: [
    ["Far west", "Xinjiang is the huge north-west, Tibet the huge south-west plateau, Qinghai the block east of Tibet, and Gansu the long thin corridor squeezing past Qinghai.", [
      ["Xinjiang", "China's largest region, the far north-west desert. Ürümqi, Kashgar."],
      ["Tibet", "The high plateau in the south-west, behind the Himalayas. Lhasa."],
      ["Qinghai", "The block east of Tibet. Source of the Yellow and Yangtze rivers."],
      ["Gansu", "The long, thin Hexi Corridor (the old Silk Road) between Qinghai and Inner Mongolia. Lanzhou."]]],
    ["North", "Inner Mongolia runs along Mongolia. Below it, west to east: tiny Ningxia, Shaanxi (Xi'an), Shanxi, then Hebei wrapping around Beijing and Tianjin.", [
      ["Inner Mongolia", "The long crescent along the Mongolian border, from Gansu to the north-east."],
      ["Ningxia", "Small region on the Yellow River between Gansu and Inner Mongolia. Yinchuan."],
      ["Shaanxi", "Tall province with Xi'an and the Terracotta Army. The extra 'a' one is further west."],
      ["Shanxi", "Rectangle east of Shaanxi, across the Yellow River: 'west of the mountains'. Taiyuan."],
      ["Hebei", "'North of the river': wraps around Beijing and Tianjin on the Bohai Sea."],
      ["Beijing", "The capital, inside Hebei's north."],
      ["Tianjin", "Port city south-east of Beijing on the Bohai Sea."]]],
    ["North-east", "The 'rooster's head': Heilongjiang on top, Jilin in the middle, Liaoning at the bottom by the sea. Shandong is the peninsula across the Bohai gulf, pointing at Korea.", [
      ["Heilongjiang", "Top of the rooster's head, bordered by the Amur ('Black Dragon River'). Harbin."],
      ["Jilin", "The middle of the north-east, on North Korea. Changchun."],
      ["Liaoning", "The bottom of the north-east, on the sea next to North Korea. Shenyang, Dalian."],
      ["Shandong", "'East of the mountains': the peninsula pointing at Korea. Qingdao, Jinan."]]],
    ["Center", "Henan is south of the Yellow River. Hubei and Hunan sit north and south of Dongting Lake. Anhui and Jiangxi are east of them, Anhui on top.", [
      ["Henan", "'South of the river'. Zhengzhou; the cradle of Chinese civilization."],
      ["Hubei", "'North of the lake', on the Yangtze. Wuhan; the Three Gorges."],
      ["Hunan", "'South of the lake', below Hubei. Changsha."],
      ["Anhui", "Inland, west of Jiangsu and Zhejiang. Hefei; the Yellow Mountains."],
      ["Jiangxi", "Below Anhui, east of Hunan, around Poyang Lake. Nanchang."]]],
    ["East coast", "Down the coast from Shandong: Jiangsu, Shanghai at the Yangtze mouth, Zhejiang, then Fujian facing Taiwan.", [
      ["Jiangsu", "Flat coastal province north of Shanghai. Nanjing, Suzhou."],
      ["Shanghai", "The city at the mouth of the Yangtze."],
      ["Zhejiang", "Below Shanghai. Hangzhou."],
      ["Fujian", "Mountainous coast facing Taiwan. Xiamen, Fuzhou."]]],
    ["South & south-west", "Sichuan is the big basin east of Tibet, with Chongqing on its east. Below: Yunnan (on Laos and Myanmar), Guizhou, then Guangxi and Guangdong along the south coast, and Hainan island at the bottom.", [
      ["Sichuan", "Big province east of Tibet holding the fertile Sichuan Basin. Chengdu; pandas."],
      ["Chongqing", "The city-province on Sichuan's east, where the Yangtze enters the gorges."],
      ["Yunnan", "'South of the clouds': the far south-west, on Myanmar, Laos and Vietnam. Kunming."],
      ["Guizhou", "Mountainous karst province below Chongqing. Guiyang."],
      ["Guangxi", "On the Vietnam border, west of Guangdong. Guilin's karst peaks."],
      ["Guangdong", "The south coast around Hong Kong and Macau. Guangzhou, Shenzhen."],
      ["Hainan", "The tropical island at the very bottom."]]]
  ]
},
"Germany": {
  intro: "Three city-states (Berlin, Hamburg, Bremen) are dots inside bigger states. The two southern giants are Bavaria (south-east) and Baden-Württemberg (south-west). Learn the rest as the North, the West, and the five states of the old East around Berlin.",
  groups: [
    ["North", "Schleswig-Holstein is the neck reaching up to Denmark, with Hamburg at its base. Lower Saxony is the big one below, wrapping Bremen. Mecklenburg-Western Pomerania runs east along the Baltic.", [
      ["Lower Saxony", "The big north-west state from the North Sea to the Harz. Hanover. It surrounds Bremen."],
      ["Schleswig-Holstein", "The northernmost state, the neck between the North and Baltic seas, on Denmark. Kiel."],
      ["Hamburg", "City-state at the base of Schleswig-Holstein, on the Elbe."],
      ["Free Hanseatic Bremen", "Bremen and its port Bremerhaven: two dots inside Lower Saxony."],
      ["Mecklenburg-Western Pomerania", "The Baltic coast in the north-east, up to Poland. Rostock; Rügen island."]]],
    ["West & south", "Down the west: North Rhine-Westphalia, Rhineland-Palatinate, tiny Saarland on France. Hesse (Frankfurt) is in the middle. Across the bottom: Baden-Württemberg west, Bavaria east.", [
      ["Bavaria", "The biggest state, the whole south-east. Munich, Nuremberg, the Alps."],
      ["Baden-Württemberg", "The south-west corner, on France and Switzerland. Stuttgart; the Black Forest."],
      ["North Rhine-Westphalia", "Most populous, on the Netherlands and Belgium. Cologne, Düsseldorf, Dortmund."],
      ["Hesse", "The middle, with Frankfurt."],
      ["Rhineland-Palatinate", "South-west, on Luxembourg, along the Rhine and Moselle. Mainz."],
      ["Saarland", "Tiny state on the French border. Saarbrücken."]]],
    ["East", "Brandenburg is the ring around Berlin. Saxony (Dresden, Leipzig) is the south-east corner on Czechia; Saxony-Anhalt sits to its west, and Thuringia, the green heart, below that.", [
      ["Brandenburg", "The ring around Berlin, on Poland. Potsdam."],
      ["Berlin", "The capital, a city-state in the middle of Brandenburg."],
      ["Saxony", "South-east, on Czechia and Poland. Dresden, Leipzig."],
      ["Saxony-Anhalt", "West of Brandenburg, north of Thuringia. Magdeburg, Halle."],
      ["Thuringia", "The forested 'green heart', above Bavaria. Erfurt, Weimar."]]]
  ]
},
"Japan": {
  intro: "Learn Japan by its eight traditional regions, north-east to south-west: Hokkaidō, Tōhoku, Kantō, Chūbu, Kansai, Chūgoku, Shikoku, Kyūshū. Each region is a handful of prefectures, and most come in neat rows along the Sea of Japan side and the Pacific side.",
  groups: [
    ["Hokkaidō & Tōhoku", "Hokkaidō is the big northern island. Tōhoku is the top of Honshū in rows: Aomori on top; Akita (Sea of Japan) and Iwate (Pacific); Yamagata and Miyagi; Fukushima at the bottom.", [
      ["Hokkaidō", "The big northern island. Sapporo."],
      ["Aomori Prefecture", "The very top of Honshū, with two peninsulas pinching Mutsu Bay."],
      ["Akita Prefecture", "Under Aomori on the Sea of Japan side."],
      ["Iwate Prefecture", "Under Aomori on the Pacific side; second-largest prefecture."],
      ["Yamagata Prefecture", "Under Akita, Sea of Japan side."],
      ["Miyagi Prefecture", "Under Iwate on the Pacific. Sendai."],
      ["Fukushima Prefecture", "The bottom of Tōhoku, wide, from the mountains to the Pacific."]]],
    ["Kantō", "The plain around Tokyo. Kanagawa (Yokohama) below Tokyo, Saitama above, Chiba across the bay. Further north: Ibaraki on the coast, Tochigi in the middle, Gunma inland.", [
      ["Tokyo", "The capital, on Tokyo Bay between Saitama and Kanagawa."],
      ["Kanagawa Prefecture", "Just south-west of Tokyo. Yokohama, Kamakura."],
      ["Saitama Prefecture", "Landlocked, directly north of Tokyo."],
      ["Chiba Prefecture", "The peninsula east of Tokyo Bay. Narita airport."],
      ["Ibaraki Prefecture", "Pacific coast north of Chiba."],
      ["Tochigi Prefecture", "Landlocked, north of Saitama. Nikkō."],
      ["Gunma Prefecture", "Landlocked, west of Tochigi."]]],
    ["Chūbu: Sea of Japan side", "Along the Sea of Japan from Tōhoku: Niigata (long), Toyama (the bay), Ishikawa (the Noto Peninsula), Fukui.", [
      ["Niigata Prefecture", "Long coastal prefecture under Yamagata. Sado Island offshore."],
      ["Toyama Prefecture", "The bay-side prefecture west of Niigata."],
      ["Ishikawa Prefecture", "The Noto Peninsula sticking up into the Sea of Japan. Kanazawa."],
      ["Fukui Prefecture", "Under Ishikawa, curving around Wakasa Bay."]]],
    ["Chūbu: mountains & Pacific", "Nagano is the mountain heart. Yamanashi holds Mount Fuji's north side with Shizuoka below it on the coast. Gifu is west of Nagano, and Aichi (Nagoya) is on the coast below Gifu.", [
      ["Nagano Prefecture", "The landlocked mountain heart of Honshū, the Japan Alps."],
      ["Yamanashi Prefecture", "Landlocked, west of Tokyo, on Mount Fuji's north side."],
      ["Shizuoka Prefecture", "Pacific coast south of Mount Fuji, with the Izu Peninsula."],
      ["Gifu Prefecture", "Landlocked, between Nagano and Kansai. Takayama."],
      ["Aichi Prefecture", "Pacific coast around Nagoya."]]],
    ["Kansai", "Lake Biwa (Shiga) is the anchor. Kyoto is west of it, Osaka below Kyoto, Hyōgo (Kobe) west of Osaka. Nara is inland, Wakayama the peninsula tip, Mie the east coast.", [
      ["Shiga Prefecture", "Wrapped around Lake Biwa, Japan's biggest lake."],
      ["Kyōto Prefecture", "West of Lake Biwa, stretching north to the Sea of Japan."],
      ["Ōsaka Prefecture", "Small and dense, on Osaka Bay below Kyoto."],
      ["Hyōgo Prefecture", "West of Osaka, spanning both coasts. Kobe, Himeji."],
      ["Nara Prefecture", "Landlocked, south of Kyoto and east of Osaka."],
      ["Wakayama Prefecture", "The south-west of the Kii Peninsula."],
      ["Mie Prefecture", "East side of the Kii Peninsula on Ise Bay."]]],
    ["Chūgoku", "The western tail of Honshū in two rows. Sea of Japan: Tottori, Shimane. Inland Sea: Okayama, Hiroshima. Yamaguchi is the tip.", [
      ["Hiroshima Prefecture", "Inland Sea coast in the middle of the tail."],
      ["Okayama Prefecture", "Inland Sea coast west of Hyōgo, east of Hiroshima."],
      ["Tottori Prefecture", "The least populous prefecture, on the Sea of Japan. Sand dunes."],
      ["Shimane Prefecture", "Long Sea of Japan coast west of Tottori. Izumo."],
      ["Yamaguchi Prefecture", "The western tip of Honshū, facing Kyūshū."]]],
    ["Shikoku", "Four prefectures, one island. North coast: Kagawa (the smallest) and Ehime (west). Tokushima on the east; Kōchi along the whole south.", [
      ["Kōchi Prefecture", "The whole south coast of Shikoku, curved like a bow."],
      ["Ehime Prefecture", "Shikoku's north-west, reaching toward Kyūshū. Matsuyama."],
      ["Kagawa Prefecture", "Japan's smallest prefecture, on Shikoku's north-east coast."],
      ["Tokushima Prefecture", "Shikoku's east side."]]],
    ["Kyūshū & Okinawa", "Fukuoka on top, Saga and Nagasaki to the west, Ōita to the east. Middle row: Kumamoto (west), Miyazaki (east). Kagoshima at the bottom, Okinawa far south.", [
      ["Fukuoka Prefecture", "North Kyūshū, facing Honshū. Fukuoka city."],
      ["Saga Prefecture", "Small, west of Fukuoka."],
      ["Nagasaki Prefecture", "The ragged far west, full of islands."],
      ["Ōita Prefecture", "North-east Kyūshū; Beppu's hot springs."],
      ["Kumamoto Prefecture", "West-central Kyūshū; Mount Aso."],
      ["Miyazaki Prefecture", "East coast below Ōita."],
      ["Kagoshima Prefecture", "The southern tip, with the Sakurajima volcano."],
      ["Okinawa Prefecture", "Island chain far to the south, toward Taiwan."]]]
  ]
},
"Italy": {
  intro: "Use the boot. The north is a row of regions across the top. Down the leg the west coast (Tuscany, Lazio, Campania) and east coast (Marche, Abruzzo, Molise, Apulia) face each other. Calabria is the toe, Apulia the heel, and the toe is kicking Sicily. Sardinia sits off to the west.",
  groups: [
    ["North-west", "Aosta Valley is the tiny top-left corner inside Piedmont. Liguria is the thin coastal arc below Piedmont; Lombardy (Milan) is east of Piedmont.", [
      ["Piedmont", "'Foot of the mountains': the north-west. Turin."],
      ["Aosta Valley", "The tiny top-left corner against France and Switzerland. Mont Blanc."],
      ["Liguria", "The thin arc of the Riviera around Genoa."],
      ["Lombardy", "North-center, with Milan and the lakes (Como, Garda)."]]],
    ["North-east", "Trentino-South Tyrol is in the mountains on Austria; Veneto (Venice) below it; Friuli-Venezia Giulia in the far corner; Emilia-Romagna is the wide band across the top of the leg.", [
      ["Veneto", "North-east, with Venice and Verona."],
      ["Trentino-South Tyrol", "Mountains at the top center against Austria. Bolzano, Trento."],
      ["Friuli-Venezia Giulia", "The far north-east corner, on Slovenia. Trieste."],
      ["Emilia-Romagna", "The wide band across the top of the leg to the Adriatic. Bologna."]]],
    ["Center", "West coast Tuscany then Lazio; landlocked Umbria between them; east coast Marche, Abruzzo, little Molise.", [
      ["Tuscany", "West coast under Emilia-Romagna. Florence, Pisa, Siena."],
      ["Lazio", "West coast around Rome."],
      ["Umbria", "The landlocked 'green heart'. Perugia."],
      ["Marche", "East coast across from Tuscany. Ancona."],
      ["Abruzzo", "East coast below Marche, the high Apennines."],
      ["Molise", "Small region below Abruzzo."]]],
    ["South & islands", "Campania (Naples) on the shin, Apulia the heel, Basilicata the instep, Calabria the toe, Sicily the ball being kicked, Sardinia off to the west.", [
      ["Sicily", "The big triangular island at the toe."],
      ["Sardinia", "The big island west of the boot, south of Corsica."],
      ["Campania", "West coast south of Lazio. Naples, Vesuvius, Amalfi."],
      ["Apulia", "The heel and spur of the boot along the Adriatic. Bari."],
      ["Calabria", "The toe."],
      ["Basilicata", "The instep between Campania, Apulia and Calabria. Matera."]]]
  ]
},
"Spain": {
  intro: "Spain is a square. The north coast is a row of small regions; the two Castiles fill the middle with Madrid between them; Andalusia is the whole south; the Mediterranean side runs Catalonia, Valencia, Murcia. Two island groups sit offshore.",
  groups: [
    ["The north", "Left to right along the top: Galicia, Asturias, Cantabria, Basque Country. Navarre and tiny La Rioja sit below them; Aragon is the tall one reaching the Pyrenees.", [
      ["Galicia", "The green north-west corner above Portugal. Santiago de Compostela."],
      ["Asturias", "North coast east of Galicia. Oviedo."],
      ["Cantabria", "Small north-coast region between Asturias and the Basque Country. Santander."],
      ["Basque Country", "On the Bay of Biscay near France. Bilbao, San Sebastián."],
      ["Navarre", "Below the Basque Country, up against the Pyrenees. Pamplona."],
      ["La Rioja", "Tiny wine region on the Ebro, below Navarre."],
      ["Aragon", "Tall region from the Pyrenees south along the Ebro. Zaragoza."]]],
    ["The center", "Castile and León is the north half of the plateau, Castilla–La Mancha the south half, and Madrid is the small triangle between them. Extremadura is the west, on Portugal.", [
      ["Castile and León", "The biggest region, the north half of the plateau. Valladolid, Salamanca, Burgos."],
      ["Community of Madrid", "The capital's small triangle in the very middle."],
      ["Castilla–La Mancha", "The south half of the plateau. Toledo; Don Quixote country."],
      ["Extremadura", "The west, on Portugal. Mérida, Cáceres."]]],
    ["Mediterranean & south", "Down the Mediterranean: Catalonia, Valencia, Murcia. Andalusia is the whole south. The Balearics are in the Mediterranean; the Canaries off Morocco.", [
      ["Andalusia", "The whole south, from Portugal to Murcia. Seville, Málaga, Granada."],
      ["Catalonia", "North-east corner on France and the Mediterranean. Barcelona."],
      ["Valencian Community", "Long Mediterranean strip under Catalonia. Valencia, Alicante."],
      ["Region of Murcia", "Small south-east region under Valencia."],
      ["Balearic Islands", "Mallorca, Menorca and Ibiza in the Mediterranean."],
      ["Canary Islands", "Volcanic islands off Morocco, far to the south-west."]]]
  ]
},
"France": {
  intro: "Thirteen mainland regions form a ring around Paris (Île-de-France). Learn the northern half of the ring, then the southern half. Corsica is the island.",
  groups: [
    ["The north", "Paris in the middle. Around it clockwise from the top: Hauts-de-France, Grand Est, then Centre-Val de Loire below, Pays de la Loire, Brittany (the peninsula) and Normandy.", [
      ["Île-de-France", "The Paris region: small, in the north-center."],
      ["Hauts-de-France", "'Upper France': the top, along Belgium and the Channel. Lille, Calais."],
      ["Grand Est", "The north-east, on Belgium, Luxembourg, Germany. Strasbourg, Reims."],
      ["Normandy", "Channel coast west of Hauts-de-France, with the Cotentin peninsula. Rouen, the D-Day beaches."],
      ["Brittany", "The peninsula pointing west into the Atlantic. Rennes, Brest."],
      ["Pays de la Loire", "Below Brittany at the mouth of the Loire. Nantes."],
      ["Centre-Val de Loire", "South of Paris, the Loire châteaux. Orléans, Tours."]]],
    ["The south", "The big three across the south: Nouvelle-Aquitaine (Atlantic), Occitanie (Pyrenees to the Rhône), Provence (Riviera). Above them: Auvergne-Rhône-Alpes and Bourgogne–Franche-Comté. Corsica offshore.", [
      ["Nouvelle-Aquitaine", "The big south-west, down the Atlantic to Spain. Bordeaux."],
      ["Occitanie", "The south, from the Pyrenees to the Rhône. Toulouse, Montpellier."],
      ["Provence-Alpes-Côte d'Azur", "The south-east corner on the Mediterranean and Italy. Marseille, Nice."],
      ["Auvergne-Rhône-Alpes", "The Alps and the Massif Central, above Provence. Lyon."],
      ["Bourgogne–Franche-Comté", "East-center under Grand Est, on Switzerland. Dijon, Burgundy wine."],
      ["Corsica", "The mountainous island south-east of the mainland, above Sardinia."]]]
  ]
},
"Argentina": {
  intro: "Long and tapering. The north is crowded with small provinces; Patagonia is five big ones stacked top to bottom. Learn it in four bands from the top down.",
  groups: [
    ["North-west", "Up against the Andes: Jujuy at the top, Salta wrapping it, then Catamarca and La Rioja down the Chilean side, with little Tucumán and flat Santiago del Estero to the east.", [
      ["Salta", "Big north-west province that wraps around Jujuy."],
      ["Jujuy", "The very top-left, on Bolivia and Chile. The colorful Quebrada de Humahuaca."],
      ["Tucumán", "The smallest province, south of Salta."],
      ["Catamarca", "South of Salta, against Chile, west of Tucumán."],
      ["Santiago del Estero", "Flat province east of Tucumán."],
      ["La Rioja", "South of Catamarca, against Chile."]]],
    ["North-east", "Along the rivers: Formosa and Chaco on top, Misiones the finger poking up between Paraguay and Brazil, then Corrientes and Entre Ríos ('between rivers') going down. Santa Fe is west of them.", [
      ["Misiones", "The thin finger between Paraguay and Brazil. Iguazú Falls."],
      ["Formosa", "Top, on the Paraguay border."],
      ["Chaco", "Under Formosa."],
      ["Corrientes", "Between the Paraná and Uruguay rivers, under Misiones."],
      ["Entre Ríos", "'Between rivers': under Corrientes, across from Uruguay."],
      ["Santa Fe", "Tall province along the Paraná, west of Entre Ríos. Rosario."]]],
    ["Center & Cuyo", "Wine country on the Andes (San Juan, Mendoza) with square San Luis beside them; big Córdoba in the middle; Buenos Aires Province on the coast with the capital city; La Pampa below Córdoba.", [
      ["Buenos Aires Province", "The pampas south of the Río de la Plata. La Plata, Mar del Plata."],
      ["Buenos Aires (city)", "The capital, a small dot on the Río de la Plata."],
      ["Córdoba", "Big central province; Córdoba city is Argentina's second."],
      ["Mendoza", "Andes wine country with Aconcagua, the highest peak in the Americas."],
      ["San Juan", "Andes province between La Rioja and Mendoza."],
      ["San Luis", "Square-ish province east of Mendoza."],
      ["La Pampa", "Square, south of Córdoba and San Luis."]]],
    ["Patagonia", "Five stacked bands from top to bottom: Neuquén (the triangle on Chile), Río Negro, Chubut, Santa Cruz, then the island of Tierra del Fuego. 'No Real Chef Serves Tea.'", [
      ["Neuquén", "Northern Patagonia, the triangle against Chile."],
      ["Río Negro", "Wide band from the Andes to the Atlantic. Bariloche."],
      ["Chubut", "Middle Patagonia. Península Valdés."],
      ["Santa Cruz", "Southern Patagonia. Perito Moreno glacier."],
      ["Tierra del Fuego", "The island at the bottom. Ushuaia."]]]
  ]
},
"South Africa": {
  intro: "Nine provinces. Northern Cape is the big dry west. The coast goes Western Cape, Eastern Cape, KwaZulu-Natal. Inland: Free State in the middle, North West above it, tiny Gauteng (Johannesburg), Limpopo at the top and Mpumalanga on the east.",
  groups: [
    ["South Africa", "Coast first (Western Cape, Eastern Cape, KwaZulu-Natal), then the inland ring: Northern Cape, Free State, North West, Gauteng, Limpopo, Mpumalanga.", [
      ["Northern Cape", "The biggest: the dry north-west on Namibia and Botswana."],
      ["Western Cape", "The south-west corner. Cape Town."],
      ["Eastern Cape", "The south-east coast. Gqeberha (Port Elizabeth)."],
      ["KwaZulu-Natal", "The east coast on the Indian Ocean, next to Lesotho. Durban."],
      ["Free State", "The center, on Lesotho's west side. Bloemfontein."],
      ["North West", "Inland north, on Botswana."],
      ["Gauteng", "Tiny but the economic heart: Johannesburg and Pretoria."],
      ["Limpopo", "The far north, on Zimbabwe and Botswana."],
      ["Mpumalanga", "The east, on Mozambique and Eswatini. Kruger Park."]]]
  ]
},
"Indonesia": {
  intro: "Don't learn 38 provinces. Learn the islands, west to east: Sumatra (the long diagonal), Java (the thin crowded strip), the small islands east of it, Borneo (called Kalimantan here), Sulawesi (the letter K) and New Guinea's western half (Papua). Most names are just a direction plus the island: once you know the island, North, South, East and West do the rest.",
  groups: [
    ["Java", "The long thin island with the capital, west to east: Banten, Jakarta, West Java, Central Java with little Yogyakarta under it, East Java.", [
      ["Jakarta", "The capital: a tiny province on the north coast, near Java's west end."],
      ["Banten", "The western tip of Java, facing Sumatra across the Sunda Strait. Capital Serang."],
      ["West Java", "Wraps around the south and east of Jakarta. Bandung, up in the hills, is the capital."],
      ["Central Java", "The middle of the island. Semarang is on its north coast."],
      ["Yogyakarta", "The small bite out of Central Java's south coast, still ruled by a sultan. Borobudur is just over its border."],
      ["East Java", "The wide east end plus Madura island. Surabaya; Bali is right across the water."]]],
    ["Bali and the south-east chain", "Keep going east from Java: Bali, then West Nusa Tenggara, then East Nusa Tenggara, ending at Timor.", [
      ["Bali", "The small island touching distance from Java's east end. Denpasar."],
      ["West Nusa Tenggara", "The next two islands after Bali: Lombok and Sumbawa. Mataram."],
      ["East Nusa Tenggara", "The far end of the chain: Flores, Sumba and the west half of Timor. Kupang is on Timor."]]],
    ["North half of Sumatra", "Down the diagonal from the top: Aceh, North Sumatra, then West Sumatra on the ocean side and Riau on the Malaysia side.", [
      ["North Sumatra", "Right below Aceh, coast to coast. Lake Toba is in the middle and Medan in the north-east."],
      ["Aceh", "The north-western tip of Sumatra and of all Indonesia. Hit hardest by the 2004 tsunami. Banda Aceh."],
      ["West Sumatra", "The Indian Ocean side, about halfway down. Padang."],
      ["Riau", "The other side of the island from West Sumatra, facing Malaysia and Singapore. Pekanbaru."],
      ["Riau Islands", "The scatter of islands just south of Singapore, and on out into the South China Sea."]]],
    ["South half of Sumatra", "Carry on down: Jambi, South Sumatra, Lampung at the bottom, with Bengkulu as the thin strip on the ocean side.", [
      ["South Sumatra", "The big lowland of the south-east. Palembang, on the Musi River."],
      ["Jambi", "Just north of South Sumatra, below Riau."],
      ["Bengkulu", "The long thin strip on the Indian Ocean side."],
      ["Lampung", "The bottom tip of Sumatra, where the ferries cross to Java."],
      ["Bangka Belitung Islands", "The two big islands off South Sumatra's coast."]]],
    ["Borneo (Kalimantan)", "Indonesia has the southern three quarters of Borneo. Its five provinces are named by the compass, and they really are where the names say.", [
      ["Central Kalimantan", "The middle of the south, a big lowland of rivers and peat swamp. Palangka Raya."],
      ["West Kalimantan", "The west side, under Malaysia's Sarawak. Pontianak sits right on the equator."],
      ["South Kalimantan", "The small south-east corner. Banjarmasin."],
      ["East Kalimantan", "The east coast, with Samarinda and Balikpapan. The planned new capital, Nusantara, is between them."],
      ["North Kalimantan", "The top of the east coast, against Malaysia's Sabah. The newest one here, split from East Kalimantan in 2012."]]],
    ["Sulawesi", "The letter K. The long top arm bends east (Gorontalo, then North Sulawesi at the tip), Central is the joint, and the two bottom legs are South and Southeast.", [
      ["Central Sulawesi", "The joint of the K, where all the arms meet. Palu."],
      ["South Sulawesi", "The left leg. Makassar, the biggest city in eastern Indonesia, is at its foot."],
      ["Southeast Sulawesi", "The right leg, with the islands of Buton and Muna below it. Kendari."],
      ["West Sulawesi", "The thin strip on the west coast, above South Sulawesi. Mamuju."],
      ["Gorontalo", "The middle of the long top arm."],
      ["North Sulawesi", "The tip of the top arm, reaching toward the Philippines. Manado."]]],
    ["Maluku and Papua", "First the Spice Islands (North Maluku, Maluku), then New Guinea's western half: the Bird's Head peninsula has two provinces, the wide body has four.", [
      ["Papua", "The north coast, up to the Papua New Guinea border. Jayapura is right at that border."],
      ["Highland Papua", "The mountains in the middle, with no coast at all. Wamena, in the Baliem Valley."],
      ["South Papua", "The flat bottom of the island. Merauke is in the far south-east corner of Indonesia."],
      ["Central Papua", "West of the highlands, coast to coast. Nabire on the north coast; Puncak Jaya, the country's highest peak."],
      ["West Papua", "The neck and the east side of the Bird's Head. Manokwari."],
      ["Southwest Papua", "The beak: the west end of the Bird's Head and the Raja Ampat islands. Sorong. Not in the south-west of the island, whatever the name says."],
      ["Maluku", "The southern Spice Islands: Seram, Buru, and a long tail toward Australia. Ambon."],
      ["North Maluku", "The northern Spice Islands around Halmahera, which looks like a mini Sulawesi. Sofifi."]]]
  ]
}
};
/* Courses that teach cities instead of states, because the states there aren't worth learning first: MapTap names only the
   country for a Japanese city, and Russia has over 80 regions. isles (optional) are drawn from the prefectures on them.
   guess = what to do with a city you have never heard of: [text, [[clue, where to tap, example], ...]].
   Group = [name, how to remember it, [[city, memory hook], ...], the line to draw: a river in nature.json, or its stops in
   order (cities, also ones from other groups, or [lon, lat])]. bonus: also offer the country's states, after everything else.
   City names must match the data (tools/check_courses.js). */
window.WF_CITY_FIRST = {
"Japan": {
  guess: ["Tap Nagoya. It sits in the middle of Japan's cities, so a blind tap there averages 91 points over the 150 or so smaller Japanese cities in Wayfinder. Any hint of the area does better: Tsuruoka is 90 points from Nagoya and 98 from Sendai. Most names say nothing about where they are, but these endings do:", [
    ["Ends in -betsu", "Hokkaidō", "Noboribetsu, Mombetsu, Ebetsu"],
    ["Ends in -nai", "Usually Hokkaidō", "Wakkanai, Iwanai"],
    ["Ends in -nohe", "Top of Honshū", "Hachinohe, Ninohe"],
    ["No clue at all", "Nagoya", "91 points on average"]]],
  intro: "Skip the prefectures: MapTap only says \"Japan\", so the cities are what counts. Start with the islands, then one line of seven anchor cities from Sapporo down to Fukuoka. Every other city hangs on an anchor or sits on the opposite coast from one.",
  isles: ["Islands", "Top to bottom: Hokkaidō, the long Honshū, little Shikoku tucked under its western end, Kyūshū, and Okinawa far to the south-west. The right part of the right island is already most of the points.", [
    ["Hokkaidō", "The big diamond at the top. Sapporo is in its west.", ["Hokkaidō"]],
    ["Honshū", "The long, bent main island. Tokyo, Nagoya, Ōsaka and Hiroshima are all on it.", ["Aomori", "Akita", "Iwate", "Yamagata", "Miyagi", "Fukushima", "Tokyo", "Kanagawa", "Saitama", "Chiba", "Ibaraki", "Tochigi", "Gunma", "Niigata", "Toyama", "Ishikawa", "Fukui", "Nagano", "Yamanashi", "Shizuoka", "Gifu", "Aichi", "Shiga", "Kyōto", "Ōsaka", "Hyōgo", "Nara", "Wakayama", "Mie", "Hiroshima", "Okayama", "Tottori", "Shimane", "Yamaguchi"]],
    ["Shikoku", "The smallest of the four main islands, tucked under the western end of Honshū.", ["Kōchi", "Ehime", "Kagawa", "Tokushima"]],
    ["Kyūshū", "The last big island, in the south-west, the closest one to Korea. Fukuoka is at its top.", ["Fukuoka", "Saga", "Nagasaki", "Ōita", "Kumamoto", "Miyazaki", "Kagoshima"]],
    ["Okinawa", "The string of small islands far to the south-west, reaching almost to Taiwan.", ["Okinawa"]]]],
  groups: [
    ["Anchor cities", "One line from north to south: Sapporo, Sendai, Tokyo, Nagoya, Ōsaka, Hiroshima, Fukuoka. Say it a few times. Everything else hangs on these seven.", [
      ["Sapporo", "Hokkaidō's big city, in the west of the island."],
      ["Sendai", "On the Pacific side of northern Honshū, about halfway from Tokyo to the top of the island."],
      ["Tokyo", "At the head of Tokyo Bay, where Honshū bends."],
      ["Nagoya", "On the Pacific side at the head of Ise Bay, about two thirds of the way from Tokyo to Ōsaka."],
      ["Ōsaka", "On Ōsaka Bay, at the east end of the Inland Sea."],
      ["Hiroshima", "On the Inland Sea, in the middle of Honshū's western tail."],
      ["Fukuoka", "At the top of Kyūshū, the anchor closest to Korea."]],
      ["Sapporo", "Sendai", "Tokyo", "Nagoya", "Ōsaka", "Hiroshima", "Fukuoka"]],
    ["Around Ōsaka", "Ōsaka is the middle. Kyoto is inland above it, Kōbe along the bay to the west, Wakayama down the coast. Tsu and Gifu lean toward Nagoya.", [
      ["Kyoto", "Inland, north-east of Ōsaka, next to the south end of Lake Biwa."],
      ["Kōbe", "West along Ōsaka Bay, squeezed between the mountains and the sea."],
      ["Wakayama", "Down the coast from Ōsaka, where the bay opens."],
      ["Tsu", "Across the peninsula from Ōsaka, on Ise Bay below Nagoya."],
      ["Gifu", "Inland, just north of Nagoya."]]],
    ["Kyūshū and Okinawa", "Go around Kyūshū like a clock: Kitakyūshū at 12, Ōita at 2, Miyazaki at 4, Kagoshima at 6, Kumamoto and Nagasaki on the left. Naha is off the clock, far away on Okinawa.", [
      ["Kitakyūshū", "The northern tip of Kyūshū, a short bridge away from Honshū."],
      ["Ōita", "The north-east coast of Kyūshū, facing Shikoku."],
      ["Miyazaki", "The south-east coast of Kyūshū, on the open Pacific."],
      ["Kagoshima", "The south end of Kyūshū, on a deep bay with a volcano in it."],
      ["Kumamoto", "The middle of Kyūshū's west side."],
      ["Nagasaki", "The ragged far west of Kyūshū."],
      ["Naha", "On Okinawa, far to the south-west, closer to Taiwan than to Tokyo."]],
      ["Kitakyūshū", "Ōita", "Miyazaki", "Kagoshima", "Kumamoto", "Nagasaki"]],
    ["Sea of Japan coast", "The other coast, from Niigata down to Matsue. Pair each one with what is across Honshū: Niigata with Tokyo, Kanazawa with Nagoya, Tottori with Okayama, Matsue with Hiroshima.", [
      ["Niigata", "On the opposite coast from Tokyo, almost straight north of it."],
      ["Toyama", "On the bay just east of the Noto Peninsula, the hook in the coast."],
      ["Kanazawa", "West of the Noto Peninsula's foot, on the opposite coast from Nagoya."],
      ["Fukui", "Just down from Kanazawa, a little inland."],
      ["Tottori", "On the opposite coast from Okayama, known for its sand dunes."],
      ["Matsue", "On the opposite coast from Hiroshima, beside a lagoon."]],
      ["Niigata", "Toyama", "Kanazawa", "Fukui", "Tottori", "Matsue"]],
    ["Inland Sea and Shikoku", "Okayama is on the Honshū side, and Shikoku has one city on each side: Takamatsu north, Tokushima east, Kōchi south, Matsuyama west.", [
      ["Okayama", "On the Honshū side of the Inland Sea, between Kōbe and Hiroshima."],
      ["Takamatsu", "Shikoku's north coast, straight across the water from Okayama."],
      ["Tokushima", "Shikoku's east coast, across the strait from Wakayama."],
      ["Kōchi", "The middle of Shikoku's south coast, on its big curved bay."],
      ["Matsuyama", "Shikoku's west side, across the water from Hiroshima."]]],
    ["Around Tokyo", "Yokohama is on the bay. Then go around Tokyo inland: Mito north-east, Utsunomiya north, Maebashi north-west, Kōfu west. Nagano is deeper in the mountains, Shizuoka on the coast toward Nagoya.", [
      ["Yokohama", "On Tokyo Bay, just south of Tokyo."],
      ["Mito", "North-east of Tokyo, near the Pacific."],
      ["Utsunomiya", "Inland, straight north of Tokyo."],
      ["Maebashi", "North-west of Tokyo, where the plain meets the mountains."],
      ["Nagano", "In the mountains in the middle of Honshū, on the way to the Sea of Japan."],
      ["Kōfu", "In a mountain basin west of Tokyo, on the north side of Mount Fuji."],
      ["Shizuoka", "On the Pacific coast south-west of Mount Fuji, on the way to Nagoya."]]],
    ["Northern Honshū", "Sendai is the anchor. Aomori is the top. Akita and Morioka sit side by side, and so do Yamagata and Sendai. Fukushima and Iwaki are on the way back to Tokyo.", [
      ["Aomori", "The top of Honshū, on a bay facing Hokkaidō."],
      ["Akita", "On the Sea of Japan coast, straight across from Morioka."],
      ["Morioka", "Inland on the Pacific side, about halfway from Sendai to Aomori."],
      ["Yamagata", "Just over the mountains west of Sendai."],
      ["Fukushima", "Inland, south-west of Sendai on the way to Tokyo."],
      ["Iwaki", "On the Pacific, between Mito and Sendai."]]],
    ["Hokkaidō", "Sapporo is the anchor. Hakodate is on the tail that points at Honshū, Tomakomai right below Sapporo, Asahikawa in the middle, Kushiro out east.", [
      ["Hakodate", "On the south-western tail of the island, facing Honshū."],
      ["Tomakomai", "On the south coast, just below Sapporo."],
      ["Asahikawa", "Inland, in the middle of the island."],
      ["Kushiro", "On the Pacific coast in the east."]]]
  ]
},
"Russia": {
  guess: ["Read the region under the name and tap its main city. That averages 95 points over the 200 or so smaller Russian cities in Wayfinder, against 79 for a blind tap on Moscow. Most regions carry their city's name (Samara Oblast, Perm Krai). These don't:", [
    ["Sverdlovsk", "Yekaterinburg"], ["Tatarstan", "Kazan"], ["Bashkortostan", "Ufa"], ["Udmurt Republic", "Izhevsk"], ["Leningrad", "St. Petersburg"], ["Karelia", "Petrozavodsk"], ["Dagestan", "Makhachkala"], ["Chechen Republic", "Grozny"], ["North Ossetia", "Vladikavkaz"],
    ["Khanty-Mansi", "Surgut"], ["Altai Krai", "Barnaul"], ["Buryatia", "Ulan-Ude"], ["Zabaykalsky Krai", "Chita"], ["Amur", "Blagoveshchensk"], ["Primorsky Krai", "Vladivostok"], ["Sakha", "Yakutsk"], ["Chukotka", "Anadyr"], ["No region you know", "Kazan", "80 points on average"]]],
  bonus: "MapTap shows the region under a Russian city, but you never need it to place the city, and many are simply named after it (Samara is in Samara Oblast). Only if you feel like it.",
  intro: "Forget the 80-plus regions and follow three lines: seven anchor cities from Kaliningrad to Vladivostok, the Volga from Tver down to the Caspian, and the Trans-Siberian Railway from Moscow to the Pacific. Most of Russia's big cities are on one of them.",
  groups: [
    ["Anchor cities", "One line from west to east: Kaliningrad, St. Petersburg, Moscow, Yekaterinburg, Novosibirsk, Irkutsk, Vladivostok. Two seas, the capital, the Urals, the middle, the lake, the Pacific.", [
      ["Kaliningrad", "Cut off from the rest of Russia, on the Baltic between Poland and Lithuania."],
      ["St. Petersburg", "At the end of the Gulf of Finland, next to Finland and Estonia."],
      ["Moscow", "The middle of European Russia. Everything in the west is measured from here."],
      ["Yekaterinburg", "Just past the Ural Mountains, where Asia begins."],
      ["Novosibirsk", "On the Ob River, north of the eastern end of Kazakhstan."],
      ["Irkutsk", "By the south end of Lake Baikal, above Mongolia."],
      ["Vladivostok", "The far south-east corner, on the Sea of Japan beside China and North Korea."]],
      ["Kaliningrad", "St. Petersburg", "Moscow", "Yekaterinburg", "Novosibirsk", "Irkutsk", [123.94, 53.98], [132.92, 48.79], "Vladivostok"]],
    ["Upper Volga", "The river starts north-west of Moscow and runs east above it: Tver, Yaroslavl, Nizhny Novgorod, Kazan. At Kazan it turns south.", [
      ["Tver", "The first big city on the Volga, between Moscow and St. Petersburg."],
      ["Yaroslavl", "On the river's northern bend, north-east of Moscow."],
      ["Nizhny Novgorod", "Straight east of Moscow, where the Oka joins the Volga."],
      ["Kazan", "Where the Volga stops running east and turns south."]], "Volga"],
    ["Lower Volga", "From Kazan the river runs south to the Caspian: Ulyanovsk, Samara, Saratov, Volgograd, Astrakhan.", [
      ["Ulyanovsk", "The first big city downriver from Kazan."],
      ["Samara", "On the tip of a sharp loop, the river's easternmost big city."],
      ["Saratov", "About halfway from Samara to Volgograd."],
      ["Volgograd", "Where the Volga comes close to the Don and turns south-east."],
      ["Astrakhan", "In the delta, just before the Caspian Sea."]], "Volga"],
    ["Trans-Siberian: to Krasnoyarsk", "All aboard in Moscow. Kirov and Perm come before the Urals, Yekaterinburg after them, then Tyumen, Omsk, Novosibirsk and Krasnoyarsk.", [
      ["Kirov", "Between the Volga and the Urals, north of Kazan."],
      ["Perm", "On the Kama River, the last big city before the Urals."],
      ["Tyumen", "The first big stop in Siberia, just east of Yekaterinburg."],
      ["Omsk", "On the Irtysh River right above Kazakhstan, between Tyumen and Novosibirsk."],
      ["Krasnoyarsk", "On the Yenisei River, the next big stop after Novosibirsk."]],
      ["Moscow", [40.4, 56.13], [44.0, 56.3], "Kirov", "Perm", "Yekaterinburg", "Tyumen", "Omsk", "Novosibirsk", "Krasnoyarsk"]],
    ["Trans-Siberian: to the Pacific", "From Irkutsk the train goes around Lake Baikal to Ulan-Ude, on to Chita, over the top of China to Khabarovsk, and down to Vladivostok. Blagoveshchensk is a short branch off the line, on the Amur.", [
      ["Ulan-Ude", "Just across Lake Baikal from Irkutsk."],
      ["Chita", "The next big stop after Ulan-Ude, near where Mongolia meets China."],
      ["Blagoveshchensk", "On the Amur River, looking across at China."],
      ["Khabarovsk", "On the Amur, where the railway turns south to Vladivostok."]],
      ["Krasnoyarsk", "Irkutsk", [103.72, 51.65], [105.12, 51.55], "Ulan-Ude", "Chita", [123.94, 53.98], [127.68, 52.0], [128.47, 50.92], [132.92, 48.79], "Khabarovsk", [133.4, 45.47], "Vladivostok"]],
    ["South and Caucasus", "From Moscow straight down: Voronezh, then Rostov-on-Don. Krasnodar and Sochi are by the Black Sea. Along the mountains toward the Caspian: Vladikavkaz, Grozny, Makhachkala.", [
      ["Voronezh", "About halfway from Moscow to Rostov-on-Don."],
      ["Rostov-on-Don", "Where the Don reaches the Sea of Azov, next to Ukraine."],
      ["Krasnodar", "South of Rostov, a little inland from the Black Sea."],
      ["Sochi", "On the Black Sea beach, just before Georgia."],
      ["Vladikavkaz", "At the foot of the Caucasus, right above Georgia."],
      ["Grozny", "Between Vladikavkaz and the Caspian."],
      ["Makhachkala", "On the Caspian coast."]],
      ["Moscow", "Voronezh", "Rostov-on-Don", "Krasnodar", "Sochi"]],
    ["The north", "St. Petersburg is the anchor. Pskov and Veliky Novgorod are below it. Petrozavodsk and then Murmansk are above it. Vologda and Arkhangelsk are due north from Moscow, and Vorkuta is far out by the Urals.", [
      ["Pskov", "By the Estonian border, south-west of St. Petersburg."],
      ["Veliky Novgorod", "Just south of St. Petersburg, on the way to Moscow."],
      ["Petrozavodsk", "On Lake Onega, north-east of St. Petersburg."],
      ["Murmansk", "The top of the map, by Norway and Finland."],
      ["Arkhangelsk", "By the White Sea, almost straight north of Moscow."],
      ["Vologda", "North of Moscow, on the way to Arkhangelsk."],
      ["Vorkuta", "Above the Arctic Circle, at the north end of the Urals."]]],
    ["The Urals", "Yekaterinburg and Perm are the anchors. Chelyabinsk is below Yekaterinburg. Izhevsk and Ufa are on the European side, Magnitogorsk in the southern hills, Orenburg at the bottom by Kazakhstan.", [
      ["Izhevsk", "Between Kazan and Perm."],
      ["Ufa", "West of the southern Urals, between Samara and Chelyabinsk."],
      ["Chelyabinsk", "On the Asian side, straight south of Yekaterinburg."],
      ["Magnitogorsk", "In the southern Urals, south-west of Chelyabinsk."],
      ["Orenburg", "On the Ural River, right above Kazakhstan."]]],
    ["Around Moscow", "Go around Moscow like a clock: Vladimir at 3, Ryazan at 4, Tula at 6, Smolensk at 9. Bryansk, Kursk and Belgorod are further out, toward Ukraine.", [
      ["Vladimir", "East of Moscow, on the way to Nizhny Novgorod."],
      ["Ryazan", "South-east of Moscow."],
      ["Tula", "Straight south of Moscow."],
      ["Smolensk", "West of Moscow, almost in Belarus."],
      ["Bryansk", "South-west of Moscow, by the corner of Belarus and Ukraine."],
      ["Kursk", "South of Moscow past Tula, near Ukraine."],
      ["Belgorod", "Below Kursk, right at the Ukrainian border."]]],
    ["Siberia off the railway", "Tomsk and Barnaul are next to Novosibirsk, one above and one below. Surgut is the oil city straight north of Omsk. Norilsk is up in the Arctic.", [
      ["Tomsk", "Just north-east of Novosibirsk."],
      ["Barnaul", "Up the Ob, just south of Novosibirsk."],
      ["Surgut", "On the Ob, in the oil country straight north of Omsk."],
      ["Norilsk", "Far above the Arctic Circle, near the lower Yenisei."]]],
    ["The Far East", "Yakutsk is alone in the middle. The others are on the sea: Yuzhno-Sakhalinsk above Japan, Magadan at the top of the Sea of Okhotsk, Petropavlovsk on Kamchatka, Anadyr facing Alaska.", [
      ["Yakutsk", "Alone in the middle of the Far East, on the Lena River."],
      ["Yuzhno Sakhalinsk", "The south end of Sakhalin, the long island above Japan."],
      ["Magadan", "On the north coast of the Sea of Okhotsk."],
      ["Petropavlovsk-Kamchatsky", "On the Pacific side of the Kamchatka peninsula."],
      ["Anadyr", "The last corner of Russia, facing Alaska."]]]
  ]
}
};
