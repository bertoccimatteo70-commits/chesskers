# DEBUG — Chesskers v0.1.0

Rapporto di debug della fetta giocabile: cosa è stato costruito, cosa è stato verificato, cosa no.

## Ambiente

- Node 24.22.1, npm 11.19.1, Linux x86_64 (VM di sviluppo senza display).
- Browser di verifica: Chromium headless pilotato da Playwright.
- Motore: `stockfish@19.0.1`, build `lite-single` (WASM), copiata da `node_modules/stockfish/bin` in `public/engine` da `scripts/sync-engine.mjs`.
- Il motore WASM non parla UCI in Node: il controllo di forza usa la build ASM (`node node_modules/stockfish/bin/stockfish-19-asm.js`).
- Per l'APK: JDK 17 Temurin e Android SDK command line tools (build-tools 34.0.0, platform android-34), senza Gradle.

## Build e avvio

| Comando | Esito |
| --- | --- |
| `npm ci` | ok, versioni del `package-lock.json` |
| `npx tsc --noEmit` | ok |
| `npm test` | ok, 35 test in 6 file |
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
5. **Forza dei bot mal misurata** (lato harness, non lato gioco): l'analisi chiedeva `UCI_Elo` 1100 che Stockfish porta a 1320, contava come patte tutte le partite al tetto di 200 mosse e stimava l'Elo con una verosimiglianza che trattava le patte come costanti. Vedi la sezione seguente.

## Controllo di forza dei bot

`npm run bots:strength` (4 ancore × 8 partite per bot, 60 ms per mossa, ~19 minuti). Le ancore sono Stockfish 19 limitato con `UCI_Elo` 1350, 1800, 2250 e 2850 — dentro il range che l'opzione supporta davvero — e le partite che arrivano a 200 mosse vengono aggiudicate con una ricerca breve invece di valere patta a priori. La stima Elo è ai minimi quadrati sul punteggio.

### Calibrazione delle ancore

Le ancore giocano fra loro con le stesse opzioni: l'ancora da 2850 tiene il valore nominale, le altre si ricavano da quelle partite.

| Nominale | Misurata | Δ |
| --- | --- | --- |
| 1350 | 1736 | +386 |
| 1800 | 2153 | +353 |
| 2250 | 2570 | +320 |
| 2850 | 2850 | 0 |

Con 6 partite per coppia i distacchi misurati (280-420 punti) sono più stretti dei 450-600 nominali: la scala di `UCI_Elo` a 60 ms è compressa, ed è il motivo per cui i valori dei bot vanno letti come livello con un margine di circa ±150 punti.

| Bot | Etichetta | Misurato | Δ |
| --- | --- | --- | --- |
| Pippo | 400 | ≤ 1000 | — |
| Nina | 575 | ≤ 1000 | — |
| Bruno | 750 | ≤ 1000 | — |
| Zoe | 1100 | 1095 | −5 |
| Orazio | 1400 | 1415 | +15 |
| Vera | 1600 | 1575 | −25 |
| Kaito | 1850 | 1840 | −10 |
| Elsa | 2100 | 2185 | +85 |
| Marco | 2250 | 2050 | −200 |
| Iris | 2750 | 2750 | 0 |
| Viktor | 2900 | 2930 | +30 |
| Ada | 3000 | ≥ 2850 | — |

**Interpretazione.** Con ancore realistiche e 32 partite per bot la misura conferma che i bot giocavano molto sopra le etichette precedenti (+195 a +750): le etichette sono state portate sui valori misurati, quindi il Δ ora è dell'ordine del margine di misura. Due cautele: Elsa e Marco risultano invertiti di circa 130 punti, dentro il margine, quindi le etichette seguono l'ordine di progetto; e una partita equilibrata al tetto di 200 mosse vale patta, il che può premiare chi si difende bene contro un'ancora molto più forte (Elsa 4/8 contro 2850). Pippo, Nina e Bruno non hanno fatto punti nemmeno contro l'ancora più debole.

## Limiti e cose non verificate

- Nessun test su un telefono o un tablet fisico, solo emulazione di larghezza.
- Nessun test di compatibilità con Safari e Firefox.
- La forza dei bot ha un margine di misura di circa ±150 punti Elo e non un riferimento assoluto certificato (vedi sopra).
- Brillante e Grande sono euristiche: su partite brevi possono assegnare il badge in modo generoso.
- Due `Uncaught [object Object]` transitori sono comparsi una volta nella console durante i primi test, non riprodotti dopo un reload pulito e non riprodotti nelle verifiche successive.
- Il `.wasm` di Stockfish non è versionato (viene copiato da `node_modules` da `scripts/sync-engine.mjs`): senza `npm install` il build non trova il motore.
- L'APK è firmato con una chiave di debug generata in locale: va bene per installarlo su un telefono di prova, non per pubblicarlo su un negozio.
