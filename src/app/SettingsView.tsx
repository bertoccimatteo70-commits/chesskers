import { useI18n } from '../i18n'
import type { Settings } from '../storage/store'
import { THEMES, type PieceSet } from '../theme/themes'
import type { BudgetPreset } from '../review/run'
import { Piece } from './Piece'
import { DebugPanel } from './DebugPanel'
import type { LocalGame } from '../game/chessGame'

export function SettingsView({
  settings,
  onChange,
  onClearGames,
  onClearElo,
  onClearAll,
  savedCount,
  engineLabel,
  debug,
  game,
}: {
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
  onClearGames: () => void
  onClearElo: () => void
  onClearAll: () => void
  savedCount: number
  engineLabel: string
  debug: boolean
  game: LocalGame | null
}) {
  const { t, lang, setLang } = useI18n()
  return (
    <div className="page settings-page">
      <h1>{t('settings.title')}</h1>

      <section className="setting">
        <h2>{t('settings.language')}</h2>
        <div className="segmented">
          <button className={lang === 'it' ? 'on' : ''} onClick={() => setLang('it')}>
            Italiano
          </button>
          <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>
            English
          </button>
        </div>
      </section>

      <section className="setting">
        <h2>{t('settings.theme')}</h2>
        <div className="theme-grid">
          {THEMES.map((theme) => (
            <button
              key={theme.id}
              className={`theme-card ${settings.theme === theme.id ? 'on' : ''}`}
              onClick={() => onChange({ theme: theme.id })}
            >
              <span
                className="theme-preview"
                style={{
                  background: `conic-gradient(${theme.light} 0 25%, ${theme.dark} 0 50%, ${theme.light} 0 75%, ${theme.dark} 0)`,
                }}
              />
              <span>{lang === 'it' ? theme.nameIt : theme.nameEn}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="setting">
        <h2>{t('settings.pieces')}</h2>
        <div className="piece-grid">
          {(['classic', 'minimal'] as PieceSet[]).map((set) => (
            <button
              key={set}
              className={`piece-card ${settings.pieces === set ? 'on' : ''}`}
              onClick={() => onChange({ pieces: set })}
            >
              <span className="piece-preview">
                <Piece type="n" color="w" set={set} />
                <Piece type="q" color="b" set={set} />
              </span>
              <span>{set === 'classic' ? t('pieces.classic') : t('pieces.minimal')}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="setting">
        <h2>{t('settings.preset')}</h2>
        <div className="segmented">
          {(['fast', 'deep'] as BudgetPreset[]).map((preset) => (
            <button
              key={preset}
              className={settings.preset === preset ? 'on' : ''}
              onClick={() => onChange({ preset })}
            >
              {preset === 'fast' ? t('settings.preset.fast') : t('settings.preset.deep')}
            </button>
          ))}
        </div>
        <p className="muted small">{t('settings.preset.hint')}</p>
      </section>

      <section className="setting">
        <h2>{t('settings.data')}</h2>
        <p className="muted small">
          {savedCount} · {t('history.title')}
        </p>
        <div className="data-actions">
          <button className="ghost" onClick={onClearGames}>
            {t('settings.clearGames')}
          </button>
          <button className="ghost" onClick={onClearElo}>
            {t('settings.clearElo')}
          </button>
          <button className="danger-button" onClick={onClearAll}>
            {t('settings.clearAll')}
          </button>
        </div>
      </section>

      <section className="setting">
        <h2>{t('settings.about')}</h2>
        <p className="muted small">{t('settings.aboutText')}</p>
        <p className="muted tiny">
          {t('settings.engine')}: {engineLabel}
        </p>
      </section>

      {debug && <DebugPanel game={game} />}
    </div>
  )
}
