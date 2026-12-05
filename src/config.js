// =====================================================================
//  config.js – alle justerbare verdier samlet på ett sted.
//  Endre et tall og lagre: Vite laster spillet på nytt automatisk
//  (også på mobilen).
//  Enheter: meter, sekunder, kilo og grader.
// =====================================================================

export const CONFIG = {
  // ---------------------------------------------------------------- Sandkasse
  // Fri øvingsbane uten fiende, liv eller turer. Sett enabled: false for duell mot borgen.
  sandbox: {
    enabled: true,              // true = sandkassemodus, false = vanlig duell mot borgen
    blockSize: [1.2, 0.6, 0.8], // Blokkenes størrelse: lengde, høyde, dybde
    blockMass: 40,              // Vekt per hel blokk (kg)
    friction: 0.8,              // Friksjon mellom blokkene
    restitution: 0.05,          // Sprett i blokkene
    color: 0xc9b48a,            // Farge på blokker som står
    fallenColor: 0x7a6a4c,      // Farge på blokker som har veltet
    distanceMarkers: true,      // Vis svake streker på bakken for hver 10. meter
    // Stablene. type: 'wall' (mur), 'tower' (søyle) eller 'pyramid'.
    // distance = meter foran deg (rekkevidde ca. 26–75 m), offsetX = meter til siden (+ er høyre),
    // width = antall blokker i bredden, height = antall rader (pyramiden får like mange rader som bredde).
    stacks: [
      { type: 'tower',   distance: 30, offsetX: -7, height: 8 },          // Smal søyle nær deg, til venstre
      { type: 'wall',    distance: 38, offsetX: 6,  width: 4, height: 5 }, // Lav mur til høyre
      { type: 'pyramid', distance: 48, offsetX: -3, width: 6 },            // Pyramide midt på
      { type: 'wall',    distance: 60, offsetX: 3,  width: 7, height: 7 }, // Stor mur langt unna
      { type: 'tower',   distance: 70, offsetX: -9, height: 12 },         // Høyt tårn ytterst
    ],
  },

  // ---------------------------------------------------------------- Fysikk
  physics: {
    gravity: 9.81,              // Tyngdekraft (m/s²) – høyere gir kortere og brattere kastebaner
    timeStep: 1 / 60,           // Lengden på ett fysikksteg (s) – mindre er mer nøyaktig, men tyngre
    maxSubSteps: 4,             // Maks antall fysikksteg per skjermbilde når mobilen henger etter
    solverIterations: 8,        // Hvor nøye kontakter løses – høyere gir stødigere stabler, men koster mer
    settleSteps: 120,           // Fysikksteg som kjøres ved oppstart, så byggverkene får satt seg
  },

  // ---------------------------------------------------------------- Verden
  world: {
    castleDistance: 55,         // Avstand fra spillerens trebuchet til borgens frontmur
    groundSize: 400,            // Bredden på bakken
    groundFriction: 0.9,        // Friksjon på bakken – høyere gjør at ting stopper fortere
    skyColor: 0x9cc7ea,         // Farge på himmelen og tåka
    groundColor: 0x6d9a4c,      // Farge på gresset
    roadColor: 0x9b8460,        // Farge på veien mellom deg og borgen
    fogNear: 70,                // Avstanden der tåka begynner
    fogFar: 230,                // Avstanden der tåka er helt tett
  },

  // ---------------------------------------------------------------- Trebuchet (felles for begge)
  trebuchet: {
    // Mål
    pivotHeight: 3.8,           // Høyden på akselen armen dreier rundt
    armLength: 6.0,             // Lengden på den lange kastearmen (fra akselen til kroken)
    armShortLength: 1.6,        // Lengden på den korte enden der motvekten henger
    slingLength: 4.5,           // Lengden på slyngetauet fra armtuppen til steinen
    counterweightHangLength: 1.3, // Avstanden fra hengselet til midten av motvektskassa
    tipClearance: 0.5,          // Hvor høyt over bakken armtuppen står når trebuchet-en er spent
    // Masser
    counterweightMass: 4000,    // Motvektens masse (kg) – tyngre gir raskere kast og lengre rekkevidde
    armMass: 400,               // Armens masse (kg) – tyngre arm stjeler mer av energien
    pouchMass: 3,               // Massen til den tomme slyngepungen (kg)
    pouchRadius: 0.18,          // Størrelsen på slyngepungen
    // Friksjon
    pivotFriction: 3000,        // Friksjon i akselen (N·m·s) – høyere bremser armen og gjør at den roer seg fortere
    counterweightFriction: 300, // Friksjon i motvektens hengsel – høyere gjør at motvekten dingler mindre
    slingFriction: 20,          // Friksjon der slyngen er festet til armen
    troughFriction: 0.3,        // Friksjon mellom steinen og rennen (0 = glatt, 1 = svært ru)
    // Simulering og tempo
    simStep: 1 / 2000,          // Tidssteget i trebuchet-simuleringen (s) – mindre er mer nøyaktig
    throwTimeScale: 0.25,       // Sakte film fra banen peker fremover til du slipper (0.25 = kvart fart) – raskeste tempo i sakte film
    markerMaxSpeed: 50,         // Hvor mange meter i sekundet treffmarkøren høyst flytter seg (lavere = mer sakte film når den farer fort)
    minTimeScale: 0.04,         // Det tregeste kastet kan gå (0.04 = 1/25 fart), så det aldri stopper helt opp
    autoRecockTime: 8,          // Sekunder (simulert tid) før en stein som aldri slippes spennes på nytt
    reloadTime: 1.2,            // Sekunder det tar å vinsje armen ned og legge i en ny stein
    // Farger
    playerWoodColor: 0x9a6634,  // Treverkfarge på spillerens trebuchet
    enemyWoodColor: 0x4e3524,   // Treverkfarge på fiendens trebuchet
    ironColor: 0x3a3a3a,        // Farge på aksel, vinsj og jernbeslag
    counterweightColor: 0x6b6258, // Farge på motvektskassa
    ropeColor: 0xd8c9a3,        // Farge på slyngetauet
  },

  // ---------------------------------------------------------------- Spilleren
  player: {
    hp: 100,                    // Spillerens startliv
    damagePerBlock: 2,          // Liv du mister for hver planke i stormveggen som faller
    damagePerTrebuchetHit: 30,  // Liv du mister når trebuchet-en din blir truffet direkte
    maxAimAngle: 25,           // Hvor mange grader du kan sikte til hver side
    aimSensitivity: 0.15,       // Grader sikting per piksel du drar sideveis
    showAimLine: true,          // Vis en hvit siktelinje på bakken foran trebuchet-en
  },

  // ---------------------------------------------------------------- Touch og tastatur
  input: {
    tapMaxMove: 12,             // Piksler fingeren kan flytte seg før trykket regnes som et drag
    tapMaxDuration: 400,        // Millisekunder et trykk kan vare og fortsatt regnes som et slipp
    keyAimStep: 1.5,            // Grader sikting per tastetrykk på piltastene (for testing på PC)
  },

  // ---------------------------------------------------------------- Fienden (borgen)
  enemy: {
    hp: 100,                    // Borgens startliv
    damagePerBlock: 3,          // Liv borgen mister for hver blokk som faller
    damagePerTrebuchetHit: 25,  // Liv borgen mister når fiendens trebuchet blir truffet direkte
    thinkTime: 1.4,             // Sekunder fienden «tenker» før den utløser trebuchet-en
    useHighArc: false,          // true = høy bue over stormveggen, false = flat bane rett mot deg
    targetHeight: 1.5,          // Hvor høyt over bakken på trebuchet-en din fienden sikter
    releaseTimeSpread: 0.012,   // Typisk feil i slipp-tidspunktet (s) – høyere gir dårligere presisjon
    yawSpread: 3.0,             // Typisk feil sideveis (grader)
    accuracyGain: 0.1,          // Hvor mye feilen krymper per runde (0.1 = 10 % mer presis hver gang)
    minSpreadFactor: 0.4,       // Den minste andelen av startfeilen fienden kan komme ned i
    platformHeight: 1.5,        // Høyden på steinplattformen fiendens trebuchet står på
    distanceBehindWall: 6.5,    // Hvor langt bak frontmuren fiendens trebuchet står
    platformColor: 0x8d8d86,    // Farge på plattformen
  },

  // ---------------------------------------------------------------- Steinen
  stone: {
    radius: 0.45,               // Steinens radius
    mass: 120,                  // Steinens vekt (kg) – tyngre stein river mer
    friction: 0.6,              // Friksjon mellom steinen og det den treffer
    restitution: 0.15,          // Sprett – 0 er ingen sprett, 1 er full sprett
    maxFlightTime: 12,          // Maks sekunder en stein kan fly før turen avsluttes uansett
    color: 0x505050,            // Steinens farge
  },

  // ---------------------------------------------------------------- Borgen
  castle: {
    blockSize: [1.2, 0.7, 1.0], // Murblokkenes størrelse: lengde, høyde, dybde
    blockMass: 45,              // Vekt per hel murblokk (kg) – tyngre blokker er vanskeligere å velte
    wallLength: 7,              // Antall blokker i bredden på frontmuren
    wallRows: 7,                // Antall rader (høyden) på frontmuren
    towerBlockSize: [1.8, 0.9, 1.8], // Tårnblokkenes størrelse: bredde, høyde, dybde
    towerRows: 8,               // Antall blokker i høyden på hvert tårn
    sideWallLength: 3,          // Antall blokker i lengden på sidemurene
    sideWallRows: 5,            // Antall rader på sidemurene
    merlonSize: 0.6,            // Størrelsen på murtindene på toppen av frontmuren
    friction: 0.8,              // Friksjon mellom blokkene – høyere gjør borgen mer stabil
    restitution: 0.05,          // Sprett i blokkene
    color: 0xb9b4a6,            // Farge på hele murblokker
    fallenColor: 0x6e6a60,      // Farge på blokker som regnes som ødelagt
  },

  // ---------------------------------------------------------------- Stormveggen (spillerens forsvarsverk)
  shield: {
    distance: 5,                // Hvor langt foran trebuchet-en stormveggen står
    plankSize: [1.5, 0.45, 0.5],// Plankenes størrelse: lengde, høyde, tykkelse
    plankMass: 45,              // Vekt per hel planke (kg)
    length: 4,                  // Antall planker i bredden
    rows: 7,                    // Antall planker i høyden
    cartHeight: 0.9,            // Høyden på vogna plankene står på
    wheelRadius: 0.45,          // Hjulenes radius
    friction: 0.8,              // Friksjon mellom plankene
    restitution: 0.05,          // Sprett i plankene
    color: 0xb07a43,            // Farge på hele planker
    fallenColor: 0x5e4128,      // Farge på planker som regnes som ødelagt
  },

  // ---------------------------------------------------------------- Skade
  damage: {
    blockFallDistance: 0.7,     // Hvor langt en blokk må flytte seg for å regnes som ødelagt
    blockFallTilt: 30,          // Hvor mange grader en blokk må velte for å regnes som ødelagt
  },

  // ---------------------------------------------------------------- Turgang
  turn: {
    impactMinTime: 2.0,         // Minst så mange sekunder kameraet viser treffet
    impactMaxTime: 6.0,         // Maks sekunder vi venter på at blokkene skal falle til ro
    settleSpeed: 0.3,           // Under denne farten (m/s) regnes en blokk som i ro
    pauseBetweenTurns: 1.4,     // Sekunder kameraet bruker på å flytte seg før neste tur
  },

  // ---------------------------------------------------------------- Projisert bane
  // Mens slyngen svinger, vises banen steinen ville fått hvis du slapp akkurat nå.
  trajectory: {
    enabled: true,              // Vis den projiserte banen under kastet
    visibleFraction: 1.0,       // Hvor stor del av banen som vises (1 = hele med treffmarkør, 0.5 = første halvdel – vanskeligere)
    dotSpacing: 0.12,           // Sekunder flytid mellom hver prikk langs banen
    maxTime: 8,                 // Hvor mange sekunder frem banen regnes ut
    dotSize: 0.18,              // Prikkenes minste størrelse
    dotSizePerMeter: 0.006,     // Hvor mye prikkene vokser med avstanden fra kameraet, så de synes langt unna
    markerSizePerMeter: 0.05,   // Hvor mye treffmarkøren vokser med avstanden fra kameraet
    color: 0xffffff,            // Farge på prikkene
    markerColor: 0xff5533,      // Farge på treffmarkøren
  },

  // ---------------------------------------------------------------- Kamera
  camera: {
    fov: 60,                    // Vertikal synsvinkel (grader)
    minHorizontalFov: 42,       // Minste horisontale synsvinkel – sørger for nok bredde i portrett
    playerOffset: [6, 10, 17],   // Kameraets plass bak trebuchet-en din (x, y, z)
    playerLookAt: [0, 3, -30],  // Punktet kameraet ser mot i din tur (x, y, z)
    rotateWithAim: true,        // Kameraet dreier med når du sikter sideveis
    aimSpeed: 8,                // Hvor raskt kameraet følger siktingen din
    useThrowView: false,        // true = kameraet glir ut til sideprofil når du utløser (ser slyngen, men ikke målet)
    throwViewOffset: [24, 7, 2],// Kameraets plass under kastet (x, y, z) – x er avstand til siden
    throwViewLookAt: [0, 6.5, 2],// Punktet kameraet ser mot under kastet
    throwViewSpeed: 4,          // Hvor raskt kameraet glir ut til sideprofilen
    returnSpeed: 2.5,          // Hvor raskt kameraet glir tilbake etter et treff
    followDistance: 1,         // Avstanden bak steinen når kameraet følger den
    followHeight: 3.5,          // Høyden over steinen når kameraet følger den
    followSpeed: 3.5,           // Hvor raskt kameraet henger med steinen
    followLookSpeed: 9,         // Hvor raskt kameraet dreier for å se på steinen
    followLookAhead: 0.15,      // Hvor langt foran steinen kameraet ser (sekunder med fart)
    diveFovBoost: 30,           // Ekstra synsvinkel (grader) når steinen stuper mot målet – gir en følelse av høyere fart
    diveFullSpeed: 15,          // Fallfart (m/s) der stupeeffekten (vidvinkel og risting) er på sitt sterkeste
    diveBlendSpeed: 3,          // Hvor raskt stupeeffekten kommer og går
    diveShake: 0.6,             // Hvor mye kameraet rister når steinen stuper (0 = ingen turbulens, 1 = full)
    impactShake: 1.0,           // Rykk i kameraet i det steinen treffer (0 = av)
    impactShakeDecay: 5,        // Hvor raskt rykket etter treffet dør ut
    shakeAmount: 0.15,          // Hvor langt (m) kameraet flytter seg ved full risting
    shakeRoll: 2,               // Hvor mye (grader) kameraet vipper fra side til side ved full risting
    shakeFrequency: 6,          // Hvor fort kameraet rister (svingninger per sekund)
    watchDistance: 16,          // Avstanden fra treffpunktet når kameraet viser treffet
    watchHeight: 8,             // Høyden over treffpunktet når kameraet viser treffet
    watchAngle: 25,             // Hvor mye på skrå kameraet ser på treffet (grader)
    watchSpeed: 2,              // Hvor raskt kameraet flytter seg for å vise treffet
    enemyViewOffset: [-5, 5, 15],   // Kameraets plass (fra din trebuchet) i fiendens tur
    enemyViewLookSpeed: 6,      // Hvor raskt kameraet dreier for å følge fiendens stein
    enemyImpactOffset: [-5, 10, 18], // Kameraets plass (fra din trebuchet) når fiendens treff vises
    minHeight: 0.8,             // Kameraet går aldri lavere enn dette over bakken
  },

  // ---------------------------------------------------------------- Grafikk
  graphics: {
    pixelRatioMax: 2,           // Maks oppløsningsfaktor – sett til 1 hvis mobilen hakker
    antialias: true,            // Glatte kanter (koster litt ytelse)
    shadows: true,              // Skygger (koster en del ytelse på svake mobiler)
    shadowMapSize: 2048,        // Skyggekvalitet – 1024 er raskere, 2048 er skarpere
  },

  // ---------------------------------------------------------------- Lyd
  audio: {
    enabled: true,              // Slå all lyd av og på
    masterVolume: 0.8,          // Samlet lydstyrke (0–1)
    refDistance: 12,            // Avstand (m) fra kameraet der en lyd har full styrke
    rolloff: 1,                 // Hvor raskt lyden blir svakere med avstanden (0 = aldri svakere)
    volumes: {
      winch: 0.6,               // 01_vinsj: sperrehake og knirk mens armen vinsjes ned
      release: 0.9,             // 02_utlosning: pinnen slås ut og motvekten dunker
      sling: 0.8,               // 03_slynge: svisjet når steinen letter og slyngen pisker rundt
      whoosh: 0.5,              // 04_stein_sus: suset fra steinen i lufta
      hitWall: 1.0,             // 05_treff_mur: smell og steinsprut når steinen treffer mur, blokk eller trebuchet
      collapse: 0.9,            // 06_blokker_raser: blokker som faller ned
      hitGround: 0.9,           // 07_bom_bakke: steinen i jorda
      armCreak: 0.6,            // 08_arm_pendel: knirk når armen svinger ut etter slipp
    },
    impactFullSpeed: 20,        // Treffart (m/s) som gir full styrke på treffelydene
    impactMinSpeed: 3,          // Treff saktere enn dette lager ingen lyd (steinen som triller)
    whooshFullSpeed: 25,        // Steinfart (m/s) som gir fullt sus
    collapseFallSpeed: 2.5,     // Hvor fort (m/s) en blokk må falle nedover for å telle som «raser»
    collapseMinBlocks: 2,       // Minst så mange fallende blokker før raselyden spilles
    collapseCooldown: 1.5,      // Sekunder før raselyden kan spilles igjen
  },
};
