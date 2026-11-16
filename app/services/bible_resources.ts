import { FreeUseBibleApi } from 'free-use-bible-api'
import type { ApiTranslation, ApiCommentary, ApiDataset } from 'free-use-bible-api'
import { bookCatalog } from '../../shared/bible_catalog.js'
import type {
  BibleResourceChapter,
  BibleResourceSource,
  ResourceKind,
} from '../../shared/bible_resources.js'

// USFM IDs, in the same canonical order as the app's book catalog.
const bookIds =
  'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(
    ' '
  )

export class BibleResourceError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

function safeUrl(value: string | undefined) {
  try {
    const url = new URL(value ?? '')
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

function sourceInfo(source: ApiTranslation | ApiCommentary | ApiDataset): BibleResourceSource {
  return {
    id: source.id,
    name: source.name,
    language: source.language,
    languageName: source.languageEnglishName || source.languageName || source.language,
    website: safeUrl(source.website),
    licenseUrl: safeUrl(source.licenseUrl),
    licenseNotes: source.licenseNotes ?? null,
    licenseNotice: 'licenseNotice' in source ? (source.licenseNotice ?? null) : null,
  }
}

export class BibleResources {
  // Bound memory and refresh catalogs; the SDK's default cache has no TTL or size limit.
  private cache = new Map<string, { expires: number; value: Promise<unknown> }>()

  constructor(
    private api = new FreeUseBibleApi({ useCache: false }),
    private timeoutMs = 8000
  ) {}

  private async cached<T>(key: string, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const previous = this.cache.get(key)
    if (previous && previous.expires > Date.now()) return previous.value as Promise<T>
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)
    const value = work(controller.signal)
      .catch((error: unknown) => {
        if (this.cache.get(key)?.value === value) this.cache.delete(key)
        if (error instanceof BibleResourceError) throw error
        if (error instanceof Error && /Status: 404\b/.test(error.message)) {
          throw new BibleResourceError(
            404,
            'This resource has no content for this chapter. Try another source.'
          )
        }
        throw new BibleResourceError(
          503,
          'Online Bible resources are unavailable. Please try again. Your bundled Bible is still available.'
        )
      })
      .finally(() => clearTimeout(timer))
    this.cache.delete(key)
    if (this.cache.size >= 100) this.cache.delete(this.cache.keys().next().value!)
    this.cache.set(key, { expires: Date.now() + 60 * 60 * 1000, value })
    return value
  }

  async catalog(kind: unknown): Promise<BibleResourceSource[]> {
    if (kind !== 'translation' && kind !== 'commentary') {
      throw new BibleResourceError(400, 'Choose translations or commentaries.')
    }
    return this.cached(`catalog:${kind}`, async (signal) => {
      const catalog =
        kind === 'translation'
          ? await this.api.getAvailableTranslations(undefined, { signal })
          : await this.api.getAvailableCommentaries(undefined, { signal })
      const sources = 'translations' in catalog ? catalog.translations : catalog.commentaries
      return sources
        .map(sourceInfo)
        .sort(
          (a, b) => a.languageName.localeCompare(b.languageName) || a.name.localeCompare(b.name)
        )
    })
  }

  async chapter(
    kind: unknown,
    source: unknown,
    book: unknown,
    chapter: unknown
  ): Promise<BibleResourceChapter> {
    const index = bookCatalog.findIndex((entry) => entry.id === book)
    if (
      typeof kind !== 'string' ||
      !['translation', 'commentary', 'interlinear'].includes(kind) ||
      typeof source !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,80}$/.test(source) ||
      index < 0 ||
      typeof chapter !== 'string' ||
      !/^[1-9]\d{0,2}$/.test(chapter) ||
      Number(chapter) > bookCatalog[index].chapters
    )
      throw new BibleResourceError(400, 'Choose a valid resource, Bible book, and chapter.')
    if (kind === 'interlinear') {
      if (source !== 'bsb-interlinear')
        throw new BibleResourceError(404, 'That interlinear is not available.')
    } else {
      const sources = await this.catalog(kind)
      if (!sources.some((entry) => entry.id === source)) {
        throw new BibleResourceError(404, 'That Bible resource could not be found.')
      }
    }
    const id = bookIds[index]
    return this.cached(`${kind}:${source}:${id}:${chapter}`, async (signal) => {
      const base = {
        kind: kind as ResourceKind,
        reference: `${bookCatalog[index].name} ${chapter}`,
        audio: [] as BibleResourceChapter['audio'],
      }
      if (kind === 'interlinear') {
        const data = await this.api.getDatasetBookChapter(source, id, chapter, undefined, {
          signal,
        })
        if (!('content' in data.chapter)) throw new Error('Unexpected interlinear response')
        return {
          ...base,
          source: sourceInfo(data.dataset),
          sourceUrl: `https://bible.helloao.org/api/d/${source}/${id}/${chapter}.json`,
          verses: data.chapter.content.flatMap((verse) =>
            'words' in verse
              ? [
                  {
                    number: verse.verse,
                    text: '',
                    footnotes: [],
                    words: verse.words.map((word) => ({
                      pos: word.pos,
                      bsbPos: word.bsbPos,
                      text: word.text,
                      language: word.language,
                      transliteration: word.transliteration,
                      gloss: word.gloss,
                      parsing: word.parsingFull || word.parsing,
                      parsingCode: word.parsing,
                      parsingFull: word.parsingFull,
                      strongs: word.strongs,
                    })),
                  },
                ]
              : []
          ),
        }
      }
      if (kind === 'commentary') {
        const data = await this.api.getCommentaryBookChapter(source, id, chapter, undefined, {
          signal,
        })
        return {
          ...base,
          source: sourceInfo(data.commentary),
          sourceUrl: `https://bible.helloao.org/api/c/${source}/${id}/${chapter}.json`,
          introduction: data.chapter.introduction,
          verses: data.chapter.content.map((verse) => ({
            number: verse.number,
            text: this.api.getVerseText(verse),
            footnotes: [],
          })),
        }
      }
      const data = await this.api.getTranslationBookChapter(source, id, chapter, undefined, {
        signal,
      })
      let heading: string | undefined
      const verses: BibleResourceChapter['verses'] = []
      for (const entry of data.chapter.content) {
        if (entry.type === 'heading') heading = entry.content.join(' ')
        if (entry.type !== 'verse') continue
        const noteIds = entry.content.flatMap((part) =>
          typeof part === 'object' && 'noteId' in part ? [part.noteId] : []
        )
        verses.push({
          number: entry.number,
          text: this.api.getVerseText(entry),
          heading,
          footnotes: data.chapter.footnotes
            .filter(
              (note) =>
                noteIds.includes(note.noteId) ||
                (note.reference?.chapter === Number(chapter) &&
                  note.reference.verse === entry.number)
            )
            .map((note) => note.text),
        })
        heading = undefined
      }
      return {
        ...base,
        source: sourceInfo(data.translation),
        sourceUrl: `https://bible.helloao.org/api/${source}/${id}/${chapter}.json`,
        verses,
        audio: Object.entries(data.thisChapterAudioLinks ?? {}).flatMap(([reader, url]) => {
          const safe = safeUrl(url)
          return safe ? [{ reader, url: safe }] : []
        }),
      }
    })
  }
}

export const bibleResources = new BibleResources()
