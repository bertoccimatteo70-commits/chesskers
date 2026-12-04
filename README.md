# Chesskers

Scacchi nel browser contro dodici bot, con reazioni, revisione completa di ogni partita e salvataggio locale. Nessun account, nessun server, nessuna telemetria: tutto gira nel tuo browser.

Questa è la **fetta giocabile v0.1.0**. Lezioni, puzzle, tornei, spettatori e chat in tempo reale arriveranno in una versione successiva.

## Cosa c'è dentro

- **Scacchiera** responsive con trascinamento e tap-to-move, promozione (anche sotto-promozione), arrocco, en passant, stallo, ripetizione, regola delle 50 mosse e materiale insufficiente. Regole con [chess.js](https://github.com/jhlywa/chess.js).
- **Dodici bot** da 400 a 2400, ognuno con nome, bandiera, stile, avatar generato, battute in italiano e inglese e una forza misurata (vedi sotto).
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
- `npm run build` produce `dist/` (release), `npm run build:debug` produce `dist-debug/` (debug: nessuna minificazione, source map, log del motore nel pannello Debug).
- Entrambe le versioni sono giocabili subito dopo `npm install`: `npm run start` compila da solo se non trova il build.
- Il motore (`stockfish-19-lite-single.wasm`, 1,8 MB) non è nel repository: viene copiato da `node_modules` in `public/engine` dai comandi `dev` e `build`.

### Pannello debug

Con `npm run dev` (o aggiungendo `?debug=1` all'indirizzo) compare **Impostazioni → Debug**: trascrizione UCI del motore, FEN della posizione, PGN dell'ultima partita e pulsante per copiarli.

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

Misura fatta con `npm run bots:strength`: 20 partite contro ciascuna delle tre ancore (Stockfish con `UCI_Elo` 1100, 1700, 2300, tetto di 60 ms per mossa), stima Elo per massima verosimiglianza.

| Bot | Etichetta | Misurato | Δ | vs 1100 | vs 1700 | vs 2300 |
| --- | --- | --- | --- | --- | --- | --- |
| Pippo | 400 | 300 | −100 | 0/20 | 0/20 | 0/20 |
| Nina | 575 | 300 | −275 | 0/20 | 0/20 | 0/20 |
| Bruno | 750 | 730 | −20 | 2/20 | 1/20 | 0,5/20 |
| Zoe | 900 | 1145 | +245 | 10/20 | 1/20 | 1/20 |
| Orazio | 1075 | 1260 | +185 | 13/20 | 2/20 | 1,5/20 |
| Vera | 1250 | 1555 | +305 | 16,5/20 | 6/20 | 3,5/20 |
| Kaito | 1425 | 1895 | +470 | 18/20 | 8/20 | 10/20 |
| Elsa | 1600 | 2125 | +525 | 19/20 | 13,5/20 | 11,5/20 |
| Marco | 1800 | 2405 | +605 | 19/20 | 19,5/20 | 13,5/20 |
| Iris | 2000 | 2610 | +610 | 20/20 | 19/20 | 17/20 |
| Viktor | 2200 | 2800 | +600 | 20/20 | 19,5/20 | 18/20 |
| Ada | 2400 | 2800 | +400 | 20/20 | 20/20 | 20/20 |

**Come leggere la tabella.** L'ordine dei bot è confermato dalla misura, ma i valori assoluti sono gonfiati: a 60 ms per mossa le ancore limitate con `UCI_Elo` giocano molto sotto la loro etichetta, quindi i numeri vanno letti come limite superiore. Pippo e Nina sono a fondo scala (300: non hanno fatto punti contro nessuna ancora) e Ada/Viktor sono al tetto della scala. Le etichette dei bot sono nomi di livello, non Elo certificati, e su un telefono lento la forza effettiva scende. Il dettaglio completo è in [DEBUG.md](DEBUG.md).

## Dove sta cosa

```
src/engine/     client UCI sul Worker Stockfish (coda, stop, opzioni, log)
src/game/       modello partita locale, regole, PGN, Elo, libro di aperture
tests/          test Vitest
scripts/        avvio, server statico, sincronizzazione motore, controllo forza bot
```

## Dati e privacy

Le partite sono in `localStorage` (`chesskers.v1`), le valutazioni in IndexedDB (`chesskers-evals`). Niente viene inviato altrove. Da **Impostazioni → Dati** puoi cancellare partite, azzerare l'Elo o rimuovere tutto.

## Limiti noti

- Brillante e Grande sono euristiche, non una classificazione certificata.
- La forza dei bot è misurata a tempo ridotto nella macchina di sviluppo: l'ordine è affidabile, i valori assoluti no.
- Non c'è sincronizzazione fra dispositivi: cambiando browser o cancellando i dati le partite spariscono.
- Il layout mobile è stato verificato per assenza di scorrimento orizzontale, non con un test su un telefono fisico.
- Le partite non hanno orologio, per scelta di questa versione.

## Licenza

Codice rilasciato sotto **GNU GPL v3.0 o successiva** (vedi [LICENSE](LICENSE)), perché distribuisce Stockfish. Il testo integrale della licenza è disponibile su <https://www.gnu.org/licenses/gpl-3.0.txt>.

- [Stockfish](https://github.com/official-stockfish/Stockfish) 19, compilato in WebAssembly da [stockfish.js](https://github.com/nmrugg/stockfish.js): GPL-3.0.
- [chess.js](https://github.com/jhlywa/chess.js): BSD-2-Clause.
- Pezzi, icone, avatar e interfaccia sono originali: nessun asset di chess.com è usato o incluso.
