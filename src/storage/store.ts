import type { BudgetPreset } from '../review/run'
import type { Lang } from '../i18n'
import type { EloState } from '../game/elo'
import type { LocalGame } from '../game/chessGame'
import type { Review } from '../review/run'
import { emptyElo } from '../game/elo'

export type ThemeId = 'green' | 'walnut' | 'slate'
export type PieceSet = 'classic' | 'minimal'

export type Settings = {
  lang: Lang
  theme: ThemeId
  pieces: PieceSet
  preset: BudgetPreset
}

export const DEFAULT_SETTINGS: Settings = {
  lang: 'it',
  theme: 'green',
  pieces: 'classic',
  preset: 'fast',
}

export type SavedGame = {
  game: LocalGame
  review: Review | null
  savedAt: number
}

export type AppState = {
  version: 1
  settings: Settings
  elo: EloState
  games: SavedGame[]
}

const KEY = 'chesskers.v1'
const MAX_GAMES = 60

export function emptyState(): AppState {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    elo: emptyElo(),
    games: [],
  }
}

export function loadState(): AppState {
  const base = emptyState()
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<AppState>
    return {
      version: 1,
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      elo: { ...base.elo, ...(parsed.elo ?? {}) },
      games: Array.isArray(parsed.games) ? parsed.games.slice(0, MAX_GAMES) : [],
    }
  } catch {
    return base
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ ...state, games: state.games.slice(0, MAX_GAMES) }),
    )
  } catch {
    // A full or disabled localStorage must not break the game in progress.
  }
}

export function addSavedGame(state: AppState, entry: SavedGame): AppState {
  const others = state.games.filter((item) => item.game.id !== entry.game.id)
  return { ...state, games: [entry, ...others].slice(0, MAX_GAMES) }
}

export function removeSavedGame(state: AppState, id: string): AppState {
  return { ...state, games: state.games.filter((item) => item.game.id !== id) }
}

export function clearGames(state: AppState): AppState {
  return { ...state, games: [] }
}

export function clearAll(): AppState {
  return emptyState()
}
