import { useDownloadedBundles } from './offline_download'
import { useOffline } from '~/hooks/use_offline'
import { markStudied } from '~/hooks/use_study'
import { useState } from 'react'
import { useResource } from '~/hooks/use_resource'
import { StrongWordModal, type WordSelection } from './strong_word_study'
import type {
  BibleResourceChapter,
  BibleResourceSource,
  ResourceKind,
} from '../../shared/bible_resources.js'
import type { ReaderChapter } from './study_reader'
import '../css/reader_resources.css'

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
  online = false,
  selectedVerse,
  onVerse,
}: {
  chapter: ReaderChapter
  kind: ResourceKind
  source: string
  online?: boolean
  selectedVerse?: string
  onVerse?: (verse: string) => void
}) {
  const downloaded = useDownloadedBundles()
  const saved = !online && (kind === 'interlinear' ? downloaded?.includes('words') : !!downloaded)
  const params = new URLSearchParams({
    ...(online ? { online: '1' } : {}),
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
  if (!data)
    return (
      <div className="reader-resources__content" aria-busy="true">
        <span className="sr-only" role="status">
          Loading chapter resources…
        </span>
      </div>
    )
  const numbers = [
    ...new Set([...chapter.verseNumbers, ...data.verses.map((entry) => entry.number)]),
  ].sort((a, b) => a - b)
  const shown = data.verses.filter(
    (entry) =>
      verse === 'all' ||
      (entry.number <= Number(verse) && Number(verse) <= (entry.end ?? entry.number))
  )
  return (
    <div className="reader-resources__content">
      <h3>{data.source.name}</h3>
      {kind === 'translation' && !saved && (
        <ChapterAudio audio={data.audio} name={data.source.name} />
      )}
      <label>
        {selectedVerse === undefined ? 'Resource verse' : 'Interlinear verse'}
        <select
          value={verse}
          onChange={(event) => {
            const next = event.target.value
            if (next !== 'all') void markStudied(chapter, [Number(next)])
            if (onVerse) onVerse(next)
            else setLocalVerse(next)
          }}
        >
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
                      onClick={() => {
                        void markStudied(chapter, [entry.number])
                        setWordSelection({
                          ids: [`${word.strongs![0]}${Number(word.strongs!.slice(1))}`],
                          phrase: word.text,
                          reference: `${data.reference}:${entry.number}`,
                          origin: 'interlinear',
                          translation: chapter.translation,
                          word: {
                            transliteration: word.transliteration,
                            gloss: word.gloss,
                            parsing: word.parsing,
                          },
                        })
                      }}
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
          {saved ? (
            'From your offline download'
          ) : (
            <>
              Provided by{' '}
              <a href="https://bible.helloao.org/docs/guide/">Free Use Bible API · AO Lab</a>.
            </>
          )}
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
  online,
  kind,
  chapter,
}: {
  online: boolean
  kind: 'translation' | 'commentary'
  chapter: ReaderChapter
}) {
  const { data, error, retry } = useResource<{ sources: BibleResourceSource[] }>(
    `/bible/resources/catalog?kind=${kind}${online ? '&online=1' : ''}`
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
        {kind === 'translation'
          ? !online
            ? 'Saved translation'
            : 'Online translation'
          : 'Commentary source'}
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
        online={online}
      />
    </>
  )
}

export default function ReaderResources({
  chapter,
  onInterlinear,
}: {
  chapter: ReaderChapter
  onInterlinear?: () => void
}) {
  const offline = useOffline()
  const downloaded = useDownloadedBundles()
  const [online, setOnline] = useState(false)
  const saved = offline || (downloaded && !online)
  const bundles = saved ? downloaded : undefined
  const [selected, setKind] = useState<Exclude<ResourceKind, 'interlinear'>>('translation')
  const kind =
    selected === 'commentary' && bundles && !bundles.includes('references')
      ? 'translation'
      : selected
  return (
    <div className="reader-resources">
      <div className="study-panel-heading">
        <h2>{saved ? 'Saved resources' : 'Online resources'}</h2>
      </div>
      <p className="study-status">
        {chapter.selectedBook.name} {chapter.chapter} ·{' '}
        {saved ? 'Saved in this browser' : 'Free Use Bible API'}
      </p>
      {downloaded && !offline && (
        <button type="button" className="il" onClick={() => setOnline(!online)}>
          {online ? 'Use saved resources' : 'More sources & audio online'}
        </button>
      )}
      <label>
        Study resource
        <select
          value={kind}
          onChange={(event) =>
            event.target.value === 'interlinear'
              ? onInterlinear?.()
              : setKind(event.target.value as typeof selected)
          }
        >
          <option value="translation">
            {saved ? 'Compare translations' : 'Compare translations & listen'}
          </option>
          {(!bundles || bundles.includes('references')) && (
            <option value="commentary">Commentary</option>
          )}
          {onInterlinear && (!bundles || bundles.includes('words')) && (
            <option value="interlinear">Original words · Interlinear</option>
          )}
        </select>
      </label>
      <ResourcePicker key={kind} online={!saved} kind={kind} chapter={chapter} />
    </div>
  )
}
