# SIELANA SNOW — 3D Ski & Snowboard Arcade

Lekka, zręcznościowa gra narciarsko-snowboardowa 3D (60 FPS, Three.js + TypeScript + Vite) w stylu szkoły **Sielanaa**, gotowa na **GitHub Pages** oraz jako **PWA** na telefon i desktop.

## Funkcje
- **2 instruktorzy:** Marysia (`Snowboard`) i Karol (`Narty`).
- **2 tryby gry:** `🧒 + DZIECKO (Lekcja na lince)` z 7-poziomowym systemem postępu ucznia (dziecko na nartach przy Karolu, na snowboardzie przy Marysi) oraz `⚡ SOLO`.
- **6 losowych tras:** *Błękitna Trasa* (wyciąg krzesełkowy, armatki, slalom), *Polana Malucha* (2× nauka), *Dziki Las* (puch, skałki, klify, Near-Miss), *Sielana Park* (kickery, boxy, raile, złote gwiazdy), *Lodowy Kanion* oraz *Nocny Zjazd*.
- **Osobista historia wyników:** automatyczny zapis ostatnich przejazdów i rekordu życiowego w `localStorage`.
- **Sterowanie Landscape Mobile + Desktop:** lewy kciuk / `A,D` (carving, slalom, spiny, balans), prawy kciuk / `Spacja` (Ollie, Perfect Pop, Method/Spread Grab, Backflip, Cork/Rodeo), `Shift` (Boost), `Esc` (Pauza).
- **100% proceduralna grafika 3D i dźwięk Web Audio API** (zero zewnętrznych assetów).

## Uruchomienie lokalne
```bash
npm install
npm run dev
```

## Build produkcyjny
```bash
npm run build
```
