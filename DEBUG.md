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

Il pannello **Impostazioni → Debug** mostra la trascrizione UCI, il FEN corrente e il PGN dell'ultima partita; è attivo con `npm run dev` o con `?debug=1`.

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

`npm run bots:strength` (3 ancore × 20 partite per bot, 60 ms per mossa, ~22 minuti).

| Bot | Etichetta | Misurato | Δ |
| --- | --- | --- | --- |
| Pippo | 400 | 300 | −100 |
| Nina | 575 | 300 | −275 |
| Bruno | 750 | 730 | −20 |
| Zoe | 900 | 1145 | +245 |
| Orazio | 1075 | 1260 | +185 |
| Vera | 1250 | 1555 | +305 |
| Kaito | 1425 | 1895 | +470 |
| Elsa | 1600 | 2125 | +525 |
| Marco | 1800 | 2405 | +605 |
| Iris | 2000 | 2610 | +610 |
| Viktor | 2200 | 2800 | +600 |
| Ada | 2400 | 2800 | +400 |

**Interpretazione.** L'ordine dei bot è monotono e coerente con il progetto, ma i valori assoluti sono gonfiati di circa 300-600 punti sopra i 1400: con un tetto di 60 ms le ancore limitate con `UCI_Elo` giocano molto sotto la loro etichetta, quindi le misure sono un limite superiore. Pippo e Nina sono a fondo scala (300 = zero punti contro tutte le ancore) e Ada/Viktor al tetto. Non ho modificato i parametri dei bot sulla base di questa misura: avrebbe significato inseguire un bias delle ancore, non la forza reale. Il harness stampa un'intestazione delle ancore con valori sbagliati (1200/1600/2000 invece di 1100/1700/2300): è un difetto del report, non del calcolo.

## Limiti e cose non verificate

- Nessun test su un telefono o un tablet fisico, solo emulazione di larghezza.
- Nessun test di compatibilità con Safari e Firefox.
- La forza dei bot non ha un riferimento Elo assoluto affidabile (vedi sopra).
- Brillante e Grande sono euristiche: su partite brevi possono assegnare il badge in modo generoso.
- Due `Uncaught [object Object]` transitori sono comparsi una volta nella console durante i primi test, non riprodotti dopo un reload pulito e non riprodotti nelle verifiche successive.
- Il repository non include il testo integrale della GPL: `LICENSE` riporta la licenza scelta e il rimando al testo ufficiale, e il `.wasm` di Stockfish non è versionato (viene copiato da `node_modules`).
- `package-lock.json` non è stato caricato nel repository: `npm install` risolve le versioni dai range di `package.json`.
