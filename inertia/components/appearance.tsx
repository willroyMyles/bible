import { useId, useSyncExternalStore } from 'react'
import { Check, Monitor, Moon, Sun } from 'lucide-react'
import {
  currentMode,
  currentPalette,
  palettes,
  setMode,
  setPalette,
  subscribeTheme,
} from '~/lib/theme'
import '~/css/appearance.css'

const modes = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
] as const

export default function Appearance() {
  const id = useId()
  const mode = useSyncExternalStore(subscribeTheme, currentMode)
  const palette = useSyncExternalStore(subscribeTheme, currentPalette)

  return (
    <section className="appearance" aria-labelledby={id}>
      <h2 id={id}>Appearance</h2>
      <fieldset>
        <legend>Color mode</legend>
        <div className="appearance__modes">
          {modes.map(({ id: value, label, icon: Icon }) => (
            <label key={value}>
              <input
                type="radio"
                name={`${id}-mode`}
                value={value}
                checked={mode === value}
                onChange={() => setMode(value)}
              />
              <span>
                <Icon size={17} aria-hidden="true" />
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Color palette</legend>
        <div className="appearance__palettes">
          {(Object.keys(palettes) as (keyof typeof palettes)[]).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name={`${id}-palette`}
                value={value}
                checked={palette === value}
                onChange={() => setPalette(value)}
              />
              <span>
                <span className="appearance__swatch" data-palette={value} aria-hidden="true" />
                {palettes[value]}
                {palette === value && <Check size={16} aria-hidden="true" />}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  )
}
