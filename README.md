# Wayfinder

A satellite-globe geography trainer for learning where the world's cities, states/provinces and countries are.

Live: https://jbaur0219.github.io/wayfinder/

## Home
A tab bar with four places: **Play** (the globe, what to ask and where, and Daily, Review and Match), **Learn** (courses and memory tools), **Explore** (the free map) and **Progress**. A round or a lesson takes the whole screen, with an X that leads back to the tab it came from. Tapping a country on the globe plays just that one; tapping Play again goes back to the whole world. Home doesn't mark places that are due or missed, so it gives no answers away.

Until today's Daily is finished it leads: it has its own card at the top of Home with the blue button (and the Enter key), and Endless turns gray below it. The first opening of a day goes to Home even if you left off somewhere else (`newDay` in `app.js`), unless you were well into a lesson or map test. Once the Daily is done, today's training leads the same way, and after that Home is back to normal (`leads` in `app.js`).

## Modes
- **Training**: the guided daily session, see below.
- **Endless**: tap the globe to place each named place and get 0-100 points. Only places you have not been asked yet. It asks cities only; states, countries, landmarks and nature can be ticked under What to ask. States you learned in lessons still come back in Review, except Japanese prefectures.
- **Match**: five rounds from famous to obscure, scored out of 1,000 (rounds count 1, 1, 2, 3, 3). Asks cities, small towns, landmarks and a few nature places, and picks a continent and country first so big countries don't crowd out the rest. No hints.
- **Review**: places that are due, the ones you are closest to forgetting first, then weak spots.
- **Daily**: five random cities a day, the same for everyone, each round harder than the last, scored out of 500, with a shareable result. The question is just the city and its country. The cities come from five hand-sorted lists in `daily-data.js`, by how well known they are, and one only returns once its list has run out (about 70 days for the famous ones, nearly a year for the hardest).
- **Sharing** a finished Daily or Match: a short text with each round's points and a face for how it went, then the total and the address, which chats show as a card (`og.jpg`). It names no city. A phone opens its share menu, a computer copies.
- **Explore**: satellite imagery with names, city dots and your progress colored in. Search anything and fly to it.

## Training
The guided path for getting good at MapTap, one button a day (Home, and its own page in Learn).
- **Level check**: three guesses a round starting at round 2, up while they average 90 points or more, down to round 1 otherwise, so 6 to 12 guesses. A beginner who misses both lands on level 1 after 6.
- **Six levels**: 1 to 5 are the cities in the five lists of `daily-data.js`, which follow MapTap's rounds, with landmarks from level 3 up; 6 is every other city and town. A level is cleared when 9 of the last 10 first tries in it were close enough, or 85% of it is known. How close is close enough goes from 350 km (level 1) to 150 km (level 5), in the right country (`GOAL`). These numbers are our own choices, not MapTap's.
- **A session**: up to 8 places due for review, then new places asked before anything is explained until 5 are missed (12 at most), a lesson on only the missed ones, and those again from the whole globe. One new place in each session comes from a skipped level, to find holes. The lesson measures each place from the nearest city you know (`anchorOf`), then asks with borders on.
- **Which region**: the one where practice is worth most: how often MapTap asks it, times the points you lose there, resting regions from the last three sessions (`pickRegion`).
- **Estimated MapTap score**: your average in each round over the last ten Daily and Match games and the level check, weighted 1, 1, 2, 3, 3. A round without data is guessed from its neighbor.
- An answer close enough for your level counts as right in Review too, as a "hard" one when our strict score says miss, so newcomers don't drown in reviews. Places in today's Daily aren't asked until it is played.
- Saved in `S.train` as one entry per thing, each with a time `t`, so two devices can be merged entry by entry; `pt` on a place is its latest MapTap points.

## Learn
Guided courses for every country's states/provinces and their main cities. Each country is split into small named groups of neighbors (4 to 7). A lesson goes:
- **Meet**: preview the group on the map, then each place with a memory hook (shape picture, sequence, what it touches), its capital and neighbors.
- **Find**: tap each place with the group outlined (recognition).
- **Recall**: no outlines, with a few places from earlier groups mixed in. Misses come back two questions later.
- **Map test**: every state of a country in random order; the map fills in as you go. 90% on the first try is the target.
- **Mix-ups**: places you confuse (in lessons or Endless) are tracked and drilled side by side.
- City lessons come after the map test and hang cities on the states: Meet shows each city with a small map of its state, "Which state" asks for the state before Find and Recall ask for the city, and every state with a city in our data gets one (`pickCities`). A city that shares its name with a bigger one in the same country carries its state in brackets, "Portland (Maine)"; "Which state" drops the brackets (`bareName`).
- **City map test**: the same test for all of a country's lesson cities, once its city lessons are done.
- **Cities first** (Japan and Russia, `WF_CITY_FIRST` in `learn-data.js`): these skip the states. MapTap names only the country for a Japanese city, and nobody learns 80-plus Russian regions. Japan goes islands, seven anchor cities, then the rest; Russia goes anchors, the Volga, the Trans-Siberian, then the rest, with its regions as a bonus that nothing waits for. Each lesson draws its line (a river, or the stops in order), has no "Which state" step or state lines, and mixes in nearby cities. In Recall a tap closer to another city of the lesson is a miss. A lesson whose cities you already know counts as done. Island lessons don't go into Review. The course page also says where to tap for a city you have never heard of (`guess`); its averages are MapTap points over the tier 5 cities. Run `node tools/check_courses.js` after editing.
Hand-written memory hooks for 15 countries live in `learn-data.js`; other countries get generated groups and directions. Lesson results feed the same spaced review as Endless, and a miss in Endless shows the hook with a link to the right lesson. Landmark tips (`spot-data.js`) show in Meet, after a miss and in landmark tours, with teal markers on the map. Name clues (`names-data.js`) explain what a state or city name means when the meaning gives its position away (Uttar Pradesh = Northern Province, Hebei = North of the River); they show in Meet, after every guess on that place, in a per-country "What the names mean" tour and in Name decoder tours that teach recurring word parts.

## Learning
Review timing is adaptive: each place has its own FSRS-7 memory model ([ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs), MIT) and comes back when you have about a 90% chance of still knowing it.
- Every guess in every mode shows points the way MapTap scores: 100 within 22 km, then 100 × e^(-3.5 × km / 16,250), lifted to 25 + 0.75 × that in the right country or 10 + 0.9 × that on the right continent (up to 80). States, countries and nature places are 100 inside, then go by distance to the edge.
- Review ignores those points. It uses our own stricter score, which isn't shown, so a far-off guess worth 81 points is still a miss.
- Grades: a strict score under 70 (or any answer with a hint) is a miss. Cities: 70-79 hard, 80-94 good, 95+ easy. States and countries: right is good, right within 6 seconds is easy. Lesson recall and map tests: right is good.
- Misses come back within a few questions. After a right answer the wait is at least 1 day, at most 180, and past 10 days it can't exceed 6 times the time since you last saw the place, so a lucky tap or a cram session doesn't send it months away.
- Mastered means the place can wait 21 days or more.
- Progress saved under the old fixed steps is converted on first load (`upgradeRecord`), with an untouched copy kept in localStorage as `wayfinder_sat_v1_before_fsrs`.
 Hints (state outline, largest city or neighboring countries) cap the points at 60. Progress is stored in your browser and can be exported/imported from Settings.

## Nature
299 seas, straits, rivers, lakes, deserts, mountains, islands, capes and plains, as a fourth quiz type ("Nature" under What to ask, with a filter by kind) and 29 Meet, Find, Recall lessons in Learn. Taps on a river are scored by distance to the river itself, and taps on areas by distance to the edge. `data/nature.json` is built by `tools/build_nature.js` from Natural Earth 10m; names, lessons and memory lines are in `tools/src/nature.js`.

## Picking up where you left off
The open question, match, lesson, map test, results screen, Explore selection and open page are written to localStorage (`wayfinder_live_v1`) as you go and whenever the app goes out of sight, and put back at the next start (`freeze` and `resume` in `app.js`), except on the first opening of a new day, which starts at Home with the Daily. Phones drop pages they can't see, so a locked phone would otherwise start the app over. A spot older than 7 days, or one the data no longer matches, is dropped and the app starts normally. Time with the phone locked doesn't count toward a lesson's or test's time.

## Small towns and landmarks
`data/places.json` holds about 3,600 smaller towns (cities of tier 5: asked last in Endless, left out of lessons) and 423 landmarks and historic sites (the "Landmarks" quiz type). `tools/build_places.js` picks the towns from GeoNames by how many languages have a name for them, population and how far they are from the next city, and checks every landmark in `tools/src/sites.js` against the map.

## 3D mountains
The mountain button (T) tilts the map and raises the terrain. It only exists when nothing is left to guess: after a guess, in Meet and on Explore. Opening a question flattens the globe first, and no elevation loads while guessing, so relief can't hint and guess taps are plain flat-map taps. Elevation tiles: [Mapterhorn](https://mapterhorn.com/attribution) (open data, credit required, no key), zoom 0 to 12, drawn 1.6 times taller than real. If they can't load, the map just tilts.

## Names in redrawn countries
Esri's names layer is a picture that still has the old provinces and their borders in it. Where a country in `REDRAWN` (`app.js`) is in view at region zoom, `ownNames` hides that picture and names provinces and cities from our own data instead.

## Backup and sync

Playing needs no account. With one (email and password, in Settings), progress is backed up in Firebase and every device signed in to it ends up with the same progress. `sync.js` does this with plain requests, no library.

- Each player has one record, `u/<player>`, that only they can read or write (`tools/firebase/database.rules.json`). A write must be exactly one revision after the last, so two devices can't overwrite each other: the slower one takes in the other's progress and tries again.
- Combining is a three-way merge against what the device and the account last agreed on (`sy`, saved inside the progress itself). Answers on both devices add up, a place's review timing follows its latest answer, a Daily goes to the device that got further. A device that signs in for the first time adds its progress to the account.
- Settings, the open mode and what to ask stay with each device.
- A new field in `S` syncs by itself. Give entries a time `t` and the later one wins. Counters need a rule in `merge`.
- Nothing is swapped in during a round or lesson; it waits until you are done. It syncs on opening and closing the app, 20 seconds after an answer, and once a minute while open.
- Someone else signing in on a device starts from their own progress; the first player's is put away until they sign in again. Deleting an account removes it and its copy, and leaves progress on the devices.
- The project settings (`CONFIG` in `sync.js`) are public by design. With them empty, all of this is hidden.

`node tools/check_sync.js` plays hundreds of games on simulated devices with lost connections and checks that every answer counts exactly once. Run it after any change to `sync.js`.

## Controls
Play: two rows say where and what; tap them to change it, or tap a country on the globe. Settings are the gear at the top.
Where: nothing is ticked while the whole world or a whole continent is playing, so the first tap on a country picks just that one, more taps add to it, and Clear goes back. Kinds of places: tick any, or tap Only.
Questions name the state or province with a city or landmark ("Karnataka, India") in the countries where the real MapTap does: the US, Canada, Mexico, Brazil, Argentina, India, China, Australia, Russia, Indonesia, and the UK (as England, Scotland, Wales or Northern Ireland). Everywhere else they name only the country. Screens that don't ask anything (Meet, Explore, search, results, Progress) name the state in every country. The list is `NAMES_STATE` in `app.js`; cities that are their own province, such as Beijing, show only the country.

Layers (on the map): satellite or plain map, country borders and state lines (off / after guess / always; lessons and Explore show them), place names (after guess / always / off), city dots and progress coloring in Explore.
Phones: drag a sheet down to close it, swipe from the left edge to go back in Learn.
Keyboard: Enter guess/next · H hint · S show answer · R recenter · L layers · T 3D mountains · Esc close · 1 to 4 for the tabs · + and - zoom · / search.

## Design
It should feel like it came with the phone: the system typeface (San Francisco on Apple devices), a floating tab bar, dark glass panels over a daylight globe, grouped lists on pages, and capsule buttons. There are three buttons: a filled blue one for the one thing to do next, a quiet gray one beside it, and a round one for icons. Blue is anything you press, coral is only the pin and the brand, green, yellow and red only mean a score, teal is a landmark, gold is a name clue. The name you are asked about always sits in a solid card at the top, so map labels never show through it, and the answer rises from the bottom. On a wide screen both stack in one column on the left and the globe has the rest. `body[data-view]` says which screen is up (`show` in `app.js`).

## Files
- `index.html`, `app.js`: the app (no build step). `learn-data.js`: hand-written Learn courses. `spot-data.js`: landmark "Spot it" tips (rivers, lakes, coasts, straight lines) for finding places on the satellite map. `names-data.js`: name meanings and word-part decoders. `daily-data.js`: the cities Daily can ask, sorted from famous to obscure (`tools/check_daily.js` checks it). `sw.js`: offline cache.
- `fsrs.js`: the FSRS-7 model, bundled from ts-fsrs by `tools/build_fsrs.js` (only rerun to upgrade it).
- `data/geo.json`: borders, regions and 2,600 cities, built by `tools/build_data.js` from `tools/src` (Natural Earth derived).
- `tools/src/city_fixes.js`: corrections to Natural Earth's city list (wrong provinces, false capitals, misplaced cities). `tools/check_cities.js` compares every city with GeoNames. City names that are misspelled, outdated or not the usual English one are corrected there too (`CITY_NAME`, `TOWN_NAME`); a new name also goes in `RENAMED_CITIES` in `app.js` so saved progress follows it, and `tools/check_names.js` checks both.
- Regions that merged whole (Jeonnam-Gwangju, since July 2026): `JOINED` in `tools/redraw_regions.js` joins the two outlines and `REGION_NAME` in `city_fixes.js` gives the new name. Point both old ids at the new one in `RENAMED` (`app.js`) and saved progress on the two adds up (`joined`).
- What a region is called ("Region in France"): `REGION_TYPE` in `tools/src/city_fixes.js` corrects kinds that are left over from smaller units, abolished or wrong in the source. `build_data.js` applies it. National capitals: `NATIONAL` in the same file. Places that aren't countries (Puerto Rico, Greenland): `TERRITORY` in `app.js`.
- Country names: `COUNTRY_NAME` in `tools/src/city_fixes.js` turns Natural Earth's abbreviated or unclear names into the usual English ones (Congo (Brazzaville) is Republic of the Congo). Somaliland and Northern Cyprus are part of Somalia and Cyprus, as at the UN. `tools/fix_countries.js` applies both to `borders.json`: run it after `build_borders.js` and `redraw_regions.js`, before `build_data.js`. A new name also goes in `RENAMED_COUNTRIES` in `app.js` so saved progress follows it, and in `spot-data.js`, `daily-data.js`, `sites.js` and `city_points.json`.
- `tools/src/city_points.json`: where each city and town dot goes (`[lat, lon, old lat, old lon]`), written by `tools/fetch_city_points.py` from OpenStreetMap place points checked against GeoNames. Natural Earth's own points are often the middle of the wider urban area (Las Vegas was 8 km out). Where the two sources disagree by more than 3 km, the choice was made on the satellite map and is listed in the script. `build_data.js` and `build_places.js` apply it.
- `tools/src/borders.json`: countries and states in one shared 1:10m topology, built by `tools/build_borders.js` from Natural Earth 10m files and the curated names in `tools/src/orig/` (run with `PCT=16`).
- `tools/src/new_regions.json`: current provinces for the countries that changed after Natural Earth was drawn: Vietnam (34 provinces, 2025), Morocco (12 regions, 2015), DR Congo (26 provinces, 2015), Norway (15 counties, 2024), Kazakhstan (Abai, Jetisu and Ulytau, 2022), Ethiopia (Southern Nations split in four, 2020-2023), Indonesia (38 provinces: North Kalimantan, 2012, and four new ones in Papua, 2022) and the Philippines (18 regions: Negros Island Region, 2024, and Sulu moved from Bangsamoro to Zamboanga Peninsula, 2025). `tools/fetch_new_regions.py` gets them from Overture Maps and `tools/redraw_regions.js` cuts them into `borders.json`. The same script joins Pakistan's former Tribal Areas to Khyber Pakhtunkhwa (2018). Ivory Coast has no drawn regions, so its 14 districts are only names on its cities (`city_fixes.js`).

- `data/earth.pmtiles`, `data/s2-0.pmtiles` and on, `data/water.pmtiles`: the globe from far out, the whole world's satellite map for closer in (one file cut into 64 MB pieces, because GitHub takes none over 100 MB), and its water, all built by `tools/build_earth.py` (its header lists the downloads it needs).

## The map's look
The map is made to look like MapTap's, measured against it but built only from free sources; none of MapTap's own pictures or code is used. Far out it is NASA's Blue Marble (July 2004), recolored. As you zoom in, Sentinel-2 takes over in the same steps as on MapTap: EOX's Sentinel-2 cloudless 2024, which MapTap shows too. Until its pictures are here, our own copy in its colors stands in. Both are recolored in the shader as it is drawn (`GRADE` in `app.js`). Water is painted one flat navy: every ocean, lakes over 50 km2, and rivers of Strahler order 5 and up that carry at least 5 cubic meters a second, each at a fixed real-world width. Closer in than MapTap goes (map zoom 12), the paint has cleared and Esri's street-level photos take over. To move the steps edit `STEPS`; to repaint water or the globe edit `tools/build_earth.py`, run it, and raise the `?v=` numbers in `app.js`.

### Why nothing has to load
Those three maps are the whole world (`PACKS` in `app.js`). The app copies them onto the device in the background, one megabyte at a time and coarsest first, and keeps them there in IndexedDB; until a part is copied it is read straight from the site. So there is always a full picture of every place, at every zoom. The real pictures (EOX's, and Esri's for streets) come from the net and refine what is already on screen. `net` in `app.js` works to have them before you see the place: it fetches a rim around the view and the way you are dragging or zooming, MapLibre is made to keep a ring of tiles around the screen, and a photo that is ready in that ring is simply there when you arrive. What is still missing fades in as a whole view or in whole rows and columns, never square by square. Every EOX picture you have seen is also kept on the device (`album`, about 130 MB at most), so a place loads only once. The globe lies on top of the Sentinel layers and clears away as you zoom in, so photos arriving below it can't change the mix. Copying the packs waits while the map moves or still lacks photos (`net.calm`), or it would take up a weak connection. One lost photo must never hold up the others: a photo without an answer is asked for again after 2.5 seconds (longer each time), and after 1.2 seconds of waiting the ones that are here are shown without it. Where Esri has no photo that close, it sends a picture that says so; `isBlank` recognizes it, and `net.real` uses the closest photo there is. If a photo service says it is asked for too much (403 or 429), the app leaves it alone for 5 seconds, twice as long each time in a row, and shows its own map.

EOX is a single server in Austria, and some phones or networks never reach it. Only on a device that has never had one EOX photo, once six in a row fail for over 4 seconds, Esri's photos stand in from map zoom `STAND` on (`net.lost` and `net.stand`), recolored to come close. EOX is asked for one photo now and then (at once, then less and less often), and the first one that comes ends this for good on that device. So a weak connection, or EOX asking for a break, must never change the map of someone for whom it works: they look clearly different (paler), and switching made the map feel broken. Settings, About says when they are standing in.

EOX's free service turns away bulk downloads, so never copy its pictures into a pack. Our Sentinel map is built from ESA's open mosaic instead. For every region it gets the average color and the spread of colors that EOX's map has there. It is another year's picture, so single fields and lakes can still differ. After a rebuild raise `?v=` and set `SIZES` in `app.js`; each one adds its full size to the repository for good, so rebuild rarely.

## Sources
Imagery: Blue Marble Next Generation, NASA Earth Observatory (public domain). [Sentinel-2 cloudless](https://cloudless.eox.at) 2024 by EOX IT Services GmbH, contains modified Copernicus Sentinel data 2024, [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): free for a personal app like this one, not for a commercial one. The copy on the device: © ESA WorldCover project 2021 / contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), colors matched to Sentinel-2 cloudless. Street level: Esri World Imagery. Water: oceans © OpenStreetMap contributors (ODbL), lakes and rivers from HydroLAKES and HydroRIVERS by [HydroSHEDS](https://www.hydrosheds.org) (CC BY 4.0). Plain map and labels: Esri World Dark Gray Base and World Boundaries and Places. Borders and places: Natural Earth (public domain). Provinces of Vietnam, Morocco, DR Congo, Norway, Kazakhstan, Ethiopia, Indonesia and the Philippines: © OpenStreetMap contributors, Overture Maps Foundation, under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), so the borders in `data/geo.json`, `tools/src/borders.json` and `tools/src/new_regions.json` are shared under the ODbL too. So are the city positions in `data/geo.json`, `data/places.json` and `tools/src/city_points.json`. Small towns: [GeoNames](https://www.geonames.org) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Terrain: Mapterhorn. Globe: MapLibre GL JS.

## iPhone app (TestFlight)
The `ios/` folder is a Capacitor shell that opens the live site (`server.url` in `capacitor.config.json`), so every merge to `main` reaches the app as soon as GitHub Pages deploys, with no new TestFlight build. Opening the app on an out-of-date copy reloads it at once, and coming back to it picks up new versions too, unless you are in the middle of something: then a button offers the update. Either way you stay where you were. With no connection it shows a friendly offline screen (`tools/app/offline.html`) that reconnects on its own. Progress in the app is separate from Safari's.

A new TestFlight build is only needed when something native changes (`ios/`, `capacitor.config.json`, the icon, or `tools/app/`). On a Mac with Xcode and Node 24+:
1. `npm install`
2. `npm run ios` (builds `www/`, syncs it into the Xcode project, opens Xcode)
3. In Xcode: raise the build number (App target → General → Build), then Product → Archive → Distribute App → TestFlight & App Store.
