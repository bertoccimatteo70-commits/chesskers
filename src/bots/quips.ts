import type { Bot } from './bots'

type Voice = Bot['voice']
type Line = [it: string, en: string]
export type Category =
  | 'greeting'
  | 'opening'
  | 'youBlundered'
  | 'youGreat'
  | 'youMissed'
  | 'winning'
  | 'losing'
  | 'check'
  | 'capture'
  | 'promotion'
  | 'gameWin'
  | 'gameLoss'
  | 'gameDraw'

const POOLS: Record<Voice, Record<Category, Line[]>> = {
  shy: {
    greeting: [
      ['Ciao… spero di non fare troppi errori.', 'Hi… I hope I do not blunder too much.'],
      ['Ciao, io gioco piano piano.', 'Hi, I play slowly.'],
      ['Eccomi. Non prometto niente.', 'Here I am. No promises.'],
    ],
    opening: [
      ['Ho studiato due mosse, forse.', 'I studied two moves, maybe.'],
      ['Partiamo tranquilli.', 'Let us start calmly.'],
      ['Questa la conosco… credo.', 'I know this one… I think.'],
    ],
    youBlundered: [
      ['Oh! Forse quella non era la migliore.', 'Oh! Maybe that was not the best.'],
      ['Anche io sbaglio spesso, tranquillo.', 'I blunder a lot too, do not worry.'],
      ['Aspetta, posso approfittarne?', 'Wait, can I use that?'],
    ],
    youGreat: [
      ['Wow, bella mossa.', 'Wow, nice move.'],
      ['Non l’avevo vista per niente.', 'I did not see that at all.'],
      ['Sei più forte di me, eh.', 'You are stronger than me, huh.'],
    ],
    youMissed: [
      ['Peccato, c’era qualcosa di meglio.', 'Shame, something better was there.'],
      ['Quasi! Ma non so quale.', 'Close! But I do not know which.'],
      ['Respira, succede.', 'Breathe, it happens.'],
    ],
    winning: [
      ['Sto andando bene? Non ci credo.', 'Am I doing well? I cannot believe it.'],
      ['Oddio, sono avanti.', 'Oh no, I am ahead.'],
      ['Non dirlo a nessuno.', 'Do not tell anyone.'],
    ],
    losing: [
      ['Aiuto.', 'Help.'],
      ['Forse dovevo studiare di più.', 'Maybe I should have studied more.'],
      ['Non è finita… no?', 'It is not over… is it?'],
    ],
    check: [
      ['Scacco… scusa!', 'Check… sorry!'],
      ['Oh, scacco. Non volevo spaventarti.', 'Oh, check. I did not mean to scare you.'],
      ['Il re! Scusa, è il mio lavoro.', 'The king! Sorry, it is my job.'],
    ],
    capture: [
      ['Ho preso un pezzo? Mica male.', 'I took a piece? Not bad.'],
      ['Scusa, serviva.', 'Sorry, I needed it.'],
    ],
    promotion: [
      ['Promuovo! Che emozione.', 'Promoting! How exciting.'],
      ['Una donna nuova di zecca.', 'A brand new queen.'],
    ],
    gameWin: [
      ['Ho vinto? Davvero?', 'I won? Really?'],
      ['Non ci credo, ho vinto io.', 'I cannot believe I won.'],
      ['Grazie per la partita… scusa.', 'Thanks for the game… sorry.'],
    ],
    gameLoss: [
      ['Bravo, hai giocato meglio.', 'Well played, you were better.'],
      ['Mi hai battuto pulito.', 'You beat me fair and square.'],
      ['Un’altra volta, magari.', 'Another time, maybe.'],
    ],
    gameDraw: [
      ['Pari, va bene così.', 'A draw is fine.'],
      ['Nessuno vince, nessuno piange.', 'Nobody wins, nobody cries.'],
      ['Buon punto per tutti.', 'A good point for both.'],
    ],
  },
  cocky: {
    greeting: [
      ['Preparati a perdere.', 'Get ready to lose.'],
      ['Spero tu abbia tempo.', 'I hope you have time.'],
      ['Io non scordo le sconfitte.', 'I do not forget losses.'],
    ],
    opening: [
      ['Questa la gioco a occhi chiusi.', 'I can play this blindfolded.'],
      ['Te l’avevo detto che ero preparato.', 'Told you I was prepared.'],
      ['Andiamo a fare sul serio.', 'Let us get serious.'],
    ],
    youBlundered: [
      ['Ahia. Questo lo vedo anch’io.', 'Ouch. Even I saw that one.'],
      ['Grazie, non dovevi.', 'Thanks, you did not have to.'],
      ['La partita è già mia.', 'The game is already mine.'],
    ],
    youGreat: [
      ['Fortuna.', 'Lucky.'],
      ['Non male, per uno che improvvisa.', 'Not bad for someone improvising.'],
      ['Okay, una buona. Una.', 'Okay, one good move. One.'],
    ],
    youMissed: [
      ['Ti è scappata l’occasione.', 'You missed your chance.'],
      ['L’hai vista? No, non l’hai vista.', 'Did you see it? No, you did not.'],
      ['E adesso?', 'And now?'],
    ],
    winning: [
      ['La partita è mia.', 'This game is mine.'],
      ['Conto già i punti.', 'I am already counting the points.'],
      ['Puoi sempre abbandonare.', 'You can always resign.'],
    ],
    losing: [
      ['Sto solo scaldando.', 'I am just warming up.'],
      ['Errore mio, non tuo.', 'My mistake, not yours.'],
      ['Rivincita, comunque.', 'Rematch, either way.'],
    ],
    check: [
      ['Scacco, e non è finita.', 'Check, and I am not done.'],
      ['Non scappare.', 'Do not run away.'],
      ['Il re è in pericolo, sveglia.', 'The king is in danger, wake up.'],
    ],
    capture: [
      ['Questo pezzo lo prendo io.', 'That piece is mine.'],
      ['Materiale è materiale.', 'Material is material.'],
    ],
    promotion: [
      ['Regina. Come previsto.', 'Queen. As expected.'],
      ['E adesso divertiti.', 'Now try to have fun.'],
    ],
    gameWin: [
      ['Troppo facile.', 'Too easy.'],
      ['Come previsto.', 'As predicted.'],
      ['La prossima volta porta un amico.', 'Next time bring a friend.'],
    ],
    gameLoss: [
      ['Rivincita. Subito.', 'Rematch. Now.'],
      ['Ti ho sottovalutato.', 'I underestimated you.'],
      ['Non è successo niente.', 'Nothing happened.'],
    ],
    gameDraw: [
      ['Non vale, rifacciamo.', 'Does not count, let us play again.'],
      ['Un pareggio non mi basta.', 'A draw is not enough for me.'],
      ['Hai resistito. Bene.', 'You held on. Fine.'],
    ],
  },
  kind: {
    greeting: [
      ['Buona partita, divertiti.', 'Good game, have fun.'],
      ['Ciao! Nessuna fretta.', 'Hi! No rush.'],
      ['Spero sia una bella partita.', 'I hope it is a good game.'],
    ],
    opening: [
      ['Conosco questa apertura.', 'I know this opening.'],
      ['Bel inizio, pulito.', 'Nice start, clean.'],
      ['Vediamo dove andiamo.', 'Let us see where this goes.'],
    ],
    youBlundered: [
      ['Capita a tutti, respira.', 'It happens to everyone, breathe.'],
      ['Non preoccuparti, si recupera.', 'Do not worry, it can be recovered.'],
      ['Anche i grandi sbagliano.', 'Even the greats blunder.'],
    ],
    youGreat: [
      ['Ottima idea, complimenti.', 'Great idea, well done.'],
      ['Questa è da incorniciare.', 'That one deserves a frame.'],
      ['Mi hai sorpreso.', 'You surprised me.'],
    ],
    youMissed: [
      ['Quasi! Guarda di nuovo la posizione.', 'So close! Look at the position again.'],
      ['C’era di meglio, ma va bene.', 'There was better, but it is fine.'],
      ['Ripensa a quella mossa dopo.', 'Think about that move afterwards.'],
    ],
    winning: [
      ['Sto un po’ meglio, ma resta concentrato.', 'I am a bit better, but stay focused.'],
      ['Ho un piccolo vantaggio.', 'I have a small edge.'],
      ['Non abbassare la guardia.', 'Do not lower your guard.'],
    ],
    losing: [
      ['Stai giocando molto bene.', 'You are playing very well.'],
      ['Mi stai mettendo in difficoltà.', 'You are making this hard for me.'],
      ['Devo difendermi bene.', 'I have to defend well.'],
    ],
    check: [
      ['Scacco, attenzione al re.', 'Check, mind your king.'],
      ['Ti ho messo sotto scacco, scusa.', 'I gave check, sorry.'],
      ['Il re prima di tutto.', 'The king comes first.'],
    ],
    capture: [
      ['Ho preso il pezzo, con calma.', 'I took the piece, calmly.'],
      ['Scambio equo, credo.', 'A fair trade, I think.'],
    ],
    promotion: [
      ['Promozione, niente di personale.', 'Promotion, nothing personal.'],
      ['Un altro pezzo in campo.', 'One more piece on the board.'],
    ],
    gameWin: [
      ['Bella partita, grazie.', 'Good game, thank you.'],
      ['Hai giocato bene fino in fondo.', 'You played well throughout.'],
      ['Mi è piaciuto giocare con te.', 'I enjoyed playing you.'],
    ],
    gameLoss: [
      ['Hai meritato la vittoria.', 'You deserved the win.'],
      ['Complimenti, sei stato più preciso.', 'Well done, you were more precise.'],
      ['Mi hai insegnato qualcosa.', 'You taught me something.'],
    ],
    gameDraw: [
      ['Pari giusto.', 'A fair draw.'],
      ['Nessuno dei due meritava di perdere.', 'Neither of us deserved to lose.'],
      ['Bel equilibrio.', 'A nice balance.'],
    ],
  },
  grim: {
    greeting: [
      ['Cominciamo.', 'Let us begin.'],
      ['Nessuna distrazione.', 'No distractions.'],
      ['Il tabellone è pronto.', 'The board is ready.'],
    ],
    opening: [
      ['Teoria.', 'Theory.'],
      ['Ho visto questa linea.', 'I have seen this line.'],
      ['Proseguiamo.', 'Let us continue.'],
    ],
    youBlundered: [
      ['Errore.', 'A mistake.'],
      ['Questo lo paghi.', 'You will pay for that.'],
      ['La posizione è chiara.', 'The position is clear.'],
    ],
    youGreat: [
      ['Interessante.', 'Interesting.'],
      ['Non me l’aspettavo.', 'I did not expect that.'],
      ['Bene. Continua così.', 'Good. Keep it up.'],
    ],
    youMissed: [
      ['Non hai visto la linea.', 'You did not see the line.'],
      ['Occasione sprecata.', 'A wasted chance.'],
      ['Adesso tocca a me.', 'Now it is my turn.'],
    ],
    winning: [
      ['La tecnica farà il resto.', 'Technique will do the rest.'],
      ['Il vantaggio è solido.', 'The advantage is solid.'],
      ['Non serve fretta.', 'There is no need to hurry.'],
    ],
    losing: [
      ['Non è ancora finita.', 'It is not over.'],
      ['Difesa precisa.', 'Precise defence.'],
      ['Ho visto posizioni peggiori.', 'I have seen worse positions.'],
    ],
    check: [
      ['Scacco.', 'Check.'],
      ['Il re si muove.', 'The king moves.'],
      ['Tempo guadagnato.', 'A tempo gained.'],
    ],
    capture: [
      ['Materiale.', 'Material.'],
      ['Questo era mio.', 'That was mine.'],
    ],
    promotion: [
      ['Promozione.', 'Promotion.'],
      ['Fine della storia.', 'End of story.'],
    ],
    gameWin: [
      ['Come previsto.', 'As expected.'],
      ['Vittoria tecnica.', 'A technical win.'],
      ['Nessuna sorpresa.', 'No surprises.'],
    ],
    gameLoss: [
      ['Meritato.', 'Deserved.'],
      ['Hai giocato meglio.', 'You played better.'],
      ['Prenderò nota.', 'I will take note.'],
    ],
    gameDraw: [
      ['Insufficiente da entrambe le parti.', 'Not enough from either side.'],
      ['Un punto a testa.', 'A point each.'],
      ['Risultato giusto.', 'A fair result.'],
    ],
  },
  nerdy: {
    greeting: [
      ['Ho preparato qualcosa in apertura.', 'I prepared something in the opening.'],
      ['Ho una linea nuova, credo.', 'I have a new line, I think.'],
      ['Partiamo dai dati.', 'Let us start from the data.'],
    ],
    opening: [
      ['Questa è teoria, non improvvisazione.', 'This is theory, not improvisation.'],
      ['Valutazione stabile, per ora.', 'A stable evaluation, for now.'],
      ['Ho letto un articolo su questa linea.', 'I read an article on this line.'],
    ],
    youBlundered: [
      ['La valutazione è crollata.', 'The evaluation just dropped.'],
      ['Interessante: −1,4.', 'Interesting: −1.4.'],
      ['Il motore non approva.', 'The engine does not approve.'],
    ],
    youGreat: [
      ['Mossa da motore, rispetto.', 'Engine move, respect.'],
      ['Precisione sopra il 95%.', 'Accuracy above 95%.'],
      ['Questa non l’avevo calcolata.', 'I had not calculated that.'],
    ],
    youMissed: [
      ['C’era una tattica, peccato.', 'There was a tactic, shame.'],
      ['La linea migliore era un’altra.', 'The best line was different.'],
      ['Peccato, era matto in tre.', 'Shame, it was mate in three.'],
    ],
    winning: [
      ['+1,8 e cresce.', '+1.8 and climbing.'],
      ['Il vantaggio è misurabile.', 'The advantage is measurable.'],
      ['I numeri sono dalla mia parte.', 'The numbers are on my side.'],
    ],
    losing: [
      ['Devo ricalcolare.', 'I need to recalculate.'],
      ['La mia valutazione era ottimista.', 'My evaluation was optimistic.'],
      ['Dati preoccupanti.', 'Concerning data.'],
    ],
    check: [
      ['Scacco, con tempo.', 'Check, with tempo.'],
      ['Il re è sulla colonna sbagliata.', 'The king is on the wrong file.'],
      ['Scacco e iniziativa.', 'Check and initiative.'],
    ],
    capture: [
      ['Scambio calcolato.', 'A calculated trade.'],
      ['Materiale a favore.', 'Material in my favour.'],
    ],
    promotion: [
      ['Promozione, come da tabella.', 'Promotion, as per the table.'],
      ['Nuova donna, nuova valutazione.', 'New queen, new evaluation.'],
    ],
    gameWin: [
      ['Vittoria pulita.', 'A clean win.'],
      ['Precisione alta, risultato giusto.', 'High accuracy, right result.'],
      ['I dati confermano.', 'The data confirms it.'],
    ],
    gameLoss: [
      ['Dati alla mano, hai giocato meglio.', 'The numbers say you played better.'],
      ['La mia precisione è stata inferiore.', 'My accuracy was lower.'],
      ['Studio questa partita.', 'I will study this game.'],
    ],
    gameDraw: [
      ['Precisione simile, pareggio giusto.', 'Similar accuracy, a fair draw.'],
      ['Equilibrio statistico.', 'A statistical balance.'],
      ['Un punto, nessun errore grave.', 'One point, no serious errors.'],
    ],
  },
}

/**
 * Picks a line for the situation. `seed` comes from the ply and the move
 * number, so the same bot does not repeat the same sentence every game while
 * the choice stays stable for a given position.
 */
export function quip(
  bot: Bot,
  category: Category,
  lang: 'it' | 'en',
  seed = 0,
): string {
  const pool = POOLS[bot.voice]?.[category] ?? POOLS.kind[category] ?? []
  if (!pool.length) return '…'
  const line = pool[Math.abs(Math.trunc(seed)) % pool.length]
  return lang === 'it' ? line[0] : line[1]
}

// Four short phrases: the same job as the emoji row, without turning the
// board into a chat app.
export const QUICK_CHAT = ['nice', 'oops', 'think', 'gg'] as const
export type QuickChat = (typeof QUICK_CHAT)[number]

const REPLIES: Record<string, Line[]> = {
  nice: [
    ['Grazie!', 'Thanks!'],
    ['Troppo gentile.', 'Too kind.'],
    ['Lo so, lo so.', 'I know, I know.'],
  ],
  oops: [
    ['Tutto bene?', 'Everything alright?'],
    ['Succede.', 'It happens.'],
    ['Respira.', 'Breathe.'],
  ],
  think: [
    ['Pensa bene alla prossima.', 'Think hard about the next one.'],
    ['Prenditi il tuo tempo.', 'Take your time.'],
    ['Io intanto calcolo.', 'I will calculate meanwhile.'],
  ],
  gg: [
    ['Buona partita.', 'Good game.'],
    ['Grazie, bella partita.', 'Thanks, good game.'],
    ['Ci vediamo alla prossima.', 'See you next time.'],
  ],
}

export function chatReply(key: string, lang: 'it' | 'en', seed = 0): string {
  const pool = REPLIES[key] ?? REPLIES.gg
  const line = pool[Math.abs(Math.trunc(seed)) % pool.length]
  return lang === 'it' ? line[0] : line[1]
}

export type ReactionCategory = Category
