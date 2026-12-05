import { useI18n } from '../i18n'
import { BOTS } from '../bots/bots'
import { humanOutcome } from '../game/chessGame'
import type { EloState } from '../game/elo'
import { winRate } from '../game/elo'
import type { SavedGame } from '../storage/store'

// A profile page: rating, record, recent form and the head-to-head table. The
// ladder screen only answers "who do I play"; this one answers "how am I doing".
export function ProfileView({ elo, saved }: { elo: EloState; saved: SavedGame[] }) {
  const { t } = useI18n()
  const form = elo.history.slice(-12)
  const ratingLine = sparkline(elo.history.map((entry) => entry.rating))
  const perBot = BOTS.map((bot) => {
    const games = saved.filter((entry) => entry.game.botId === bot.id)
    const wins = games.filter((entry) => humanOutcome(entry.game) === 'win').length
    const draws = games.filter((entry) => humanOutcome(entry.game) === 'draw').length
    const losses = games.filter((entry) => humanOutcome(entry.game) === 'loss').length
    return { bot, games: games.length, wins, draws, losses }
  }).filter((row) => row.games > 0)

  const score = (elo.wins + elo.draws / 2) / Math.max(1, elo.games)

  return (
    <div className="profile">
      <header className="profile-head">
        <div>
          <h1>{t('profile.title')}</h1>
          <p className="lede">{t('profile.subtitle')}</p>
        </div>
        <span className="profile-rating">
          <span className="figure-value">{elo.rating}</span>
          <span className="figure-label">{t('profile.current')}</span>
        </span>
      </header>

      {elo.games === 0 ? (
        <p className="empty-note">{t('profile.empty')}</p>
      ) : (
        <>
          <section className="profile-band">
            <div className="profile-figures">
              <Figure label={t('profile.games')} value={elo.games} />
              <Figure label={t('profile.wins')} value={elo.wins} />
              <Figure label={t('profile.draws')} value={elo.draws} />
              <Figure label={t('profile.losses')} value={elo.losses} />
              <Figure label={t('profile.score')} value={`${Math.round(score * 100)}%`} />
              <Figure label={t('profile.perf')} value={elo.perf} />
              <Figure label={t('profile.peak')} value={elo.peak} />
            </div>

            <div className="profile-chart" aria-hidden="true">
              <svg viewBox="0 0 240 64" preserveAspectRatio="none">
                <polyline points={ratingLine.points} className="chart-line" />
                <line x1="0" y1="63" x2="240" y2="63" className="chart-base" />
              </svg>
              <span className="chart-caption">
                {t('profile.chart', {
                  count: elo.history.length,
                  low: ratingLine.low,
                  high: ratingLine.high,
                })}
              </span>
            </div>
          </section>

          <section className="profile-block">
            <h2>{t('profile.form')}</h2>
            <div className="form-row">
              {form.length === 0 && <span className="muted small">{t('profile.empty')}</span>}
              {form.map((entry, index) => (
                <span
                  key={`${entry.at}-${index}`}
                  className={`form-dot ${entry.result}`}
                  title={`${entry.botRating} · ${entry.rating}`}
                >
                  {entry.result === 'win' ? t('profile.w') : entry.result === 'loss' ? t('profile.l') : t('profile.d')}
                </span>
              ))}
              <span className="form-note">
                {t('profile.streak', { n: elo.bestStreak })}
              </span>
            </div>
          </section>

          <section className="profile-block">
            <div className="block-head">
              <h2>{t('profile.headToHead')}</h2>
              <span className="muted small">{t('profile.winRate')} {winRate(elo)}%</span>
            </div>
            {perBot.length === 0 ? (
              <p className="muted small">{t('profile.noSaved')}</p>
            ) : (
              <table className="head-to-head">
                <thead>
                  <tr>
                    <th>{t('play.column.bot')}</th>
                    <th>{t('profile.games')}</th>
                    <th>{t('profile.wins')}</th>
                    <th>{t('profile.draws')}</th>
                    <th>{t('profile.losses')}</th>
                  </tr>
                </thead>
                <tbody>
                  {perBot.map((row) => (
                    <tr key={row.bot.id}>
                      <td>
                        <img src={row.bot.avatar} alt="" className="tiny-avatar" />
                        {row.bot.name}
                        <span className="country">{row.bot.country}</span>
                      </td>
                      <td>{row.games}</td>
                      <td>{row.wins}</td>
                      <td>{row.draws}</td>
                      <td>{row.losses}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}

      <p className="ladder-note">{t('profile.note')}</p>
    </div>
  )
}

function Figure({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="figure">
      <span className="figure-value small-figure">{value}</span>
      <span className="figure-label">{label}</span>
    </div>
  )
}

/** Points for a 240×64 line, normalised to the player's own rating range. */
function sparkline(values: number[]) {
  if (values.length < 2) return { points: '0,32 240,32', low: values[0] ?? 0, high: values[0] ?? 0 }
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = Math.max(1, high - low)
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 240
      const y = 56 - ((value - low) / span) * 48
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  return { points, low, high }
}
