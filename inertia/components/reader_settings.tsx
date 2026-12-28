import { useRef } from 'react'
import {
  defaultPreferences,
  readingPaces,
  readerThemes,
  type ReaderPreferences,
} from '../../shared/reader_study.js'
import { updateStudy } from '~/hooks/use_study'

function ReadingSlider({
  label,
  min,
  max,
  step,
  unit,
  value,
  onChange,
}: {
  label: string
  min: number
  max: number
  step: number
  unit: string
  value: number
  onChange: (value: number) => void
}) {
  const output = useRef<HTMLOutputElement>(null)
  const last = useRef<{ x: number; time: number } | null>(null)
  const settle = useRef<number>(undefined)
  const reset = () => {
    window.clearTimeout(settle.current)
    last.current = null
    output.current?.style.removeProperty('rotate')
  }
  return (
    <label>
      {label}
      <span className="reading-slider">
        <output ref={output} style={{ left: `${(100 * (value - min)) / (max - min)}%` }}>
          {value}
          {unit}
        </output>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        onPointerDown={(event) => {
          if (
            !event.isPrimary ||
            event.button !== 0 ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
          )
            return
          event.currentTarget.setPointerCapture(event.pointerId)
          last.current = { x: event.clientX, time: event.timeStamp }
        }}
        onPointerMove={(event) => {
          if (!event.isPrimary || !last.current || !output.current) return
          const elapsed = Math.max(1, event.timeStamp - last.current.time)
          const velocity = (event.clientX - last.current.x) / elapsed
          last.current = { x: event.clientX, time: event.timeStamp }
          output.current.style.rotate = Math.max(-16, Math.min(16, -velocity * 12)) + 'deg'
          window.clearTimeout(settle.current)
          settle.current = window.setTimeout(
            () => output.current?.style.removeProperty('rotate'),
            100
          )
        }}
        onPointerUp={reset}
        onPointerCancel={reset}
        onLostPointerCapture={reset}
        onBlur={reset}
      />
    </label>
  )
}

export default function ReaderSettings({ preferences: p }: { preferences: ReaderPreferences }) {
  const change = (patch: Partial<ReaderPreferences>) =>
    void updateStudy((data) => ({ ...data, preferences: { ...data.preferences, ...patch } }))
  return (
    <div className="study-settings">
      <label>
        Reading layout
        <select
          value={p.mode}
          onChange={(e) => change({ mode: e.target.value as ReaderPreferences['mode'] })}
        >
          <option value="verse">Verse by verse</option>
          <option value="fluid">Flowing paragraphs</option>
          <option value="passage">One passage at a time</option>
        </select>
      </label>
      <label>
        Reading pace
        <select
          value={p.readingPace}
          onChange={(e) => change({ readingPace: Number(e.target.value) })}
        >
          {readingPaces.map((speed) => (
            <option key={speed} value={speed}>
              {speed} words per minute
            </option>
          ))}
        </select>
      </label>
      <label>
        Verse numbers
        <select
          value={p.numbers}
          onChange={(e) => change({ numbers: e.target.value as ReaderPreferences['numbers'] })}
        >
          <option value="superscript">Superscript</option>
          <option value="margin">In the margin</option>
          <option value="hidden">Hidden</option>
        </select>
      </label>
      <label>
        Reading font
        <select
          value={p.font}
          onChange={(e) => change({ font: e.target.value as ReaderPreferences['font'] })}
        >
          <option value="serif">Georgia / serif</option>
          <option value="system">System sans serif</option>
          <option value="atkinson">Atkinson Hyperlegible</option>
          <option value="opendyslexic">OpenDyslexic</option>
        </select>
      </label>
      {(
        [
          ['fontSize', 'Font size', 14, 42, 1, 'px'],
          ['lineHeight', 'Line spacing', 1, 2.5, 0.05, '×'],
          ['letterSpacing', 'Letter spacing', 0, 0.2, 0.01, 'em'],
          ['wordSpacing', 'Word spacing', 0, 0.5, 0.05, 'em'],
        ] as const
      ).map(([key, label, min, max, step, unit]) => (
        <ReadingSlider
          key={key}
          label={label}
          min={min}
          max={max}
          step={step}
          unit={unit}
          value={p[key]}
          onChange={(value) => change({ [key]: value })}
        />
      ))}
      <label>
        Reader theme
        <select value={p.theme} onChange={(e) => change({ theme: e.target.value })}>
          {readerThemes.map((theme) => (
            <option key={theme.id} value={theme.id}>
              {theme.name}
            </option>
          ))}
          <option value="custom">Custom colors</option>
        </select>
      </label>
      <label>
        Page color
        <input
          type="color"
          value={p.background || '#ffffff'}
          onChange={(e) => change({ background: e.target.value, theme: 'custom' })}
        />
      </label>
      <label>
        Text color
        <input
          type="color"
          value={p.text || '#1a1a1a'}
          onChange={(e) => change({ text: e.target.value, theme: 'custom' })}
        />
      </label>
      <label>
        Annotation display
        <select
          value={p.annotations}
          onChange={(e) =>
            change({ annotations: e.target.value as ReaderPreferences['annotations'] })
          }
        >
          <option value="full">Full color</option>
          <option value="subtle">Subtle / grayscale</option>
          <option value="hidden">Hidden</option>
        </select>
      </label>
      <label>
        Reading guide
        <select
          value={p.readingBar}
          onChange={(e) =>
            change({ readingBar: e.target.value as ReaderPreferences['readingBar'] })
          }
        >
          <option value="off">Off</option>
          <option value="highlight">Highlight</option>
          <option value="ruler">Underline ruler</option>
          <option value="focus">Focus window</option>
        </select>
      </label>
      {p.readingBar !== 'off' && (
        <>
          <label>
            Guide height <output>{p.barLines} lines</output>
            <input
              type="range"
              min="1"
              max="5"
              value={p.barLines}
              onChange={(e) => change({ barLines: Number(e.target.value) })}
            />
          </label>
          <label>
            Guide opacity
            <input
              type="range"
              min="0.05"
              max="0.8"
              step="0.05"
              value={p.barOpacity}
              onChange={(e) => change({ barOpacity: Number(e.target.value) })}
            />
          </label>
          <label>
            Guide color
            <input
              type="color"
              value={p.barColor}
              onChange={(e) => change({ barColor: e.target.value })}
            />
          </label>
        </>
      )}
      <label className="study-check">
        <input
          type="checkbox"
          checked={p.autoMarkVerses}
          onChange={(e) => change({ autoMarkVerses: e.target.checked })}
        />
        Mark verses read as they pass the reading line
      </label>
      <label className="study-check">
        <input
          type="checkbox"
          checked={p.autoMark}
          onChange={(e) => change({ autoMark: e.target.checked })}
        />
        Mark chapters read when I reach the end
      </label>
      <label className="study-check">
        <input
          type="checkbox"
          checked={p.continuous}
          onChange={(e) => change({ continuous: e.target.checked })}
        />
        Continue reading into the next chapter
      </label>
      <div className="study-actions">
        <button
          type="button"
          onClick={() =>
            change({
              font: 'atkinson',
              fontSize: 20,
              lineHeight: 1.8,
              letterSpacing: 0.08,
              wordSpacing: 0.15,
              theme: 'dyslexia-light',
            })
          }
        >
          Dyslexia-friendly preset
        </button>
        <button type="button" onClick={() => change(defaultPreferences)}>
          Reset reading settings
        </button>
      </div>
    </div>
  )
}
