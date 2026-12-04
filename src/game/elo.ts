// Local rating bookkeeping. Nothing is sent anywhere: the state is a value that
// the storage layer persists in localStorage.
export type EloState = {
  rating: number
  peak: number
  games: number
  wins: number
  draws: number
  losses: number
  streak: number
  bestStreak: number
  history: { at: number; rating: number; result: 'win' | 'loss' | 'draw'; botRating: number }[]
}

export const START_RATING = 1000

export function emptyElo(): EloState {
  return {
    rating: START_RATING,
    peak: START_RATING,
    games: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    streak: 0,
    bestStreak: 0,
    history: [],
  }
}

export function expectedScore(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400))
}

export function kFactor(games: number): number {
  if (games < 10) return 40
  if (games < 25) return 32
  return 24
}

export function ratingDelta(
  state: EloState,
  botRating: number,
  score: 0 | 0.5 | 1,
): number {
  const expected = expectedScore(state.rating, botRating)
  return Math.round(kFactor(state.games) * (score - expected))
}

export function applyResult(
  state: EloState,
  botRating: number,
  result: 'win' | 'loss' | 'draw',
  now = Date.now(),
): EloState {
  const score = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0
  const delta = ratingDelta(state, botRating, score)
  const rating = Math.max(100, state.rating + delta)
  const streak =
    result === 'win' ? Math.max(1, state.streak + 1) : result === 'loss' ? Math.min(-1, state.streak - 1) : 0
  return {
    rating,
    peak: Math.max(state.peak, rating),
    games: state.games + 1,
    wins: state.wins + (result === 'win' ? 1 : 0),
    draws: state.draws + (result === 'draw' ? 1 : 0),
    losses: state.losses + (result === 'loss' ? 1 : 0),
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    history: [
      ...state.history.slice(-199),
      { at: now, rating, result, botRating },
    ],
  }
}

export function winRate(state: EloState): number {
  if (!state.games) return 0
  return Math.round(((state.wins + state.draws / 2) / state.games) * 100)
}
