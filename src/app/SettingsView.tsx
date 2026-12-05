import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { useI18n } from '../i18n'
import type { Settings } from '../storage/store'
import { THEMES, type PieceSet } from '../theme/themes'
import type { BudgetPreset } from '../review/run'
import { Piece } from './Piece'
import { DebugPanel } from './DebugPanel'
import type { LocalGame } from '../game/chessGame'

type Tab = 'appearance' | 'play' | 'data' | 'about'

/** Four small pages instead of one long column: appearance, play, data, about. */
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
  const [tab, setTab] = useState<Tab>('appearance')

  const tabs: { id: Tab; label: string }[] = [
    { id: 'appearance', label: t('settings.tab.appearance') },
    { id: 'play', label: t('settings.tab.play') },
    { id: 'data', label: t('settings.tab.data') },
    { id: 'about', label: t('settings.tab.about') },
  ]

  return (
    <div className="settings-page">
      <h1>{t('settings.title')}</h1>

      <div className="tabs" role="tablist" aria-label={t('settings.title')}>
        {tabs.map((entry) => (
          <button
            key={entry.id}
            role="tab"
            aria-selected={tab === entry.id}
            className={tab === entry.id ? 'on' : ''}
            onClick={() => setTab(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === 'appearance' && (
        <div className="tab-panel">
          <section className="setting">
            <h2>{t('settings.theme')}</h2>
            <div className="theme-grid">
              {THEMES.map((theme) => (
                <button
                  key={theme.id}
                  className={`theme-card ${settings.theme === theme.id ? 'on' : ''}`}
                  onClick={() => onChange({ theme: theme.id })}
                >
                  <span className="theme-preview">
                    {Array.from({ length: 16 }, (_, index) => (
                      <i
                        key={index}
                        style={{
                          background:
                            (Math.floor(index / 4) + index) % 2 === 0 ? theme.light : theme.dark,
                        }}
                      />
                    ))}
                  </span>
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
        </div>
      )}

      {tab === 'play' && (
        <div className="tab-panel">
          <section className="setting">
            <h2>{t('settings.preset')}</h2>
            <div className="segmented">
              {(['fast', 'deep'] as BudgetPreset[]).map((preset) => (
                <button
                  key={preset}
                  className={preset === settings.preset ? 'on' : ''}
                  onClick={() => onChange({ preset })}
                >
                  {preset === 'fast' ? t('settings.preset.fast') : t('settings.preset.deep')}
                </button>
              ))}
            </div>
            <p className="muted small">{t('settings.preset.hint')}</p>
          </section>
        </div>
      )}

      {tab === 'data' && (
        <div className="tab-panel">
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
                <RotateCcw size={14} /> {t('settings.clearElo')}
              </button>
              <button className="danger-button" onClick={onClearAll}>
                {t('settings.clearAll')}
              </button>
            </div>
          </section>
        </div>
      )}

      {tab === 'about' && (
        <div className="tab-panel">
          <section className="setting">
            <h2>{t('settings.about')}</h2>
            <p className="muted small">{t('settings.aboutText')}</p>
            <dl className="facts">
              <div>
                <dt>{t('settings.engine')}</dt>
                <dd>{engineLabel}</dd>
              </div>
              <div>
                <dt>{t('settings.license')}</dt>
                <dd>GPL-3.0</dd>
              </div>
            </dl>
            {debug && <DebugPanel game={game} />}
          </section>
        </div>
      )}
    </div>
  )
}
