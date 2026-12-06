import type { Color } from 'chess.js'
import { useI18n } from '../i18n'
import { CLASS_META, type MoveClass } from '../review/classify'

export type ClassByPly = Record<number, MoveClass>

export function MoveList({
  sans,
  classes,
  humanColor,
  current,
  onSelect,
  label,
}: {
  sans: string[]
  classes: ClassByPly
  humanColor: Color | null
  current: number
  onSelect?: (ply: number) => void
  label: string
}) {
  const { t } = useI18n()
  const rows: { number: number; white: string | null; black: string | null }[] = []
  for (let index = 0; index < sans.length; index += 2) {
    rows.push({
      number: index / 2 + 1,
      white: sans[index] ?? null,
      black: sans[index + 1] ?? null,
    })
  }
  return (
    <div className="move-list" role="list" aria-label={rows.length ? t('game.moves') : label}>
      {rows.length === 0 && <p className="muted small">{label}</p>}
      {rows.map((row) => (
        <div className="move-row" role="listitem" key={row.number}>
          <span className="move-number">{row.number}.</span>
          {(['w', 'b'] as Color[]).map((color) => {
            const ply = (row.number - 1) * 2 + (color === 'w' ? 0 : 1)
            const san = color === 'w' ? row.white : row.black
            if (!san) return <span key={color} className="move-cell empty" />
            const cls = classes[ply]
            const meta = cls ? CLASS_META[cls] : null
            const isHuman = humanColor === color
            return (
              <button
                key={color}
                className={`move-cell ${current === ply + 1 ? 'active' : ''} ${
                  isHuman ? 'human' : ''
                }`}
                onClick={() => onSelect?.(ply + 1)}
                disabled={!onSelect}
              >
                <span>{san}</span>
                {meta && (
                  <i
                    className="move-badge"
                    style={{ color: meta.color }}
                    title={t(`cls.${cls}`)}
                    aria-label={t(`cls.${cls}`)}
                  >
                    {meta.symbol}
                  </i>
                )}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
