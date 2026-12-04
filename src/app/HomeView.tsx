import { useState } from 'react'
import { ChevronRight, Swords, Trophy } from 'lucide-react'
import type { Color } from 'chess.js'
import { useI18n } from '../i18n'
import { BOTS, type Bot } from '../bots/bots'
import type { EloState } from '../game/elo'
import type { SavedGame } from '../storage/store'
import type { PieceSet } from '../theme/themes'
import { Piece } from './Piece'

export function HomeView({
  elo,
  saved,
  pieces,
  onStart,
  onOpenSaved,
}: {
  elo: EloState
  saved: SavedGame[]
  pieces: PieceSet
  onStart: (bot: Bot, color: Color | 'random') => void
  onOpenSaved: (entry: SavedGame) => void
}) {
  const { t } = useI18n()
  const [active, setActive] = useState<Bot | null>(null)
  const [color, setColor] = useState<Color | 'random'>('random')

  return (
    <div className="home">
      <section className="hero">
        <h1>{t('home.title')}</h1>
        <p className="lede">{t('home.subtitle')}</p>
        <div className="stat-row">
          <div className="stat">
            <Trophy size={18} />
            <span className="stat-value">{elo.rating}</span>
            <span className="stat-label">{t('home.elo')}</span>
          </div>
          <div className="stat">
            <Swords size={18} />
            <span className="stat-value">{elo.games}</span>
            <span className="stat-label">{t('home.games')}</span>
          </div>
          <div className="stat">
            <ChevronRight size={18} />
            <span className="stat-value">{elo.games ? Math.round(((elo.wins + elo.draws / 2) / elo.games) * 100) : 0}%</span>
            <span className="stat-label">{t('home.winrate')}</span>
          </div>
          <div className="stat">
            <span className="stat-value">{elo.streak > 0 ? elo.streak : 0}</span>
            <span className="stat-label">
              {elo.streak > 0 ? t('home.streakWins', { n: elo.streak }) : t('home.streakNone')}
            </span>
          </div>
        </div>
      </section>

      <section className="bot-grid">
        {BOTS.map((bot) => (
          <button
            className={`bot-card ${active?.id === bot.id ? 'active' : ''}`}
            key={bot.id}
            onClick={() => setActive(bot)}
          >
            <span className="bot-avatar">
              <img src={bot.avatar} alt="" loading="lazy" />
              <span className="bot-rating">{bot.rating}</span>
            </span>
            <span className="bot-name">
              {bot.title && <i className="bot-title">{bot.title}</i>}
              {bot.name} <em>{bot.country}</em>
            </span>
            <span className={`bot-style style-${bot.style}`}>{t(`style.${bot.style}`)}</span>
          </button>
        ))}
      </section>

      {active && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={active.name}>
          <div className="modal">
            <div className="modal-bot">
              <img src={active.avatar} alt="" />
              <div>
                <h2>{active.name}</h2>
                <p className="muted">
                  {t('home.botRating', { rating: active.rating })} · {t(`style.${active.style}`)}
                </p>
              </div>
            </div>
            <p className="field-label">{t('home.pickColor')}</p>
            <div className="segmented">
              <button
                className={color === 'w' ? 'on' : ''}
                onClick={() => setColor('w')}
              >
                <Piece type="k" color="w" set={pieces} /> {t('home.white')}
              </button>
              <button
                className={color === 'random' ? 'on' : ''}
                onClick={() => setColor('random')}
              >
                <Swords size={16} /> {t('home.random')}
              </button>
              <button
                className={color === 'b' ? 'on' : ''}
                onClick={() => setColor('b')}
              >
                <Piece type="k" color="b" set={pieces} /> {t('home.black')}
              </button>
            </div>
            <div className="modal-actions">
              <button className="ghost" onClick={() => setActive(null)}>
                {t('home.cancel')}
              </button>
              <button
                className="primary"
                onClick={() => {
                  const chosen = active
                  setActive(null)
                  onStart(chosen, color)
                }}
              >
                {t('home.start')}
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="saved-section">
        <h2>{t('home.saved')}</h2>
        {saved.length === 0 ? (
          <p className="muted">{t('home.noSaved')}</p>
        ) : (
          <ul className="saved-list">
            {saved.slice(0, 5).map((entry) => {
              const bot = BOTS.find((item) => item.id === entry.game.botId)
              return (
                <li key={entry.game.id}>
                  <button onClick={() => onOpenSaved(entry)}>
                    <span className={`result-dot ${entry.game.result === '1/2-1/2' ? 'draw' : ''}`} />
                    <span className="saved-name">
                      {t('history.vs', { name: bot?.name ?? entry.game.botId })}
                    </span>
                    <span className="muted small">
                      {entry.review
                        ? `${t('review.accuracy')} ${entry.review.accuracy}%`
                        : t('game.review')}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
