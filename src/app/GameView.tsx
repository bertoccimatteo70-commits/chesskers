import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, Flag, LoaderCircle, RotateCcw, Search, Users, X } from 'lucide-react'
import type { Square } from 'chess.js'
import { useI18n } from '../i18n'
import type { Bot } from '../bots/bots'
import { QUICK_CHAT } from '../bots/quips'
import {
  humanOutcome,
  lastMoveAt,
  uciAt,
  type LocalGame,
} from '../game/chessGame'
import { openingName } from '../game/openings'
import { Chess } from 'chess.js'
import { CLASS_META, materialFor, type MoveClass } from '../review/classify'
import { Board } from './Board'
import { EvalBar, formatEval } from './EvalBar'
import { MoveList } from './MoveList'
import type { BoardTheme, PieceSet } from '../theme/themes'

export type Session = {
  game: LocalGame
  bot: Bot
  thinking: boolean
  reaction: string | null
  badge: { ply: number; cls: MoveClass } | null
  saved: boolean
}

export function GameView({
  session,
  theme,
  pieces,
  rating,
  delta,
  onMove,
  onResign,
  onRematch,
  onNewGame,
  onReview,
  onChat,
  onDismissResult,
  onBack,
}: {
  session: Session
  theme: BoardTheme
  pieces: PieceSet
  rating: number
  delta: number | null
  onMove: (from: Square, to: Square, promotion?: string) => void
  onResign: () => void
  onRematch: () => void
  onNewGame: () => void
  onReview: () => void
  onChat: (emoji: string) => void
  onDismissResult: () => void
  onBack: () => void
}) {
  const { t } = useI18n()
  const { game, bot } = session
  const listRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [sheet, setSheet] = useState(false)
  const [mobile, setMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 860px)').matches,
  )
  const humanColor = game.humanColor
  const ply = game.sans.length
  const evalCp = game.evals[ply] ?? null
  const opening = openingName(game.sans)
  const classes: Record<number, MoveClass> = {}
  if (session.badge) classes[session.badge.ply] = session.badge.cls
  const outcome = humanOutcome(game)
  const lastMove = ply > 0 ? lastMoveAt(game, ply) : null
  const badgeSquare: Square | null = session.badge
    ? (uciAt(game, session.badge.ply + 1).slice(2, 4) as Square) || null
    : null
  const meta = session.badge ? CLASS_META[session.badge.cls] : null
  const humanTurn =
    !game.result && !session.thinking && ply % 2 === (humanColor === 'w' ? 0 : 1)
  const piecesOnBoard = new Chess(game.fens[ply]).board().flat().filter((piece) => piece !== null)
  const whiteEdge =
    materialFor(piecesOnBoard, 'w') - materialFor(piecesOnBoard, 'b')
  const botColor = humanColor === 'w' ? 'b' : 'w'
  const botEdge = botColor === 'w' ? whiteEdge : -whiteEdge

  useEffect(() => {
    const node = listRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [game.sans.length])

  useEffect(() => {
    const query = window.matchMedia('(max-width: 860px)')
    const update = () => setMobile(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (game.result) setSheet(false)
  }, [game.result])

  useEffect(() => {
    if (!sheet) return
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheet(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [sheet])

  return (
    <div className={`game-layout ${sheet ? 'sheet-open' : ''}`}>
      <div className="board-column">
        <div className={`player-bar ${session.thinking ? 'active' : ''}`}>
          <button className="icon-button game-back" onClick={onBack} aria-label={t('common.back')}>
            <ChevronLeft size={18} />
          </button>
          <img className="player-avatar" src={bot.avatar} alt="" />
          <div className="player-identity">
            <strong>
              {bot.title && <i className="bot-title">{bot.title}</i>} {bot.name}
              <span className="country">{bot.country}</span>
            </strong>
            <span>
              {t('home.botRating', { rating: bot.rating })} · {t(`style.${bot.style}`)}
            </span>
          </div>
          {botEdge > 0 && (
            <span className="material-edge" aria-label={`+${Math.round(botEdge / 100)}`}>
              +{Math.round(botEdge / 100)}
            </span>
          )}
          {session.thinking && (
            <span className="thinking">
              <LoaderCircle size={15} className="spin" />
              {t('game.thinking', { name: bot.name })}
            </span>
          )}
        </div>

        <div className="board-with-eval">
          <EvalBar cp={evalCp} />
          <Board
            fen={game.fens[ply]}
            sans={game.sans}
            orientation={humanColor}
            humanColor={humanColor}
            interactive={humanTurn}
            onMove={onMove}
            lastMove={lastMove}
            badge={
              badgeSquare && meta
                ? {
                    square: badgeSquare,
                    text: meta.symbol,
                    tone: meta.weight,
                    color: meta.color,
                  }
                : null
            }
            theme={theme}
            pieces={pieces}
          />
        </div>

        <div className={`player-bar ${humanTurn ? 'active' : ''}`}>
          <div className="player-avatar you">
            <Users size={19} />
          </div>
          <div className="player-identity">
            <strong>{t('game.you')}</strong>
            <span>
              {t('home.elo')} {rating} ·{' '}
              {t('game.yourTurnColor', {
                color: humanColor === 'w' ? t('game.white') : t('game.black'),
              })}
            </span>
          </div>
          {whiteEdge !== 0 && humanColor === (whiteEdge > 0 ? 'w' : 'b') && (
            <span className="material-edge" aria-label={`+${Math.round(Math.abs(whiteEdge) / 100)}`}>
              +{Math.round(Math.abs(whiteEdge) / 100)}
            </span>
          )}
          {humanTurn && <span className="turn-pill">{t('game.yourMove')}</span>}
        </div>

        <button
          className="sheet-toggle"
          aria-expanded={sheet}
          aria-controls="game-panel"
          onClick={() => setSheet((open) => !open)}
        >
          <span>
            {t('game.moves')}
            {opening && <em className="opening-tag">{opening}</em>}
          </span>
          <em className="eval-readout">{formatEval(evalCp)}</em>
          <Flag size={15} className="sheet-flag" aria-hidden="true" />
        </button>

        {outcome && (
          <div className={`result-card ${outcome}`}>
            <h2>
              {outcome === 'win'
                ? t('result.win')
                : outcome === 'loss'
                  ? t('result.loss')
                  : t('result.draw')}
            </h2>
            <p className="muted">
              {game.reason ? t(`reason.${game.reason}`) : ''} ·{' '}
              {t('result.vs', { name: bot.name })}
            </p>
            {delta !== null && (
              <p className={`delta ${delta >= 0 ? 'up' : 'down'}`}>
                {t('result.rating', {
                  rating,
                  delta: `${delta > 0 ? '+' : ''}${delta}`,
                })}
              </p>
            )}
            <div className="result-actions">
              <button className="primary" onClick={onReview}>
                <Search size={15} /> {t('game.review')}
              </button>
              <button className="ghost" onClick={onRematch}>
                <RotateCcw size={15} /> {t('game.rematch')}
              </button>
              <button className="ghost" onClick={onNewGame}>
                {t('game.newGame')}
              </button>
            </div>
            <button className="link small" onClick={onDismissResult}>
              {t('common.close')}
            </button>
          </div>
        )}
      </div>

      <aside
        id="game-panel"
        className="side-panel"
        aria-label={t('game.moves')}
        aria-hidden={mobile && !sheet ? true : undefined}
        inert={mobile && !sheet ? true : undefined}
        role={mobile ? 'dialog' : undefined}
        aria-modal={mobile && sheet ? true : undefined}
      >
        <div className="sheet-head">
          <span className="sheet-handle" aria-hidden="true" />
          <button
            ref={closeRef}
            className="icon-button sheet-close"
            onClick={() => setSheet(false)}
            aria-label={t('common.close')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="reaction-bubble" aria-live="polite">
          {session.reaction ? (
            <>
              <img src={bot.avatar} alt="" className="bubble-avatar" />
              <p>{session.reaction}</p>
            </>
          ) : (
            <p className="muted small">{opening ?? t('game.eval')}</p>
          )}
        </div>

        <div className="panel-head">
          <span className="panel-title">
            {t('game.moves')}
            {opening && <em className="opening-tag">{opening}</em>}
            <em className="eval-readout">{formatEval(evalCp)}</em>
          </span>
          <button
            className="icon-button"
            title={t('game.resign')}
            aria-label={t('game.resign')}
            onClick={onResign}
            disabled={Boolean(game.result)}
          >
            <Flag size={15} />
          </button>
        </div>
        <div className="move-scroll" ref={listRef}>
          <MoveList
            sans={game.sans}
            classes={classes}
            humanColor={humanColor}
            current={ply}
            label={t('game.noMoves')}
          />
        </div>

        <div className="reaction-row" role="group" aria-label={t('game.reactions')}>
          {QUICK_CHAT.map((key) => (
            <button key={key} onClick={() => onChat(key)}>
              {t(`reaction.${key}`)}
            </button>
          ))}
        </div>
      </aside>
      {sheet && (
        <button
          className="sheet-scrim"
          onClick={() => setSheet(false)}
          aria-label={t('common.close')}
          tabIndex={-1}
        />
      )}
    </div>
  )
}
