import { MapPinned } from 'lucide-react'
import { Link } from '@adonisjs/inertia/react'
import { useResource } from '~/hooks/use_resource'
import { useVerseWords, type WordSelection } from './strong_word_study'
import { bereanEntityMatch, entityMeaning } from '../../shared/reader_entities.js'
import type { StrongEntry } from '../../shared/strongs.js'
import { PassageLinks, Sources } from './atlas_shared'
import type { ReaderAtlasEntry } from '../../shared/study_atlas'

export type EntitySelection = WordSelection & { entries: ReaderAtlasEntry[] }

type StudyWord = (word: WordSelection) => void

function OriginalWords({ selection, onStudy }: { selection: WordSelection; onStudy: StudyWord }) {
  const verse = useVerseWords(selection)
  const words = verse.data?.words ?? []
  const comparison = !selection.ids.length && bereanEntityMatch(selection.phrase, words)
  // Leave the article and direct object marker in the full study, not the name preview.
  const ids = comparison
    ? [comparison]
    : selection.ids.filter((id) => id !== 'G3588' && id !== 'H853')
  const dictionary = useResource<{ entries: StrongEntry[] }>(
    ids.length ? '/concordance/lookup?ids=' + encodeURIComponent(ids.join('|')) : null
  )
  const loading =
    (!selection.ids.length && !verse.data && !verse.error) ||
    (ids.length > 0 && !dictionary.data && !dictionary.error)

  return (
    <section className="reader-original" aria-label="Original language">
      {comparison && <small>Berean translation match for “{selection.phrase}”</small>}
      {loading && <span role="status">Loading original words…</span>}
      {dictionary.data?.entries.map((entry) => {
        const meaning = entityMeaning(entry, selection.phrase)
        const matches = words.filter(
          (word, index) =>
            word.id === entry.id && (!selection.positions || selection.positions.includes(index))
        )
        const forms = [...new Set(matches.map((word) => word.text))]
        const lang =
          entry.language === 'Greek' ? 'grc' : entry.language === 'Aramaic' ? 'arc' : 'he'
        return (
          <div key={entry.id}>
            <div className="tag">
              {entry.language} · Strong’s {entry.id}
            </div>
            <div className="reader-original__lemma">
              <bdi lang={lang}>{entry.lemma}</bdi>
              {entry.transliteration && <i>{entry.transliteration}</i>}
            </div>
            {meaning.text && (
              <div>
                <strong>{meaning.label}</strong> · {meaning.text}
              </div>
            )}
            {!!forms.length && (
              <div className="reader-original__forms">
                {selection.positions
                  ? 'In this verse'
                  : forms.length === 1
                    ? 'Berean form'
                    : 'Berean forms'}{' '}
                ·{' '}
                {forms.map((form) => (
                  <bdi lang={lang} key={form}>
                    {form}
                  </bdi>
                ))}
              </div>
            )}
          </div>
        )
      })}
      {dictionary.error || verse.error ? (
        <div role="alert">
          {dictionary.error ? 'Dictionary unavailable.' : 'Verse forms unavailable.'}{' '}
          <button
            type="button"
            className="il"
            onClick={dictionary.error ? dictionary.retry : verse.retry}
          >
            Try again
          </button>
        </div>
      ) : (
        !loading &&
        !ids.length && <span>No direct word link for “{selection.phrase}” in this verse.</span>
      )}
      <button
        type="button"
        className="il"
        onClick={() =>
          onStudy(comparison ? { ...selection, ids, origin: 'comparison' } : selection)
        }
      >
        {ids.length ? 'Open word study' : 'Study all words in this verse'}
      </button>
    </section>
  )
}

export default function ReaderExplainer({
  selection,
  onStudy,
}: {
  selection: EntitySelection | null
  onStudy?: StudyWord
}) {
  if (!selection)
    return (
      <div className="study-tools-empty">
        <h2>Explainer</h2>
        <p>Select a bold person, place, or term in the passage to read about it here.</p>
      </div>
    )
  const { translation } = selection
  const original = onStudy && !selection.outsideNumbering && (
    <OriginalWords selection={selection} onStudy={onStudy} />
  )
  return (
    <div className="reader-explainer">
      <p className="tag">{selection.reference}</p>
      {selection.entries.length > 1 && original}
      {selection.entries.length > 1 && (
        <p>More than one entry matches “{selection.phrase}” in this passage.</p>
      )}
      {selection.entries.map((entry) => (
        <article key={entry.id} className="reader-explainer__entry">
          <p className="tag">{entry.kind}</p>
          <div className="reader-explainer__heading">
            <h2>{entry.name}</h2>
            {entry.mapPlaceId && (
              <a
                className="reader-explainer__map"
                aria-label={`Show ${entry.name} on the 3D atlas`}
                href={`/atlas-3d/?${new URLSearchParams({
                  place: entry.mapPlaceId,
                  ref: selection.reference,
                  translation,
                })}`}
              >
                <MapPinned size={15} aria-hidden="true" />
                Show on map
              </a>
            )}
          </div>
          <p className="reader-explainer__qualifier">{entry.qualifier}</p>
          {selection.entries.length === 1 && original}
          <p>{entry.summary}</p>
          {entry.article
            .filter((paragraph) => paragraph !== entry.summary)
            .map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          {!!entry.dictionary?.length && (
            <section>
              <h3>Meaning & background</h3>
              {entry.dictionary.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </section>
          )}
          {entry.location && (
            <section>
              <h3>Location</h3>
              <p>
                {entry.location.modernName} · {entry.location.confidence}
              </p>
              <p>{entry.location.note}</p>
            </section>
          )}
          {entry.warnings?.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
          <section>
            <h3>In this chapter</h3>
            <PassageLinks
              key={`${entry.id}:${selection.reference}`}
              references={entry.references}
            />
          </section>
          <Link
            className="il"
            href={`/atlas/${entry.id}?passage=${encodeURIComponent(selection.reference)}&translation=${translation}`}
          >
            Open full study entry
          </Link>
          <details>
            <summary>Sources & attribution</summary>
            <Sources sources={entry.sources} />
            {original && (
              <p>
                Word forms from the Berean interlinear. Definitions and name meanings from{' '}
                <a className="il" href="/licenses/strongs-sources.txt">
                  Strong’s / Open Scriptures
                </a>
                {' and '}
                <a className="il" href="/licenses/stepbible.txt">
                  STEPBible / Tyndale House
                </a>
                .
              </p>
            )}
          </details>
        </article>
      ))}
    </div>
  )
}
