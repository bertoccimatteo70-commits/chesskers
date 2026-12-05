import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { BookOpen, Swords, TrendingUp, SlidersHorizontal } from 'lucide-react'
import { Chess, type Color, type Square } from 'chess.js'
import { I18nProvider, useI18n } from '../i18n'
import { BOTS, botById, type Bot } from '../bots/bots'
import { botOptions, chooseMove } from '../bots/chooseMove'
import { chatReply, quip } from '../bots/quips'
import {
  applyResult,
  type EloState,
} from '../game/elo'
import {
  chessAt,
  humanOutcome,
  playMove,
  playUci,
  resign,
  setEval,
  startGame,
  toPgn,
  uciAt,
  type LocalGame,
} from '../game/chessGame'
import { isBookMove } from '../game/openings'
import { engine, type Line, type SearchResult } from '../engine/stockfish'
import {
  classifyMove,
  materialFor,
  scoreToCp,
  winPercent,
  type MoveClass,
} from '../review/classify'
import {
  runReview,
  type BudgetPreset,
  type Review,
  type ReviewProgress,
} from '../review/run'
import {
  addSavedGame,
  clearAll as clearAllState,
  clearGames,
  loadState,
  removeSavedGame,
  saveState,
  type AppState,
  type SavedGame,
  type Settings,
} from '../storage/store'
import { emptyElo } from '../game/elo'
import { themeById } from '../theme/themes'
import { BrandMark } from './BrandMark'
import { GameView, type Session } from './GameView'
import { HistoryView } from './HistoryView'
import { PlayView } from './PlayView'
import { ProfileView } from './ProfileView'
import { ReviewView } from './ReviewView'
import { SetupView } from './SetupView'
import { SettingsView } from './SettingsView'

type View = 'play' | 'setup' | 'game' | 'review' | 'history' | 'profile' | 'settings'
type PreAnalysis = { ply: number; win: number; bestWin: number; best: string | null; secondWin: number | null }

export function App() {
  const [state, setState] = useState<AppState>(() => loadState())
  useEffect(() => {
    saveState(state)
    document.documentElement.lang = state.settings.lang
  }, [state])
  return (
    <I18nProvider
      lang={state.settings.lang}
      setLang={(lang) => setState((current) => ({ ...current, settings: { ...current.settings, lang } }))}
    >
      <Shell state={state} setState={setState} />
    </I18nProvider>
  )
}

function Shell({
  state,
  setState,
}: {
  state: AppState
  setState: Dispatch<SetStateAction<AppState>>
}) {
  const { t, lang } = useI18n()
  const [view, setView] = useState<View>('play')
  const [setupBot, setSetupBot] = useState<Bot | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [delta, setDelta] = useState<number | null>(null)
  const [reviewGame, setReviewGame] = useState<LocalGame | null>(null)
  const [reviewBot, setReviewBot] = useState<Bot | null>(null)
  const [review, setReview] = useState<Review | null>(null)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<ReviewProgress | null>(null)
  const [preset, setPreset] = useState<BudgetPreset>(state.settings.preset)
  const [reactionOverride, setReactionOverride] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const preRef = useRef<PreAnalysis | null>(null)
  const busyRef = useRef(false)

  const settings = state.settings
  const theme = themeById(settings.theme)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  const finishGame = useCallback(
    (game: LocalGame, bot: Bot) => {
      const outcome = humanOutcome(game)
      if (!outcome) return
      if (state.games.some((entry) => entry.game.id === game.id)) return
      const reaction = quip(
        bot,
        outcome === 'win' ? 'gameLoss' : outcome === 'loss' ? 'gameWin' : 'gameDraw',
        lang,
      )
      const nextElo = applyResult(state.elo, bot.rating, outcome)
      setDelta(nextElo.rating - state.elo.rating)
      setSession((current) =>
        current ? { ...current, game, thinking: false, saved: true, reaction } : current,
      )
      setState((current) => {
        if (current.games.some((entry) => entry.game.id === game.id)) return current
        const saved = addSavedGame(current, {
          game,
          review: null,
          savedAt: Date.now(),
        })
        return { ...saved, elo: applyResult(current.elo, bot.rating, outcome) }
      })
    },
    [lang, setState, state.elo, state.games],
  )

  const botTurn = useCallback(
    async (game: LocalGame, bot: Bot) => {
      const result = await engine().search(game.fens[0], game.sans, botOptions(bot))
      const area = chessAt(game)
      const legal = area.moves({ verbose: true }).map(
        (move) => `${move.from}${move.to}${move.promotion ?? ''}`,
      )
      const uci = chooseMove(bot, legal, result)
      const assessment = assess(game, bot, result, preRef.current, lang)
      let next = game
      const line = result.lines[0]
      if (line) {
        const botCp = scoreToCp(line.cp, line.mate)
        const botColor: Color = game.humanColor === 'w' ? 'b' : 'w'
        next = setEval(game, game.sans.length, botColor === 'w' ? botCp : -botCp)
      }
      const moved = uci ? (playUci(next, uci) ?? next) : next
      preRef.current = null
      setSession((current) =>
        current
          ? {
              ...current,
              game: moved,
              thinking: false,
              badge: assessment?.badge ?? current.badge,
              reaction: assessment?.reaction ?? current.reaction,
            }
          : current,
      )
      busyRef.current = false
      if (moved.result) finishGame(moved, bot)
    },
    [finishGame, lang],
  )

  const start = useCallback(
    (bot: Bot, color: Color | 'random') => {
      const humanColor: Color =
        color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
      const game = startGame(bot.id, humanColor)
      preRef.current = null
      setDelta(null)
      setReview(null)
      setReviewGame(null)
      setReviewBot(null)
      setReactionOverride(null)
      setSetupBot(null)
      setView('game')
      setSession({
        game,
        bot,
        thinking: humanColor === 'b',
        reaction: quip(bot, 'greeting', lang),
        badge: null,
        saved: false,
      })
      if (humanColor === 'b') {
        busyRef.current = true
        void botTurn(game, bot)
      }
    },
    [botTurn, lang],
  )

  const move = useCallback(
    (from: Square, to: Square, promotion?: string) => {
      const current = session
      if (!current || current.thinking || current.game.result || busyRef.current) return
      const next = playMove(current.game, { from, to, promotion })
      if (!next) return
      setReactionOverride(null)
      setSession({ ...current, game: next, badge: null })
      if (next.result) {
        finishGame(next, current.bot)
        return
      }
      busyRef.current = true
      void botTurn(next, current.bot)
    },
    [botTurn, finishGame, session],
  )

  // Quiet pre-analysis of the human's position: it powers the live move badge
  // and the bot's reaction without spending a separate review search.
  useEffect(() => {
    if (view !== 'game' || !session) return
    const { game } = session
    if (game.result || session.thinking) return
    const humanTurn = game.sans.length % 2 === (game.humanColor === 'w' ? 0 : 1)
    if (!humanTurn) return
    const ply = game.sans.length
    let live = true
    const timer = setTimeout(() => {
      void engine()
        .search(game.fens[0], game.sans.slice(0, ply), {
          movetime: 150,
          depth: 12,
          multiPv: 2,
        })
        .then((result) => {
          if (!live) return
          const first = result.lines[0]
          if (!first) return
          const cp = scoreToCp(first.cp, first.mate)
          const second = result.lines[1]
          // Store the evaluation of the position the human is looking at, so the
          // bar is accurate before their move as well.
          setSession((current) =>
            current &&
            current.game.id === game.id &&
            current.game.sans.length === ply &&
            current.game.evals[ply] === null
              ? {
                  ...current,
                  game: setEval(
                    current.game,
                    ply,
                    current.game.humanColor === 'w' ? cp : -cp,
                  ),
                }
              : current,
          )
          preRef.current = {
            ply,
            win: winPercent(cp, first.mate),
            bestWin: winPercent(cp, first.mate),
            best: first.pv[0] ?? null,
            secondWin: second
              ? winPercent(scoreToCp(second.cp, second.mate), second.mate)
              : null,
          }
        })
        .catch(() => undefined)
    }, 250)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [
    view,
    session?.game.id,
    session?.game.sans.length,
    session?.thinking,
    session?.game.result,
  ])
  const leaveGame = () => {
    busyRef.current = false
    setSession(null)
    setView('play')
  }

  const resignGame = () => {
    if (!session || session.game.result) return
    if (!window.confirm(t('game.resignQuestion'))) return
    const next = resign(session.game)
    setSession({ ...session, game: next })
    finishGame(next, session.bot)
  }

  const chat = (key: string) => {
    setReactionOverride(chatReply(key, lang))
  }

  const openReview = useCallback(
    (game: LocalGame, bot: Bot, existing: Review | null) => {
      setReviewGame(game)
      setReviewBot(bot)
      setReview(existing)
      setProgress(null)
      setRunning(false)
      setPreset(state.settings.preset)
      setView('review')
    },
    [state.settings.preset],
  )

  const openSaved = (entry: SavedGame) => {
    openReview(entry.game, botById(entry.game.botId), entry.review)
  }

  const startReview = async () => {
    if (!reviewGame || !reviewBot || running) return
    const controller = new AbortController()
    abortRef.current = controller
    setRunning(true)
    setProgress(null)
    setReview(null)
    try {
      const result = await runReview(engine(), {
        game: reviewGame,
        preset,
        signal: controller.signal,
        onProgress: setProgress,
      })
      setReview(result)
      setState((current) => ({
        ...current,
        games: current.games.map((entry) =>
          entry.game.id === reviewGame.id ? { ...entry, review: result } : entry,
        ),
      }))
      if (result.partial) setToast(t('review.cancelled', { done: result.analyzed, total: result.total }))
    } catch {
      setToast(t('review.empty'))
    } finally {
      setRunning(false)
      abortRef.current = null
    }
  }

  const cancelReview = () => {
    abortRef.current?.abort()
    engine().stop()
  }

  const deleteReviewGame = () => {
    if (!reviewGame) return
    if (!window.confirm(t('history.deleteQuestion'))) return
    setState((current) => removeSavedGame(current, reviewGame.id))
    setView('play')
    setReviewGame(null)
  }

  const exportPgn = (game: LocalGame) => {
    const bot = botById(game.botId)
    const white = game.humanColor === 'w' ? t('game.you') : bot.name
    const black = game.humanColor === 'b' ? t('game.you') : bot.name
    const blob = new Blob([toPgn(game, white, black)], { type: 'application/x-chess-pgn' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `chesskers-${game.id.slice(0, 8)}.pgn`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const changeSettings = (patch: Partial<Settings>) => {
    setState((current) => ({ ...current, settings: { ...current.settings, ...patch } }))
    if (patch.preset) setPreset(patch.preset)
  }

  const resetElo = (): EloState => emptyElo()

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setView('play')}>
          <BrandMark />
          <span className="brand-name">Chesskers</span>
        </button>
        <nav>
          <button
            className={view === 'play' || view === 'setup' ? 'on' : ''}
            onClick={() => setView('play')}
          >
            <Swords size={15} /> {t('nav.play')}
          </button>
          <button className={view === 'profile' ? 'on' : ''} onClick={() => setView('profile')}>
            <TrendingUp size={15} /> {t('nav.profile')}
          </button>
          <button
            className={view === 'history' || view === 'review' ? 'on' : ''}
            onClick={() => setView('history')}
          >
            <BookOpen size={15} /> {t('nav.history')}
            {state.games.length > 0 && <i className="nav-count">{state.games.length}</i>}
          </button>
          <button className={view === 'settings' ? 'on' : ''} onClick={() => setView('settings')}>
            <SlidersHorizontal size={15} /> {t('nav.settings')}
          </button>
        </nav>
        <button className="elo-chip" onClick={() => setView('profile')} title={t('home.elo')}>
          {t('home.eloShort')} <strong>{state.elo.rating}</strong>
        </button>
      </header>

      <main>
        {view === 'play' && (
          <PlayView
            elo={state.elo}
            onPick={(bot) => {
              setSetupBot(bot)
              setView('setup')
            }}
          />
        )}

        {view === 'setup' && setupBot && (
          <SetupView
            bot={setupBot}
            pieces={settings.pieces}
            onStart={(color) => start(setupBot, color)}
            onBack={() => setView('play')}
          />
        )}

        {view === 'profile' && <ProfileView elo={state.elo} saved={state.games} />}

        {view === 'game' && session && (
          <GameView
            session={{ ...session, reaction: reactionOverride ?? session.reaction }}
            theme={theme}
            pieces={settings.pieces}
            rating={state.elo.rating}
            delta={delta}
            onMove={move}
            onResign={resignGame}
            onRematch={() => start(session.bot, session.game.humanColor)}
            onNewGame={leaveGame}
            onReview={() => openReview(session.game, session.bot, null)}
            onChat={chat}
            onDismissResult={() => setView('play')}
          />
        )}

        {view === 'review' && reviewGame && reviewBot && (
          <ReviewView
            game={reviewGame}
            bot={reviewBot}
            review={review}
            running={running}
            progress={progress}
            preset={preset}
            theme={theme}
            pieces={settings.pieces}
            onPreset={setPreset}
            onStart={() => void startReview()}
            onCancel={cancelReview}
            onBack={() => setView(session ? 'game' : 'play')}
            onDelete={deleteReviewGame}
            onExport={() => exportPgn(reviewGame)}
          />
        )}

        {view === 'history' && (
          <HistoryView
            entries={state.games}
            onOpen={openSaved}
            onDelete={(entry) => {
              if (!window.confirm(t('history.deleteQuestion'))) return
              setState((current) => removeSavedGame(current, entry.game.id))
            }}
            onExport={(entry) => exportPgn(entry.game)}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            settings={settings}
            onChange={changeSettings}
            savedCount={state.games.length}
            engineLabel={engine().version}
            debug={import.meta.env.DEV || new URLSearchParams(location.search).has('debug')}
            game={session?.game ?? state.games[0]?.game ?? null}
            onClearGames={() => setState((current) => clearGames(current))}
            onClearElo={() => setState((current) => ({ ...current, elo: resetElo() }))}
            onClearAll={() => {
              if (!window.confirm(t('settings.clearQuestion'))) return
              setState(clearAllState())
              setSession(null)
              setView('play')
            }}
          />
        )}
      </main>

      {toast && (
        <div className="toast" role="status">
          {toast}
          <button onClick={() => setToast(null)} aria-label={t('common.dismiss')}>
            ×
          </button>
        </div>
      )}

      <footer className="footer">
        <span>
          {BOTS.length} bot · Stockfish 19 lite · GPL-3.0 · {t('settings.about')}
        </span>
      </footer>
    </div>
  )
}

/** Classifies the human's last move from two evals the game already measured. */
function assess(
  game: LocalGame,
  bot: Bot,
  result: SearchResult,
  pre: PreAnalysis | null,
  lang: 'it' | 'en',
): { badge: { ply: number; cls: MoveClass }; reaction: string } | null {
  const line: Line | undefined = result.lines[0]
  if (!line || !pre || pre.ply !== game.sans.length - 1) return null
  const after = -scoreToCp(line.cp, line.mate)
  const winAfter = winPercent(after)
  const ply = game.sans.length - 1
  const before = materialFor(
    new Chess(game.fens[ply]).board().flat().filter((piece) => piece !== null),
    game.humanColor,
  )
  const later = materialFor(
    new Chess(game.fens[ply + 1]).board().flat().filter((piece) => piece !== null),
    game.humanColor,
  )
  const playedUci = uciAt(game, game.sans.length)
  const cls = classifyMove({
    isBest: Boolean(pre.best && playedUci.slice(0, 4) === pre.best.slice(0, 4)),
    bestWin: pre.bestWin,
    secondWin: pre.secondWin,
    winBefore: pre.win,
    winAfter,
    sacrifice: before - later >= 200 && after > -120,
    book: isBookMove(game.sans),
  })
  const category =
    cls === 'blunder' || cls === 'mistake'
      ? 'youBlundered'
      : cls === 'miss'
        ? 'youMissed'
        : cls === 'brilliant' || cls === 'great'
          ? 'youGreat'
          : null
  if (!category) return null
  return { badge: { ply, cls }, reaction: quip(bot, category, lang) }
}
