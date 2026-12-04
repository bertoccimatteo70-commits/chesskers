import { useEffect, useState } from 'react'
import { engine } from '../engine/stockfish'
import { toPgn, type LocalGame } from '../game/chessGame'

/**
 * Debug information for the debug build (`?debug=1` or `npm run dev`):
 * engine transcript, current position and the last game as PGN.
 */
export function DebugPanel({ game }: { game: LocalGame | null }) {
  const [log, setLog] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    const timer = setInterval(() => setLog([...engine().log].slice(-40)), 600)
    return () => clearInterval(timer)
  }, [open])

  const fen = game?.fens.at(-1) ?? 'start'
  const pgn = game ? toPgn(game, 'Tu', game.botId) : ''

  return (
    <section className="setting debug-panel">
      <h2>Debug</h2>
      <p className="muted small">
        {engine().version} · {game?.sans.length ?? 0} half-moves
      </p>
      <button className="ghost small" onClick={() => setOpen((value) => !value)}>
        {open ? 'Chiudi log motore' : 'Apri log motore'}
      </button>
      {open && (
        <>
          <pre className="debug-box">{log.join('\n') || 'nessuna attività del motore'}</pre>
          <p className="muted tiny">FEN</p>
          <pre className="debug-box">{fen}</pre>
          {pgn && (
            <>
              <p className="muted tiny">PGN</p>
              <pre className="debug-box">{pgn}</pre>
            </>
          )}
          <button
            className="ghost small"
            onClick={() => {
              void navigator.clipboard?.writeText(`${fen}\n\n${pgn}`)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          >
            {copied ? 'Copiato' : 'Copia FEN e PGN'}
          </button>
        </>
      )}
    </section>
  )
}
