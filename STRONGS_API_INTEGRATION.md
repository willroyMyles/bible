# Strong’s lexicon: Free Use Bible API integration

Investigated on **2026-11-14**; implemented on **2026-11-15**. The STEPBible lexicon now enriches local concordance search and the reader’s word-study dialog.

## Shipped implementation

- A resumable, validated importer downloads all 18,085 catalog entries and their 21,232 senses. The compressed snapshot is bundled and checksum-verified; runtime dictionary lookup does not call the API.
- The service preserves every existing Open Scriptures field and KJV tag while adding STEPBible senses by normalized base ID. Search includes sense IDs, lemmas, glosses, definitions, transliterations, and part-of-speech codes. All 3,888 additional entries have working detail views.
- Both concordance details and the word-study dialog show attributed, expandable senses. Empty KJV occurrence lists are labeled accurately. Interlinear selections retain the selected token’s gloss and grammar; the adapter preserves original/BSB positions and parsing fields.
- The existing `/concordance/lookup` endpoint serves enriched entries. The proposed separate on-demand API route below was unnecessary once the complete local snapshot was imported.
- Source provenance and rebuild instructions: [STEPBible snapshot notice](resources/bible/stepbible/NOTICE.md). The independent interlinear occurrence index remains a future feature.

The research and original implementation sequence below explain the design and its constraints; the shipped approach above supersedes the initial on-demand stage.

## API reference

Keep these references with future implementation work:

- **Main reference:** https://bible.helloao.org/docs/reference/
- **Datasets and lexicon:** https://bible.helloao.org/docs/reference/datasets/#lexicon
- **Machine-readable OpenAPI:** https://bible.helloao.org/openapi.json
- **TypeScript SDK:** https://bible.helloao.org/docs/sdks/javascript.html
- **STEPBible source:** https://github.com/STEPBible/STEPBible-Data

Base URL: `https://bible.helloao.org`. Public GET requests tested without an API key. The project already has `free-use-bible-api` 1.16.0 installed; no new client dependency is needed.

| Purpose | GET path | Installed SDK method |
| --- | --- | --- |
| Discover datasets and license metadata | `/api/available_datasets.json` | `getAvailableDatasets()` |
| List lexicon IDs and lemma summaries | `/api/d/stepbible-lexicon/lexicon.json` | `getDatasetLexicon('stepbible-lexicon')` |
| Fetch one base ID with all its senses | `/api/d/stepbible-lexicon/lexicon/{id}.json` | `getDatasetLexiconEntry('stepbible-lexicon', id)` |
| List interlinear books | `/api/d/bsb-interlinear/books.json` | `getDatasetBooks('bsb-interlinear')` |
| Fetch chapter words and grammatical parsing | `/api/d/bsb-interlinear/{book}/{chapter}.json` | `getDatasetBookChapter('bsb-interlinear', book, chapter)` |

Book IDs are USFM, such as `GEN` and `JHN`; reuse the app’s mapping in `app/services/bible_resources.ts`. Lexicon IDs are padded, such as `H0430` and `G0025`. The lexicon is a dictionary dataset with no chapter/verse content; its book/chapter counts are zero. Use its lexicon endpoints, not the chapter endpoint.

## Recommendation

Add **STEPBible Brief Lexicons** as a separately attributed enrichment layer on the existing concordance and word-study dialog. Keep the current Open Scriptures definitions, derivations, pronunciation, KJV renderings, and CrossWire occurrence index. Then extend search to the additional STEPBible entries using a reproducible local import.

This provides clearer short glosses, parts of speech, and separate senses without changing the reader’s Bible text or its verified word links. The existing interlinear supplies the inflected original word and verse-specific grammatical parsing; the lexicon supplies dictionary lemmas and possible meanings. Together they support a more useful word study.

## App baseline before this change

| Existing component | Relevant behavior |
| --- | --- |
| `shared/strongs.ts` | `StrongEntry` is a single dictionary record. `normalizeStrongId()` accepts base IDs and removes leading zeroes. |
| `app/services/strongs.ts` | Loads 14,197 bundled dictionary entries, builds search and distinct tagged-verse counts, and checks the canonical KJV checksum before exposing word links. |
| `scripts/import-strongs.py` | Imports pinned, checksum-verified Open Scriptures dictionaries and CrossWire KJV tags. |
| `inertia/components/strong_entry.tsx` | Shared dictionary presentation: lemma, transliteration/pronunciation, definition/derivation, renderings, and occurrence link. |
| `inertia/components/strong_word_study.tsx` | Existing reader word-study dialog and passage context. |
| `app/services/bible_resources.ts` | Already uses the SDK for translations, commentary, and Berean interlinear chapters; eight-second timeout, concurrent request coalescing, and one-hour cache capped at 100 entries. |
| `shared/bible_resources.ts` / `inertia/components/reader_resources.tsx` | “Original words” already shows script, transliteration, gloss, parsing, and links normalized Strong’s IDs to `/concordance`. |

Our bundled tags cover 31,102 KJV verses. Safe inline alignment exists for 30,247; the remaining 855 expose CrossWire wording separately. A lexicon does not solve those alignment differences. Existing attribution and import details are in [the Strong’s data notice](resources/bible/strongs/NOTICE.md).

At investigation time, the interlinear adapter discarded `pos` and `bsbPos`, and combined `parsingFull || parsing` into one display field. The implementation now preserves both positions and both parsing fields, while retaining the combined field for display compatibility.

## Live verification and coverage

These are observations from downloaded API responses, not just documentation examples. Raw research responses are in the ignored scratch directory `tmp/helloao-lexicon-investigation/`; this document preserves the conclusions independently of those files.

| Check | Observed result |
| --- | --- |
| Lexicon catalog | 18,085 distinct base IDs; 9,362 Greek, 8,086 Hebrew, 637 Aramaic, using each catalog entry’s language |
| Comparison with our bundled dictionary | All 14,197 local IDs appear in the API index after normalization |
| Additional IDs | 3,888: 3,839 Greek and 49 Hebrew |
| Catalog size | 2,091,026 bytes of JSON; summaries only, not full definitions |
| `H0430` | Three returned senses, with IDs `H0430G`, `H0430H`, `H0430I` |
| `H0001` | Three returned senses, including `H0001G`; extended sense IDs must be retained |
| `H1254` | Two senses with different glosses: creation and fattening |
| `G0025` | Successful Greek entry with one sense |
| `H0002` | Successful Aramaic entry; an `H` prefix alone does not establish Hebrew |
| `G6000` | Successful entry absent from our dictionary; confirms at least one additional ID is fetchable |
| `G25` | HTTP 404; padding is required |
| `G99999` | HTTP 404; valid-looking syntax does not guarantee an entry exists |
| Genesis 1 interlinear | 434 word records; 7 have null Strong’s IDs; every non-null ID appears in the lexicon index |
| John 3 interlinear | 658 word records; no null IDs; every ID appears in the lexicon index |

The catalog’s reported dataset SHA-256 was `13c6a962a89ee785fee067972899bdc32d39338caede1781c65a853d1b110de7`. Treat that as upstream metadata, not a verified checksum of the downloaded index bytes. A production importer should compute and record its own hashes.

Coverage means **index membership**, not that every remote definition was downloaded or reviewed. Only six individual entries were fetched successfully. Additional IDs are not evidence of additional KJV occurrences. The lexicon also does not promise exhaustive semantic treatment: the sampled `H0430` response contains brief, specialized senses, so replacing our existing definition would lose useful information.

## Data mapping and behavior

Preserve two identities: the app’s base key (`G25`) and the source key (`G0025`). Keep extended sense IDs (`H1254A`, `H1254B`) intact. Do not pass sense IDs through the existing base-ID normalizer or merge their definitions into a single paragraph.

Illustrative server-side lookup using the installed SDK:

```ts
import { FreeUseBibleApi } from 'free-use-bible-api'
import { normalizeStrongId } from '../../shared/strongs.js'

const api = new FreeUseBibleApi({ useCache: false })

async function fetchStepBibleEntry(input: string, signal: AbortSignal) {
  const localId = normalizeStrongId(input)
  if (!localId) throw new Error('Invalid base Strong’s ID')
  const apiId = `${localId[0]}${localId.slice(1).padStart(4, '0')}`
  return api.getDatasetLexiconEntry('stepbible-lexicon', apiId, undefined, { signal })
}
```

This is an integration sketch, not a production route: apply the existing bounded cache and timeout, validate response shape and returned ID, and translate failures into lexicon-specific UI states.

Suggested separate enrichment record:

```ts
type LexiconEnrichment = {
  localId: string
  sourceId: 'stepbible-lexicon'
  apiId: string
  sourceUrl: string
  fetchedAt: string
  senses: {
    id: string
    language: 'hebrew' | 'aramaic' | 'greek'
    lemma: string
    transliteration: string | null
    partOfSpeech: string | null
    gloss: string | null
    definition: string
  }[]
  licenseUrl: string
  licenseNotes: string | null
}
```

Keep source metadata alongside the data, preferably once per imported dataset rather than repeated in every stored entry. Do not overwrite `StrongEntry.pronunciation`, `derivation`, `renderings`, or `verseCount`: the API’s lexicon schema does not provide replacements for them.

## Original implementation sequence

1. **Enrich existing entries on demand.** Add a `lexiconEntry()` method to `BibleResources` and a dedicated GET endpoint, proposed as `/bible/resources/lexicon?id=G25`. Reuse the fixed API origin, strict base-ID validation, timeout, and bounded cache. Do not route lexicons through the chapter API. Add an optional STEPBible section to `StrongEntryDetails`, shared by the concordance and dialog. Fetch when the section opens; show each sense separately with gloss, part of speech, lemma, and definition. Render definitions as text and preserve paragraph breaks. Keep the existing entry usable during loading, missing entries, and outages.

2. **Connect the original-word context.** From “Original words,” open the same word-study experience while preserving book/chapter/verse and the selected token’s parsing. Keep source text, dictionary lemma, BSB gloss, and KJV rendering distinguishable. Handle null Strong’s IDs without inventing links. Retain the current concordance navigation as an accessible fallback.

3. **Build the expanded local lexicon.** Add a separate import script and output directory for STEPBible. Fetch the catalog once, then detail records with bounded concurrency, resumable downloads, retries/backoff, and a manifest recording URLs, retrieval date, hashes, counts, licenses, and transformations. Validate all records before atomically promoting a snapshot. Avoid 18,085 detail requests during app startup or a user search. Follow the existing compressed-bundle/build-asset pattern for reproducible deployment.

4. **Extend search and entry routing.** Index every imported sense’s lemma, transliteration, gloss, definition, and source/base IDs. Keep base-ID results grouped, with source labels and sense detail. Today `strongEntry()` can only select existing local entries: merely adding catalog search results would send new IDs to an unsupported detail view. Extend lookup and the selected-entry model together. Additional dictionary entries should say “No matches in our KJV tagging” when appropriate, rather than implying the word never occurs in the Bible.

5. **Consider a separate interlinear occurrence index later.** A locally imported interlinear corpus could add token counts, grammatical filters, and BSB-source examples. Store its counts independently from the KJV index. This is a separate data import and is not provided by the lexicon endpoint.

## Interpretation, attribution, and reliability

- A base Strong’s ID can expose several senses. The sampled interlinear tokens contain base IDs, not extended sense selections. Show possible senses; do not automatically claim the first sense is the meaning in the selected verse. Senses can include different lexical usages and named entities.
- A dictionary part-of-speech code is not a substitute for a token’s grammatical parsing. Use the sense’s own language for script direction and language labels; entry language represents the first sense.
- Joining on a Strong’s ID is not a one-to-one English token alignment. Repeated words, untranslated tokens, textual traditions, and differing tagging choices can prevent exact matches. Do not transfer KJV offsets to other translations or use a matching ID to assign an extended sense.
- Do not assume every documentation example describes our local tagging. For example, our current John 3:1 source already tags “There was” with `G1510`, which matches the sampled interlinear.
- The API reports the STEPBible dataset under **CC BY 4.0**, credited to STEPBible.org / Tyndale House, Cambridge. Preserve its source link, license link, supplied notes, and a description of our transformations. Add a dedicated notice to `public/licenses/` and link it from the app when shipping this data. Retain the existing Open Scriptures and CrossWire notices separately; the SDK license does not replace dataset attribution. See the [live catalog metadata](https://bible.helloao.org/api/available_datasets.json) and [STEPBible source repository](https://github.com/STEPBible/STEPBible-Data).
- The lexicon index is not a full-text search endpoint and contains no full definitions. The published OpenAPI exposes list and detail operations; perform rich search on imported data.
- For an on-demand route, distinguish malformed input (400), absent source entry (404), and upstream timeout/unavailability (503). The current shared resource error messages mention chapters; use lexicon-specific copy. Avoid making the bundled dictionary or Bible reader depend on upstream availability.

## Acceptance checks for implementation

- ID conversions: `g25`, `G25`, and `G0025` resolve to the same local entry and API key; malformed IDs are rejected; extended sense IDs remain separate.
- Data preservation: multi-sense `H1254`/`H0001`, Aramaic `H0002`, null fields, Unicode script, and paragraph breaks survive import and display.
- Failure handling: 404, timeout, invalid JSON/schema, stale responses after changing selected words, concurrent requests, and retry leave local study functional.
- Integration: existing KJV counts and word offsets remain unchanged; additional `G6000` can open a proper detail view once expanded search ships.
- Attribution: STEPBible source and license are visible in both concordance and word-study contexts.
- UI: keyboard-accessible disclosure, loading/retry states, narrow-screen layout, and safe plain-text rendering.

Initial investigation validation: live catalog/detail/chapter downloads, full catalog-to-local-ID comparison, installed SDK lookup smoke checks, and OpenAPI/type inspection. Implementation regression coverage lives in `tests/functional/strongs.spec.ts`, `tests/browser/strongs.spec.ts`, and the resource unit/browser tests; it checks preserved historical fields and KJV alignment, added entries, extended senses, grammar, and responsive word-study behavior.

Implementation validation on 2026-11-15: 20 focused unit, functional, and browser tests passed across Strong’s, Bible resources, and global search. TypeScript, targeted ESLint, and the production build passed. The production output includes the new dataset and license notice. Rebuilding from cached API responses without network access reproduced the same compressed artifact SHA-256. Desktop and narrow-screen screenshots were inspected.
