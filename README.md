# Bible

AdonisJS + React/Inertia application with no account or sign-in requirement. Browsing and syncing names are available directly. The **Names** item in the left navigation opens the Bible names library on the right.

## Local development

```sh
pnpm install
# Copy .env.example to .env only when setting up a new checkout.
# Set APP_KEY and a local NAMES_DB_PASSWORD in .env.
docker compose up -d --wait names-db
node ace migration:run
node ace migration:run --connection=names
node ace codegen
pnpm dev
```

The legacy SQLite database and its users table are retained; the application no longer uses accounts. Bible names use a separate PostgreSQL connection named `names`, configured with `NAMES_DB_*` variables. Docker exposes it only on `127.0.0.1:55432`; data persists in the `names-data` volume. Do not use `docker compose down -v` if you want to retain the names.

## Reading the Bible

Open **Bible** in the navigation to read the King James Version. Expand a book on the left and select a numbered chapter to load its verses on the right. Previous/next links continue across book boundaries. Chapter selections are saved in the URL, so refresh, shared links, and browser history work. On small screens, the book list appears above the reading pane.

The complete text (66 books, 1,189 chapters, 31,102 verses) is bundled in `resources/bible/kjv.json` and copied into production builds. Only the selected chapter is sent to the browser; no third-party API or database is needed for reading. Text was imported from [Arul John's Bible KJV dataset](https://github.com/aruljohn/Bible-kjv) on November 5, 2026; its MIT license is retained in `resources/bible/LICENSE`.

On **Names**, expand a name’s references and select a verse to open its full KJV chapter in a modal. The selected verse is highlighted and scrolled into view. Close with Escape or the Close button to return to the names list, or choose **Open in Bible reader** to continue reading.

## Topics

Open **Topics** to explore 24 Bible categories, including faith, love, prayer, and forgiveness. Search categories by topic or related words, filter passages by testament, and select any reference to see its full chapter with the passage highlighted. “Also in” links connect passages shared by multiple categories. Category, search, and testament selections are stored in the URL for sharing and browser history.

The editorial catalog in `app/data/bible_topics.ts` contains selected topical cross-references, not an exhaustive concordance. All displayed verse text comes directly from the bundled KJV. This feature needs no database or external API.

## Cross References

Open **Cross References** to look up a single verse (for example, Matthew 4:4) and follow its connections to other passages. Results include KJV previews, testament filters, 20 connections per page, chapter dialogs, and links to explore a connected verse. Query, filter, and pagination are shareable and work with browser history. Topics remains a separate library.

Both **Cross** and **Graph** support book → chapter → verse browsing. Selecting a book reveals its chapters and referenced books; selecting a chapter reveals its verses and narrows the connections. Hover, focus (then press Arrow Down), or tap a referenced book to open a clickable reference preview. Choose a reference to read its highlighted KJV verses. Previews show the source verse, paginate all connections, and split multi-chapter ranges into valid chapter links. Graph book labels also show these previews on hover. Book/chapter selections survive refresh, browser history, and switching views. Preview data is fetched on demand in pages of 20 from `/cross-references/book-references`.

The tab starts with an empty search. **Recent references** lists the last 10 distinct references successfully searched or clicked, newest first. Selecting a reference again moves it to the top; chapter previews retain their verse ranges. History persists only in this browser’s `localStorage` (`bible.cross-reference-history`), never in the database. Invalid searches are not recorded.

The bundled dataset contains **344,794 connections across 29,363 source verses**, from [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases), pinned to commit `59b18c5af5845728c275d5b7178ad0d024172b1f`. Its underlying [OpenBible.info cross-reference data](https://www.openbible.info/labs/cross-references/) is attributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Connections include quotations, shared language, and thematic parallels; they are not all explicit self-quotations. The original community vote scores determine ordering, not a claim of certainty.

The **Cross** and **Graph** tabs share the selected verse. Graph draws every dataset connection using Canvas, with the 66 books along the bottom in canonical order. Select a source book to isolate its outgoing connections, or search a verse to inspect its linked passages and open chapter previews. Each line begins at the source verse’s position within its book and ends at the first verse of the linked passage; the passage list preserves the full target range. Books have equal width so even short books remain selectable. On small screens, the graph scrolls horizontally inside the page. Verse and book selections are shareable in the URL.

`resources/bible/cross-references.json.gz` stores a compact server-side index. The Cross tab receives only one page of passages. Graph lazily fetches all source/target verse ordinals from `/cross-references/graph-data`, compressed with gzip and cached in the browser; verse text and vote scores are not included in that graph payload. Canvas draws in cancellable batches to keep controls responsive. No database or external request is required at runtime. Multi-chapter ranges retain their full extent and offer individual chapter previews. Five source rows refer to 3 John 1:15, which is absent from this KJV versification; these are excluded and recorded with the source hash and provenance in `resources/bible/cross-references-source.json`.

Rebuild the data with `node scripts/import-cross-references.mjs`, or pass a downloaded source file as its argument. The import maps references to canonical KJV verse ordinals, preserves ranges and votes, and records rejected rows. Keep the generated data and source metadata together when updating the Bible text.

## Syncing Bible names

Open **Names**, and choose **Sync names** to fetch the endpoint in `endpoints/name.http`. If the endpoint returns a Cloudflare challenge or another error, try syncing again later. File imports are no longer available.

The sync service accepts an array of name records, or arrays under `names`, `data`, `items`, or `results`. Each record must contain a `name` field (case insensitive); string arrays are also supported. A source ID is used for updates when present; otherwise the name is the identity. Duplicate identities and malformed records reject the entire sync. Syncing again updates records instead of duplicating them. Existing records absent from a later response are retained.

Each record is stored in PostgreSQL's `bible_names` table with an indexed name, stable source key, full JSONB source record and metadata, endpoint URL, and import timestamp. The table shows name, category, testament, description, verse count, and expandable references; gender, subtype, and aliases appear under the name. All additional source fields are retained in PostgreSQL. Search covers all source fields and results are sorted alphabetically, 50 per page.

The supplied response contains `meta: { source: "database", translation: "KJV", total: 3435 }` and 3,435 records in `names`. All records were imported. The source ID, `verseCount`, `testament`/`testaments`, `category`/`categories`, `description`, `gender`, `subtype`, `letter`, `refs`, `seoSlug`, `aliasOf`, and `indexable` fields are preserved. Syncs validate `meta.total` when present so incomplete responses cannot be mistaken for the full dataset. Sync also supports WordPress `X-WP-TotalPages` and `total_pages`/`totalPages` metadata.

## Bible name meanings

The Meaning column uses factual etymological glosses from [Behind the Name's biblical list](https://www.behindthename.com/names/usage/biblical), reviewed on November 5, 2026. The checked-in catalog contains all 658 entries from its three pages, with linked root entries for spelling variants. It stores short meanings or explicit uncertainty notes, not the site's historical articles. Each displayed meaning links to its source entries.

```sh
node ace migration:run --connection=names
node ace names:meanings
```

The initial enrichment matched 575 of the 3,435 saved records; the remaining 2,860 have no verified personal-name match in this catalog.

The command enriches existing records. Future syncs automatically apply the same catalog. Meanings are stored separately in `meaning_data`, preserving the original BibleAsk response and import metadata. Search includes the meaning text.

Matching ignores case and hyphens/apostrophes, but does not guess similar spellings. Known place, nation, object, and title records are excluded because a matching personal name does not establish their etymology. Unmatched records show “Not verified in this source.” Unknown origins remain explicitly unknown. Distinct Hebrew names sharing an English spelling show alternatives; Noah uses the record's gender when available. To update the reviewed catalog, edit `app/data/biblical_name_meanings.ts`, retaining uncertainty and source URLs, then rerun `names:meanings`.

## Verification

```sh
node ace codegen
pnpm typecheck
pnpm lint
pnpm build
PORT=3335 node ace test unit functional browser
```

Tests require the local PostgreSQL migration above. Browser tests also require Playwright Chromium. Tests use temporary records and remove them afterward; they verify persistence, repeated saves, validation, removed endpoints, navigation, search, pagination, and small-screen layout.
