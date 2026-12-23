/* Wayfinder Daily: the cities each round can ask, from ones everybody knows (round 1) to ones almost nobody does (round 5).
   Sorted by hand by how well known a city is, not by size: Reykjavík is easier than Zibo.
   rounds: one { country: "City, City" } per round, names as in data/geo.json and data/places.json (commas left out).
   The question shows the city and its country (its state too, but only in some countries), so never list a name with brackets, such as "Portland (Maine)".
   tools/check_daily.js finds typos and cities listed twice; run it after editing. */
window.WF_DAILY = {
// Days are counted from here. Moving it, or changing the lists, changes which cities come up on every day not yet played.
start: "2026-12-01",
rounds: [
{ // 1: world famous
  "Argentina": "Buenos Aires", "Australia": "Sydney, Melbourne", "Austria": "Vienna", "Belgium": "Brussels", "Brazil": "Rio de Janeiro, São Paulo", "Canada": "Toronto, Vancouver, Montréal",
  "Chile": "Santiago", "China": "Beijing, Shanghai", "Colombia": "Bogota", "Cuba": "Havana", "Czechia": "Prague", "Egypt": "Cairo", "Finland": "Helsinki", "France": "Paris", "Germany": "Berlin",
  "Greece": "Athens", "Hong Kong S.A.R.": "Hong Kong", "Hungary": "Budapest", "Iceland": "Reykjavík", "India": "Mumbai, New Delhi", "Indonesia": "Jakarta", "Iran": "Tehran", "Iraq": "Baghdad",
  "Ireland": "Dublin", "Israel": "Jerusalem", "Italy": "Rome, Venice", "Japan": "Tokyo", "Kenya": "Nairobi", "Mexico": "Mexico City", "Netherlands": "Amsterdam", "New Zealand": "Auckland",
  "Norway": "Oslo", "Peru": "Lima", "Philippines": "Manila", "Poland": "Warsaw", "Portugal": "Lisbon", "Russia": "Moscow", "Singapore": "Singapore", "South Africa": "Cape Town",
  "South Korea": "Seoul", "Spain": "Madrid, Barcelona", "Sweden": "Stockholm", "Switzerland": "Geneva, Zürich", "Thailand": "Bangkok", "Turkey": "Istanbul", "Ukraine": "Kyiv",
  "United Arab Emirates": "Dubai", "United Kingdom": "London", "United States": "New York, Los Angeles, Chicago, Miami, San Francisco, Las Vegas, Washington D.C., Boston, Seattle, New Orleans, Houston", "Vietnam": "Hanoi"
},
{ // 2: well known
  "Afghanistan": "Kabul", "Algeria": "Algiers", "Armenia": "Yerevan", "Australia": "Brisbane, Perth, Canberra", "Azerbaijan": "Baku", "Bangladesh": "Dhaka", "Belarus": "Minsk", "Bolivia": "La Paz",
  "Bosnia and Herzegovina": "Sarajevo", "Brazil": "Brasília", "Bulgaria": "Sofia", "Cambodia": "Phnom Penh", "Canada": "Ottawa, Calgary, Québec", "China": "Guangzhou, Shenzhen", "Colombia": "Medellín",
  "Costa Rica": "San José", "Croatia": "Zagreb", "DR Congo": "Kinshasa", "Ecuador": "Quito", "Egypt": "Alexandria", "Estonia": "Tallinn", "Ethiopia": "Addis Ababa", "France": "Marseille, Nice",
  "Georgia": "Tbilisi", "Germany": "Munich, Hamburg, Frankfurt", "Ghana": "Accra", "India": "Kolkata, Bengaluru, Chennai", "Israel": "Tel Aviv", "Italy": "Milan, Naples, Florence", "Jamaica": "Kingston",
  "Japan": "Ōsaka, Kyoto, Hiroshima", "Jordan": "Amman", "Latvia": "Riga", "Lebanon": "Beirut", "Libya": "Tripoli", "Lithuania": "Vilnius", "Malaysia": "Kuala Lumpur", "Mexico": "Cancún, Tijuana, Guadalajara",
  "Mongolia": "Ulaanbaatar", "Morocco": "Casablanca, Marrakesh", "Nepal": "Kathmandu", "New Zealand": "Wellington", "Nigeria": "Lagos", "North Korea": "Pyongyang", "Pakistan": "Karachi, Islamabad",
  "Panama": "Panama City", "Poland": "Kraków", "Qatar": "Doha", "Romania": "Bucharest", "Russia": "St. Petersburg", "Saudi Arabia": "Riyadh", "Senegal": "Dakar", "Serbia": "Belgrade", "Slovakia": "Bratislava",
  "South Africa": "Johannesburg", "Spain": "Seville, Valencia", "Sri Lanka": "Colombo", "Syria": "Damascus", "Taiwan": "Taipei", "Tunisia": "Tunis", "Turkey": "Ankara", "Uganda": "Kampala",
  "United Arab Emirates": "Abu Dhabi", "United Kingdom": "Edinburgh, Manchester, Liverpool, Glasgow, Belfast",
  "United States": "Dallas, Philadelphia, Atlanta, Denver, San Diego, Phoenix, Detroit, Honolulu, Nashville, Orlando", "Uruguay": "Montevideo", "Venezuela": "Caracas", "Vietnam": "Ho Chi Minh City", "Zimbabwe": "Harare"
},
{ // 3: you have heard of it, but where exactly?
  "Afghanistan": "Kandahar", "Albania": "Tirana", "Angola": "Luanda", "Argentina": "Córdoba, Mendoza, Ushuaia", "Australia": "Adelaide, Darwin, Hobart, Cairns", "Austria": "Salzburg, Innsbruck", "Bahrain": "Manama",
  "Bhutan": "Thimphu", "Bolivia": "Santa Cruz", "Botswana": "Gaborone", "Brazil": "Salvador, Recife, Manaus, Fortaleza, Porto Alegre", "Cameroon": "Yaoundé, Douala", "Canada": "Winnipeg, Edmonton, Halifax",
  "Chile": "Valparaíso", "China": "Wuhan, Chengdu, Nanjing, Chongqing, Harbin", "Colombia": "Cartagena, Cali", "Croatia": "Split", "Cyprus": "Nicosia", "Dominican Republic": "Santo Domingo", "Ecuador": "Guayaquil",
  "Egypt": "Luxor", "El Salvador": "San Salvador", "Fiji": "Suva", "France": "Lyon, Bordeaux, Toulouse, Strasbourg, Nantes", "Germany": "Cologne, Stuttgart, Dresden, Leipzig, Bremen", "Greece": "Thessaloniki",
  "Guatemala": "Guatemala City", "Haiti": "Port-au-Prince", "Honduras": "Tegucigalpa", "India": "Hyderabad, Ahmedabad, Jaipur, Pune, Agra, Varanasi", "Indonesia": "Surabaya, Denpasar", "Iran": "Isfahan, Shiraz",
  "Iraq": "Basra, Mosul", "Ireland": "Cork, Galway", "Italy": "Turin, Palermo, Bologna, Genoa, Verona", "Ivory Coast": "Abidjan", "Japan": "Sapporo, Nagasaki, Fukuoka, Nagoya", "Kazakhstan": "Astana, Almaty",
  "Kenya": "Mombasa", "Kuwait": "Kuwait City", "Kyrgyzstan": "Bishkek", "Laos": "Vientiane", "Madagascar": "Antananarivo", "Maldives": "Malé", "Mali": "Bamako, Timbuktu", "Malta": "Valletta",
  "Mexico": "Acapulco, Monterrey", "Moldova": "Chișinău", "Morocco": "Rabat, Tangier", "Mozambique": "Maputo", "Myanmar": "Yangon, Mandalay", "Namibia": "Windhoek", "Netherlands": "Rotterdam, The Hague",
  "New Zealand": "Christchurch", "Nicaragua": "Managua", "Nigeria": "Abuja, Kano", "North Macedonia": "Skopje", "Norway": "Bergen", "Oman": "Muscat", "Pakistan": "Lahore", "Papua New Guinea": "Port Moresby",
  "Paraguay": "Asunción", "Peru": "Cusco", "Philippines": "Cebu, Davao", "Poland": "Gdańsk, Wrocław", "Portugal": "Porto", "Puerto Rico": "San Juan", "Russia": "Vladivostok, Kazan, Novosibirsk, Volgograd, Sochi",
  "Rwanda": "Kigali", "Saudi Arabia": "Jeddah, Medina", "Slovenia": "Ljubljana", "Somalia": "Mogadishu", "South Africa": "Durban, Pretoria", "South Korea": "Busan", "Spain": "Bilbao, Málaga, Zaragoza, Palma",
  "Sudan": "Khartoum", "Sweden": "Malmö", "Switzerland": "Bern, Basel", "Syria": "Aleppo", "Tajikistan": "Dushanbe", "Tanzania": "Dar es Salaam, Zanzibar", "Thailand": "Chiang Mai, Phuket", "The Bahamas": "Nassau",
  "Turkey": "İzmir, Antalya", "Turkmenistan": "Ashgabat", "Ukraine": "Odessa, Lviv, Kharkiv", "United Kingdom": "Cardiff, Leeds, Birmingham, Bristol, Cambridge",
  "United States": "Salt Lake City, Memphis, Anchorage, Portland, Minneapolis, St. Louis, Charlotte, Cleveland, Pittsburgh, Austin, San Antonio, Albuquerque, Buffalo, El Paso, Oklahoma City, Tampa, Cincinnati, Milwaukee",
  "Uzbekistan": "Tashkent, Samarkand", "Vietnam": "Da Nang", "Yemen": "Sanaa", "Zambia": "Lusaka"
},
{ // 4: regional cities and little-known capitals
  "Algeria": "Oran, Constantine", "Argentina": "Rosario, Salta, Mar del Plata", "Australia": "Gold Coast, Townsville, Alice Springs", "Austria": "Graz, Linz", "Bangladesh": "Sylhet", "Belarus": "Brest", "Belize": "Belize City",
  "Benin": "Cotonou", "Bolivia": "Sucre, Cochabamba, Potosí", "Brazil": "Belém, Natal, Curitiba, Belo Horizonte, Goiânia, Florianópolis", "Brunei": "Bandar Seri Begawan", "Bulgaria": "Plovdiv, Varna", "Burkina Faso": "Ouagadougou",
  "Burundi": "Bujumbura", "Cambodia": "Siem Reap", "Canada": "Regina, St. John's, Victoria, Saskatoon, Yellowknife", "Central African Republic": "Bangui", "Chad": "N'Djamena", "Chile": "Antofagasta, Punta Arenas",
  "China": "Ürümqi, Lhasa, Kunming, Qingdao, Tianjin, Hangzhou, Xiamen, Guilin", "Colombia": "Barranquilla, Santa Marta", "Croatia": "Zadar, Dubrovnik", "Cuba": "Santiago de Cuba, Guantánamo",
  "Czechia": "Brno, Ostrava", "DR Congo": "Lubumbashi, Goma, Kisangani", "Denmark": "Aalborg, Odense", "East Timor": "Dili", "Ecuador": "Cuenca", "Egypt": "Aswan, Suez", "Eritrea": "Asmara", "Estonia": "Tartu", "Finland": "Tampere, Turku, Oulu",
  "France": "Montpellier, Grenoble, Lille, Dijon, Rennes, Le Havre", "Gabon": "Libreville", "Georgia": "Batumi", "Germany": "Hanover, Kiel, Freiburg, Rostock, Heidelberg", "Ghana": "Kumasi", "Greenland": "Nuuk", "Guinea": "Conakry",
  "Guyana": "Georgetown", "Honduras": "San Pedro Sula", "Hungary": "Debrecen, Szeged", "Iceland": "Akureyri", "India": "Lucknow, Kanpur, Nagpur, Surat, Kochi, Bhopal, Amritsar, Srinagar", "Indonesia": "Bandung, Medan, Makassar, Yogyakarta, Banda Aceh",
  "Iran": "Tabriz, Mashhad", "Iraq": "Kirkuk, Najaf", "Ireland": "Limerick", "Israel": "Haifa", "Italy": "Bari, Cagliari, Catania, Trieste, Pescara", "Ivory Coast": "Yamoussoukro", "Jamaica": "Montego Bay",
  "Japan": "Naha, Sendai, Kagoshima, Kanazawa, Niigata, Nagano", "Kenya": "Kisumu", "Liberia": "Monrovia", "Lithuania": "Kaunas", "Malawi": "Lilongwe", "Malaysia": "Kota Kinabalu, Kuching, Johor Bahru",
  "Mauritania": "Nouakchott", "Mauritius": "Port Louis", "Mexico": "Mérida, Oaxaca, Chihuahua, Mazatlán, Veracruz, Puebla", "Montenegro": "Podgorica", "Morocco": "Agadir, Fez", "Mozambique": "Beira", "Myanmar": "Naypyidaw", "Nepal": "Pokhara",
  "Netherlands": "Eindhoven, Groningen, Maastricht", "New Caledonia": "Nouméa", "New Zealand": "Dunedin, Queenstown, Napier", "Niger": "Niamey", "Nigeria": "Ibadan, Port Harcourt", "Norway": "Trondheim, Tromsø, Stavanger",
  "Pakistan": "Peshawar, Quetta, Faisalabad", "Peru": "Arequipa, Iquitos", "Philippines": "Zamboanga, Iloilo", "Poland": "Łódź, Szczecin, Lublin, Poznań", "Portugal": "Coimbra, Braga, Funchal",
  "Romania": "Cluj-Napoca, Timișoara, Constanța", "Russia": "Yekaterinburg, Murmansk, Irkutsk, Omsk, Samara, Kaliningrad", "Samoa": "Apia", "Serbia": "Novi Sad, Niš", "Sierra Leone": "Freetown", "Solomon Islands": "Honiara",
  "Somaliland": "Hargeisa", "South Africa": "Bloemfontein, Kimberley", "South Korea": "Daegu, Jeju", "South Sudan": "Juba", "Spain": "Vigo, Murcia, Cádiz, San Sebastián, Alicante", "Sri Lanka": "Kandy, Jaffna", "Suriname": "Paramaribo",
  "Sweden": "Uppsala, Umeå", "Switzerland": "Lausanne, Lugano", "Taiwan": "Kaohsiung", "Tanzania": "Arusha, Dodoma", "Togo": "Lomé", "Tunisia": "Sfax", "Turkey": "Bursa, Trabzon, Konya, Adana", "Ukraine": "Dnipro, Donetsk, Mariupol",
  "United Kingdom": "Aberdeen, Inverness, Norwich, Plymouth, Swansea, York",
  "United States": "Boise, Omaha, Des Moines, Tulsa, Knoxville, Spokane, Reno, Tucson, Fresno, Little Rock, Baton Rouge, Chattanooga, Corpus Christi, Wichita, Madison, Grand Rapids, Syracuse, Savannah, Duluth, Sioux Falls, Billings, Fairbanks",
  "Uzbekistan": "Bukhara", "Venezuela": "Maracaibo", "Vietnam": "Hue, Haiphong, Nha Trang", "Yemen": "Aden", "Zimbabwe": "Bulawayo"
},
{ // 5: the ones that decide it
  "Afghanistan": "Mazar-i-Sharif, Herat, Bamian", "Albania": "Shkodër, Gjirokastër", "Algeria": "Tamanrasset, Ghardaia, Annaba", "Angola": "Huambo, Lubango", "Argentina": "Neuquén, Posadas, Comodoro Rivadavia, Puerto Madryn, Río Gallegos, Tandil",
  "Armenia": "Gyumri", "Aruba": "Oranjestad", "Australia": "Kalgoorlie, Mount Isa, Broken Hill, Rockhampton, Launceston, Geraldton", "Azerbaijan": "Ganca, Lankaran", "Bangladesh": "Khulna, Rajshahi", "Belarus": "Vitsyebsk, Pinsk",
  "Benin": "Parakou", "Bolivia": "Tarija, Riberalta", "Bosnia and Herzegovina": "Banja Luka, Tuzla", "Botswana": "Maun, Francistown", "Brazil": "Cuiabá, Porto Seguro, Santarém, Boa Vista, Teresina, Ilhéus, Passo Fundo", "Bulgaria": "Burgas, Ruse",
  "Burkina Faso": "Bobo Dioulasso", "Cambodia": "Battambang", "Cameroon": "Garoua, Bamenda", "Canada": "Thunder Bay, Whitehorse, Iqaluit, Moncton, Fort McMurray, Kelowna, Prince George, Charlottetown, Medicine Hat", "Cape Verde": "Mindelo",
  "Chad": "Abéché, Moundou", "Chile": "Arica, Puerto Montt, Iquique, Calama, Coyhaique", "China": "Lanzhou, Hohhot, Xining, Yichang, Baotou, Sanya, Ordos, Dandong, Wenzhou", "Colombia": "Leticia, Pasto, Bucaramanga, Popayán",
  "Croatia": "Osijek, Pula", "Cuba": "Camagüey, Cienfuegos", "Curaçao": "Willemstad", "Czechia": "Olomouc, Karlovy Vary", "DR Congo": "Mbandaka, Kananga, Matadi", "Denmark": "Esbjerg", "Ecuador": "Loja, Esmeraldas", "Egypt": "Hurghada, El Arish",
  "Equatorial Guinea": "Bata", "Ethiopia": "Dire Dawa, Gondar, Mekele", "Finland": "Rovaniemi, Vaasa, Kuopio, Joensuu", "France": "Limoges, Perpignan, Brest, Ajaccio, Clermont-Ferrand, Besançon, Le Mans", "Georgia": "Kutaisi",
  "Germany": "Lübeck, Erfurt, Kassel, Trier, Regensburg", "Ghana": "Tamale", "Greece": "Ioanina, Volos, Kavala, Kalamata", "Greenland": "Tasiilaq, Sisimiut", "Guinea": "Kankan", "Hungary": "Pécs, Miskolc", "Iceland": "Höfn, Ísafjörður",
  "India": "Imphal, Jodhpur, Raipur, Guwahati, Leh, Coimbatore, Gwalior, Ranchi", "Indonesia": "Manado, Ambon, Kupang, Pontianak, Jayapura, Padang, Balikpapan", "Iran": "Zahedan, Kerman, Yazd, Rasht", "Italy": "Perugia, Lecce, Trento, Sassari, Bergamo",
  "Ivory Coast": "Bouaké, Korhogo", "Japan": "Kushiro, Tottori-shi, Matsue, Kōchi, Aomori, Asahikawa", "Kazakhstan": "Aktau, Semey, Shymkent, Baikonur, Atyrau", "Kenya": "Garissa, Eldoret", "Kyrgyzstan": "Osh, Karakol", "Laos": "Pakxe, Savannakhet",
  "Latvia": "Daugavpils, Liepāja", "Libya": "Sabha, Misrata, Sirte", "Lithuania": "Klaipėda", "Madagascar": "Toamasina, Toliara, Antsiranana", "Malawi": "Blantyre, Mzuzu", "Malaysia": "Miri, Ipoh, Sandakan", "Mali": "Gao, Mopti",
  "Mauritania": "Nouadhibou, Atar", "Mexico": "Hermosillo, Tuxtla Gutiérrez, Zacatecas, Villahermosa, Tampico, Durango, San Luis Potosí", "Mongolia": "Erdenet, Khovd", "Montenegro": "Nikšić", "Morocco": "Oujda, Essaouira, Laâyoune",
  "Mozambique": "Nampula, Pemba, Tete", "Myanmar": "Myitkyina, Sittwe", "Namibia": "Walvis Bay, Swakopmund, Rundu", "Nepal": "Biratnagar, Nepalganj", "New Zealand": "Invercargill, Gisborne, Greymouth, Whangarei", "Nicaragua": "Bluefields",
  "Niger": "Agadez, Zinder", "Nigeria": "Maiduguri, Sokoto, Calabar", "North Korea": "Chongjin, Wonsan", "North Macedonia": "Bitola, Ohrid", "Norway": "Bodø, Kristiansand, Hammerfest, Ålesund, Longyearbyen", "Oman": "Salalah, Sur",
  "Pakistan": "Sukkur, Gilgit, Bahawalpur", "Papua New Guinea": "Lae, Wewak", "Paraguay": "Encarnación", "Peru": "Puno, Piura, Tacna, Puerto Maldonado", "Philippines": "Tacloban, Puerto Princesa, General Santos", "Poland": "Białystok, Rzeszów, Olsztyn",
  "Portugal": "Évora, Faro", "Romania": "Iași, Sibiu, Oradea, Suceava", "Russia": "Yakutsk, Archangel, Magadan, Norilsk, Chita, Petropavlovsk-Kamchatsky, Astrakhan, Ufa, Khabarovsk, Vorkuta", "Saudi Arabia": "Tabuk, Abha, Hail",
  "Senegal": "Ziguinchor, Saint-Louis", "Slovakia": "Košice, Žilina", "Slovenia": "Maribor", "Somalia": "Kismaayo, Bosaso", "South Africa": "Polokwane, East London, Mbombela", "South Korea": "Mokpo, Gangneung", "South Sudan": "Malakal, Wau",
  "Spain": "Badajoz, Oviedo, Almería, Burgos, Pamplona", "Sudan": "Port Sudan, Nyala, El Fasher", "Sweden": "Kiruna, Luleå, Östersund", "Syria": "Latakia, Dayr az Zawr", "Tajikistan": "Khujand, Khorugh", "Tanzania": "Mwanza, Kigoma, Mbeya",
  "Thailand": "Hat Yai, Udon Thani, Ubon Ratchathani", "Tunisia": "Tataouine, Gafsa", "Turkey": "Erzurum, Van, Diyarbakır, Samsun", "Turkmenistan": "Mary, Türkmenbaşy", "Uganda": "Gulu, Mbarara", "Ukraine": "Chernivtsi, Poltava, Uzhgorod",
  "United Kingdom": "Carlisle, Dundee, Exeter, Kirkwall, Lerwick, Derry",
  "United States": "Grand Forks, Yuma, Laredo, Amarillo, Missoula, Rapid City, Flagstaff, Roanoke, Erie, Shreveport, Casper, Pocatello, Lubbock, Bellingham, Yakima, Sioux City, Dothan, Minot, Grand Junction, Terre Haute, La Crosse, Bozeman, Hattiesburg, Twin Falls",
  "Uruguay": "Salto, Paysandú", "Uzbekistan": "Nukus, Termiz", "Venezuela": "Ciudad Bolívar, Mérida, Maturín", "Vietnam": "Da Lat, Can Tho, Vinh", "Zambia": "Livingstone, Ndola", "Zimbabwe": "Mutare"
}
] };
