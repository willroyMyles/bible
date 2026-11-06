# Study Bible Feature Roadmap

Prepared November 6, 2026, based on the current README, routes, reader, and app navigation.

## Product goal

Turn the existing Bible reference app into a complete study workspace where someone can read a passage, understand its context, compare translations, investigate words and connections, and preserve what they learn.

Keep basic reading and study available without an account. Personal study should work locally; an optional account can add backup and synchronization across devices.

## Current foundation

These features already exist and should be extended rather than rebuilt:

| Area | Current capability | Main gap |
| --- | --- | --- |
| Bible reader | Complete 66-book KJV, book/chapter navigation, previous/next chapters, passage highlighting, shareable URLs | Search, reading preferences, translation comparison, personal annotations |
| Topics | 24 categories, related-word search, testament filters, passage previews | Deeper topical studies and connections to study resources |
| Cross references | Bundled connections, verse lookup, book/chapter/verse exploration, previews, graph, recent-reference history | Contextual access from the reader and explanations of connection types |
| Names | Searchable names, aliases, categories, references, source records, meanings where verified | Richer entity pages, relationships, places, and historical context |
| Appearance | Light/dark themes and responsive layouts | Reader typography controls and broader accessibility verification |
| Access and data | Public access without sign-in; bundled Scripture and cross-reference data | Personal storage, optional sync, and browser offline support |

**Important distinction:** bundled server-side data removes runtime third-party dependencies, but does not yet make the app usable offline in the browser. Highlighting a linked passage is also different from saving a personal highlight.

The checklist below describes proposed work, not shipped capabilities.

## 1. Core reading experience

- [ ] Add a reference box that accepts full names, common abbreviations, individual verses, ranges, and references spanning chapters.
- [ ] Add verse selection with actions for copy, share, bookmark, highlight, note, cross references, and word study.
- [ ] Remember the last reading position and offer “Continue reading.”
- [ ] Save reading history across the reader and reference tools, with a clear-history action.
- [ ] Offer font family, text size, line spacing, content width, and paragraph/verse display preferences.
- [ ] Support paragraph structure, poetry formatting, section headings, and footnote markers when supplied by the text edition; distinguish editorial headings from Scripture.
- [ ] Add a distraction-free reading mode and convenient keyboard navigation.
- [ ] Copy or share a passage with its reference, translation, and a stable link.
- [ ] Preserve reading position when opening and closing study resources.

**Done when:** someone can resume reading, navigate directly to a passage, adjust the text, and save or share a selected range without losing their place.

## 2. Bible search and concordance

- [ ] Search the complete Bible text by word, phrase, or reference.
- [ ] Support exact phrases, multiple terms, exclusions, and clear explanations of the active search mode.
- [ ] Filter by translation, testament, book, or book group such as the Gospels or Prophets.
- [ ] Show highlighted matches, surrounding context, result counts, and predictable pagination.
- [ ] Offer canonical ordering and relevance ordering with clearly labeled controls.
- [ ] Build a concordance view showing occurrences of an English word across books.
- [ ] Keep English word matching distinct from original-language lemma searches.
- [ ] Search topics, names, study resources, and personal notes in separate, clearly labeled result groups.
- [ ] Save searches and recent queries locally, with deletion controls.

**Done when:** someone can find a remembered phrase, narrow the results, and open the full context of any match.

## 3. Personal study library

- [ ] Save bookmarks for verses, ranges, chapters, and study resources.
- [ ] Save highlights in named colors, with optional labels such as “Promise” or “Question.”
- [ ] Write notes attached to a verse, passage, chapter, book, or standalone topic.
- [ ] Provide autosave, visible save status, recovery from failed saves, and undo for destructive actions.
- [ ] Organize notes, bookmarks, and highlights with notebooks, tags, and collections.
- [ ] Search and filter personal study material by reference, tag, date, and text.
- [ ] Support links between notes and Scripture references within note text.
- [ ] Export notes to Markdown and export/import a structured backup containing annotations, references, tags, and settings.
- [ ] Keep private notes private by default; sharing should expose only the selected content.
- [ ] Store personal data locally without an account and explain that clearing browser storage can remove it.

**Done when:** a reader can annotate a passage, return later, find the annotation, and export and restore it without losing its reference or tags.

## 4. Study notes, introductions, and commentaries

- [ ] Add book introductions covering purpose, audience, literary genre, structure, themes, historical setting, and links to related books.
- [ ] Present authorship and dating questions with attributed viewpoints and uncertainty where appropriate.
- [ ] Add book outlines that navigate directly to their passages.
- [ ] Provide passage-level study notes explaining context, cultural background, difficult expressions, and interpretive questions.
- [ ] Offer verse-by-verse and whole-passage commentary from clearly identified resources.
- [ ] Show the author, publisher/source, edition, and interpretive tradition of each resource where known.
- [ ] Allow readers to compare commentary perspectives without merging them into a single unattributed explanation.
- [ ] Add literary context, including argument structure, repeated themes, quotations, and allusions.
- [ ] Keep Scripture text, publisher footnotes, editorial study notes, and personal notes visually distinct.
- [ ] Track resource coverage so missing commentary is shown as unavailable rather than silently omitted.

**Done when:** a reader can open a passage and understand its literary and historical setting using traceable study material.

## 5. Multiple translations and comparison

- [ ] Introduce a translation catalog with language, abbreviation, edition, source, and supported usage information.
- [ ] Add additional translations after their distribution and usage permissions have been confirmed.
- [ ] Let readers choose a default translation and switch versions while retaining their passage.
- [ ] Compare two or more translations in synchronized columns on desktop and a readable stacked or tabbed layout on small screens.
- [ ] Show edition footnotes, alternate renderings, and textual notes where available.
- [ ] Handle differences in verse numbering, omitted/combined verses, and book coverage explicitly.
- [ ] Preserve annotations against their original edition and map them to other editions only when a valid mapping exists.
- [ ] Display unavailable passages clearly rather than silently substituting another translation.
- [ ] Decide and document canon scope; if supporting multiple traditions, make additional books and their ordering explicit in the edition model.

**Content dependency:** PDFs in `doc:bible/` are potential source material to evaluate, not proof of redistribution permission or ready-to-use structured Bible data. Each edition needs an ingestion, permission, and text-quality review before publication.

## 6. Original-language study

- [ ] Provide Hebrew, Aramaic, and Greek text for supported editions.
- [ ] Link translated words to original-language words where a verified alignment dataset exists.
- [ ] Offer interlinear and reverse-interlinear views with readable mobile layouts.
- [ ] Show lemma, transliteration, pronunciation aids, lexical entries, and identifiers such as Strong’s numbers where available.
- [ ] Explain morphology in plain language alongside grammatical labels.
- [ ] Search occurrences of a lemma and distinguish inflected forms, related roots, and English translations.
- [ ] Link lexical senses to passage context; avoid presenting every dictionary meaning as applicable to every occurrence.
- [ ] Provide edition-specific textual variant notes with source attribution and explanations of their significance.
- [ ] Support right-to-left text, diacritics, and appropriate fonts.

**Dependency:** original-language texts, lexicons, morphology, and word alignments are separate datasets. Do not infer reliable alignments from English text alone.

## 7. Cross references and topical study

- [ ] Open existing cross references directly from a selected verse in the reader.
- [ ] Add curated connection labels such as quotation, parallel account, shared theme, or related wording when editorially supported.
- [ ] Preserve dataset provenance and distinguish community ranking from editorial assessment.
- [ ] Build a Gospel harmony and parallel-passage view that preserves each account’s wording and context.
- [ ] Expand topics into study pages with an introduction, passage groups, related topics, and attributed resources.
- [ ] Let readers assemble their own topical passage collections.
- [ ] Support guided studies with observation, interpretation, and application prompts plus space for responses.
- [ ] Connect the graph to relevant people, places, topics, and notes without making the graph the only way to access information.

## 8. Bible dictionary, people, places, maps, and timelines

- [ ] Extend the names library into entity pages for people, places, nations, objects, and titles.
- [ ] Distinguish different people or places with the same name and connect verified aliases.
- [ ] Add dictionary articles for customs, festivals, offices, measurements, objects, and theological terms.
- [ ] Link people to family relationships, major events, passages, and relevant places.
- [ ] Add family trees with passage citations and clear handling of uncertain relationships.
- [ ] Add maps for places, regions, journeys, and major events, with accessible text alternatives.
- [ ] Label disputed or approximate locations and distinguish ancient sites from modern place names.
- [ ] Add timelines linking biblical events, rulers, and historical context to passages.
- [ ] Attribute chronology models and show approximate or disputed dates explicitly.
- [ ] Connect dictionary, map, and timeline entries back to the active passage.

## 9. Reading plans, audio, and memorization

- [ ] Offer whole-Bible, book-focused, topical, and chronological reading plans, with the chronology source identified.
- [ ] Track progress, allow pause/resume, and help readers reschedule missed readings without losing progress.
- [ ] Provide optional reminders with user-controlled timing and frequency.
- [ ] Add audio Scripture where supported, with playback speed, sleep timer, chapter navigation, and resume position.
- [ ] Synchronize audio to verses only when timing data is available; otherwise label chapter-level playback honestly.
- [ ] Support audio downloads where allowed and expose their storage usage.
- [ ] Create verse memorization collections with hide/reveal, fill-in-the-blank practice, and spaced review.
- [ ] Keep reading-plan and memorization progress available locally without sign-in.

## 10. A connected study workspace

- [ ] Provide a passage-centered workspace with reader, study resources, and personal notes.
- [ ] Allow resizable desktop panels and focused mobile sheets or tabs.
- [ ] Let readers pin a commentary, translation, or note while navigating Scripture.
- [ ] Offer linked scrolling and an explicit way to unlink panels for independent study.
- [ ] Save named workspaces such as “Romans study” or “Sunday lesson.”
- [ ] Turn the dashboard into a useful starting point with continue reading, recent notes, active plans, and saved studies.
- [ ] Create printable or exportable study sheets containing selected passages, notes, questions, and source citations within resource permissions.
- [ ] Preserve workspace navigation in shareable URLs where appropriate, excluding private note content.

## 11. Offline access, backup, and optional sync

- [ ] Make the web app installable and provide an offline-ready app shell.
- [ ] Let readers download supported translations and study resources explicitly.
- [ ] Show download progress, sizes, versions, update availability, and removal controls.
- [ ] Make downloaded text, supported search, and local annotations work without a connection.
- [ ] Clearly distinguish downloaded resources from resources requiring a connection.
- [ ] Add optional accounts for cross-device synchronization and recoverable backups.
- [ ] Merge existing local study data into an account without silently overwriting it.
- [ ] Queue offline edits and resolve concurrent changes without silently discarding notes.
- [ ] Provide sync status, retry controls, data export, and account/data deletion.
- [ ] Test storage limits, interrupted downloads, expired sessions, and reconnect behavior.

## 12. Accessibility, quality, and content operations

- [ ] Verify keyboard access, focus behavior, screen-reader labels, contrast, zoom, and reduced-motion behavior across complete study flows.
- [ ] Provide list/table alternatives to maps, family trees, and the cross-reference graph.
- [ ] Make highlighting understandable without color alone and support large text without clipping controls.
- [ ] Keep passage loading and search responsive; load large resources only when needed.
- [ ] Provide useful empty, loading, error, retry, and unavailable-content states.
- [ ] Maintain a resource catalog with source, attribution, version, permissions, coverage, and import history.
- [ ] Validate imported book/chapter/verse structure, Unicode text, reference ranges, and edition-specific numbering.
- [ ] Add a review process for study content, correction reports, source updates, and rollback of faulty imports.
- [ ] Restrict administrative imports and content changes to authorized operators while keeping public reading open.
- [ ] Protect personal notes, sanitize imported/rendered content, and verify private-data access boundaries.
- [ ] Back up hosted data and verify restoration, not just backup creation.
- [ ] Test reference parsing, translation mappings, annotation persistence, search, offline recovery, and critical reading flows.

## Suggested delivery order

| Phase | Focus | Exit criteria |
| --- | --- | --- |
| 1 — Everyday reading and study | Full-text search, direct reference navigation, reader preferences, verse actions, bookmarks, highlights, local notes, export | A reader can find, read, annotate, revisit, and back up a passage without an account |
| 2 — Study Bible core | Book introductions, passage notes, commentary, reader-linked cross references, initial additional translation and comparison | A reader can study a passage in context, compare wording, and identify the source of every explanation |
| 3 — Connected research | Original languages, dictionary/entity pages, maps, timelines, Gospel parallels, saved workspaces | A reader can investigate a word, person, place, or parallel passage without losing the original study context |
| 4 — Daily use across devices | Downloadable resources, offline search and notes, optional sync, reading plans, audio, memorization | Core study works offline and personal work survives reconnecting, device changes, and backup restoration |

Accessibility, content provenance, reference modeling, and data protection apply from phase 1. Establish translation-aware references before saving annotations, and choose local storage that can support later offline use and synchronization. Resource acquisition can proceed alongside implementation.

## Foundation decisions before implementation

1. **Audience and editorial scope:** identify the primary reader, supported languages and traditions, canon scope, and how differing interpretations will be represented.
2. **Reference model:** use stable book identifiers and explicit edition/versification metadata, including ranges that cross chapters or books. Do not extend KJV-only verse ordinals into a universal identifier without mappings.
3. **Content pipeline:** separate Scripture editions, commentary, lexicons, alignments, and geographic data; track permission and provenance for each resource.
4. **Personal data model:** define notes, highlights, bookmarks, collections, revision history, and portable exports before adding accounts.
5. **Search architecture:** plan separate indexes for Scripture and resources, with private notes isolated from public content and a path to offline search.
6. **Delivery scope:** evolve the current AdonisJS + React/Inertia web app first; evaluate native apps later if device capabilities justify them.

## Optional extensions after the core is complete

- Shared study groups, collaborative lesson collections, invitations, and moderation controls.
- Teaching and sermon preparation with outlines, citations, and presentation exports.
- Custom resource imports with supported formats, validation, and clear local/private versus published scope.
- An optional AI study assistant that cites retrieved resources, links quotations to Scripture, distinguishes interpretation from text, and acknowledges missing evidence. Private notes should only be included with explicit user choice.

These extensions are not required to deliver a complete personal study Bible. The essential experience is reliable Scripture reading, contextual study resources, search, personal annotations, translation comparison, and durable access to the reader’s work.

## Repository review and recommended adoption

Reviewed November 6, 2026. These recommendations compare the five requested repositories with the current application code. Upstream capabilities below were checked against repository documentation and published API schemas; they are not imported or implemented features. This was a documentation and integration review, not a production availability or full-dataset quality audit. Upstream branches and hosted catalogs can change: pin a revision or downloaded artifact hash before implementation.

**Recommended direction:** retain the bundled KJV and existing cross-reference pipeline; use HelloAO for an initial BSB translation and commentary pilot; evaluate Theographic for entity enrichment after resolving its source permissions. Use scrollmapper for reproducible data updates and selected additional editions. Keep thiagobodruk as an alternate text source and ABibliaDigital as API design inspiration.

### Fit with the application today

| Existing implementation | Consequence for adoption |
| --- | --- |
| `app/services/bible_reader.ts` reads one bundled `kjv.json`; chapters contain plain verse strings, and references resolve against that edition | Add a translation-aware adapter before importing another edition. Preserve explicit verse numbers and structured content instead of assuming every verse is its array index plus one. |
| `inertia/pages/bible.tsx` hardcodes KJV and 66 books | Derive edition labels, book lists, and navigation from the selected translation catalog. Keep existing links defaulting to KJV. |
| `app/services/bible_cross_references.ts` and `scripts/import-cross-references.mjs` use KJV verse ordinals | Keep that index edition-specific. Map references explicitly before displaying its results against another translation. |
| `app/services/bible_names.ts` saves BibleAsk source records and separate verified meanings in PostgreSQL | Add source-qualified entities and reviewed links to existing names. Do not replace BibleAsk IDs, raw records, or etymologies with a second provider's values. |
| `app/services/bible_references.ts` searches the editorial topic catalog | Full-text Scripture search is still new work; none of these imports automatically supplies the app's search experience. |

### Adoption matrix

| Repository | Best contribution | Decision and roadmap fit |
| --- | --- | --- |
| [HelloAOLab/bible-api](https://github.com/HelloAOLab/bible-api) | Translation delivery, structured chapters, commentary, optional audio and study datasets | **First new provider.** Pilot BSB alongside KJV and one commentary; supports sections 4–5, then 6 and 9 where coverage exists. |
| [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases) | Downloadable editions and the cross-reference source we already use | **Continue and extend selectively.** Improve reader access to existing references now; evaluate individual translation exports later. Supports sections 5, 7, and 12. |
| [robertrouse/theographic-bible-metadata](https://github.com/robertrouse/theographic-bible-metadata) | People, relationships, places, events, dictionary links, and passage associations | **High-value conditional pilot.** Start with people/place pages and passage context; defer maps and chronology until data and rights checks pass. Supports sections 4 and 8. |
| [thiagobodruk/bible](https://github.com/thiagobodruk/bible) | Simple multilingual JSON/XML text and book-name catalogs | **Alternate source.** Use only for a specifically needed, cleared edition that the primary provider does not adequately serve. Supports section 5. |
| [omarciovsena/abibliadigital](https://github.com/omarciovsena/abibliadigital) | Examples of book, chapter, verse, version, search, and random-verse APIs | **Borrow design ideas; defer service integration.** Build search over our own text and retain account-free reading. Supports sections 2 and 9. |

### 1. HelloAO: translations and contextual study

The project documents keyless access, bulk downloads, and MIT-licensed API code; its README identifies BSB and Majority Bible text as public-domain dedications. This makes BSB a promising first comparison edition, subject to recording the exact edition's license metadata. Do not treat general API marketing as permission for every supplementary resource. [Repository and licensing](https://github.com/HelloAOLab/bible-api#license).

Its standard chapter schema includes numbered verses, headings, poetry formatting, footnotes, and optional word annotations, audio links, and timing links. These are edition/chapter-dependent capabilities. [Chapter schema](https://bible.helloao.org/docs/reference/translations/standard.html).

Recommended implementation:

- Add a server-side import adapter and a small resource catalog. Fetch approved resources during an import/update operation and serve validated local artifacts through AdonisJS.
- Pilot KJV/BSB comparison with Genesis 1, Psalm 23, and John 1, then validate the complete edition before enabling whole-Bible navigation. Include an omitted or differently numbered verse case in the mapping review.
- Preserve headings, poetry, and footnotes in a structured chapter model, with a plain-text projection for search and copy. Keep publisher notes distinct from Scripture and personal notes.
- Select one resource from `/api/available_commentaries.json` after checking coverage, authorship, and permissions. Add a passage study panel using `/api/c/{commentary}/{book}/{chapter}.json`; show unavailable coverage explicitly. [Commentary API](https://bible.helloao.org/docs/reference/commentaries/).
- Later, enable audio or word study only where the imported manifest advertises the required files. Word offsets must remain tied to their original content items; flattening or editing the text can invalidate them.

HelloAO also documents a Theographic dataset and other study datasets. Choose either its normalized Theographic representation or a direct repository import for a given release; avoid ingesting both as independent evidence. Compare field coverage and identifiers before choosing. Its transport does not replace the original dataset's provenance or permissions. [Dataset API](https://bible.helloao.org/docs/reference/datasets/).

**Acceptance:** existing KJV URLs still work; comparison handles missing verses without substitution; footnotes remain linked correctly; a third-party outage does not interrupt already imported reading or commentary. Browser offline access remains separate section 11 work.

### 2. Scrollmapper: build on the integration already shipped

The application already bundles **344,794 connections across 29,363 source verses**, pinned to `59b18c5af5845728c275d5b7178ad0d024172b1f`. The hash, OpenBible provenance, license link, and five rejected rows are recorded in [`resources/bible/cross-references-source.json`](resources/bible/cross-references-source.json). This is not a new acquisition requirement.

The repository provides multiple export formats and warns that its newer database schema differs from the legacy 2024 branch. Its current schema separates edition-specific books and verses and includes translation license metadata. [Repository](https://github.com/scrollmapper/bible_databases), [SQL schema](https://github.com/scrollmapper/bible_databases/blob/master/docs/3_sql.md).

Recommended implementation:

- Deliver the reader's “Cross references” verse action first, reusing the current service and preview components.
- Extend the existing importer pattern to produce a reviewable update report: added/removed connections, changed vote scores, unresolved references, source checksum, and import version. Retain the previous artifact for rollback.
- Evaluate JSON or SQLite exports for individual additional translations, using our own normalized model rather than adopting the upstream database wholesale.
- Inspect actual source/export fields before promising Strong's numbers or morphology. A translation's descriptive title is not proof that a chosen export preserves word-level markup or alignment.

**Acceptance:** unchanged source input produces the same logical index; full target ranges and vote ordering survive updates; every rejected reference is reported; the existing KJV graph remains correct. Preserve the underlying OpenBible attribution separately from the repository's MIT license.

### 3. Theographic: enrich Names with relationships and context

The repository publishes linked JSON/CSV tables, geographic exports, and graph tooling for people, places, events, groups, and dictionary material. Its JSON documentation describes record IDs and linked fields; these can be imported into our existing PostgreSQL setup without introducing Neo4j. [Overview](https://github.com/robertrouse/theographic-bible-metadata), [field documentation](https://github.com/robertrouse/theographic-bible-metadata/blob/master/docs/json-fields-documentation.md).

**Permission issue to resolve before public distribution:** the repository declares CC BY-SA 4.0 and asks users to credit underlying sources. Its bibliography lists a TIPNR source as CC BY-NC. That is a concrete provenance question, not proof that every field is cleared for every use. Verify the exact upstream version and permissions for each selected subset; omit unresolved material. Preserve attribution and applicable ShareAlike terms for distributed adaptations. [Source bibliography](https://github.com/robertrouse/theographic-bible-metadata/blob/master/docs/data-source-bibliography.md), [CC BY-SA terms](https://creativecommons.org/licenses/by-sa/4.0/).

Recommended implementation after that review:

- Start with a small reviewed set of people and places appearing in a chosen chapter. Show “People and places in this passage,” linked entity pages, and source-backed relationship lists before building a graph.
- Store entities, entity-to-passage links, relationships, and source metadata separately. Namespace external IDs by provider and maintain a reviewed mapping to BibleAsk names.
- Use names and aliases only to suggest matches. Require entity type and passage/context evidence to distinguish people sharing the same name. Leave uncertain matches unresolved.
- Retain relationship provenance and uncertainty. Do not turn dictionary descriptions into verified name meanings.
- Add maps only for records with validated coordinates and location confidence. The documented chronology follows a named interpretive model; present it as that model, not an undisputed historical timeline. [Chronology context](https://github.com/robertrouse/theographic-bible-metadata#whats-inside).

**Acceptance:** same-name people remain distinct; every displayed relationship leads to its source and any supplied passage evidence; unmatched names remain usable; imported links resolve; uncertain places/dates are labeled.

### 4. Thiagobodruk: a selective multilingual fallback

The documented JSON shape (`abbrev`, localized `name`, nested `chapters` arrays) is close to our current plain-text representation. The catalog also records incomplete editions and numbering differences, and the README warns about possible encoding/syntax issues. It declares MIT while acknowledging translation owners' rights. [Formats, coverage, and licensing](https://github.com/thiagobodruk/bible#how-the-files-are-structured).

Use a pinned edition only when it meets a defined language need and its source permissions are established. Map `abbrev` to our canonical book IDs explicitly; do not join on localized names or assume matching array positions establish cross-edition alignment. Validate Unicode, book coverage, chapter counts, and verse numbering. Reject or flag gaps rather than filling them with another edition's text.

**Decision:** do not import the entire catalog or replace the existing KJV merely for consistency. Its simple format is useful for text ingestion but does not by itself deliver structured footnotes, commentary, morphology, or verified word alignment.

### 5. ABibliaDigital: useful API examples, limited immediate benefit

The project uses Node/Express, MongoDB, and Redis and credits thiagobodruk for text sources. Its documentation covers version discovery, chapter/verse lookup, word search, and random verses; it states an unauthenticated limit of 20 requests per hour and token-based access. These are documented service terms, not availability guarantees. The repository code is BSD-2-Clause. [Repository](https://github.com/omarciovsena/abibliadigital), [API documentation](https://github.com/omarciovsena/abibliadigital/blob/master/DOCUMENTATION.md).

Borrow its endpoint concepts for an AdonisJS search service, with bounded queries, book/edition filters, result context, and pagination. Build an index over our approved local text; PostgreSQL is already available, so benchmark that before adding a separate search service. A daily passage should use a curated selection and date-based persistence rather than change randomly on every refresh.

**Decision:** do not add a second application stack or require readers to create provider accounts. A future Portuguese-focused use case could justify a server-side adapter, but would still need translation permission checks, caching, timeout/rate-limit handling, and coverage validation. Do not treat this API and thiagobodruk as independent corroborating text sources.

### Shared import contract

These are proposed application design choices, not upstream guarantees:

1. **Resource manifest:** record provider, original source, resource kind, edition/language, canon and versification, coverage, license and attribution, source revision or artifact checksum, import time, and adapter version. Track text, commentary, audio, lexicon, and entity permissions separately.
2. **Reference identity:** use edition + stable book ID + explicit chapter/verse labels and range endpoints. Keep provider abbreviations in adapter maps. Retain KJV ordinals only inside the existing KJV index; never use them as universal IDs.
3. **Validated imports:** download to staging, check structure and permissions, sanitize rendered content, report duplicates/missing links/unmapped references, compare counts and samples, then publish an immutable artifact with rollback. No mutable upstream URLs in the reading path.
4. **Independent enrichment:** keep raw imported records and resource-specific fields separate from BibleAsk records, verified meanings, editorial topics, and personal annotations. Preserve original-source provenance through any mirror.
5. **Measured delivery:** load one chapter or requested study resource at a time. Budget artifact size, indexing cost, and response latency before broad catalog imports. A server-local dataset is not a browser offline download.

### Recommended implementation queue

Effort is relative to the current app: small = reuse an existing feature; medium = one new data/UI capability; large = several coupled data and interface changes. These are scope estimates, not delivery dates.

| Priority | Deliverable | Source | Effort | Completion evidence |
| --- | --- | --- | --- | --- |
| P0 | Reader verse action for existing cross references | Existing scrollmapper import | Small | Open references from a verse and return without losing reading position |
| P0 | Edition-aware resource manifest and reference model | Application foundation | Medium | KJV links remain compatible; explicit numbering and unavailable-reference cases pass |
| P1 | KJV full-text search | Existing approved KJV; API design informed by ABibliaDigital | Medium | Phrase search, filters, pagination, and chapter navigation work over the complete text |
| P1 | BSB import and KJV/BSB comparison | HelloAO | Large | Verified coverage, attribution, structured rendering, and differing-verse handling |
| P1 | One commentary in the passage study panel | HelloAO | Medium | Author/source visible; known coverage and missing-resource states verified |
| P2 | Reviewed people/place enrichment pilot | Theographic directly or through HelloAO | Large | Subset permissions resolved; identities and passage links validated; no duplicate providers |
| P2 | Repeatable cross-reference updates | Scrollmapper | Medium | Deterministic logical output, change report, rejection report, and rollback |
| P3 | Selected additional languages, maps, chronology, audio, original-language tools | Approved subsets from the relevant providers | Large | Each capability has its own coverage, provenance, and behavior checks |

The first milestone should pair reader-linked cross references with local Scripture search. The first external-content milestone should be one additional translation and one commentary. Entity enrichment follows once its permissions and identity mappings are resolved. None of these repositories removes the need to implement annotations, reader preferences, accessibility, browser offline support, or backup from the earlier roadmap.
