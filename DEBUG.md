# DEBUG — Chesskers v0.1.0

Rapporto di debug della fetta giocabile: cosa è stato costruito, cosa è stato verificato, cosa no.

## Ambiente

- Node 24.22.1, npm 11.19.1, Linux x86_64 (VM di sviluppo senza display).
- Browser di verifica: Chromium headless pilotato da Playwright.
- Motore: `stockfish@19.0.1`, build `lite-single` (WASM), copiata da `node_modules/stockfish/bin` in `public/engine` da `scripts/sync-engine.mjs`.
- Il motore WASM non parla UCI in Node: il controllo di forza usa la build ASM (`node node_modules/stockfish/bin/stockfish-19-asm.js`).

## Build e avvio

| Comando | Esito |
| --- | --- |
| `npm install` | ok (`package-lock.json` generato) |
| `npx tsc --noEmit` | ok |
| `npm test` | ok |
| `npm run build` | ok, `dist/` 3,9 MB (motore WASM 1,8 MB incluso) |
| `npm run build:debug` | ok, `dist-debug/` senza minificazione e con source map |
| `node scripts/serve.mjs` | HTTP 200 su `/`, sul `.wasm` (`application/wasm`) e fallback SPA sulle rotte sconosciute |
| `bash android/build-apk.sh` | ok, `apk/chesskers-0.1.0.apk` da 1,9 MB, firma e allineamento verificati |

Il pannello **Impostazioni → Debug** mostra la trascrizione UCI, il FEN corrente e il PGN dell'ultima partita; è attivo con `npm run dev` o con `?debug=1`.

## APK Android

- Build senza Gradle: `aapt2` + `javac` + `d8` + `zipalign` + `apksigner` (JDK 17 Temurin, build-tools 34.0.0, platform android-34, tutti scaricati nella VM).
- Contenuto controllato con `unzip -l`: `classes.dex`, `assets/www/index.html`, bundle JS/CSS, i 12 avatar e `engine/stockfish-19-lite-single.{js,wasm}`.
- `aapt2 dump badging`: package `com.chesskers.app`, versionName 0.1.0, minSdk 24, targetSdk 34, activity di lancio presente.
- `zipalign -c -v 4` e `apksigner verify --print-certs`: ok, certificato di debug `CN=Chesskers debug`.
- Tutti i riferimenti del build (`/assets/...` di CSS e JS, `/bots/*.webp`, `/engine/*`) corrispondono a file presenti negli asset dell'APK.
- L'APK **non** è stato installato su un telefono o su un emulatore: questa VM non ha virtualizzazione, quindi non ho potuto aprire l'app. Va provato sul dispositivo.
- L'APK della release v0.1.0 è compilato da GitHub Actions e allegato alla release con il suo `sha256`; il workflow controlla anche `aapt2 dump badging`, `zipalign -c` e `apksigner verify` prima di caricarlo.

## Verifiche funzionali fatte in browser

- Partita completa contro Pippo con risposta del bot (`e4 Nc6`, `d4 Rb8`, `Nf3 a5`): turno, badge, barra di valutazione e lista mosse si aggiornano.
- Revisione **Veloce**: 79% di precisione, grafico cliccabile, freccia della mossa migliore, navigazione con le frecce.
- Revisione **Approfondita** annullata a metà: compare "Revisione parziale (2/3 posizioni)", l'accuratezza parziale (78%) viene salvata e resta dopo il reload; in cronologia risultano 5 partite.
- Persistenza: partite, revisioni ed Elo sopravvivono al reload (`localStorage`), le valutazioni stanno in IndexedDB.
- Nessun errore di pagina nella console durante i flussi sopra.
- Larghezza 390 px: nessuno scorrimento orizzontale (misurato via `scrollWidth`/`clientWidth`), layout a colonna singola.

## Bug trovati e corretti

1. **Doppia applicazione della mossa al motore**: si passava al Worker il FEN già aggiornato *e* la lista delle mosse, quindi la ricerca partiva da una posizione sbagliata. Ora `search(startFen, moves)` manda `position fen <start> moves ...`.
2. **Barra di valutazione vuota prima della mossa**: la pre-analisi calcolava il punteggio ma non lo salvava; ora `setEval` scrive il valore sulla posizione corrente.
3. **Simbolo "Teoria"** con emoji non allineata nei badge: sostituito con `≡`.
4. **Annullamento della revisione** che lasciava il motore occupato: `engine.stop()` chiude la ricerca in corso e la coda riparte.

## Controllo di forza dei bot

`npm run bots:strength` (tre ancore × 12 partite per coppia, partite dirette fra i bot, ~29 minuti in due slice perché la VM è stata riavviata a metà). Le ancore sono Stockfish 19 limitato con `UCI_Elo` 1800, 2250 e 2850 — dentro il range che l'opzione supporta davvero — e le partite che arrivano a 140 mosse vengono aggiudicate con una ricerca breve invece di valere patta a priori. I bot giocano al tempo che usano nell'app (tetto 400 ms). La stima è un unico fit Elo ai minimi quadrati, con intervallo bootstrap al 95% (220 ricampionamenti) e un report di separazione fra coppie adiacenti.

### Calibrazione delle ancore

Le ancore giocano fra loro con le stesse opzioni: l'ancora da 2850 tiene il valore nominale, le altre si ricavano da quelle partite.

| Nominale | Misurata | Δ |
| --- | --- | --- |
| 1800 | 1888 | +88 |
| 2250 | 2433 | +183 |
| 2850 | 2850 | 0 |

Con 12 partite per coppia i distacchi misurati (183 e 417 punti) sono più stretti dei 450 e 600 nominali: la scala di `UCI_Elo` a 90 ms è compressa, ed è il motivo per cui i valori dei bot vanno letti come livello, non come Elo assoluto.

| Bot | Etichetta | Misurato (95%) | Partite |
| --- | --- | --- | --- |
| Elsa | 2385 | 2385 (1980–2520) | 52 |
| Marco | 2465 | 2465 (2280–2600) | 52 |
| Iris | 2895 | 2895 (2690–3010) | 68 |
| Viktor | 3125 | 3125 (3050–3200) | 52 |
| Ada | 3400 | ≥ 3400 | 52 |

Punteggi per coppia: Elsa–Marco 7/20, Iris–Viktor 3,5/18, Iris–Ada 1/18, Viktor–Ada 1/18; contro le ancore Elsa 10,5/16 vs 1800 e 8,5/16 vs 2250, Marco 16/16 vs 1800 e 8/16 vs 2250, Iris 12/16 vs 2250 e 10/16 vs 2850, Viktor 15/16 vs 2850, Ada 16/16 vs 2850.

**Interpretazione.** Elsa e Marco erano l'unica coppia con l'ordine sospetto: la misura mette Marco davanti di 80 punti, come nelle etichette, ma gli intervalli si sovrappongono (1980–2520 contro 2280–2600), quindi il dato dice "pari" più che "Marco più forte". I tre sopra 2600 erano indistinguibili perché nessuna ancora calibrabile arriva lassù: le partite dirette li separano (Iris → Viktor +230, Viktor → Ada +275, intervalli disgiunti). Ada ha vinto tutte le sue partite, anche contro Viktor: il fit tocca il tetto di scansione a 3400, quindi la sua etichetta è un limite inferiore e non una misura.

I sette bot sotto Elsa non facevano parte del dubbio e non sono stati rimisurati: mantengono le etichette della misura precedente.

Novità dell'harness: le etichette non vengono più confrontate con ancore fuori range (prima `UCI_Elo` 1100 veniva portato a 1320), le partite al tetto non valgono più patta a priori ma vengono aggiudicate, e soprattutto i bot sopra 2600 si misurano fra loro invece di essere schiacciati tutti sull'ultima ancora. Il file dei record è incrementale, quindi un run interrotto (come questo, fermato dal riavvio della VM a 154 partite) riparte da dove era rimasto.

## Interfaccia e icona

- Le schermate sono state aperte una per una in Chromium headless a 390 px e a larghezza desktop: scala dei bot, scheda avversario, profilo, impostazioni (quattro schede), partita. Nessuno scorrimento orizzontale, nessuna sovrapposizione di testo.
- La scala usa una griglia a sette colonne su desktop e nasconde stile, barra di forza e nota su mobile: le colonne restanti stanno in 390 px.
- Le emoji sono state sostituite da codici paese (`ITA`, `ESP`, …) e da quattro frasi (`Bella`, `Ops`, `Ci penso`, `Buona partita`), così l'interfaccia non sembra una chat.
- L'icona Android è disegnata da `android/make-icon.py` (cavallo come poligono, nessun font richiesto): ho controllato l'anteprima a 48, 72, 96, 144 e 192 px, la variante tonda e il foreground adattivo dentro la safe zone del 66%. L'APK compilato da Actions è la prova finale che il manifest e i riferimenti `@mipmap/...` sono corretti.

## Limiti e cose non verificate

- Nessun test su un telefono o un tablet fisico, solo emulazione di larghezza.
- Nessun test di compatibilità con Safari e Firefox.
- La forza dei bot ha gli intervalli al 95% riportati sopra (da ±100 a ±270 punti) e non un riferimento assoluto certificato.
- Brillante e Grande sono euristiche: su partite brevi possono assegnare il badge in modo generoso.
- Due `Uncaught [object Object]` transitori sono comparsi una volta nella console durante i primi test, non riprodotti dopo un reload pulito e non riprodotti nelle verifiche successive.
- Il `.wasm` di Stockfish non è versionato (viene copiato da `node_modules` da `scripts/sync-engine.mjs`): senza `npm install` il build non trova il motore.
- L'APK è firmato con una chiave di debug generata in locale: va bene per installarlo su un telefono di prova, non per pubblicarlo su un negozio.
