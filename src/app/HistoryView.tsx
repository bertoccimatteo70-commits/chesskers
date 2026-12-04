import { Download, Search, Trash2 } from 'lucide-react'
import { useI18n } from '../i18n'
import { BOTS } from '../bots/bots'
import { humanOutcome } from '../game/chessGame'
import type { SavedGame } from '../storage/store'

export function HistoryView({
  entries,
  onOpen,
  onDelete,
  onExport,
}: {
  entries: SavedGame[]
  onOpen: (entry: SavedGame) => void
  onDelete: (entry: SavedGame) => void
  onExport: (entry: SavedGame) => void
}) {
  const { t, lang } = useI18n()
  if (entries.length === 0)
    return (
      <div className="page">
        <h1>{t('history.title')}</h1>
        <p className="muted">{t('history.empty')}</p>
      </div>
    )
  return (
    <div className="page">
      <h1>{t('history.title')}</h1>
      <p className="muted">{t('history.count', { n: entries.length })}</p>
      <ul className="history-list">
        {entries.map((entry) => {
          const bot = BOTS.find((item) => item.id === entry.game.botId)
          const outcome = humanOutcome(entry.game)
          const date = new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }).format(new Date(entry.game.startedAt))
          return (
            <li key={entry.game.id} className="history-item">
              <img src={bot?.avatar} alt="" />
              <div className="history-main">
                <strong>{t('history.vs', { name: bot?.name ?? entry.game.botId })}</strong>
                <span className="muted small">
                  {date} · {entry.game.sans.length} {lang === 'it' ? 'mosse' : 'moves'} ·{' '}
                  {entry.game.humanColor === 'w'
                    ? lang === 'it'
                      ? 'bianco'
                      : 'white'
                    : lang === 'it'
                      ? 'nero'
                      : 'black'}
                </span>
              </div>
              <span className={`outcome ${outcome ?? 'draw'}`}>
                {outcome === 'win'
                  ? t('result.win')
                  : outcome === 'loss'
                    ? t('result.loss')
                    : t('result.draw')}
              </span>
              <span className="history-accuracy">
                {entry.review ? `${Math.round(entry.review.accuracy)}%` : '—'}
              </span>
              <div className="history-actions">
                <button className="ghost small" onClick={() => onOpen(entry)}>
                  <Search size={14} /> {t('history.open')}
                </button>
                <button className="icon-button" onClick={() => onExport(entry)} title={t('history.pgn')}>
                  <Download size={15} />
                </button>
                <button className="icon-button danger" onClick={() => onDelete(entry)} title={t('history.delete')}>
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
