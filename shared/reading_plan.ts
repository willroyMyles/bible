import { bookCatalog } from './bible_catalog.js'
import { passageUrl, type Translation } from './reader_study.js'

// A narrative order, not dates of composition. Keep whole chapters and place
// overlapping accounts together. Wisdom and undated letters are grouped by theme.
const sequence = [
  ['Beginnings and the patriarchs', 'genesis:1-11 job genesis:12-50'],
  ['The exodus and the wilderness', 'exodus leviticus numbers psalms:90 deuteronomy'],
  ['The promised land and the judges', 'joshua judges ruth'],
  [
    'Saul and David',
    `1-chronicles:1-9 1-samuel:1-18 psalms:59 1-samuel:19-22 psalms:34 psalms:52 psalms:56-57 psalms:142
    1-samuel:23-24 psalms:54 1-samuel:25-31 1-chronicles:10 2-samuel:1-5 1-chronicles:11-12
    2-samuel:6-10 1-chronicles:13-19 2-samuel:11-12 psalms:51 1-chronicles:20 2-samuel:13-18 psalms:3
    2-samuel:19-24 psalms:18 1-chronicles:21-29`,
  ],
  [
    'Songs of Israel',
    `psalms:1-2 psalms:4-17 psalms:19-33 psalms:35-50 psalms:53 psalms:55 psalms:58
    psalms:60-89 psalms:91-136 psalms:138-141 psalms:143-150`,
  ],
  [
    'Solomon and the temple',
    '1-kings:1-4 2-chronicles:1 proverbs song-of-solomon 1-kings:5-8 2-chronicles:2-7 1-kings:9-11 2-chronicles:8-9 ecclesiastes',
  ],
  [
    'The divided kingdom',
    `1-kings:12-16 2-chronicles:10-16 1-kings:17-22 2-chronicles:17-20 2-kings:1-8 2-chronicles:21-22
    2-kings:9-14 2-chronicles:23-25 jonah amos 2-kings:15-17 2-chronicles:26-28 hosea micah isaiah:1-35`,
  ],
  [
    'Judah and the fall of Jerusalem',
    `2-kings:18-20 2-chronicles:29-32 isaiah:36-39 2-kings:21 2-chronicles:33 nahum
    2-kings:22-23 2-chronicles:34-35 zephaniah habakkuk jeremiah:1-25 2-kings:24 daniel:1-4
    jeremiah:26-38 ezekiel:1-24 2-kings:25 2-chronicles:36 jeremiah:39-52 lamentations obadiah psalms:137`,
  ],
  [
    'Exile and return',
    `ezekiel:25-48 daniel:5-12 isaiah:40-66 ezra:1-4 haggai zechariah ezra:5-6
    esther ezra:7-10 nehemiah joel malachi`,
  ],
  [
    'Birth and ministry of Jesus',
    `john:1 luke:1-2 matthew:1-2 matthew:3-4 mark:1 luke:3-4 john:2-4
    mark:2-3 luke:5-6 matthew:5-9 john:5 matthew:10-13 mark:4-5 luke:7-8
    matthew:14-18 mark:6-9 luke:9 john:6-10 luke:10-17 matthew:19-20 mark:10 john:11 luke:18-19`,
  ],
  [
    'The cross and resurrection',
    'john:12 matthew:21-25 mark:11-13 luke:20-21 john:13-17 matthew:26-27 mark:14-15 luke:22-23 john:18-19 matthew:28 mark:16 luke:24 john:20-21',
  ],
  [
    'The early church and the letters',
    `acts:1-12 james acts:13-15 galatians acts:16-18 1-thessalonians 2-thessalonians
    acts:19 1-corinthians acts:20 2-corinthians romans acts:21-28 ephesians philippians colossians philemon
    1-timothy titus 2-timothy hebrews 1-peter 2-peter jude 1-john 2-john 3-john revelation`,
  ],
]

export const readingEras = sequence.map(([title, ranges]) => ({
  title,
  chapters: ranges.split(/\s+/).flatMap((range) => {
    const [book, span] = range.split(':')
    const total = bookCatalog.find((b) => b.id === book)!.chapters
    const [start, end = start] = span ? span.split('-').map(Number) : [1, total]
    return Array.from({ length: end - start + 1 }, (_, i) => ({
      book,
      chapter: start + i,
      era: title,
    }))
  }),
}))
export const chronological = readingEras.flatMap((era) => era.chapters)
export const planUrl = (entry: { book: string; chapter: number }, translation: Translation) =>
  passageUrl(entry.book, entry.chapter, translation) + '&plan=chronological'
export const planOverview = '/dashboard?reading=chronological'
