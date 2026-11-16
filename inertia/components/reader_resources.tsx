import { useEffect, useState } from 'react'
import { StrongWordModal, type WordSelection } from './strong_word_study'
import type {
  BibleResourceChapter,
  BibleResourceSource,
  ResourceKind,
} from '../../shared/bible_resources.js'
import type { ReaderChapter } from './study_reader'
import '../css/reader_resources.css'

function useResource<T>(url: string) {
  const [attempt, setAttempt] = useState(0)
  const key = `${url}:${attempt}`
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>()
  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20000)
    let active = true
    void fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'Could not load this resource.')
        if (active) setResult({ key, data })
      })
      .catch((error: Error) => {
        if (active)
          setResult({
            key,
            error:
              error.name === 'AbortError'
                ? 'This resource took too long to load. Please try again.'
                : error.message,
          })
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      active = false
      clearTimeout(timeout)
      controller.abort()
    }
  }, [url, key])
  return {
    data: result?.key === key ? result.data : undefined,
    error: result?.key === key ? result.error : undefined,
    retry: () => setAttempt((value) => value + 1),
  }
}

function ResourceError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="reader-resources__error" role="alert">
      <p>{message}</p>
      <button type="button" onClick={retry}>
        Try again
      </button>
    </div>
  )
}

function ChapterAudio({ audio, name }: { audio: BibleResourceChapter['audio']; name: string }) {
  const [reader, setReader] = useState(audio[0]?.reader ?? '')
  const [failed, setFailed] = useState(false)
  const selected = audio.find((entry) => entry.reader === reader) ?? audio[0]
  if (!selected)
    return <p className="study-status">No chapter audio is available for this translation.</p>
  return (
    <div className="reader-resources__audio">
      <label>
        Audio reader
        <select
          value={selected.reader}
          onChange={(event) => {
            setReader(event.target.value)
            setFailed(false)
          }}
        >
          {audio.map((entry) => (
            <option key={entry.reader} value={entry.reader}>
              {entry.reader}
            </option>
          ))}
        </select>
      </label>
      <audio
        key={selected.url}
        controls
        preload="none"
        src={selected.url}
        aria-label={`${name} chapter audio`}
        onError={() => setFailed(true)}
      />
      {failed && (
        <p role="status">
          Audio could not be loaded. Try another reader or{' '}
          <a href={selected.url}>open the audio file</a>.
        </p>
      )}
    </div>
  )
}

function ResourceContent({
  chapter,
  kind,
  source,
  selectedVerse,
  onVerse,
}: {
  chapter: ReaderChapter
  kind: ResourceKind
  source: string
  selectedVerse?: string
  onVerse?: (verse: string) => void
}) {
  const params = new URLSearchParams({
    kind,
    source,
    book: chapter.selectedBook.id,
    chapter: String(chapter.chapter),
  })
  const { data, error, retry } = useResource<BibleResourceChapter>(
    `/bible/resources/chapter?${params}`
  )
  const [localVerse, setLocalVerse] = useState(
    String(chapter.verse ?? (kind === 'interlinear' ? 1 : 'all'))
  )
  const verse = selectedVerse ?? localVerse
  const [wordSelection, setWordSelection] = useState<WordSelection | null>(null)
  if (error) return <ResourceError message={error} retry={retry} />
  if (!data) return <p role="status">Loading chapter resources…</p>
  const numbers = [
    ...new Set([...chapter.verseNumbers, ...data.verses.map((entry) => entry.number)]),
  ].sort((a, b) => a - b)
  const shown = data.verses.filter((entry) => verse === 'all' || entry.number === Number(verse))
  return (
    <div className="reader-resources__content">
      <h3>{data.source.name}</h3>
      {kind === 'translation' && <ChapterAudio audio={data.audio} name={data.source.name} />}
      <label>
        {selectedVerse === undefined ? 'Resource verse' : 'Interlinear verse'}
        <select value={verse} onChange={(event) => (onVerse ?? setLocalVerse)(event.target.value)}>
          <option value="all">Whole chapter</option>
          {numbers.map((number) => (
            <option key={number} value={number}>
              Verse {number}
            </option>
          ))}
        </select>
      </label>
      {data.introduction && (
        <details>
          <summary>Chapter introduction</summary>
          <p className="reader-resources__text" dir="auto">
            {data.introduction}
          </p>
        </details>
      )}
      {kind === 'commentary' && (
        <p className="study-status">
          Commentary offers interpretation. Verse numbering and coverage may vary by source; some
          notes discuss a range of verses.
        </p>
      )}
      {kind === 'interlinear' && (
        <p className="study-status">
          Words follow the original text’s order. English glosses come from the Berean Standard
          Bible and may differ from your translation. Select a Strong’s number to open its word
          study in a popup.
        </p>
      )}
      {!shown.length && (
        <p role="status">
          No content for this verse in this source. Try the whole chapter or another source.
        </p>
      )}
      {shown.map((entry, index) => (
        <article key={`${entry.number}:${index}`} className="reader-resources__verse">
          {entry.heading && <h4 dir="auto">{entry.heading}</h4>}
          <h4>
            {data.reference}:{entry.number}
          </h4>
          {(kind === 'translation' || kind === 'interlinear') && (
            <div className="reader-resources__comparison">
              <p className="tag">{chapter.translationName}</p>
              <p>
                {chapter.verseDetails.find((local) => local.number === entry.number)?.text ??
                  'This verse is not present in the selected bundled translation.'}
              </p>
              {kind === 'translation' && <p className="tag">{data.source.name}</p>}
            </div>
          )}
          {entry.text && (
            <p className="reader-resources__text" dir="auto">
              {entry.text}
            </p>
          )}
          {!!entry.footnotes.length && (
            <details>
              <summary>Footnotes</summary>
              {entry.footnotes.map((note, i) => (
                <p dir="auto" key={i}>
                  {note}
                </p>
              ))}
            </details>
          )}
          {entry.words && (
            <ol
              className="reader-resources__words"
              aria-label={`Original words for ${data.reference}:${entry.number}`}
              dir="ltr"
            >
              {entry.words.map((word, i) => (
                <li key={i} dir="ltr">
                  <span
                    className="reader-resources__word"
                    lang={
                      word.language === 'greek' ? 'grc' : word.language === 'hebrew' ? 'he' : 'arc'
                    }
                    dir={word.language === 'greek' ? 'ltr' : 'rtl'}
                  >
                    {word.text}
                  </span>
                  {word.transliteration && <span>{word.transliteration}</span>}
                  <strong>{word.gloss || 'Not separately translated'}</strong>
                  {word.parsing && <small>{word.parsing}</small>}
                  {word.strongs && /^[HG]\d+$/.test(word.strongs) && (
                    <button
                      type="button"
                      className="il reader-resources__strongs"
                      aria-haspopup="dialog"
                      onClick={() =>
                        setWordSelection({
                          ids: [`${word.strongs![0]}${Number(word.strongs!.slice(1))}`],
                          phrase: word.text,
                          reference: `${data.reference}:${entry.number}`,
                          origin: 'interlinear',
                          word: {
                            transliteration: word.transliteration,
                            gloss: word.gloss,
                            parsing: word.parsing,
                          },
                        })
                      }
                    >
                      {word.strongs}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
        </article>
      ))}
      {wordSelection && (
        <StrongWordModal selection={wordSelection} onClose={() => setWordSelection(null)} />
      )}
      <footer className="reader-resources__source">
        <p>
          Provided by{' '}
          <a href="https://bible.helloao.org/docs/guide/">Free Use Bible API · AO Lab</a>.
        </p>
        {data.source.licenseNotice && <p dir="auto">{data.source.licenseNotice}</p>}
        {data.source.licenseNotes && <p dir="auto">{data.source.licenseNotes}</p>}
        <p>Displayed as plain text with verse numbers; formatting adapted for this reader.</p>
        <div>
          <a href={data.sourceUrl}>Chapter source</a>
          {data.source.website && <a href={data.source.website}>Publisher</a>}
          {data.source.licenseUrl && <a href={data.source.licenseUrl}>License</a>}
        </div>
      </footer>
    </div>
  )
}

export function ReaderInterlinear({
  chapter,
  verse,
  onVerse,
}: {
  chapter: ReaderChapter
  verse: string
  onVerse: (verse: string) => void
}) {
  return (
    <div className="reader-resources">
      <div className="study-panel-heading">
        <h2>Interlinear</h2>
      </div>
      <p className="study-status">
        {chapter.selectedBook.name} {chapter.chapter} · Hebrew, Aramaic & Greek
      </p>
      <ResourceContent
        chapter={chapter}
        kind="interlinear"
        source="bsb-interlinear"
        selectedVerse={verse}
        onVerse={onVerse}
      />
    </div>
  )
}

function ResourcePicker({
  kind,
  chapter,
}: {
  kind: 'translation' | 'commentary'
  chapter: ReaderChapter
}) {
  const { data, error, retry } = useResource<{ sources: BibleResourceSource[] }>(
    `/bible/resources/catalog?kind=${kind}`
  )
  const [selected, setSelected] = useState(kind === 'translation' ? 'BSB' : 'tyndale')
  const [search, setSearch] = useState('')
  if (error) return <ResourceError message={error} retry={retry} />
  if (!data)
    return (
      <p role="status">
        Loading available {kind === 'translation' ? 'translations' : 'commentaries'}…
      </p>
    )
  const source = data.sources.find((entry) => entry.id === selected) ?? data.sources[0]
  if (!source) return <p role="status">No sources are available.</p>
  const matches = data.sources.filter((entry) =>
    `${entry.name} ${entry.languageName} ${entry.language} ${entry.id}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  )
  const options = matches.some((entry) => entry.id === source.id) ? matches : [source, ...matches]
  return (
    <>
      <label>
        Find {kind === 'translation' ? 'a translation or language' : 'a commentary'}
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <p className="study-status" role="status">
        {matches.length} matching {matches.length === 1 ? 'source' : 'sources'}
      </p>
      <label>
        {kind === 'translation' ? 'Online translation' : 'Commentary source'}
        <select value={source.id} onChange={(event) => setSelected(event.target.value)}>
          {options.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.languageName} · {entry.name} ({entry.id})
            </option>
          ))}
        </select>
      </label>
      <ResourceContent
        key={`${kind}:${source.id}`}
        chapter={chapter}
        kind={kind}
        source={source.id}
      />
    </>
  )
}

export default function ReaderResources({ chapter }: { chapter: ReaderChapter }) {
  const [kind, setKind] = useState<ResourceKind>('translation')
  return (
    <div className="reader-resources">
      <div className="study-panel-heading">
        <h2>Online resources</h2>
      </div>
      <p className="study-status">
        {chapter.selectedBook.name} {chapter.chapter} · Free Use Bible API
      </p>
      <label>
        Study resource
        <select value={kind} onChange={(event) => setKind(event.target.value as ResourceKind)}>
          <option value="translation">Compare translations & listen</option>
          <option value="commentary">Commentary</option>
          <option value="interlinear">Original words</option>
        </select>
      </label>
      {kind === 'interlinear' ? (
        <ResourceContent key={kind} chapter={chapter} kind={kind} source="bsb-interlinear" />
      ) : (
        <ResourcePicker key={kind} kind={kind} chapter={chapter} />
      )}
    </div>
  )
}
