import { ChevronRight } from 'lucide-react'
import { useI18n } from '../i18n'
import { BOTS, type Bot } from '../bots/bots'
import type { EloState } from '../game/elo'

// Bands are named after the kind of opponent, not after a colour or an icon.
const BANDS = [
  { key: 'ladder.beginner', min: 0, max: 999 },
  { key: 'ladder.club', min: 1000, max: 1899 },
  { key: 'ladder.tournament', min: 1900, max: 2499 },
  { key: 'ladder.analysis', min: 2500, max: 9999 },
] as const

export function PlayView({ elo, onPick }: { elo: EloState; onPick: (bot: Bot) => void }) {
  const { t } = useI18n()

  return (
    <div className="play">
      <header className="play-head">
        <div>
          <h1>{t('play.title')}</h1>
          <p className="lede">{t('play.subtitle')}</p>
        </div>
        <div className="play-figure">
          <span className="figure-value">{BOTS.length}</span>
          <span className="figure-label">{t('play.figure')}</span>
          <span className="figure-note">
            {elo.games
              ? t('play.yourRecord', { rating: elo.rating, games: elo.games })
              : t('play.firstGame')}
          </span>
        </div>
      </header>

      <div className="ladder">
        <div className="ladder-head">
          <span>{t('play.column.bot')}</span>
          <span>{t('play.column.style')}</span>
          <span>{t('play.column.strength')}</span>
          <span>{t('play.column.rating')}</span>
        </div>
        {BANDS.map((band) => {
          const bots = BOTS.filter((bot) => bot.rating >= band.min && bot.rating <= band.max)
          if (!bots.length) return null
          return (
            <section key={band.key} className="band" aria-label={t(band.key)}>
              <h2 className="band-head">
                {t(band.key)}
                <span className="band-count">{bots.length}</span>
              </h2>
              {bots.map((bot, index) => (
                <button key={bot.id} className="ladder-row" onClick={() => onPick(bot)}>
                  <span className="rank">{String(BOTS.indexOf(bot) + 1).padStart(2, '0')}</span>
                  <span className="ladder-avatar">
                    <img src={bot.avatar} alt="" loading={index === 0 ? 'eager' : 'lazy'} />
                  </span>
                  <span className="who">
                    <span className="who-name">
                      {bot.title && <i className="bot-title">{bot.title}</i>}
                      {bot.name}
                      <span className="country">{bot.country}</span>
                    </span>
                    <span className="who-note">{t('play.since', { rating: bot.rating })}</span>
                  </span>
                  <span className={`style-tag style-${bot.style}`}>{t(`style.${bot.style}`)}</span>
                  <span className="strength">
                    <span
                      className="strength-fill"
                      style={{ width: `${Math.max(4, Math.min(100, (bot.rating / 3100) * 100))}%` }}
                    />
                  </span>
                  <span className="rating">{bot.rating}</span>
                  <ChevronRight size={16} className="row-arrow" aria-hidden="true" />
                </button>
              ))}
            </section>
          )
        })}
      </div>

      <p className="ladder-note">{t('play.note')}</p>
    </div>
  )
}
