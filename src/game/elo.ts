// Local rating bookkeeping. Nothing is sent anywhere: the state is a value that
// the storage layer persists in localStorage.
//
// The rating is a running average of the player's *performance* in each game,
// not a fixed-K update. Beating a 400-rated beginner therefore cannot be worth
// one point while beating a 2400 is worth forty: every game is scored against
// the opponent, converted to a performance rating, and blended into the old
// value with a prior worth PRIOR_GAMES games.
export type EloState = {
  rating: number
  peak: number
  games: number
  wins: number
  draws: number
  losses: number
  streak: number
  bestStreak: number
  /** Average of the per-game performance ratings. */
  perf: number
  history: {
    at: number
    rating: number
    perf: number
    result: 'win' | 'loss' | 'draw'
    botRating: number
  }[]
}

export const START_RATING = 1000
/** Virtual games at the current rating that keep the average stable. */
export const PRIOR_GAMES = 8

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
    perf: START_RATING,
    history: [],
  }
}

export function expectedScore(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400))
}

/**
 * A single game's performance rating: the opponent's rating plus the Elo gap
 * implied by the score. A win is clamped to +680, a loss to -680, so one game
 * cannot invent a 3000 rating out of nothing.
 */
export function performanceRating(opponent: number, score: 0 | 0.5 | 1): number {
  if (score === 0.5) return opponent
  const clamped = Math.max(0.02, Math.min(0.98, score))
  return opponent + 400 * Math.log10(clamped / (1 - clamped))
}

/** Change in rating for one game: the gap between performance and rating. */
export function ratingDelta(
  state: EloState,
  botRating: number,
  score: 0 | 0.5 | 1,
): number {
  const perf = performanceRating(botRating, score)
  return Math.round((perf - state.rating) / (PRIOR_GAMES + 1))
}

export function applyResult(
  state: EloState,
  botRating: number,
  result: 'win' | 'loss' | 'draw',
  now = Date.now(),
): EloState {
  const score = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0
  const perf = performanceRating(botRating, score)
  const rating = Math.max(100, Math.round((state.rating * PRIOR_GAMES + perf) / (PRIOR_GAMES + 1)))
  const games = state.games + 1
  const perfAverage = Math.round((state.perf * state.games + perf) / games)
  const streak =
    result === 'win' ? Math.max(1, state.streak + 1) : result === 'loss' ? Math.min(-1, state.streak - 1) : 0
  return {
    rating,
    peak: Math.max(state.peak, rating),
    games,
    wins: state.wins + (result === 'win' ? 1 : 0),
    draws: state.draws + (result === 'draw' ? 1 : 0),
    losses: state.losses + (result === 'loss' ? 1 : 0),
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    perf: perfAverage,
    history: [
      ...state.history.slice(-199),
      { at: now, rating, perf: Math.round(perf), result, botRating },
    ],
  }
}

export function winRate(state: EloState): number {
  if (!state.games) return 0
  return Math.round(((state.wins + state.draws / 2) / state.games) * 100)
}
