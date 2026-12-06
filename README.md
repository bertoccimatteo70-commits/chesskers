# Chesskers

Scacchi nel browser contro dodici bot, con reazioni, revisione completa di ogni partita e salvataggio locale. Nessun account, nessun server, nessuna telemetria: tutto gira nel tuo browser.

Questa è la **fetta giocabile v0.1.2**. Lezioni, puzzle, tornei, spettatori e chat in tempo reale arriveranno in una versione successiva.

## Cosa c'è dentro

- **Scacchiera** responsive con trascinamento e tap-to-move, promozione (anche sotto-promozione), arrocco, en passant, stallo, ripetizione, regola delle 50 mosse e materiale insufficiente. Regole con [chess.js](https://github.com/jhlywa/chess.js).
- **Dodici bot** da 400 a 3400, ognuno con nome, codice paese, stile, avatar generato, battute in italiano e inglese e una forza misurata (vedi sotto).
- **Quattro schermate separate** con barra inferiore: la scala dei bot, la scheda dell'avversario prima di iniziare, il profilo con rating e bilancio, le impostazioni a schede. La pagina non scorre: scorre solo il contenuto, e la partita usa tutto lo schermo con il pannello mosse a scomparsa.
- **Si comporta come un'app**: viewport fisso, barra inferiore, tasto Back che torna indietro e chiede conferma prima di lasciare una partita in corso, portrait bloccato nell'APK, zoom e menu di pressione lunga disattivati nel WebView, conferme in-app (niente `window.confirm`, che Android sopprime).
- **Reazioni**: il bot commenta i tuoi errori e le tue trovate, quattro frasi rapide al posto delle emoji, badge in tempo reale sulla mossa appena giocata, barra di valutazione.
- **Revisione Stockfish trasparente**: motore, profondità, posizioni e tempo usati, perdita in pedoni per ogni mossa, linea migliore in notazione SAN. Dieci classificazioni (Brillante, Grande, Migliore, Ottima, Buona, Teoria, Imprecisione, Errore, Errore grave, Occasione persa), precisione in percentuale, grafico della valutazione, mossa migliore suggerita con freccia sulla scacchiera, navigazione mossa per mossa con le frecce della tastiera.
- **Budget di analisi esplicito**: Veloce (400 ms e profondità 16 per posizione, massimo 60 s) o Approfondita (1,2 s e profondità 20, massimo 180 s), con barra di avanzamento, tempo rimanente stimato, **Annulla** e ripresa dalla cache. Su dispositivi lenti l'analisi si riduce da sola.
- **Salvataggio locale**: partite, revisioni, Elo e impostazioni restano sul dispositivo. Esportazione PGN. Cache delle valutazioni in IndexedDB.
- **Elo locale a media di prestazioni**: ogni partita vale una prestazione contro l'avversario e il rating è la media pesata delle partite, non un +1 contro un principiante. Andamento, serie di vittorie, media prestazioni e statistiche.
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

`apk/chesskers-0.1.2.apk` è l'app compilata dal build web dentro un wrapper WebView minimo, firmata con una chiave di debug e senza permesso di rete: funziona offline come nel browser. Richiede Android 7.0 (API 24) o superiore e l'installazione da origini sconosciute. L'APK contiene solo codice e asset reali: non viene gonfiato con file di riempimento.

L'APK della release **v0.1.2** viene compilato da GitHub Actions (`.github/workflows/android-apk.yml`) e allegato alla pagina della release insieme al suo `sha256`: si scarica da là, senza passare da un link in chat. Il workflow parte quando la release viene pubblicata o a mano (`workflow_dispatch`) con il tag da compilare.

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

Misura fatta con `npm run bots:strength`. Tre ancore Stockfish 19 con `UCI_Elo` 1800, 2250 e 2850 giocano 12 partite per coppia; i cinque bot dubbi giocano contro le ancore e fra loro (16 partite per coppia, 20 fra Elsa e Marco, 18 fra Iris, Viktor e Ada); un unico fit Elo ai minimi quadrati mette tutto sulla stessa scala, con intervallo bootstrap al 95%. I bot usano il tempo che hanno nell'app (tetto 400 ms) e le partite che arrivano a 140 mosse vengono aggiudicate con una ricerca breve a piena forza invece di valere patta.

Le ancore misurate: **1800 → 1888**, **2250 → 2433**, **2850 → 2850** (quest'ultima è il punto fisso della scala).

| Bot | Etichetta | Intervallo 95% | Partite | Contro le ancore | Contro i bot |
| --- | --- | --- | --- | --- | --- |
| Elsa | 2385 | 1980–2520 | 52 | 2250: 8,5/16 · 1800: 10,5/16 | Marco: 7/20 |
| Marco | 2465 | 2280–2600 | 52 | 1800: 16/16 · 2250: 8/16 | Elsa: 13/20 |
| Iris | 2895 | 2690–3010 | 68 | 2250: 12/16 · 2850: 10/16 | Viktor: 3,5/18 · Ada: 1/18 |
| Viktor | 3125 | 3050–3200 | 52 | 2850: 15/16 | Iris: 14,5/18 · Ada: 1/18 |
| Ada | 3400 | ≥ 3400 | 52 | 2850: 16/16 | Iris: 17/18 · Viktor: 17/18 |

Gli altri sette bot non erano in dubbio e mantengono le etichette della misura precedente: Pippo 400, Nina 575, Bruno 750, Zoe 1100, Orazio 1400, Vera 1600, Kaito 1850.

**Come leggere la tabella.** Elsa e Marco erano gli unici due con l'ordine sospetto: la misura li mette a 80 punti di distanza con Marco davanti, cioè nello stesso ordine delle etichette, ma con intervalli che si sovrappongono — vanno letti come pari, non come una gerarchia certa. I tre sopra 2600 prima erano indistinguibili perché nessuna ancora arriva lassù: ora le partite dirette li separano (Iris → Viktor +230, Viktor → Ada +275, tutti intervalli disgiunti). Ada ha vinto tutte le partite anche contro Viktor, quindi 3400 è un limite inferiore: il fit si ferma lì e non sappiamo quanto sopra. I numeri sono un livello misurato a tempo ridotto su questa macchina, non un Elo certificato; su un telefono lento la forza effettiva scende.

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
```

## Dati e privacy

Le partite sono in `localStorage` (`chesskers.v1`), le valutazioni in IndexedDB (`chesskers-evals`). Niente viene inviato altrove. Da **Impostazioni → Dati** puoi cancellare partite, azzerare l'Elo o rimuovere tutto.

## Limiti noti

- Brillante e Grande sono euristiche, non una classificazione certificata.
- La forza dei bot è misurata a tempo ridotto nella macchina di sviluppo: l'ordine è affidabile, i valori assoluti no. Gli intervalli al 95% sono in [DEBUG.md](DEBUG.md).
- Non c'è sincronizzazione fra dispositivi: cambiando browser o cancellando i dati le partite spariscono.
- Il layout mobile è stato verificato per assenza di scorrimento orizzontale, non con un test su un telefono fisico.
- Le partite non hanno orologio, per scelta di questa versione.

## Licenza

Codice rilasciato sotto **GNU GPL v3.0 o successiva** (vedi [LICENSE](LICENSE), che contiene il testo integrale canonico della licenza), perché il progetto distribuisce Stockfish.

- [Stockfish](https://github.com/official-stockfish/Stockfish) 19, compilato in WebAssembly da [stockfish.js](https://github.com/nmrugg/stockfish.js): GPL-3.0.
- [chess.js](https://github.com/jhlywa/chess.js): BSD-2-Clause.
- Pezzi, icone, avatar e interfaccia sono originali: nessun asset di chess.com è usato o incluso.
