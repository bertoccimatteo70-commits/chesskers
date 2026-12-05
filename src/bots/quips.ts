import type { Bot } from './bots'

type Voice = Bot['voice']
type Category =
  | 'greeting'
  | 'youBlundered'
  | 'youGreat'
  | 'youMissed'
  | 'winning'
  | 'losing'
  | 'check'
  | 'gameWin'
  | 'gameLoss'
  | 'gameDraw'

const POOLS: Record<Voice, Record<Category, string[]>> = {
  shy: {
    greeting: ['Ciao… spero di non fare troppi errori.', 'Hi… I hope I do not blunder too much.'],
    youBlundered: ['Oh! Forse quella non era la migliore.', 'Oh! Maybe that was not the best.'],
    youGreat: ['Wow, bella mossa.', 'Wow, nice move.'],
    youMissed: ['Peccato, c’era qualcosa di meglio.', 'Shame, something better was there.'],
    winning: ['Sto andando bene? Non ci credo.', 'Am I doing well? I cannot believe it.'],
    losing: ['Aiuto.', 'Help.'],
    check: ['Scacco… scusa!', 'Check… sorry!'],
    gameWin: ['Ho vinto? Davvero?', 'I won? Really?'],
    gameLoss: ['Bravo, hai giocato meglio.', 'Well played, you were better.'],
    gameDraw: ['Pari, va bene così.', 'A draw is fine.'],
  },
  cocky: {
    greeting: ['Preparati a perdere.', 'Get ready to lose.'],
    youBlundered: ['Ahia. Questo lo vedo anch’io.', 'Ouch. Even I saw that one.'],
    youGreat: ['Fortuna.', 'Lucky.'],
    youMissed: ['Ti è scappata l’occasione.', 'You missed your chance.'],
    winning: ['La partita è mia.', 'This game is mine.'],
    losing: ['Sto solo scaldando.', 'I am just warming up.'],
    check: ['Scacco, e non è finita.', 'Check, and I am not done.'],
    gameWin: ['Troppo facile.', 'Too easy.'],
    gameLoss: ['Rivincita. Subito.', 'Rematch. Now.'],
    gameDraw: ['Non vale, rifacciamo.', 'Does not count, let us play again.'],
  },
  kind: {
    greeting: ['Buona partita, divertiti.', 'Good game, have fun.'],
    youBlundered: ['Capita a tutti, respira.', 'It happens to everyone, breathe.'],
    youGreat: ['Ottima idea, complimenti.', 'Great idea, well done.'],
    youMissed: ['Quasi! Guarda di nuovo la posizione.', 'So close! Look at the position again.'],
    winning: ['Sto un po’ meglio, ma resta concentrato.', 'I am a bit better, but stay focused.'],
    losing: ['Stai giocando molto bene.', 'You are playing very well.'],
    check: ['Scacco, attenzione al re.', 'Check, mind your king.'],
    gameWin: ['Bella partita, grazie.', 'Good game, thank you.'],
    gameLoss: ['Hai meritato la vittoria.', 'You deserved the win.'],
    gameDraw: ['Pari giusto.', 'A fair draw.'],
  },
  grim: {
    greeting: ['Cominciamo.', 'Let us begin.'],
    youBlundered: ['Errore.', 'A mistake.'],
    youGreat: ['Interessante.', 'Interesting.'],
    youMissed: ['Non hai visto la linea.', 'You did not see the line.'],
    winning: ['La tecnica farà il resto.', 'Technique will do the rest.'],
    losing: ['Non è ancora finita.', 'It is not over.'],
    check: ['Scacco.', 'Check.'],
    gameWin: ['Come previsto.', 'As expected.'],
    gameLoss: ['Meritato.', 'Deserved.'],
    gameDraw: ['Insufficiente da entrambe le parti.', 'Not enough from either side.'],
  },
  nerdy: {
    greeting: ['Ho preparato qualcosa in apertura.', 'I prepared something in the opening.'],
    youBlundered: ['La valutazione è crollata.', 'The evaluation just dropped.'],
    youGreat: ['Mossa da motore, rispetto.', 'Engine move, respect.'],
    youMissed: ['C’era una tattica, peccato.', 'There was a tactic, shame.'],
    winning: ['+1,8 e cresce.', '+1.8 and climbing.'],
    losing: ['Devo ricalcolare.', 'I need to recalculate.'],
    check: ['Scacco, con tempo.', 'Check, with tempo.'],
    gameWin: ['Vittoria pulita.', 'A clean win.'],
    gameLoss: ['Dati alla mano, hai giocato meglio.', 'The numbers say you played better.'],
    gameDraw: ['Precisione simile, pareggio giusto.', 'Similar accuracy, a fair draw.'],
  },
}

export function quip(
  bot: Bot,
  category: Category,
  lang: 'it' | 'en',
): string {
  const pool = POOLS[bot.voice]?.[category] ?? POOLS.kind[category] ?? []
  const index = lang === 'it' ? 0 : 1
  return pool[index] ?? pool[0] ?? '…'
}

// Four short phrases: the same job as the emoji row, without turning the
// board into a chat app.
export const QUICK_CHAT = ['nice', 'oops', 'think', 'gg'] as const
export type QuickChat = (typeof QUICK_CHAT)[number]

export function chatReply(key: string, lang: 'it' | 'en'): string {
  const replies: Record<string, [string, string]> = {
    nice: ['Grazie!', 'Thanks!'],
    oops: ['Tutto bene?', 'Everything alright?'],
    think: ['Pensa bene alla prossima.', 'Think hard about the next one.'],
    gg: ['Buona partita.', 'Good game.'],
  }
  const reply = replies[key] ?? replies.gg
  return lang === 'it' ? reply[0] : reply[1]
}

export type ReactionCategory = Category
