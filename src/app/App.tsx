import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { BookOpen, Swords, TrendingUp, SlidersHorizontal } from 'lucide-react'
import { Chess, type Color, type Square } from 'chess.js'
import { I18nProvider, useI18n } from '../i18n'
import { botById, type Bot } from '../bots/bots'
import { avoidRepetition, botOptions, chooseMove } from '../bots/chooseMove'
import { chatReply, quip } from '../bots/quips'
import { applyResult, type EloState } from '../game/elo'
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
import { isBookMove, pickBookMove } from '../game/openings'
import { engine, resetEngine, type Line, type SearchResult } from '../engine/stockfish'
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
import { Dialog } from './Dialog'
import { GameView, type Session } from './GameView'
import { HistoryView } from './HistoryView'
import { PlayView } from './PlayView'
import { ProfileView } from './ProfileView'
import { ReviewView } from './ReviewView'
import { SetupView } from './SetupView'
import { SettingsView } from './SettingsView'

type View = 'play' | 'setup' | 'game' | 'review' | 'history' | 'profile' | 'settings'
type PreAnalysis = { ply: number; win: number; bestWin: number; best: string | null; secondWin: number | null }
type PromptState = {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  danger?: boolean
  onConfirm: () => void
}

function viewFromHistory(): View {
  const state = history.state as { view?: View } | null
  const view = state?.view
  // A reload cannot restore a game or a review: those live in memory only.
  return view === 'game' || view === 'review' ? 'play' : (view ?? 'play')
}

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
  const [view, setViewState] = useState<View>(viewFromHistory)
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
  const [prompt, setPrompt] = useState<PromptState | null>(null)
  const [engineError, setEngineError] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const generationRef = useRef(0)
  const requestLeaveRef = useRef<() => void>(() => undefined)
  const preRef = useRef<PreAnalysis | null>(null)
  const busyRef = useRef(false)
  const viewRef = useRef<View>(view)
  const sessionRef = useRef<Session | null>(session)

  const settings = state.settings
  const theme = themeById(settings.theme)

  sessionRef.current = session
  viewRef.current = view

  /** Navigation that leaves a history entry, so Android's Back works. */
  const go = useCallback((next: View, replace = false) => {
    viewRef.current = next
    setViewState(next)
    if (replace) history.replaceState({ view: next }, '')
    else history.pushState({ view: next }, '')
  }, [])

  useEffect(() => {
    history.replaceState({ view }, '')
    const onPop = (event: PopStateEvent) => {
      const next = (event.state as { view?: View } | null)?.view ?? 'play'
      const current = sessionRef.current
      if (viewRef.current === 'game' && next !== 'game' && current && !current.game.result) {
        // Never drop a game in progress because of a stray Back press.
        history.pushState({ view: 'game' }, '')
        requestLeaveRef.current()
        return
      }
      viewRef.current = next
      setViewState(next)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // The initial entry is written once; popstate only reads the session ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (view === 'setup' && !setupBot) go('play', true)
  }, [go, setupBot, view])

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
        game.sans.length,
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
      const generation = generationRef.current
      const ply = game.sans.length
      const botColor: Color = game.humanColor === 'w' ? 'b' : 'w'
      let uci: string | null = null
      try {

      // A little opening book keeps games from starting with the same engine
      // line every time. It is only a suggestion: the move must be legal.
      if (ply < 8 && Math.random() < (bot.rating < 900 ? 0.4 : 0.7)) {
        const san = pickBookMove(game.sans)
        if (san) {
          const found = chessAt(game)
            .moves({ verbose: true })
            .find((move) => move.san === san)
          if (found) uci = `${found.from}${found.to}${found.promotion ?? ''}`
        }
      }

      let result: SearchResult | null = null
      if (!uci) {
        result = await engine().search(game.fens[0], game.sans, botOptions(bot))
        const legal = chessAt(game)
          .moves({ verbose: true })
          .map((move) => `${move.from}${move.to}${move.promotion ?? ''}`)
        uci = chooseMove(bot, legal, result)
        uci = avoidRepetition(game, uci, legal, result)
      }
      // A resignation, a new game or leaving the screen bumps the generation.
      // Anything that finishes after that must not touch the session.
      if (generation !== generationRef.current) return

      const assessment = result ? assess(game, bot, result, preRef.current, lang) : null
      let next = game
      const line = result?.lines[0]
      if (line) {
        const botCp = scoreToCp(line.cp, line.mate)
        next = setEval(game, ply, botColor === 'w' ? botCp : -botCp)
      }
      const moved = uci ? (playUci(next, uci) ?? next) : next
      preRef.current = null

      // Contextual small talk: promotion, check, capture, and a reaction to a
      // clearly winning or lost position. Not every move, so it stays quiet.
      const info =
        moved.sans.length > game.sans.length
          ? chessAt(moved).history({ verbose: true }).at(-1)
          : null
      let extra: string | null = null
      if (info) {
        if (info.promotion) extra = quip(bot, 'promotion', lang, ply)
        else if (info.san.includes('+')) extra = quip(bot, 'check', lang, ply)
        else if (info.captured) extra = quip(bot, 'capture', lang, ply)
      }
      if (!extra && line && Math.random() < 0.2) {
        const cp = scoreToCp(line.cp, line.mate) * (botColor === 'w' ? 1 : -1)
        if (cp > 150) extra = quip(bot, 'winning', lang, ply)
        else if (cp < -150) extra = quip(bot, 'losing', lang, ply)
      }

      if (generation !== generationRef.current) return
      setEngineError(false)
      setSession((current) =>
        current
          ? {
              ...current,
              game: moved,
              thinking: false,
              badge: assessment?.badge ?? current.badge,
              reaction: assessment?.reaction ?? extra ?? current.reaction,
            }
          : current,
      )
      busyRef.current = false
      if (moved.result) finishGame(moved, bot)
      } catch {
        if (generation !== generationRef.current) return
        busyRef.current = false
        setSession((current) =>
          current ? { ...current, thinking: false } : current,
        )
        setEngineError(true)
      }
    },
    [finishGame, lang],
  )

  const start = useCallback(
    (bot: Bot, color: Color | 'random') => {
      const humanColor: Color =
        color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
      const game = startGame(bot.id, humanColor)
      generationRef.current += 1
      setEngineError(false)
      engine().newGame()
      preRef.current = null
      setDelta(null)
      setReview(null)
      setReviewGame(null)
      setReviewBot(null)
      setReactionOverride(null)
      setSetupBot(null)
      go('game', viewRef.current === 'game')
      setSession({
        game,
        bot,
        thinking: humanColor === 'b',
        reaction: Math.random() < 0.5 ? quip(bot, 'greeting', lang, 0) : quip(bot, 'opening', lang, 0),
        badge: null,
        saved: false,
      })
      if (humanColor === 'b') {
        busyRef.current = true
        void botTurn(game, bot)
      }
    },
    [botTurn, go, lang],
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
  // and the bot's reaction without spending a separate review search. Skill is
  // pinned high so a weak bot cannot leave a weak setting behind.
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
          movetime: 180,
          depth: 12,
          multiPv: 2,
          skill: 20,
        })
        .then((result) => {
          if (!live) return
          const first = result.lines[0]
          if (!first) return
          const cp = scoreToCp(first.cp, first.mate)
          const second = result.lines[1]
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
    generationRef.current += 1
    engine().stop()
    busyRef.current = false
    sessionRef.current = null
    setSession(null)
    setPrompt(null)
    setEngineError(false)
    go('play', true)
  }

  const requestLeave = () => {
    setPrompt({
      title: t('game.leaveTitle'),
      message: t('game.leaveQuestion'),
      confirmLabel: t('game.leave'),
      cancelLabel: t('game.keepPlaying'),
      danger: true,
      onConfirm: leaveGame,
    })
  }
  requestLeaveRef.current = requestLeave

  /** Ends the game immediately; any search still running is now irrelevant. */
  const doResign = () => {
    const current = sessionRef.current
    if (!current || current.game.result) return
    generationRef.current += 1
    engine().stop()
    busyRef.current = false
    const next = resign(current.game)
    setSession({ ...current, game: next, thinking: false })
    finishGame(next, current.bot)
  }

  const resignGame = () => {
    if (!session || session.game.result) return
    setPrompt({
      title: t('game.resignQuestion'),
      message: t('game.resignBody'),
      confirmLabel: t('game.resignYes'),
      cancelLabel: t('game.keepPlaying'),
      danger: true,
      onConfirm: doResign,
    })
  }

  /** Recreate the worker and resume the bot turn that failed. */
  const retryEngine = () => {
    setEngineError(false)
    resetEngine()
    const current = sessionRef.current
    if (!current || current.game.result) return
    const botToMove =
      current.game.sans.length % 2 === (current.game.humanColor === 'w' ? 1 : 0)
    if (!botToMove) return
    busyRef.current = true
    setSession({ ...current, thinking: true })
    void botTurn(current.game, current.bot)
  }

  const chat = (key: string) => {
    setReactionOverride(chatReply(key, lang, session?.game.sans.length ?? 0))
  }

  const openReview = useCallback(
    (game: LocalGame, bot: Bot, existing: Review | null) => {
      setReviewGame(game)
      setReviewBot(bot)
      setReview(existing)
      setProgress(null)
      setRunning(false)
      setReviewError(null)
      setPreset(state.settings.preset)
      go('review')
    },
    [go, state.settings.preset],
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
    setReviewError(null)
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
      if (controller.signal.aborted) {
        setReviewError(null)
      } else {
        // A broken worker would otherwise leave the review button spinning
        // forever. Reset it so a retry starts from a clean process.
        resetEngine()
        setReviewError(t('review.engineError'))
      }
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
    const id = reviewGame.id
    setPrompt({
      title: t('history.deleteQuestion'),
      message: t('review.deleteBody'),
      confirmLabel: t('review.delete'),
      cancelLabel: t('common.cancel'),
      danger: true,
      onConfirm: () => {
        setState((current) => removeSavedGame(current, id))
        setReviewGame(null)
        go('play')
      },
    })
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

  const tabs: { view: View; icon: typeof Swords; label: string; count?: number }[] = [
    { view: 'play', icon: Swords, label: t('nav.play') },
    { view: 'profile', icon: TrendingUp, label: t('nav.profile') },
    { view: 'history', icon: BookOpen, label: t('nav.history'), count: state.games.length },
    { view: 'settings', icon: SlidersHorizontal, label: t('nav.settings') },
  ]
  const tabOn = (target: View) =>
    target === 'play'
      ? view === 'play' || view === 'setup' || view === 'game'
      : target === 'history'
        ? view === 'history' || view === 'review'
        : view === target

  return (
    <div className={`app-shell view-${view}`} data-view={view}>
      <header className="topbar">
        <button className="brand" onClick={() => go('play')} aria-label="Chesskers">
          <BrandMark decorative />
          <span className="brand-name">Chesskers</span>
        </button>
        <nav aria-label={t('nav.sections')}>
          {tabs.map(({ view: target, icon: Icon, label }) => (
            <button key={target} className={tabOn(target) ? 'on' : ''} onClick={() => go(target)}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </nav>
        <button className="elo-chip" onClick={() => go('profile')} title={t('home.elo')}>
          {t('home.eloShort')} <strong>{state.elo.rating}</strong>
        </button>
      </header>

      {view === 'game' && session ? (
        <main className="game-main">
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
            onDismissResult={leaveGame}
            onBack={requestLeave}
          />
        </main>
      ) : (
        <main>
          {view === 'play' && (
            <PlayView
              elo={state.elo}
              onPick={(bot) => {
                setSetupBot(bot)
                go('setup')
              }}
            />
          )}

          {view === 'setup' && setupBot && (
            <SetupView
              bot={setupBot}
              pieces={settings.pieces}
              onStart={(color) => start(setupBot, color)}
              onBack={() => go('play')}
            />
          )}

          {view === 'profile' && <ProfileView elo={state.elo} saved={state.games} />}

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
              onBack={() => go(session ? 'game' : 'history')}
              onDelete={deleteReviewGame}
              onExport={() => exportPgn(reviewGame)}
              error={reviewError}
              onRetry={() => void startReview()}
            />
          )}

          {view === 'history' && (
            <HistoryView
              entries={state.games}
              onOpen={openSaved}
              onDelete={(entry) => {
                setPrompt({
                  title: t('history.deleteQuestion'),
                  message: t('review.deleteBody'),
                  confirmLabel: t('history.delete'),
                  cancelLabel: t('common.cancel'),
                  danger: true,
                  onConfirm: () =>
                    setState((current) => removeSavedGame(current, entry.game.id)),
                })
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
              onClearGames={() =>
                setPrompt({
                  title: t('settings.clearGames'),
                  message: t('settings.clearGamesQuestion'),
                  confirmLabel: t('settings.clearGames'),
                  cancelLabel: t('common.cancel'),
                  danger: true,
                  onConfirm: () => setState((current) => clearGames(current)),
                })
              }
              onClearElo={() =>
                setPrompt({
                  title: t('settings.clearElo'),
                  message: t('settings.clearEloQuestion'),
                  confirmLabel: t('settings.clearElo'),
                  cancelLabel: t('common.cancel'),
                  danger: true,
                  onConfirm: () => setState((current) => ({ ...current, elo: resetElo() })),
                })
              }
              onClearAll={() => {
                setPrompt({
                  title: t('settings.clearAll'),
                  message: t('settings.clearQuestion'),
                  confirmLabel: t('settings.clearAll'),
                  cancelLabel: t('common.cancel'),
                  danger: true,
                  onConfirm: () => {
                    generationRef.current += 1
                    engine().stop()
                    sessionRef.current = null
                    setState(clearAllState())
                    setSession(null)
                    setReview(null)
                    setReviewGame(null)
                    setEngineError(false)
                    go('play')
                  },
                })
              }}
            />
          )}
        </main>
      )}

      <nav className="tabbar" aria-label={t('nav.sections')}>
        {tabs.map(({ view: target, icon: Icon, label, count }) => (
          <button
            key={target}
            className={tabOn(target) ? 'on' : ''}
            onClick={() => go(target)}
            aria-current={tabOn(target) ? 'page' : undefined}
          >
            <Icon size={20} />
            <span>{label}</span>
            {count ? <i className="nav-count">{count}</i> : null}
          </button>
        ))}
      </nav>

      {toast && (
        <div className="toast" role="status">
          {toast}
          <button onClick={() => setToast(null)} aria-label={t('common.dismiss')}>
            ×
          </button>
        </div>
      )}

      {prompt && (
        <Dialog
          title={prompt.title}
          message={prompt.message}
          confirmLabel={prompt.confirmLabel}
          cancelLabel={prompt.cancelLabel}
          danger={prompt.danger}
          onCancel={() => setPrompt(null)}
          onConfirm={() => {
            const action = prompt.onConfirm
            setPrompt(null)
            action()
          }}
        />
      )}

      {engineError && (
        <Dialog
          title={t('engine.errorTitle')}
          message={t('engine.errorBody')}
          confirmLabel={t('engine.retry')}
          cancelLabel={t('game.leave')}
          onConfirm={retryEngine}
          onCancel={leaveGame}
        />
      )}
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
  return {
    badge: { ply, cls },
    reaction: quip(bot, category, lang, game.sans.length),
  }
}
