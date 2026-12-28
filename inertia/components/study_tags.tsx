import { useState } from 'react'
import { highlightColors, studyLimits, type StudyData } from '../../shared/reader_study.js'

type Tags = StudyData['tags']
export type TagSelection = { tags: string[]; newTags: Tags }

// Reconcile the draft with tags created in another tab before the save commits.
export function resolveTags(current: Tags, selection: TagSelection) {
  const byName = new Map(current.map((tag) => [tag.name.toLowerCase(), tag]))
  for (const tag of selection.newTags) {
    if (!byName.has(tag.name.toLowerCase())) byName.set(tag.name.toLowerCase(), tag)
  }
  const tags = selection.tags.map((name) => byName.get(name.toLowerCase())?.name ?? name)
  return { allTags: [...byName.values()], tags: [...new Set(tags)] }
}

export function TagPicker({
  available,
  value: { tags, newTags },
  onChange,
  disabled,
}: {
  available: Tags
  value: TagSelection
  onChange: (value: TagSelection) => void
  disabled: boolean
}) {
  const [tagName, setTagName] = useState('')
  const [customColor, setCustomColor] = useState('')
  const { allTags: availableTags } = resolveTags(available, { tags, newTags })
  const palette = Object.values(highlightColors)
  const tagColor = customColor || palette[(availableTags.length + 1) % palette.length]
  function addTag() {
    const name = tagName.trim()
    if (!name) return
    const existing = availableTags.find((t) => t.name.toLowerCase() === name.toLowerCase())
    if (
      tags.length >= studyLimits.perNote ||
      (!existing && availableTags.length >= studyLimits.tags)
    )
      return
    onChange({
      newTags: existing ? newTags : [...newTags, { name, color: tagColor }],
      tags: [...new Set([...tags, existing?.name ?? name])],
    })
    setTagName('')
    setCustomColor('')
  }
  return (
    <fieldset className="study-tag-picker" disabled={disabled}>
      <legend>Tags</legend>
      {tags.length >= studyLimits.perNote && <p>Maximum of {studyLimits.perNote} tags per item.</p>}
      {availableTags.length >= studyLimits.tags && (
        <p>Tag limit reached. Choose an existing tag.</p>
      )}
      <div className="study-tags">
        {availableTags.map((tag) => (
          <button
            type="button"
            key={tag.name}
            disabled={!tags.includes(tag.name) && tags.length >= studyLimits.perNote}
            aria-pressed={tags.includes(tag.name)}
            onClick={() =>
              onChange({
                newTags,
                tags: tags.includes(tag.name)
                  ? tags.filter((t) => t !== tag.name)
                  : [...tags, tag.name],
              })
            }
          >
            <span style={{ background: tag.color }} />
            {tag.name}
            {tags.includes(tag.name) ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <div className="study-actions">
        <label>
          New tag
          <input
            value={tagName}
            maxLength={60}
            onChange={(e) => setTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addTag()
              }
            }}
          />
        </label>
        <label>
          Tag color
          <input type="color" value={tagColor} onChange={(e) => setCustomColor(e.target.value)} />
        </label>
        <button type="button" disabled={!tagName.trim()} onClick={addTag}>
          Add tag
        </button>
      </div>
    </fieldset>
  )
}
