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
| Sikte sideveis (mens den er spent) | Dra fingeren sideveis | ← / → |
| Utløse motvekten | Kort trykk | Mellomrom |
| Slippe slyngen fra kroken | Trykk igjen | Mellomrom igjen |

Trebuchet-en starter spent: armen er vinsjet ned, og steinen ligger i rennen. Første trykk utløser motvekten.
Den faller tregt, drar armen opp, og slyngen pisker rundt. Når banen peker fremover, går kastet i sakte film.
Farten tilpasses slik at treffmarkøren aldri farer over landskapet. Kastet går tregest der et lite tidsavvik ville flyttet treffet mest.
En prikket bane viser hvor steinen vil fly hvis du slipper nå, og en rød markør viser hvor den treffer.
Banen stopper ved første mur, blokk eller bakke. Nederst ser du vinkel og fart.
Trykk igjen for å slippe: steinen flyr med akkurat den farten og retningen den hadde i slyngen.
Tidlig slipp gir høy bue, sent slipp gir flat bane. Slipper du aldri, spennes trebuchet-en på nytt.

**Liv:** Begge sider mister liv når blokker i byggverket deres faller (flyttes eller velter),
og ekstra mye ved direkte treff på selve trebuchet-en. Den som først kommer til 0, taper.

- Du: en **stormvegg på hjul** (planker) foran trebuchet-en.
- Fienden: en **borg** med murer og tårn, med trebuchet-en på en plattform bak frontmuren.
- Fienden kjører den samme trebuchet-simuleringen på forhånd for å finne riktig slipp-tidspunkt,
  men har tilfeldig feil i timingen som blir litt mindre for hver runde.

## Trebuchet-fysikken

[`src/game/trebuchetSim.js`](src/game/trebuchetSim.js) simulerer trebuchet-en i dens eget loddrette plan med tre ledd:
armen, motvekten i et hengsel og slyngen med steinen. Bevegelsen regnes ut med Lagrange-mekanikk
(`M(q)·q̈ = Q`, et 3×3-ligningssystem per steg) i steg på 1/2000 s.
Rennen er en betingelse med normalkraft og friksjon som slipper når steinen letter.
Ved slipp går steinens posisjon og fart over til Rapier som en fri kule. Armen og motvekten simuleres videre,
svinger over toppen og pendler ut.

Mål, masser og friksjon ligger under `trebuchet` i config.js. Med standardverdiene kaster den 26–28 m/s
og rekker opptil omtrent 75 m.

## Sandkassemodus

Sett `sandbox.enabled` øverst i [`src/config.js`](src/config.js) til `true` for en fri øvingsbane.
Der er det ingen fiende, ingen liv og ingen turer, bare trebuchet-en din, et åpent jorde med en strek for hver 10. meter, og blokkstabler på ulike avstander.
Du har ubegrenset med skudd. **Nullstill** bygger stablene opp igjen.
Stablene (mur, søyle, pyramide) og plasseringen deres endrer du i `sandbox.stacks`.
Sett `enabled: false` for å gå tilbake til duellen.

## Lyd

Lydeffektene ligger i [`src/sounds/`](src/sounds/), og lydstyrken på hver av dem i `audio.volumes` i config.js.
Lydene plasseres i 3D, så fiendens trebuchet høres svakere og lenger unna. Mobilen slipper ikke ut lyd før du har trykket på skjermen.
Sett `audio.enabled: false` for å skru av all lyd.

| Fil | Når |
|---|---|
| `01_vinsj` | Armen vinsjes ned (tones ut når den er spent) |
| `02_utlosning` | Første trykk utløser motvekten |
| `03_slynge` | Steinen letter fra rennen og slyngen pisker rundt |
| `04_stein_sus` | Mens steinen flyr (sterkere jo fortere den går) |
| `05_treff_mur` | Steinen treffer mur, blokk eller trebuchet |
| `06_blokker_raser` | Flere blokker faller nedover samtidig |
| `07_bom_bakke` | Steinen treffer bakken |
| `08_arm_pendel` | Armen svinger ut etter slipp |

## Justering

**Alt som kan justeres ligger i [`src/config.js`](src/config.js)**, med en norsk kommentar på hver linje:
tyngdekraft, trebuchet-ens mål og masser, friksjon, blokkvekt, skade, fiendens presisjon, kameraplassering og -hastighet, grafikkvalitet med mer.

Nyttige startpunkter:

- For lett eller vanskelig å time slippet: `trebuchet.markerMaxSpeed` (lavere gir tregere markør og mer sakte film),
  `trebuchet.throwTimeScale` (tempoet når markøren går sakte uansett),
  `trajectory.visibleFraction` (mindre enn 1 viser bare starten av banen og skjuler treffmarkøren)
- Se slyngen fra siden i stedet for banen mot målet: `camera.useThrowView: true`
- Fartsfølelse når steinen stuper mot målet: `camera.diveFovBoost` (vidvinkel), `camera.diveShake` og `camera.shakeAmount` (turbulens), `camera.impactShake` (rykk ved treff)
- Lengre eller kortere kast: `trebuchet.counterweightMass`, `trebuchet.slingLength`, `trebuchet.armLength`
- Fienden for god eller dårlig: `enemy.releaseTimeSpread`, `enemy.yawSpread`, `enemy.accuracyGain`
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
    audio.js               Lydmotor (Web Audio): laster lydene, 3D-plassering, låses opp ved første trykk
  game/
    game.js                Duell: turbasert tilstandsmaskin (din tur → fiendens tur → …)
    sandbox.js             Sandkasse: fri skyting mot blokkstabler, med nullstilling
    world.js               Bygger banen (uavhengig av DOM)
    trebuchet.js           Trebuchet-modell (ramme, arm, motvekt, slynge, renne, vinsj) og tilstander
    trebuchetSim.js        Fysikken: arm + hengslet motvekt + slynge (dobbel pendel), uten Three.js
    structures.js          Borg og stormvegg av fysikkblokker, «har falt»-sjekk
    projectile.js          Steinen (med CCD)
    trajectory.js          Projisert bane og treffmarkør under kastet
    rubbleSound.js         Raselyd når flere blokker faller samtidig
    health.js              Livsberegning per side
    enemyAI.js             Fiendens sikting (forhåndssimulerer kastet + tilfeldig feil i timingen)
  ui/
    ui.js, style.css       HUD: livsstolper, meldinger, vinkel, sluttskjerm
  sounds/                  Lydeffektene (mp3)
```

## Hvorfor Rapier?

- **Stabile stabler:** Rapier holder høye stabler med bokser i ro uten skjelving og glidning.
  Det er avgjørende for en borg som skal stå til den blir truffet.
- **CCD (kontinuerlig kollisjon):** Steinen flyr fort. CCD hindrer at den går rett gjennom tynne blokker.
  Det mangler i cannon-es.
- **Ytelse:** Rapier er kompilert til WebAssembly og takler over 100 blokker på mobil.
  `rapier3d-compat` har WASM-koden innebygd, så den fungerer i Vite uten ekstra oppsett.
