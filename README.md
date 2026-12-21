# Wayfinder

A satellite-globe geography trainer for learning where the world's cities, states/provinces and countries are.

Live: https://jbaur0219.github.io/wayfinder/

## Modes
- **Endless**: tap the globe to place each named place and get a 0-100 score. New places are mixed with ones due for review.
- **Weak spots**: drills only the places you have missed or scored low on.
- **Daily 5**: the same five places for everyone each day, scored out of 500, with a shareable result.
- **Study map**: satellite imagery with names, city dots and your progress colored in. Search anything and fly to it.

## Learning
Missed places come back within a few questions; places you get right come back after 1, 3, 7, 21 and 60 days. Four correct reviews in a row marks a place mastered. Hints (state outline, largest city or neighboring countries) cap the score at 60. Progress is stored in your browser and can be exported/imported from Settings.

## Controls
Menu (top left): modes, what to quiz (cities, states, countries, city depth, continents or individual countries), progress and settings.
Layers (top right): satellite or plain map, country borders, state lines (off / current country / all), place names (after guess / always / off), study map dots and progress coloring.
Keyboard: Enter guess/next · H hint · S show answer · R recenter · L layers · M menu · 1-4 modes · / search.

## Files
- `index.html`, `app.js`: the app (no build step). `sw.js`: offline cache.
- `data/geo.json`: borders, regions and 2,600 cities, built by `tools/build_data.js` from `tools/src` (Natural Earth derived).

Imagery and labels: Esri World Imagery, World Dark Gray Base and World Boundaries and Places. Borders and places: Natural Earth (public domain). Globe: MapLibre GL JS.

## iPhone app (TestFlight)
The `ios/` folder is a Capacitor shell that opens the live site (`server.url` in `capacitor.config.json`), so every merge to `main` reaches the app as soon as GitHub Pages deploys, with no new TestFlight build. Opening the app on an out-of-date copy reloads it at once, and coming back to it picks up new versions too. With no connection it shows a friendly offline screen (`tools/app/offline.html`) that reconnects on its own. Progress in the app is separate from Safari's.

A new TestFlight build is only needed when something native changes (`ios/`, `capacitor.config.json`, the icon, or `tools/app/`). On a Mac with Xcode and Node 24+:
1. `npm install`
2. `npm run ios` (builds `www/`, syncs it into the Xcode project, opens Xcode)
3. In Xcode: raise the build number (App target → General → Build), then Product → Archive → Distribute App → TestFlight & App Store.
