import { useMemo, useRef, useState } from 'react'
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { Piece } from './Piece'
import { useI18n } from '../i18n'
import type { BoardTheme, PieceSet } from '../theme/themes'

type Drag = {
  from: Square
  x: number
  y: number
  moving: boolean
  startX: number
  startY: number
}

export type Arrow = { from: Square; to: Square } | null
export type Badge = {
  square: Square
  text: string
  tone: 'good' | 'bad' | 'neutral'
  /** Same colour as the move list uses for this classification. */
  color?: string
} | null

export function Board({
  fen,
  sans,
  orientation,
  humanColor,
  interactive,
  onMove,
  lastMove,
  arrow = null,
  badge = null,
  theme,
  pieces = 'classic',
}: {
  fen: string
  sans: string[]
  orientation: Color
  humanColor: Color | null
  interactive: boolean
  onMove: (from: Square, to: Square, promotion?: string) => void
  lastMove?: { from: Square; to: Square } | null
  arrow?: Arrow
  badge?: Badge
  theme: BoardTheme
  pieces?: PieceSet
}) {
  const { t } = useI18n()
  const pieceName = (type: PieceSymbol) => t(`piece.${type}`)
  const [selection, setSelection] = useState<Square | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const chess = useMemo(() => new Chess(fen), [fen])
  const turn = chess.turn()

  const positions = useMemo(() => {
    // Stable identities across moves, captures, castling and promotion, so CSS
    // interpolates the pieces instead of rebuilding the board's DOM.
    const replay = new Chess()
    const ids = new Map<Square, string>()
    replay
      .board()
      .flat()
      .forEach((piece) => {
        if (piece) ids.set(piece.square, piece.square)
      })
    for (const san of sans) {
      let move
      try {
        move = replay.move(san)
      } catch {
        break
      }
      if (!move) break
      const id = ids.get(move.from) ?? move.from
      ids.delete(move.from)
      ids.set(move.to, id)
      if (move.flags.includes('e')) ids.delete(`${move.to[0]}${move.from[1]}` as Square)
      if (move.flags.includes('k') || move.flags.includes('q')) {
        const rank = move.from[1]
        const from = `${move.flags.includes('k') ? 'h' : 'a'}${rank}` as Square
        const to = `${move.flags.includes('k') ? 'f' : 'd'}${rank}` as Square
        ids.set(to, ids.get(from) ?? from)
        ids.delete(from)
      }
    }
    return chess
      .board()
      .flat()
      .filter((piece) => piece !== null)
      .map((piece) => ({ ...piece, id: ids.get(piece.square) ?? piece.square }))
  }, [chess, sans])

  const squares = Array.from(
    { length: 64 },
    (_, index) =>
      `${'abcdefgh'[orientation === 'w' ? index % 8 : 7 - (index % 8)]}${orientation === 'w' ? 8 - Math.floor(index / 8) : 1 + Math.floor(index / 8)}` as Square,
  )
  const movable = (square: Square) =>
    interactive &&
    chess.get(square)?.color === humanColor &&
    humanColor === turn
  const selected = selection && movable(selection) ? selection : null
  const legal = selected
    ? chess.moves({ square: selected, verbose: true }).map((move) => move.to)
    : []
  const coordinate = (square: Square) => {
    const file = square.charCodeAt(0) - 97
    const rank = Number(square[1]) - 1
    return {
      x: orientation === 'w' ? file : 7 - file,
      y: orientation === 'w' ? 7 - rank : rank,
    }
  }

  const submit = (from: Square, to: Square) => {
    if (!interactive) return
    const matching = chess
      .moves({ square: from, verbose: true })
      .filter((move) => move.to === to)
    if (!matching.length) return
    setSelection(null)
    // A short tick is the only feedback the board needs on a phone; it is a
    // no-op on desktop and does not require an audio asset.
    navigator.vibrate?.(6)
    if (matching.some((move) => move.promotion)) setPromotion({ from, to })
    else onMove(from, to)
  }
  const select = (square: Square) => {
    if (selected && legal.includes(square)) {
      submit(selected, square)
      return
    }
    setSelection(movable(square) ? square : null)
  }
  const atPointer = (x: number, y: number) => {
    const rect = root.current?.getBoundingClientRect()
    if (!rect) return null
    const col = Math.floor(((x - rect.left) / rect.width) * 8)
    const row = Math.floor(((y - rect.top) / rect.height) * 8)
    return col >= 0 && col < 8 && row >= 0 && row < 8 ? squares[row * 8 + col] : null
  }

  const arrowPoints = arrow
    ? {
        from: coordinate(arrow.from),
        to: coordinate(arrow.to),
      }
    : null
  const badgePosition = badge ? coordinate(badge.square) : null
  const inCheck = chess.inCheck() ? chess.board().flat().find((p) => p?.type === 'k' && p.color === turn)?.square : null

  return (
    <div
      className="board-frame"
      style={
        {
          '--board-light': theme.light,
          '--board-dark': theme.dark,
          '--board-accent': theme.accent,
          '--board-frame': theme.frame,
        } as React.CSSProperties
      }
    >
      <div
        ref={root}
        className="chess-board"
        role="group"
        aria-label={t('board.label')}
        onPointerMove={(event) => {
          if (!drag) return
          setDrag({
            ...drag,
            x: event.clientX,
            y: event.clientY,
            moving:
              drag.moving ||
              Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 6,
          })
        }}
        onPointerUp={(event) => {
          if (!drag) return
          if (drag.moving) {
            const to = atPointer(event.clientX, event.clientY)
            if (to) submit(drag.from, to)
          } else select(drag.from)
          setDrag(null)
        }}
        onPointerCancel={() => setDrag(null)}
      >
        {squares.map((square, index) => {
          const piece = chess.get(square)
          const light = (square.charCodeAt(0) + Number(square[1])) % 2 === 1
          const last =
            lastMove !== undefined &&
            lastMove !== null &&
            (lastMove.from === square || lastMove.to === square)
          return (
            <button
              key={square}
              className={`square ${light ? 'light' : 'dark'} ${last ? 'last-move' : ''} ${
                selected === square ? 'selected' : ''
              } ${inCheck === square ? 'in-check' : ''}`}
              aria-label={`${square}${
                piece
                  ? ` ${piece.color === 'w' ? t('game.white') : t('game.black')} ${pieceName(piece.type)}`
                  : ''
              }`}
              aria-pressed={selected === square}
              onPointerDown={(event) => {
                if (event.button !== 0 || !interactive) return
                if (piece?.color === humanColor) {
                  event.currentTarget.setPointerCapture(event.pointerId)
                  setDrag({
                    from: square,
                    x: event.clientX,
                    y: event.clientY,
                    startX: event.clientX,
                    startY: event.clientY,
                    moving: false,
                  })
                }
              }}
              onClick={(event) => {
                if (event.detail === 0 || piece?.color !== humanColor) select(square)
              }}
            >
              {index % 8 === 0 && <span className="rank">{square[1]}</span>}
              {index >= 56 && <span className="file">{square[0]}</span>}
              {legal.includes(square) && (
                <span className={piece ? 'capture-ring' : 'move-dot'} />
              )}
            </button>
          )
        })}
        <div className="pieces-layer">
          {positions.map((piece) => {
            const pos = coordinate(piece.square)
            const moving = drag?.from === piece.square && drag.moving
            const rect = root.current?.getBoundingClientRect()
            return (
              <div
                key={piece.id}
                className={`board-piece ${moving ? 'dragging' : ''}`}
                style={{
                  transform:
                    moving && rect && drag
                      ? `translate(${((drag.x - rect.left) / rect.width) * 800 - 50}%, ${
                          ((drag.y - rect.top) / rect.height) * 800 - 50
                        }%)`
                      : `translate(${pos.x * 100}%, ${pos.y * 100}%)`,
                }}
              >
                <Piece type={piece.type} color={piece.color} set={pieces} />
              </div>
            )
          })}
        </div>

        {arrowPoints && (
          <svg className="board-arrow" viewBox="0 0 8 8" aria-hidden="true">
            <line
              x1={arrowPoints.from.x + 0.5}
              y1={arrowPoints.from.y + 0.5}
              x2={arrowPoints.to.x + 0.5}
              y2={arrowPoints.to.y + 0.5}
              markerEnd="url(#arrow-head)"
            />
            <defs>
              <marker
                id="arrow-head"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="3"
                markerHeight="3"
                orient="auto"
              >
                <path d="M0 0 L10 5 L0 10 z" fill="var(--board-accent)" />
              </marker>
            </defs>
          </svg>
        )}

        {badge && badgePosition && (
          <div
            className={`board-badge ${badge.tone}`}
            style={{
              left: `${((badgePosition.x + 0.72) / 8) * 100}%`,
              top: `${((badgePosition.y + 0.06) / 8) * 100}%`,
              color: badge.color,
            }}
          >
            {badge.text}
          </div>
        )}

        {promotion && (
          <div className="promotion-backdrop" role="dialog" aria-label={t('board.promotion')} aria-modal="true">
            <div className="promotion-choices">
              {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((type) => (
                <button
                  autoFocus={type === 'q'}
                  key={type}
                  aria-label={t('board.promoteTo', { piece: pieceName(type) })}
                  onClick={() => {
                    onMove(promotion.from, promotion.to, type)
                    setPromotion(null)
                  }}
                >
                  <Piece type={type} color={turn} set={pieces} />
                </button>
              ))}
              <button className="promotion-cancel" onClick={() => setPromotion(null)}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
