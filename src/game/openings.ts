// A compact opening book: enough to label the first moves and to mark book
// moves in the review without shipping a database.
export type Opening = { name: string; moves: string[] }

export const OPENINGS: Opening[] = [
  { name: 'Apertura italiana', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] },
  { name: 'Due cavalli', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'] },
  { name: 'Spagnola', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
  { name: 'Spagnola berlinese', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'] },
  { name: 'Partita scozzese', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'] },
  { name: 'Gambetto di re', moves: ['e4', 'e5', 'f4'] },
  { name: 'Apertura viennese', moves: ['e4', 'e5', 'Nc3'] },
  { name: 'Difesa Petrov', moves: ['e4', 'e5', 'Nf3', 'Nf6'] },
  { name: 'Difesa Philidor', moves: ['e4', 'e5', 'Nf3', 'd6'] },
  { name: 'Difesa siciliana', moves: ['e4', 'c5'] },
  { name: 'Siciliana Najdorf', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] },
  { name: 'Siciliana dragone', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'] },
  { name: 'Siciliana chiusa', moves: ['e4', 'c5', 'Nc3'] },
  { name: 'Siciliana Alapin', moves: ['e4', 'c5', 'c3'] },
  { name: 'Difesa francese', moves: ['e4', 'e6'] },
  { name: 'Francese Winawer', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4'] },
  { name: 'Difesa Caro-Kann', moves: ['e4', 'c6'] },
  { name: 'Caro-Kann avanzata', moves: ['e4', 'c6', 'd4', 'd5', 'e5'] },
  { name: 'Difesa Pirc', moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'] },
  { name: 'Difesa moderna', moves: ['e4', 'g6'] },
  { name: 'Difesa Alekhine', moves: ['e4', 'Nf6'] },
  { name: 'Scandinava', moves: ['e4', 'd5'] },
  { name: 'Partita del centro', moves: ['e4', 'e5', 'd4'] },
  { name: 'Apertura di re', moves: ['e4', 'e5'] },
  { name: 'Apertura di donna', moves: ['d4', 'd5'] },
  { name: 'Gambetto di donna', moves: ['d4', 'd5', 'c4'] },
  { name: 'Gambetto di donna accettato', moves: ['d4', 'd5', 'c4', 'dxc4'] },
  { name: 'Gambetto di donna rifiutato', moves: ['d4', 'd5', 'c4', 'e6'] },
  { name: 'Difesa slava', moves: ['d4', 'd5', 'c4', 'c6'] },
  { name: 'Difesa est-indiana', moves: ['d4', 'Nf6', 'c4', 'g6'] },
  { name: 'Difesa Nimzo-indiana', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'] },
  { name: 'Difesa ovest-indiana', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6'] },
  { name: 'Difesa Grünfeld', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'] },
  { name: 'Difesa Benoni', moves: ['d4', 'Nf6', 'c4', 'c5'] },
  { name: 'Difesa olandese', moves: ['d4', 'f5'] },
  { name: 'Sistema di Londra', moves: ['d4', 'd5', 'Bf4'] },
  { name: 'Attacco Trompowsky', moves: ['d4', 'Nf6', 'Bg5'] },
  { name: 'Apertura inglese', moves: ['c4'] },
  { name: 'Inglese simmetrica', moves: ['c4', 'c5'] },
  { name: 'Apertura Réti', moves: ['Nf3'] },
  { name: 'Apertura Bird', moves: ['f4'] },
  { name: 'Apertura Larsen', moves: ['b3'] },
  { name: 'Gambetto From', moves: ['f4', 'e5'] },
  { name: 'Difesa est-indiana classica', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7'] },
  { name: 'Difesa siciliana Rossolimo', moves: ['e4', 'c5', 'Nf3', 'Nc6', 'Bb5'] },
  { name: 'Difesa siciliana accellerata', moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'g6'] },
  { name: 'Attacco indiano di re', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'] },
  { name: 'Partita dei quattro cavalli', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6'] },
  { name: 'Difesa dei due cavalli', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5'] },
  { name: 'Gambetto danese', moves: ['e4', 'e5', 'd4', 'exd4', 'c3'] },
  { name: 'Apertura Ponziani', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'c3'] },
  { name: 'Difesa russa', moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5'] },
  { name: 'Difesa Caro-Kann classica', moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4'] },
  { name: 'Siciliana Scheveningen', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e6'] },
]

/** True when the move sequence is a prefix of a known opening line. */
export function isBookMove(moves: string[]): boolean {
  if (moves.length === 0) return false
  return OPENINGS.some(
    (opening) =>
      opening.moves.length >= moves.length &&
      moves.every((move, index) => opening.moves[index] === move),
  )
}

/**
 * Next book moves for the current game, used to vary the first plies instead of
 * letting every bot replay the same engine line from move one.
 */
export function bookCandidates(moves: string[]): string[] {
  const next = new Set<string>()
  for (const opening of OPENINGS) {
    if (opening.moves.length <= moves.length) continue
    if (!moves.every((move, index) => opening.moves[index] === move)) continue
    const candidate = opening.moves[moves.length]
    if (candidate) next.add(candidate)
  }
  return [...next]
}

/** Random book move for the current position, or null outside the book. */
export function pickBookMove(
  moves: string[],
  random: () => number = Math.random,
): string | null {
  const candidates = bookCandidates(moves)
  if (!candidates.length) return null
  return candidates[Math.floor(random() * candidates.length)] ?? null
}

/** The longest matching opening name, if any. */
export function openingName(moves: string[]): string | null {
  let best: Opening | null = null
  for (const opening of OPENINGS) {
    if (opening.moves.length > moves.length) continue
    if (!opening.moves.every((move, index) => moves[index] === move)) continue
    if (!best || opening.moves.length > best.moves.length) best = opening
  }
  return best?.name ?? null
}
