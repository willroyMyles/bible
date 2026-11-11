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

## Strong’s concordance

Open **Concordance** to search 14,197 Hebrew, Aramaic, and Greek dictionary entries by English rendering, definition, original word, transliteration, or Strong’s number (for example, `G25` or `H7225`). Entry pages show definitions, derivations, available pronunciation, KJV renderings, and a paginated list of tagged verses with book filters and links back into the reader. Counts are distinct tagged verses, not original-word token counts. Search, entry selection, filters, and pagination are shareable in the URL.

In the KJV reader, enable **Strong’s word study** and select an underlined word or phrase. A keyboard-accessible dialog shows all linked entries, with links to their occurrence lists and a return link to the original passage. Word study is off by default so normal reading and text selection retain their behavior. It works in verse, flowing, passage, and continuous reading modes. Other translations do not display KJV word links.

The tagged CrossWire KJV matches our ordered verse words in 30,247 of 31,102 verses. The remaining 855 display a **Word study** action that opens explicitly labeled CrossWire source wording; no inline mapping is guessed. The existing Bible text is unchanged. Dictionary data comes from Open Scriptures; full attribution, retained license notices, pinned revisions, source hashes, and transformation details are in `resources/bible/strongs/` and `/licenses/strongs-sources.txt`. No local PDF was imported. See [the data notice](resources/bible/strongs/NOTICE.md).

```sh
python3 scripts/import-strongs.py --download
```

The importer requires only Python 3’s standard library, verifies pinned source checksums, validates complete verse coverage, and bundles a compressed server-side dataset. Runtime lookup requires no third-party API. If the existing KJV file changes, the concordance must be rebuilt before serving word links.

## Personal reading and study notebook

**Section headings** now appear throughout all 1,189 chapters, including KJV. Supplemental titles come from the 3,107 headings in the bundled Berean Standard Bible; existing translation headings take precedence at the same verse. These are editorial reading aids, displayed separately from the unchanged verse text. The chapter outline shows named sections with verse ranges, and passage mode follows those section boundaries while flowing mode keeps its paragraph breaks.

The Bible reader now includes the working reading and notebook features from [Scripture Scribbles](https://github.com/DaveWyborn/scripture-scribbles), adapted to this app’s React/Inertia architecture and account-free model.

- **Translations:** KJV remains the default. WEB, ASV, BSB, WEB British, BBE, LSV, YLT, and Darby are also bundled. The selector and chapter links retain the translation in the URL. Each request sends only one chapter, including original verse numbers, available headings, and footnotes. Existing Names, Topics, Cross References, and atlas citations continue to use KJV.
- **Reading settings:** verse-by-verse, flowing paragraphs, or one passage at a time; paragraph outline; superscript, margin, or hidden verse numbers; font size from 14–42px; line, letter, and word spacing; nine upstream themes plus the app theme and custom colors. Atkinson Hyperlegible and OpenDyslexic fonts are served locally. A movable reading guide offers highlight, underline ruler, and focus styles, with keyboard movement, height, color, and opacity controls.
- **Progress:** passages and chapters can be marked read or unread. Optional automatic marking records a chapter when its end becomes visible. Reading position and completed verses are stored per translation and chapter. Passage mode restores the saved section; explicit verse links take precedence. Optional continuous reading loads the next chapter across book boundaries, with an error/retry action.
- **Annotations:** select a verse number or **Annotate passage**, choose a range, add one of six highlight colors or an underline, write a note, and attach colored tags. Study, Church, Home Group, and Personal sets keep annotations separate. Full, grayscale, and hidden display modes affect presentation without deleting notes. Annotations belong to their original translation.
- **Q&A:** highlight scripture to open a compact Annotate / Strong’s / Q&A popup. Q&A opens a question composer in the right pane with the exact selected text and verse range. Save questions and add multiple answers; the Q&A tab searches questions, answers, and passages across the notebook. Question markers beside scripture reopen the saved question. Strong’s selection lookup uses tagged KJV words; other translations keep annotation and Q&A available. Questions and answers persist locally and are included in JSON backup/merge and Markdown export. Older notebooks and backups remain supported.
- **Sermons:** open **Sermon notes** beside the reader, or use **Study notes → Sermons**. Notes have a title, speaker, date, formatting toolbar, and automatic local saving. Insert a current-chapter verse range as text with a link or as a reference only. Desktop uses a split view; small screens offer Bible/Notes tabs and horizontal swipe switching. Rich text is limited to a sanitized subset; images, scripts, remote links, and arbitrary pasted HTML are not retained.
- **Study library:** `/study-notes` searches annotations and sermons, filters annotations by set or tag, resumes reading history, manages sets, and renames, merges, recolors, or removes tags. Removing a tag keeps its notes.
- **Backup:** export all local study data as JSON, or notes as Markdown for Obsidian. JSON import validates the complete file before writing and previews counts. Merging retains existing notes, deduplicates IDs, and keeps newer edits; restoring preferences is optional. This importer accepts this app’s schema-1 backups, not the upstream Supabase export format.

Personal data uses IndexedDB (`bible-study`, workspace store) in the current browser. Transactions preserve independent writes from multiple tabs; a BroadcastChannel refreshes other open tabs. Storage failures show an explicit error and do not overwrite existing data. Local editing does not depend on a remote service once the page is loaded. Initial page loads and fetching additional chapters still require this application server: this is not a service-worker/offline-download implementation. Clearing site data removes the notebook, so use the JSON backup. No accounts, Supabase credentials, or cross-device cloud synchronization have been introduced.

The integration is pinned to upstream commit `dcc4210632400615985382745130cd7b04259d6e`. Its current code provides nine themes and nine public translations; its older README lists 24 themes and three translations. Private, access-controlled translations are not imported. Source hashes, normalized output hashes, and transformation details live in `resources/bible/scribbles/source.json`. The converter retains text, numbered verses, headings, footnotes, and WEB-derived paragraph boundaries, removes source presentation markup and word alignments, and fixes the ASV metadata label. Existing KJV text and its license are unchanged.

```sh
# Rebuild from a local checkout of the pinned source repository:
node scripts/import-scripture-scribbles.mjs /path/to/scripture-scribbles
pnpm exec prettier --write shared/bible_catalog.ts
```

The upstream MIT license is retained in `resources/bible/scribbles/LICENSE` and `/licenses/scripture-scribbles.txt`. LSV retains Covenant Press attribution and its CC BY-SA 4.0 license; other imported versions retain their upstream public-domain notices. Accessible font licenses and sources are in `public/licenses/`. See `resources/bible/scribbles/NOTICE.md` for provenance.

## Topics

Open **Topics** to explore 24 Bible categories, including faith, love, prayer, and forgiveness. Search categories by topic or related words, filter passages by testament, and select any reference to see its full chapter with the passage highlighted. “Also in” links connect passages shared by multiple categories. Category, search, and testament selections are stored in the URL for sharing and browser history.

The editorial catalog in `app/data/bible_topics.ts` contains selected topical cross-references, not an exhaustive concordance. All displayed verse text comes directly from the bundled KJV. This feature needs no database or external API.

## Cross References

Open **Cross References** to look up a single verse (for example, Matthew 4:4) and follow its connections to other passages. Results include KJV previews, testament filters, 20 connections per page, chapter dialogs, and links to explore a connected verse. Query, filter, and pagination are shareable and work with browser history. Topics remains a separate library.

Both **Cross** and **Graph** support book → chapter → verse browsing. Selecting a book reveals its chapters and referenced books; selecting a chapter reveals its verses and narrows the connections. Select a referenced book to open a clickable reference preview. In Cross, hovering or focusing a referenced book also opens its preview; press Arrow Down to navigate it. Choose a reference to read its highlighted KJV verses. Previews show the source verse, paginate all connections, and split multi-chapter ranges into valid chapter links. Graph book labels expand chapters when selected; hovering graph books, chapters, or verses does not open a tooltip. Book/chapter selections survive refresh, browser history, and switching views. Preview data is fetched on demand in pages of 20 from `/cross-references/book-references`.

The tab starts with an empty search. **Recent references** lists the last 10 distinct references successfully searched or clicked, newest first. Selecting a reference again moves it to the top; chapter previews retain their verse ranges. History persists only in this browser’s `localStorage` (`bible.cross-reference-history`), never in the database. Invalid searches are not recorded.

The bundled dataset contains **344,794 connections across 29,363 source verses**, from [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases), pinned to commit `59b18c5af5845728c275d5b7178ad0d024172b1f`. Its underlying [OpenBible.info cross-reference data](https://www.openbible.info/labs/cross-references/) is attributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Connections include quotations, shared language, and thematic parallels; they are not all explicit self-quotations. The original community vote scores determine ordering, not a claim of certainty.

The **Cross** and **Graph** tabs share the selected verse. Graph draws every dataset connection using Canvas, with the 66 books along the bottom in canonical order. Select a source book to expand chapter nodes beneath the book axis, then select a chapter to expand its verse nodes on the same graph. Colored lines connect every chapter or verse to its referenced books; hover or keyboard-focus a node to highlight its lines and destination markers. The lower lines use destination-book colors and aggregate references by book, including passages that cross book boundaries. Dashed branches connect the expanded book and chapter to their next level. Empty nodes stay selectable with a dashed outline. Select a verse to inspect its linked passages and open chapter previews. Each line begins at the source verse’s position within its book and ends at the first verse of the linked passage; the passage list preserves the full target range. Books have equal width so even short books remain selectable. On small screens, the graph scrolls horizontally inside the page. Verse and book selections are shareable in the URL.

`resources/bible/cross-references.json.gz` stores a compact server-side index. The Cross tab receives only one page of passages. Graph lazily fetches all source/target verse ordinals from `/cross-references/graph-data`, compressed with gzip and cached in the browser; verse text and vote scores are not included in that graph payload. Canvas draws in cancellable batches to keep controls responsive. No database or external request is required at runtime. Multi-chapter ranges retain their full extent and offer individual chapter previews. Five source rows refer to 3 John 1:15, which is absent from this KJV versification; these are excluded and recorded with the source hash and provenance in `resources/bible/cross-references-source.json`.

Rebuild the data with `node scripts/import-cross-references.mjs`, or pass a downloaded source file as its argument. The import maps references to canonical KJV verse ordinals, preserves ranges and votes, and records rejected rows. Keep the generated data and source metadata together when updating the Bible text.

## Study atlas: dictionary, people, maps, and timelines

Open **Study atlas** to browse a curated starter catalog of **28 entries**, covering people, places, a nation, an object, a title, customs, festivals, offices, measurements, and theological terms. Search names, verified aliases, and article text; filter by entry type. Each entry has a stable identity, a distinguishing description, and selected KJV passages that open in the existing chapter preview. The two Josephs and the two Bethlehems remain separate. Abraham/Abram, Sarah/Sarai, and Jacob/Israel have cited alias links.

The reader’s **People, places & dictionary** disclosure shows reviewed content for the current chapter. Opening an entry retains the active chapter or selected verse range in `passage=`; **Return to…** restores that passage and its highlighting. The atlas can show all content or only entries, events, and journeys linked to that passage. Coverage is selected, not an exhaustive concordance.

Entity pages include **17 cited relationships**, connected family trees with readable relationship lists, and links to relevant places and events. Qualified relationships use dashed branches and an explanation: Joseph’s household relationship to Jesus is not a biological-parent claim, and Mary’s relationship to Elizabeth does not infer an exact common ancestor. Names imported from BibleAsk now open their own `/names/:id` detail pages, retaining source records and verified name meanings. Matching names are offered as search results, never automatically merged into atlas identities.

**Maps & journeys** provides an accessible latitude/longitude locator for three approximate town locations (Bethlehem in Judah, Nazareth, and Jerusalem), region groupings, event markers, and the sequence of stops in Luke 2. Every point has a modern name, coordinate source, and text alternative. Lines show narrative sequence, not reconstructed roads; no ancient or modern borders are asserted. Sinai remains explicitly disputed and unplotted. Places without reviewed coordinates remain available in the text list.

**Timeline** includes seven events in two explicitly labeled models: editorial KJV narrative order without assigned absolute dates, and selected historical dates with individual attribution. Jerusalem’s destruction shows the disputed 587/586 BCE year; Augustus’s reign provides historical context without dating Jesus’ birth. Sources are linked beside events and in the collection’s provenance details.

The versioned editorial catalog is in `app/data/study_atlas.ts`, with shared types in `shared/study_atlas.ts` and contextual lookup/validation in `app/services/study_atlas.ts`. Articles summarize cited passages; no third-party dictionary prose, map tiles, or unresolved Theographic data is imported. Geographic facts cite Getty TGN; historical references cite the Metropolitan Museum of Art, American Bible Society, and the chronology discussion linked in the catalog. This feature runs from bundled data without a database or remote API; only the existing Names source pages require PostgreSQL. Adding coverage requires stable identities, valid passage citations, source metadata, and successful catalog validation tests.

## Family tree

Open **Family tree** at `/family-tree` to explore the supplied hierarchy in separate **Fan-out tree** and **Graphical view** tabs; the latter uses a radial layout. Search names, choose any available generation depth or **All generations** (all 75 from Adam), and select an entry for its details and family links. Both views have a scrollbar-free canvas: drag to pan, scroll or pinch to zoom, Shift-scroll to pan sideways, and Fit to recover the full branch. Keyboard controls are arrow keys to pan, +/− to zoom, and 0 or Home to fit. No entry-count cap truncates the selected generations. A selected entry can become the starting point for a branch.

The page loads all **1,005 entries** from `doc:bible/family-tree.json`, including branches stored under `_children`. Entries retain separate identities based on their positions in the hierarchy, so repeated names are not merged with one another or with Study atlas identities. Relationships, descriptions, and dates are presented as supplied by this source; dates are not independently verified historical chronology.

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

## Study dashboard and local metrics

Open **Dashboard** for five views: Overview, Reading, Notebook, Activity, and Library. The dashboard uses real local data and bundled inventories; it does not generate sample history or infer that an opened chapter was read.

| Area | Measurements |
| --- | --- |
| Reading | Opened, started, completed, and remaining books/chapters; marked and remaining verses; chapter and verse percentages; Old/New Testament totals; all 66 books with filters; per-translation progress for all nine translations; recent reading positions and continue reading. |
| Notebook | Notes, highlights, underlines, annotated books/chapters/unique verses, note words and averages, sets and their usage, tags/assignments/unused tags, highlight-color distribution, answered/unanswered questions, answer coverage, answer counts and writing, sermon drafts/content/speakers/dates/words, total written words, record counts, and serialized notebook size. |
| Activity | Foreground study time, browser-wide session starts, page views, server search result views, local searches and zero-result counts, in-chapter searches, chapter visits, continuous chapters loaded, verse marks/unmarks, note/question/answer/sermon creates/edits/deletes, preference saves, reference/word lookups, passage previews, lookup failures, topic/map/timeline/graph views, family selections/branches, backup/export actions, and distinct discoveries. |
| Rhythm | 7/30/90-day and all-time filters, previous-period comparisons, daily time chart, activity ledger, active days, current/longest streaks, average active time, hourly study distribution, busiest hour, and per-tool views/time/searches. |
| Library | Actual Scripture/translation verse and word inventories, source headings/footnotes, cross-reference source verses/connections, topics and passage links, Hebrew/Greek dictionaries and verse occurrences, aligned word tagging, atlas categories/entities/aliases/citations/coordinates/relationships/events/journeys/sources, family entries/generations/relationships/leaves, and current imported names/meaning coverage. |

**Counting rules.** Current notebook totals include imported data and exclude deleted records. Overall progress deduplicates book/chapter/verse positions across translations. A chapter is complete only when every actual verse is marked in at least one translation; marks split between translations do not manufacture a completed chapter. Overall verse coverage uses KJV positions; each translation's row uses its own inventory, including omitted verse numbers. Word counts exclude markup and annotation Scripture quotes. Answered questions mean at least one saved answer, not a claim of correctness.

**New activity instrumentation.** `bible-activity` IndexedDB stores daily aggregates and distinct content identities separately from the `bible-study` notebook. Successful notebook transactions emit change counters; failed saves do not. Imports emit one merge event instead of fictitious writing activity. Serialized read-modify-write transactions preserve simultaneous tabs, and BroadcastChannel refreshes open dashboards. Invalid or inaccessible storage is surfaced without overwriting existing data. A failed activity write retains its pending events for the next retry and does not block notebook saves.

Study time counts only a visible, focused tab, sampled every 10 seconds, and stops after 60 seconds without keyboard, pointer, touch, or scroll activity. Large timer gaps are discarded; time across midnight is split into local dates. Losing focus, hiding the page, and navigation flush the current sample. An abrupt browser exit can lose the final sample. A session begins after 30 minutes without recorded activity, shared across tabs, and can span midnight. Sessions are not claims about learning or comprehension. Dashboard time is included in tool usage.

Activity starts when this feature first runs in the current browser; old reading timestamps are never treated as a historical event log. Date filters include today and apply to activity, while current saved totals and library inventory remain unfiltered. Streaks and distinct discoveries are all-time. A streak remains current when the latest active day was yesterday. Day/hour buckets use local time when captured. Travel can mix local timezones. Search result views include revisits, filters, and pagination; invalid searches and unavailable source results do not count. Local search changes count after an 800 ms pause. Search terms, note contents, and raw browsing URLs are not stored in activity.

**Exports and limitations.** CSV and JSON reports include all metric groups and book/translation/tag/set/color/tool/hour/day breakdowns, even from unopened dashboard sections, with selected and comparison period boundaries. CSV protects text cells against spreadsheet formulas. Reports are snapshots, not restorable notebook backups; Study notes → Backup still preserves the notebook. Clearing site data removes local metrics. There is no cross-device or all-user aggregation, inferred reading speed, reading-plan completion, memorization score, external-link engagement, or unimplemented-feature activity. The names database can be unavailable independently: its counts then read **Unavailable**, never zero. Bundled inventories are computed once per server process; names counts are queried on each dashboard request.

The implementation lives in `shared/dashboard.ts`, `shared/study_activity.ts`, `app/services/dashboard.ts`, and `inertia/hooks/use_activity.ts`. Add typed counters to the shared registry and emit them only after a measurable action succeeds; the detailed activity view and reports include registry counters automatically. Tests cover progress deduplication, versification gaps, empty and populated notebooks, session boundaries, calendar ranges, streaks, successful saves, multi-tab persistence, idle/blur behavior, storage failure, exports, and responsive light/dark layouts.
