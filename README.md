# Trebusiege 3D – prototype

Turbasert trebuchet-duell i 3D for mobil (portrett). Bare enkle former.
Laget med [Three.js](https://threejs.org) (grafikk) og [Rapier](https://rapier.rs) (fysikk), med Vite som utviklingsserver.

## Kom i gang

```bash
npm install      # første gang
npm run dev      # starter serveren
```

Vite skriver ut to adresser:

```
➜  Local:   http://localhost:5173/
➜  Network: http://192.168.x.x:5173/
```

- **På PC:** åpne `Local`-adressen.
- **På mobil:** koble mobilen til samme nettverk som PC-en og åpne `Network`-adressen i nettleseren.
  Spør Windows om brannmurtilgang for Node.js, så velg **Private nettverk**.
  Lagrer du en fil, laster spillet seg på nytt automatisk, også på mobilen.

## Slik spiller du

| Handling | Touch | PC (testing) |
|---|---|---|
| Slippe steinen | Kort trykk | Mellomrom |
| Sikte sideveis | Dra fingeren sideveis | ← / → |

Armen svinger automatisk frem og tilbake. Vinkelen nederst viser hvor bratt steinen vil fly hvis du trykker nå:
høy vinkel gir en høy bue, lav vinkel gir en flat bane. Vinkelen låses i det fingeren treffer skjermen.

**Liv:** Begge sider mister liv når blokker i byggverket deres faller (flyttes eller velter),
og ekstra mye ved direkte treff på selve trebuchet-en. Den som først kommer til 0, taper.

- Du: en **stormvegg på hjul** (planker) foran trebuchet-en.
- Fienden: en **borg** med murer og tårn, med trebuchet-en på en plattform bak frontmuren.
- Fienden sikter med ballistikk, men har tilfeldig feil som blir litt mindre for hver runde.

## Sandkassemodus

Sett `sandbox.enabled` øverst i [`src/config.js`](src/config.js) til `true` for en fri øvingsbane.
Der er det ingen fiende, ingen liv og ingen turer, bare trebuchet-en din, et åpent jorde med en strek for hver 10. meter, og blokkstabler på ulike avstander.
Du har ubegrenset med skudd. **Nullstill** bygger stablene opp igjen.
Stablene (mur, søyle, pyramide) og plasseringen deres endrer du i `sandbox.stacks`.
Sett `enabled: false` for å gå tilbake til duellen.

## Justering

**Alt som kan justeres ligger i [`src/config.js`](src/config.js)**, med en norsk kommentar på hver linje:
tyngdekraft, armhastighet, steinfart, blokkvekt, skade, fiendens presisjon, kameraplassering og -hastighet, grafikkvalitet med mer.

Nyttige startpunkter:

- For lett eller vanskelig å treffe: `player.armSwingSpeed`, `player.launchSpeed`
- Fienden for god eller dårlig: `enemy.angleSpread`, `enemy.yawSpread`, `enemy.accuracyGain`
- Byggverk som raser for lett eller tungt: `castle.blockMass`, `shield.plankMass`, `stone.mass`
- Spillet varer for kort eller langt: `damagePerBlock` / `damagePerTrebuchetHit` under `player` og `enemy`
- Mobilen hakker: sett `graphics.shadows: false` og `graphics.pixelRatioMax: 1`

## Struktur

```
index.html                 HTML-skall med HUD-elementer
vite.config.js             Utviklingsserver (host: true → tilgjengelig på wifi)
src/
  config.js                ★ Alle justerbare verdier
  main.js                  Oppstart og spill-løkke
  core/
    physics.js             Rapier-innpakning: fast tidssteg, mesh-synk, kollisjonshendelser
    scene.js               Renderer, lys, bakke, tilpasset synsvinkel for portrett
    cameraController.js    Kameramoduser med myke overganger (sikt, følg stein, vis treff)
    input.js               Touch: skiller trykk fra drag, pluss tastatur for PC
  game/
    game.js                Duell: turbasert tilstandsmaskin (din tur → fiendens tur → …)
    sandbox.js             Sandkasse: fri skyting mot blokkstabler, med nullstilling
    world.js               Bygger banen (uavhengig av DOM)
    trebuchet.js           Trebuchet-modell, armsving og utskytning
    structures.js          Borg og stormvegg av fysikkblokker, «har falt»-sjekk
    projectile.js          Steinen (med CCD)
    health.js              Livsberegning per side
    enemyAI.js             Fiendens sikting (ballistikk + tilfeldig feil)
  ui/
    ui.js, style.css       HUD: livsstolper, meldinger, vinkel, sluttskjerm
```

## Hvorfor Rapier?

- **Stabile stabler:** Rapier holder høye stabler med bokser i ro uten skjelving og glidning.
  Det er avgjørende for en borg som skal stå til den blir truffet.
- **CCD (kontinuerlig kollisjon):** Steinen flyr fort. CCD hindrer at den går rett gjennom tynne blokker.
  Det mangler i cannon-es.
- **Ytelse:** Rapier er kompilert til WebAssembly og takler over 100 blokker på mobil.
  `rapier3d-compat` har WASM-koden innebygd, så den fungerer i Vite uten ekstra oppsett.
