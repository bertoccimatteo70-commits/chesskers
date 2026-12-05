import { useState } from 'react'
import { ArrowLeft, Play, Swords } from 'lucide-react'
import type { Color } from 'chess.js'
import { useI18n } from '../i18n'
import type { Bot } from '../bots/bots'
import { quip } from '../bots/quips'
import type { PieceSet } from '../theme/themes'
import { Piece } from './Piece'

/** A full page per opponent: the ladder is for choosing, this is for beginning. */
export function SetupView({
  bot,
  pieces,
  onStart,
  onBack,
}: {
  bot: Bot
  pieces: PieceSet
  onStart: (color: Color | 'random') => void
  onBack: () => void
}) {
  const { t, lang } = useI18n()
  const [color, setColor] = useState<Color | 'random'>('random')
  const seconds = Math.round(bot.search.movetime / 100) / 10

  return (
    <div className="setup-page">
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={15} /> {t('setup.back')}
      </button>

      <div className="setup-grid">
        <div className="setup-portrait">
          <img src={bot.avatar} alt={bot.name} />
          <blockquote>“{quip(bot, 'greeting', lang)}”</blockquote>
        </div>

        <div className="setup-body">
          <p className="setup-kicker">
            {t('setup.opponent')} {String(bot.rating).padStart(4, '0')}
          </p>
          <h1>
            {bot.title && <i className="bot-title">{bot.title}</i>}
            {bot.name}
            <span className="country">{bot.country}</span>
          </h1>
          <p className="lede">{t(`style.${bot.style}`)}</p>

          <dl className="facts">
            <div>
              <dt>{t('setup.fact.rating')}</dt>
              <dd>{bot.rating}</dd>
            </div>
            <div>
              <dt>{t('setup.fact.style')}</dt>
              <dd>{t(`style.${bot.style}`)}</dd>
            </div>
            <div>
              <dt>{t('setup.fact.time')}</dt>
              <dd>{seconds} s</dd>
            </div>
            <div>
              <dt>{t('setup.fact.depth')}</dt>
              <dd>{bot.search.depth}</dd>
            </div>
          </dl>

          <fieldset className="color-choice">
            <legend>{t('home.pickColor')}</legend>
            <div className="segmented">
              <button className={color === 'w' ? 'on' : ''} onClick={() => setColor('w')}>
                <Piece type="k" color="w" set={pieces} /> {t('home.white')}
              </button>
              <button className={color === 'random' ? 'on' : ''} onClick={() => setColor('random')}>
                <Swords size={16} /> {t('home.random')}
              </button>
              <button className={color === 'b' ? 'on' : ''} onClick={() => setColor('b')}>
                <Piece type="k" color="b" set={pieces} /> {t('home.black')}
              </button>
            </div>
          </fieldset>

          <button className="primary start-button" onClick={() => onStart(color)}>
            <Play size={16} /> {t('home.start')}
          </button>
        </div>
      </div>
    </div>
  )
}
