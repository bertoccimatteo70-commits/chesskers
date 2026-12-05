# Chesskers

Scacchi nel browser contro dodici bot, con reazioni, revisione completa di ogni partita e salvataggio locale. Nessun account, nessun server, nessuna telemetria: tutto gira nel tuo browser.

Questa è la **fetta giocabile v0.1.0**. Lezioni, puzzle, tornei, spettatori e chat in tempo reale arriveranno in una versione successiva.

## Cosa c'è dentro

- **Scacchiera** responsive con trascinamento e tap-to-move, promozione (anche sotto-promozione), arrocco, en passant, stallo, ripetizione, regola delle 50 mosse e materiale insufficiente. Regole con [chess.js](https://github.com/jhlywa/chess.js).
- **Dodici bot** da 400 a 3000, ognuno con nome, bandiera, stile, avatar generato, battute in italiano e inglese e una forza misurata (vedi sotto).
- **Reazioni**: il bot commenta i tuoi errori e le tue trovate, barra di emoji rapide, badge in tempo reale sulla mossa appena giocata, barra di valutazione.
- **Revisione completa** dopo la partita: dieci classificazioni (Brillante, Grande, Migliore, Ottima, Buona, Teoria, Imprecisione, Errore, Errore grave, Occasione persa), precisione in percentuale, grafico della valutazione, mossa migliore suggerita con freccia sulla scacchiera, navigazione mossa per mossa con le frecce della tastiera.
- **Budget di analisi esplicito**: Veloce (400 ms e profondità 16 per posizione, massimo 60 s) o Approfondita (1,2 s e profondità 20, massimo 180 s), con barra di avanzamento, tempo rimanente stimato, **Annulla** e ripresa dalla cache. Su dispositivi lenti l'analisi si riduce da sola.
- **Salvataggio locale**: partite, revisioni, Elo e impostazioni restano sul dispositivo. Esportazione PGN. Cache delle valutazioni in IndexedDB.
- **Elo locale** con andamento, serie di vittorie e statistiche.
- **Italiano e inglese**, tre temi scacchiera (verde classico, noce, ardesia), due set di pezzi originali.
- **Nessun audio**, per scelta.

## Requisiti

- Node.js 20 o superiore (testato con Node 24) e npm.
- Un browser recente con WebAssembly e Web Worker.

## Installazione e avvio

```bash
npm install
npm run dev          # sviluppo: http://localhost:5184
npm run start        # release: compila se manca dist/ e serve su http://localhost:4173
npm run start:debug  # build debug non minificata, con source map
```

- `PORT=5000 npm run start` cambia la porta.
- `package-lock.json` è versionato: `npm ci` riproduce esattamente le versioni usate per la release.
- `npm run build` produce `dist/` (release), `npm run build:debug` produce `dist-debug/` (debug: nessuna minificazione, source map, log del motore nel pannello Debug).
- Entrambe le versioni sono giocabili subito dopo `npm install`: `npm run start` compila da solo se non trova il build.
- Il motore (`stockfish-19-lite-single.wasm`, 1,8 MB) non è nel repository: viene copiato da `node_modules` in `public/engine` dai comandi `dev` e `build`.

### Pannello debug

Con `npm run dev` (o aggiungendo `?debug=1` all'indirizzo) compare **Impostazioni → Debug**: trascrizione UCI del motore, FEN della posizione, PGN dell'ultima partita e pulsante per copiarli.

## APK Android (per provare l'app sul telefono)

`apk/chesskers-0.1.0.apk` è l'app compilata dal build web dentro un wrapper WebView minimo, firmata con una chiave di debug e senza permesso di rete: funziona offline come nel browser. Richiede Android 7.0 (API 24) o superiore e l'installazione da origini sconosciute.

Per ricostruirlo servono JDK 17 e gli Android SDK command line tools (`build-tools;34.0.0` e `platforms;android-34`):

```bash
ANDROID_SDK_ROOT=/percorso/android-sdk JAVA_HOME=/percorso/jdk17 bash android/build-apk.sh
```

Il wrapper sta in `android/`: manifest, `MainActivity` e script di build (aapt2 + javac + d8 + apksigner, senza Gradle). Il WebView serve `dist/` da `https://appassets.androidplatform.net/`, così `localStorage`, IndexedDB e il Worker di Stockfish si comportano come in un browser. La chiave `android/debug.keystore` viene creata al primo build e non è versionata.

## Verifiche

```bash
npm test          # regole, classificazione, precisione, Elo, bot, traduzioni, libro di aperture
npm run typecheck
```

## Come funziona la revisione

- Si analizzano **solo le posizioni in cui muove il giocatore**: le valutazioni delle posizioni dopo le mosse del bot arrivano gratis dalla ricerca che il bot fa comunque durante la partita.
- Ogni ricerca si ferma al primo limite raggiunto fra tempo e profondità; esiste anche un tetto di tempo per l'intera revisione.
- `MultiPV = 2`: la seconda linea serve a distinguere le mosse "Grande" e a riconoscere le occasioni mancate.
- Le posizioni già analizzate finiscono in una cache IndexedDB con chiave `FEN + profondità + tempo + MultiPV`: riaprire una revisione è istantaneo e un'analisi annullata riparte da dove era rimasta.
- La precisione usa il calo di probabilità di vittoria per mossa (curva logistica standard) e viene mediata sulle mosse del giocatore.
- **Brillante** e **Grande** sono euristiche (sacrificio di materiale, distacco dalla seconda linea): non sono l'algoritmo proprietario di chess.com.

## Forza reale dei bot

Misura fatta con `npm run bots:strength`: 8 partite contro ciascuna delle quattro ancore (Stockfish 19 limitato con `UCI_Elo` 1350, 1800, 2250 e 2850, 60 ms per mossa), 32 partite per bot, stima Elo ai minimi quadrati sul punteggio.

Le ancore stanno nel range che `UCI_Elo` supporta davvero (il minimo è 1320: chiedere 1100 fa giocare 1320), giocano fra loro con le stesse opzioni per controllare che la scala regga, e le partite che arrivano a 200 mosse vengono aggiudicate con una ricerca breve invece di essere contate come patte.

| Bot | Etichetta | Misurato | Δ | vs 1350 | vs 1800 | vs 2250 | vs 2850 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pippo | 400 | ≤ 1000 | — | 0/8 | 0/8 | 0/8 | 0/8 |
| Nina | 575 | ≤ 1000 | — | 0/8 | 0/8 | 0/8 | 0/8 |
| Bruno | 750 | ≤ 1000 | — | 0/8 | 0/8 | 0/8 | 0/8 |
| Zoe | 1100 | 1095 | −5 | 1,5/8 | 0/8 | 0/8 | 0/8 |
| Orazio | 1400 | 1415 | +15 | 5/8 | 0/8 | 0/8 | 0/8 |
| Vera | 1600 | 1575 | −25 | 7/8 | 1/8 | 0/8 | 1/8 |
| Kaito | 1850 | 1840 | −10 | 7/8 | 4,5/8 | 1/8 | 0/8 |
| Elsa | 2100 | 2185 | +85 | 8/8 | 7/8 | 3/8 | 4/8 |
| Marco | 2250 | 2050 | −200 | 7,5/8 | 7,5/8 | 1/8 | 2/8 |
| Iris | 2750 | 2750 | 0 | 8/8 | 8/8 | 7/8 | 3/8 |
| Viktor | 2900 | 2930 | +30 | 8/8 | 8/8 | 6,5/8 | 5/8 |
| Ada | 3000 | ≥ 2850 | — | 8/8 | 8/8 | 8/8 | 8/8 |

**Come leggere la tabella.** Le etichette ora sono i valori misurati, arrotondati: prima erano stime di progetto e stavano 300-700 punti sotto. Con 32 partite per bot il margine è di circa ±150, quindi Elsa e Marco, che la misura mette vicini (2185 e 2050), restano nell'ordine del progetto (Marco sopra Elsa); Pippo, Nina e Bruno non hanno fatto punti nemmeno contro l'ancora più debole e restano sotto il fondo scala. Ada ha vinto tutte le partite, anche contro l'ancora da 2850: la sua etichetta è un valore convenzionale sopra il limite misurabile. Le ancore, misurate fra loro, coprono una scala un po' più stretta del nominale (vedi [DEBUG.md](DEBUG.md)), quindi i numeri vanno letti come livello, non come Elo certificato, e su un telefono lento la forza effettiva scende.

## Dove sta cosa

```
src/engine/     client UCI sul Worker Stockfish (coda, stop, opzioni, log)
src/game/       modello partita locale, regole, PGN, Elo, libro di aperture
src/review/     classificazione, precisione, budget e cache delle valutazioni
src/bots/       dodici bot, scelta della mossa, battute e quick chat
src/storage/    stato locale (partite, Elo, impostazioni)
src/i18n/       dizionari IT/EN e hook di traduzione
src/theme/      temi scacchiera e set di pezzi
src/app/        schermate, scacchiera, pezzi, barra di valutazione, pannello debug
tests/          test Vitest
scripts/        avvio, server statico, sincronizzazione motore, controllo forza bot
android/        wrapper WebView e script di build dell'APK
```

## Dati e privacy

Le partite sono in `localStorage` (`chesskers.v1`), le valutazioni in IndexedDB (`chesskers-evals`). Niente viene inviato altrove. Da **Impostazioni → Dati** puoi cancellare partite, azzerare l'Elo o rimuovere tutto.

## Limiti noti

- Brillante e Grande sono euristiche, non una classificazione certificata.
- La forza dei bot è misurata a tempo ridotto nella macchina di sviluppo: l'ordine è affidabile, i valori assoluti hanno un margine di circa ±150.
- Non c'è sincronizzazione fra dispositivi: cambiando browser o cancellando i dati le partite spariscono.
- Il layout mobile è stato verificato per assenza di scorrimento orizzontale, non con un test su un telefono fisico.
- Le partite non hanno orologio, per scelta di questa versione.

## Licenza

Codice rilasciato sotto **GNU GPL v3.0 o successiva** (vedi [LICENSE](LICENSE), che contiene il testo integrale canonico della licenza), perché il progetto distribuisce Stockfish.

- [Stockfish](https://github.com/official-stockfish/Stockfish) 19, compilato in WebAssembly da [stockfish.js](https://github.com/nmrugg/stockfish.js): GPL-3.0.
- [chess.js](https://github.com/jhlywa/chess.js): BSD-2-Clause.
- Pezzi, icone, avatar e interfaccia sono originali: nessun asset di chess.com è usato o incluso.
