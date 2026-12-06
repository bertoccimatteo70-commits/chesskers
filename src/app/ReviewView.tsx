import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Download,
  LoaderCircle,
  Play,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { Chess, type Square } from 'chess.js'
import { useI18n } from '../i18n'
import type { Bot } from '../bots/bots'
import { lastMoveAt, type LocalGame } from '../game/chessGame'
import {
  BUDGETS,
  type BudgetPreset,
  type Review,
  type ReviewProgress,
} from '../review/run'
import { CLASS_META, MOVE_CLASSES, type MoveClass } from '../review/classify'
import { Board } from './Board'
import { EvalBar } from './EvalBar'
import { MoveList } from './MoveList'
import type { BoardTheme, PieceSet } from '../theme/themes'

const PRESETS: BudgetPreset[] = ['fast', 'deep']

export function ReviewView({
  game,
  bot,
  review,
  running,
  progress,
  preset,
  theme,
  pieces,
  onPreset,
  onStart,
  onCancel,
  onBack,
  onDelete,
  onExport,
  error,
  onRetry,
}: {
  game: LocalGame
  bot: Bot
  review: Review | null
  running: boolean
  progress: ReviewProgress | null
  preset: BudgetPreset
  theme: BoardTheme
  pieces: PieceSet
  onPreset: (preset: BudgetPreset) => void
  onStart: () => void
  onCancel: () => void
  onBack: () => void
  onDelete: () => void
  onExport: () => void
  error?: string | null
  onRetry?: () => void
}) {
  const { t } = useI18n()
  const [ply, setPly] = useState(game.sans.length)
  const total = game.sans.length

  useEffect(() => {
    setPly(game.sans.length)
  }, [game.id, game.sans.length])

  const movesByPly = useMemo(() => {
    const map = new Map<number, Review['moves'][number]>()
    for (const move of review?.moves ?? []) map.set(move.ply, move)
    return map
  }, [review])
  const classes = useMemo(() => {
    const result: Record<number, MoveClass> = {}
    for (const move of review?.moves ?? []) result[move.ply] = move.cls
    return result
  }, [review])

  const move = movesByPly.get(ply)
  const arrow = useMemo(() => {
    const uci = move?.bestLine[0]
    if (!uci) return null
    return { from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square }
  }, [move])
  const badgeSquare: Square | null =
    (game.sans[ply] ? (uciTo(game, ply).slice(2, 4) as Square) : null) || null
  const lastMove = ply > 0 ? lastMoveAt(game, ply) : null
  const accuracy = review?.accuracy ?? null

  const go = useCallback(
    (next: number) => setPly(Math.max(0, Math.min(total, next))),
    [total],
  )
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') go(ply - 1)
      if (event.key === 'ArrowRight') go(ply + 1)
      if (event.key === 'Home') go(0)
      if (event.key === 'End') go(total)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [go, ply, total])

  return (
    <div className="review-layout">
      <div className="board-column">
        <div className="player-bar">
          <img className="player-avatar" src={bot.avatar} alt="" />
          <div className="player-identity">
            <strong>{bot.name}</strong>
            <span>{t('review.title')}</span>
          </div>
          <button className="ghost small" onClick={onBack}>
            <ArrowLeft size={14} /> {t('review.back')}
          </button>
        </div>
        <div className="board-with-eval review-board">
          <EvalBar cp={review?.evals[ply] ?? game.evals[ply] ?? null} />
          <Board
            fen={game.fens[ply]}
            sans={game.sans.slice(0, ply)}
            orientation={game.humanColor}
            humanColor={null}
            interactive={false}
            onMove={() => undefined}
            lastMove={lastMove}
            arrow={arrow}
            badge={
              badgeSquare && move
                ? {
                    square: badgeSquare,
                    text: CLASS_META[move.cls].symbol,
                    tone: CLASS_META[move.cls].weight,
                    color: CLASS_META[move.cls].color,
                  }
                : null
            }
            theme={theme}
            pieces={pieces}
          />
        </div>
        <div className="review-nav">
          <button className="icon-button" onClick={() => go(0)} aria-label={t('review.first')}>
            <ChevronFirst size={16} />
          </button>
          <button className="icon-button" onClick={() => go(ply - 1)} aria-label={t('review.prev')}>
            <ChevronLeft size={16} />
          </button>
          <span className="ply-count" aria-live="polite">
            {ply}/{total}
          </span>
          <button className="icon-button" onClick={() => go(ply + 1)} aria-label={t('review.next')}>
            <ChevronRight size={16} />
          </button>
          <button className="icon-button" onClick={() => go(total)} aria-label={t('review.last')}>
            <ChevronLast size={16} />
          </button>
        </div>
      </div>

      <aside className="side-panel review-panel">
        <div className="panel-head">
          <span className="panel-title">{t('review.title')}</span>
          <div className="panel-actions">
            <button className="icon-button" onClick={onExport} title={t('review.pgn')} aria-label={t('review.pgn')}>
              <Download size={15} />
            </button>
            <button className="icon-button danger" onClick={onDelete} title={t('review.delete')} aria-label={t('review.delete')}>
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        {error && !running && (
          <div className="notice review-error" role="alert">
            <strong>{t('review.engineTitle')}</strong>
            <p>{error}</p>
            {onRetry && (
              <button className="primary wide" onClick={onRetry}>
                <Search size={15} /> {t('review.retry')}
              </button>
            )}
          </div>
        )}

        {!review && !running && !error && (
          <div className="review-start">
            <p className="muted">{t('settings.preset.hint')}</p>
            <div className="segmented">
              {PRESETS.map((option) => (
                <button
                  key={option}
                  className={preset === option ? 'on' : ''}
                  onClick={() => onPreset(option)}
                >
                  {option === 'fast' ? t('settings.preset.fast') : t('settings.preset.deep')}
                </button>
              ))}
            </div>
            <p className="budget-line">
              {t('review.budget', {
                ms: BUDGETS[preset].movetime,
                depth: BUDGETS[preset].depth,
                seconds: BUDGETS[preset].totalMs / 1000,
              })}
            </p>
            <button className="primary wide" onClick={onStart}>
              <Search size={15} /> {t('review.start')}
            </button>
          </div>
        )}

        {running && (
          <div className="review-start">
            <p className="review-running">
              <LoaderCircle size={16} className="spin" />
              {t('review.analyzing')}
            </p>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${progress ? (progress.done / Math.max(1, progress.total)) * 100 : 2}%`,
                }}
              />
            </div>
            <p className="budget-line">
              {progress
                ? `${t('review.progress', { done: progress.done, total: progress.total })} · ${t(
                    'review.eta',
                    { seconds: Math.ceil(progress.etaMs / 1000) },
                  )}`
                : t('review.progress', { done: 0, total: 0 })}
            </p>
            <button className="ghost wide" onClick={onCancel}>
              <X size={15} /> {t('review.cancel')}
            </button>
          </div>
        )}

        {review && (
          <>
            {review.partial && (
              <p className="notice">
                {t('review.partial', { done: review.analyzed, total: review.total })}
              </p>
            )}
            <div className="accuracy-row">
              <div className="accuracy">
                <span className="accuracy-value">{Math.round(accuracy ?? 0)}%</span>
                <span className="muted small">{t('review.accuracy')}</span>
              </div>
              <div className="counts">
                {MOVE_CLASSES.filter((cls) => review.counts[cls] > 0).map((cls) => (
                  <span
                    key={cls}
                    className="count"
                    style={{ color: CLASS_META[cls].color }}
                    title={t(`cls.${cls}`)}
                    aria-label={`${t(`cls.${cls}`)}: ${review.counts[cls]}`}
                  >
                    <i>{CLASS_META[cls].symbol}</i>
                    <span className="count-label">{t(`cls.${cls}`)}</span>
                    <b>{review.counts[cls]}</b>
                  </span>
                ))}
              </div>
            </div>

            <div className="engine-strip">
              <span>{review.engineVersion}</span>
              <span>
                {t('review.engineLine', {
                  depth: review.depth ?? 0,
                  positions: review.analyzed,
                  seconds: (review.elapsedMs / 1000).toFixed(1),
                })}
              </span>
            </div>

            <EvalGraph
              evals={review.evals}
              humanColor={game.humanColor}
              current={ply}
              onPick={go}
              label={t('review.graph')}
            />

            {move && (
              <div className="move-detail">
                <span className="move-san">{move.san}</span>
                <span
                  className="class-chip"
                  style={{ color: CLASS_META[move.cls].color, borderColor: CLASS_META[move.cls].color }}
                >
                  {CLASS_META[move.cls].symbol} {t(`cls.${move.cls}`)}
                </span>
                {move.bestSan && move.cls !== 'best' && move.cls !== 'brilliant' && (
                  <span className="muted small">
                    {t('review.best')}: <strong>{move.bestSan}</strong>
                  </span>
                )}
                <span className="muted tiny">
                  {move.winBefore.toFixed(0)}% → {move.winAfter.toFixed(0)}%
                </span>
                {move.lossCp > 20 && (
                  <span className="loss-chip">
                    {t('review.loss')} {(move.lossCp / 100).toFixed(1)}
                  </span>
                )}
                {(move.bestLineSan?.length ?? 0) > 1 && (
                  <span className="best-line">
                    {t('review.bestLine')}: {move.bestLineSan.slice(0, 4).join(' ')}
                  </span>
                )}
              </div>
            )}

            <div className="move-scroll review-moves">
              <MoveList
                sans={game.sans}
                classes={classes}
                humanColor={game.humanColor}
                current={ply}
                onSelect={go}
                label={t('game.noMoves')}
              />
            </div>

            <div className="review-footer">
              <button className="ghost wide" onClick={onStart} disabled={running}>
                <Play size={14} /> {t('review.again')}
              </button>
              <p className="muted tiny">{t('review.disclaimer')}</p>
              {arrow && <p className="muted tiny">{t('review.arrow')}</p>}
            </div>
          </>
        )}
      </aside>
    </div>
  )
}

function uciTo(game: LocalGame, ply: number): string {
  const chess = new Chess()
  for (let i = 0; i < ply; i += 1) chess.move(game.sans[i])
  const move = chess.history({ verbose: true }).at(-1)
  return move ? `${move.from}${move.to}${move.promotion ?? ''}` : ''
}

const WIDTH = 560
const HEIGHT = 120

function EvalGraph({
  evals,
  humanColor,
  current,
  onPick,
  label,
}: {
  evals: (number | null)[]
  humanColor: 'w' | 'b'
  current: number
  onPick: (ply: number) => void
  label: string
}) {
  const points = evals.map((cp, index) => {
    void humanColor
    const value = Math.max(-800, Math.min(800, cp ?? 0))
    return {
      x: (index / Math.max(1, evals.length - 1)) * WIDTH,
      y: HEIGHT / 2 - (value / 800) * (HEIGHT / 2 - 8),
    }
  })
  const line = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const active = points[Math.min(current, points.length - 1)]
  return (
    <svg
      className="eval-graph"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={label}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        const ratio = (event.clientX - rect.left) / rect.width
        onPick(Math.round(ratio * (evals.length - 1)))
      }}
    >
      <rect x="0" y="0" width={WIDTH} height={HEIGHT} className="graph-bg" />
      <line x1="0" y1={HEIGHT / 2} x2={WIDTH} y2={HEIGHT / 2} className="graph-mid" />
      <polygon
        points={`0,${HEIGHT} ${line} ${WIDTH},${HEIGHT}`}
        className="graph-area"
      />
      <polyline points={line} className="graph-line" />
      {active && <circle cx={active.x} cy={active.y} r="4" className="graph-dot" />}
    </svg>
  )
}
