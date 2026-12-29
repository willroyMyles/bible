# Bible

AdonisJS + React/Inertia application with optional user accounts. Start reading from the homepage or open Dashboard to resume a passage, plan or recent note. The sidebar groups tools under Read, Study and Explore.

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

The SQLite database stores user accounts, revocable sessions, login attempt limits, and devotional settings. Bible names use a separate PostgreSQL connection named `names`, configured with `NAMES_DB_*` variables. Docker exposes it only on `127.0.0.1:55432`; data persists in the `names-data` volume. Do not use `docker compose down -v` if you want to retain the names.

## GitHub Actions

On pushes to `main` or a manual run, **Build and start Bible** builds the app with Node.js 24 and pnpm, then unpacks it into a clean directory. It installs production dependencies, migrates temporary SQLite and PostgreSQL databases, starts the server, and checks `/version.json` and the homepage. The server stops after the checks. Successful runs keep the `bible` artifact for seven days.

GitHub Pages only serves static files. To keep the app online, extract `bible.tar.gz` on a Node.js 24 host with pnpm 11 and configure the variables in `.env.example` with `NODE_ENV=production`, a stable private `APP_KEY`, your public `APP_URL`, and PostgreSQL credentials. Persist the `tmp/` directory across releases for SQLite. Run these commands from the extracted directory.

```sh
pnpm install --prod --frozen-lockfile
mkdir -p tmp
node ace migration:run --force
node ace migration:run --connection=names --force
pnpm start
```

## Deploy to Render

For a Git-backed Node.js web service, leave **Root Directory** blank. Render checks out the source code. The GitHub Actions artifact is separate, and `build/` only exists after `pnpm build` succeeds. Set the two [deploy commands](https://render.com/docs/deploys#deploy-steps) in the service settings.

**Build Command**

```sh
pnpm install --frozen-lockfile --prod=false && pnpm build && test -f build/bin/server.js
```

**Start Command**

```sh
cd build && mkdir -p tmp && node ace migration:run --force && exec node bin/server.js
```

Use `NODE_VERSION=24` to match CI. Set `NODE_ENV=production`, `HOST=0.0.0.0`, `LOG_LEVEL=info`, `SESSION_DRIVER=cookie`, a stable private `APP_KEY` and the public HTTPS URL as `APP_URL`. Render supplies `PORT`. Check `/version.json` and the homepage after deployment.

Mount a [persistent disk](https://render.com/docs/disks#mount-path) at `/opt/render/project/src/build/tmp` to retain SQLite accounts and settings across restarts and deploys. The start command runs SQLite migrations when the disk is mounted. For Bible names, configure the PostgreSQL `NAMES_DB_*` variables from `.env.example` and add `node ace migration:run --connection=names --force &&` just before `exec node bin/server.js`.

## Build versions

The first release is `1.0.0`. Each successful `pnpm build` or `node ace build` increments the patch number once, starting with `1.0.1`. The version appears beside **Settings** in the sidebar, in the build log and in both the source and built `package.json`. Commit the updated `package.json` with the release so other checkouts continue from that version. Failed builds and `pnpm dev` leave the number unchanged.

While online, the app checks `/version.json` at launch and every five minutes while the page is visible. Moving between downloaded pages or returning to the tab within five minutes skips the extra check. A downloaded launch uses the same request to restore sign-in status in memory. Server pages also check when opened or brought back into focus. Changing chapters or filters on the same page skips the extra check.

When an update appears in the bottom right, select the checkmark to install it or the X to dismiss that version for the rest of the page session. You can select **Check for updates** on the Offline downloads page, in the sidebar or in Reading settings, even before a download finishes. The button stays visible while offline and becomes available when you reconnect. This also shows any update you dismissed. The progress bar shows the share of offline files saved. The app checks that the downloaded version matches the update before reloading the current page. If the files aren’t ready, you can keep reading and try again later.

## User accounts

Use **Sign in** at the bottom of the left sidebar (or in the home header). **Settings** stays at the bottom of the sidebar, including in its collapsed state. Library browsing remains public; `/settings/account` requires a signed-in account.

- Create an account with a name, email, and a password. Passwords are required, with no character-length limits; confirmation must match. Email matching is case-insensitive. Existing users in the SQLite users table can sign in with their existing password.
- Signup displays a recovery code once. Save it in a password manager. **Forgot password?** accepts the email, recovery code, and new password. The code is consumed atomically and all sessions are revoked. Generate a replacement in **Settings → Account & backup** after signing in. No email delivery or email verification is configured.
- **Settings → Account & backup** supports name/email changes, password changes, recovery-code replacement, individual session revocation, and signing out all other sessions. Sensitive changes require the current password. Password changes rotate the current token and revoke other sessions.
- Authentication uses random 256-bit opaque tokens, with only SHA-256 digests stored in `account_sessions`. **Tokens have no expiry timestamp and never expire automatically.** Sign-out, password reset/change, and session revocation explicitly invalidate them. Cookies are signed, HTTP-only, SameSite=Lax, and Secure in production. Browsers impose cookie retention limits: the 400-day cookie is renewed at most once every five minutes during use. Clearing cookies requires signing in again without expiring the underlying token. The ordinary two-hour Adonis session is only for CSRF and flash messages, not account authentication.
- Passwords use the existing scrypt hasher. CSRF protects mutations, and database-backed attempt limits persist across restarts. Recovery codes have 160 bits of randomness, are stored only as hashes, never expire with time, and can be used only once. A replacement invalidates the previous code.

By default this browser retains notebook content, history and activity after sign-out. **Settings → Account & backup → Shared device mode** associates the existing workspace with the signed-in account. Other accounts and signed-out visitors get separate local workspaces. An offline start uses the guest workspace until an online session can be verified. This separates views in the app. Anyone with access to browser storage can still read the data. Use separate operating-system profiles for stronger isolation. Disabling the mode makes the original workspace shared again. Use **My notes only** in global search to keep a query local.

**Notebook → Backup** supports JSON exports and manual account sync. Preview the local and account totals and combined size before selecting **Merge and sync**. The server checks the account and revision and accepts up to 8 MiB of JSON. Use a file for larger studies. Later note deletions and explicit unread actions supersede older copies. Other deleted items can reappear on merge. Removing an account copy leaves local work intact. Activity stays local. Use **Sets & tags** to combine sets at the 100-set limit. Older over-limit workspaces remain accessible and offer a raw recovery export.

Set `LIBRARY_OPERATOR_IDS` to a comma-separated list of trusted numeric user IDs to enable shared web imports. An empty value leaves command-line imports available and web imports disabled. Readers still have public access. Preview preferences are saved per browser.

Run `node ace migration:run` after updating. The account migration extends the existing users table without removing accounts or study data. Focused validation: `PORT=3341 node ace test functional browser --files=accounts --files=public_access`.

## Reading the Bible

Tap a verse number to annotate it. Hold a number or Shift-click it to begin selecting verses, then tap other numbers in the same chapter to add or remove them. You can copy, highlight, study or mark those verses read. For separated verses, **Fill range** includes the verses between them and opens the full set of passage actions. Press Escape or use the close button to cancel.

Turn on **Hebrew guide** beside the chapter heading to keep your English text and see each original word with an English meaning and transliteration below the verse. The guide uses Berean English word order, so the phrases can differ from your translation. Tap a word for its dictionary entry. Aramaic words are labeled, and the New Testament uses a **Greek guide**. The setting persists in this browser. Download the word study bundle to use the guide offline.

In **Reading settings**, turn on **Mark verses read as they pass the reading line** to record verses as their last line passes the guide. With the guide hidden, the reading line sits just below the reader toolbar. The option is off by default.

Continuous reading keeps up to six chapters on a page. When the next heading crosses the reading line, the previous chapter can be marked read even if **Mark chapters read when I reach the end** is off. **Next chapter** opens the next page from the last chapter displayed.

Automatic verse and chapter marks use your **Reading pace**. **Next chapter** opens two actions. Choose **Mark as read and next chapter** to save the whole chapter before continuing, or **Next chapter** to leave your current progress unchanged. **Next passage** completes a partially read passage in passage mode. The reader allows up to twice that speed, with at least 0.6 seconds per verse. It counts time for visible text in order and skips verses you flip past. Previously read verses count toward chapter completion. You can still use **Mark as read** at any time.

Use **Jump to passage** on Home to open a reference or range directly, or open **Bible** in the navigation to resume reading. Expand a book on the left and select a numbered chapter to load its verses on the right. Previous/next links continue across book boundaries. Chapter selections are saved in the URL, so refresh, shared links, and browser history work. Expand the books panel to reveal the active chapter. On phones the picker closes after a selection. Keyboard readers can use **Skip to Scripture** at the start of the page. Use Focus reading to hide side panels and reading controls, then press Escape or use the same button to return. Both passage searches accept ranges. Switching translations keeps the active reference and offers a KJV alternative if a verse is missing.

The complete text (66 books, 1,189 chapters, 31,102 verses) is bundled in `resources/bible/kjv.json` and copied into production builds. Normal online reading loads one chapter at a time. Reading does not require a third-party API or database. Text was imported from [Arul John's Bible KJV dataset](https://github.com/aruljohn/Bible-kjv) on November 5, 2026; its MIT license is retained in `resources/bible/LICENSE`.

On **Names**, expand a name’s references and select a verse to open its full KJV chapter in a modal. The selected verse is highlighted and scrolled into view. Close with Escape or the Close button to return to the names list, or choose **Open in Bible reader** to continue reading.

### Bookmarks, reading queue and parallel translations

In a bundled translation, use the bookmark icon in the Bible toolbar to save your position or the whole chapter. Tap an underlined verse number and choose **Add to queue** to queue that verse without saving an annotation. For a range, select text and choose **Add to queue** or **Save for later**. Name and rename bookmarks, or add passages to the **Reading queue** and move them up or down. The same lists appear in **Dashboard → Reading**. Opening a queued passage reveals a control to mark its verses read, remove it and open the next queued passage. Removing a queue entry with × leaves progress unchanged. Lists are included in study backups and manual sync. As with other notebook items, merging older copies can restore deleted entries.

Choose the two-column icon for **Parallel translation**. Verses align by number, with stacked pairs on narrow screens and a notice where one edition omits a verse. Search, study actions and progress follow the primary text. Tap the active translation on the two-column button to close split view. The comparison choice stays on this device. Offline comparison requires both translations to be downloaded.

Chapter headings and the chapter map show estimated reading times for the primary text. Change **Reading settings → Reading pace** from the default 200 words per minute. Wide readers also show time left in the current chapter when continuous reading is off.

### Coverage and chronological reading

Open **Dashboard → Reading → Bible coverage** to filter the chapter map by book, translation and completion. Each book shows completed chapters and estimated reading time for the full book. Choose a chapter to open it. The map and chronological plan use the selected translation’s verse inventory, including numbering gaps.

Open **Study Plans → Chronological Bible** or **Dashboard → Reading → Chronological Bible**. The self-paced plan counts existing verse marks and offers the first unfinished chapter. Expand any era to jump ahead. Previous and next follow the plan across books. The plan uses one chapter at a time and leaves the normal continuous reading preference intact. Close the plan banner to return to canonical order.

The order in `shared/reading_plan.ts` is an editorial arrangement of all 1,189 chapters. It groups parallel accounts and places poetry and letters near related events. Dates and the placement of some books, including Job, are uncertain. Historical context was checked against the USCCB introductions to [Amos](https://bible.usccb.org/bible/amos/0), [Zechariah](https://bible.usccb.org/bible/zechariah/0) and [1 Thessalonians](https://bible.usccb.org/bible/1thessalonians/0).

Focused tests run with `HOST=127.0.0.1 PORT=3376 node ace test unit browser --files=reading_tools`.

### English Standard Version (ESV)

For eligible noncommercial sites, review [Crossway’s API terms](https://api.esv.org/) and [register an application](https://api.esv.org/docs/). Set `ESV_API_KEY` in the server’s private `.env` and restart the server. This enables **ESV · English Standard Version (online)** in **Translation**. Keep the key out of client settings and source control.

The read-only ESV view supports passage links, book navigation and verse ranges. The server fetches a single reading on demand. Short books are divided into smaller readings to respect display limits. Scripture text stays out of the offline download, saved study data and search indexes. Do not send ESV text to AI tools. See the [ESV copyright notice](public/licenses/esv.txt).

## Home Screen installation

Serve the production build over HTTPS or localhost. When the browser offers installation, an **Install Bible?** prompt appears at the top of the page. Choose **Install** to open the browser’s confirmation dialog or **Not now** to hide the prompt for this tab session. You can still use **Install Bible** in **Offline downloads** or the install option in the browser menu if available.

On iPhone and iPad, open the site in Safari and select **Share → Add to Home Screen**. Enable **Open as Web App** if shown. Open the new icon while connected, expand the navigation menu and go to **Offline downloads**. Download from inside the app because [Safari and Home Screen apps store data separately](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/).

The installed app opens the reader at `/bible` and resumes the last passage on this device. The manifest also offers shortcuts for downloads, devotionals and study notes on supported devices. Installation alone does not download the library.

## Offline reading

1. Open **Offline downloads** from the home page, sidebar or Reading settings over HTTPS or localhost. The included KJV reader takes about 4 MB and includes search, notes, Topics, the timeline and the family tree.
2. Expand **More translations** to pick individual editions. Add any combination of **Commentary & cross-references**, **Word studies**, **Study atlas**, **Study plans** and **Names & devotionals**. The last bundle includes the dashboard, previews and an option to save full devotional articles.
3. Check the storage estimate and choose **Download selection**, or use **Download everything** for all 13 translations, study tools and full articles (about 63 MB). Keep the tab open until it says **Ready offline**. If an article transfer stops, reopen **Offline downloads** and resume. Completed batches are kept.
4. Reopen the site or a bookmarked passage in the same browser on the same device. The home URL resumes reading offline. While disconnected, a passage in an unsaved edition opens in KJV with a notice. The app reconnects automatically when the server is reachable. You can also select **Offline · Retry** to check immediately.

Once the download is ready, the reader uses saved chapters, search indexes, maps and study tools first, even when connected. Selecting an unsaved edition or tool loads it from the server. For additional content, choose **Search full library online**, **More sources & audio online** in Saved resources, or **Use online map** in the atlas.

Choose **Ready offline → Change bundles** while connected to add or remove content. Select **Update download** to apply the changes. The previous copy stays available until the replacement is ready. Removing **Names & devotionals** also removes any full articles. Notes, annotations, progress and dashboard activity stay on the device.

To add full text later, select **Download full devotionals** in the saved library. If the server library is empty, import the archive under **Settings → Devotional sources** first. After an import, choose **Update names & devotionals** to refresh the catalog and fetch missing articles if full text was previously downloaded.

Offline maps use bundled coastlines, rivers and boundaries. ESV, additional online resources, streaming media, external links, new imports, account access and sync require a connection.

Use **Remove download** while connected to free space and keep study data. Clearing site data also removes the notebook. Export a backup from **Notebook → Backup** before clearing storage. If installation fails, check the connection and available space, then use **Retry download**.

Upgrades check saved files against the new build and download only missing, changed or damaged files. For the atlas and the names and devotionals catalog, the server checks whether the saved copy is current before sending a replacement. The progress bar counts files processed, including those reused from this device.

`pnpm dev` prepares the offline files before starting Vite. `pnpm build` generates the production files. The service worker verifies public build assets and data and creates fresh offline pages without storing signed-in HTML. Updates activate after the replacement finishes. Run `pnpm exec vite build` followed by `HOST=127.0.0.1 PORT=3397 node ace test browser --files=offline,pwa,app_update` to test the current build.

## Passage analysis

Select **Analysis** beside any passage heading, open the **Analysis** study tab,
or select Scripture and choose **Analysis** from its toolbar. The pane answers
who wrote the book, who its audience was, what the passage conveys, when and
where it takes place, and why it matters in context. A passage selector and
previous/next controls follow the reader's section boundaries. Continuous
chapters use their own references; selected verse ranges can also be analyzed.

All 66 books and 1,189 chapters have bundled context and passage commentary.
Book-wide information is labeled separately from more specific narrative
settings. Uncertain authorship, dates, and locations are qualified; locations
mentioned in a passage are not automatically described as the scene of events.
Event settings are distinguished from composition dates. Scripture references,
commentary ranges, and source links remain visible.

The public-domain **Matthew Henry Concise Commentary**, digitized by CCEL,
supplies 4,051 indexed explanations and outlines. Its historical Christian
interpretation and wording are retained. Original editorial book summaries and
narrative settings supplement it. Six source range-label corrections are
documented; the source's missing Matthew 13:36–43 explanation is supplied as a
separately labeled original editorial note. See
[attribution and indexing notes](public/licenses/passage-analysis.txt).

`GET /bible/analysis?book=john&chapter=3&start=1&end=21` loads only overlapping
notes. No API key, database migration, or runtime external service is needed.
Invalid references return 404. The pane supports loading, retry, and stale-request
protection. Source data and its reproducible importer live in
`resources/bible/analysis/` and `scripts/import-passage-analysis.py`.

Focused validation: `PORT=3357 node ace test unit functional browser --files=passage_analysis`.

## Online Bible resources

In **Bible**, select **Interlinear** (the languages icon) for original-language study, or **Online resources** (the library icon) for comparison and commentary. The official [`free-use-bible-api`](https://bible.helloao.org/docs/sdks/javascript.html) JavaScript/TypeScript SDK powers three chapter-aware tools:

- **Compare translations & listen** searches the live translation catalog by language, name, or ID and compares numbered verses with the current bundled translation. It preserves headings, verse gaps, and footnotes. Chapter audio appears when provided, with a reader selector and native playback controls; it never autoplays or preloads audio.
- **Commentary** offers the API’s available commentaries, including Tyndale Open Study Notes. Chapter introductions and source/license notices are retained. Coverage differs by source, and notes may discuss a verse range; choose the whole chapter when a verse has no entry.
- **Interlinear** shows the selected translation alongside the Berean interlinear’s Hebrew, Aramaic, or Greek words, with transliteration, English glosses, grammatical parsing, and Strong’s numbers that open a word-study popup without leaving the reader. Word cards follow original-text order in a left-to-right layout; individual Hebrew and Aramaic words retain their native text direction. These glosses belong to the Berean dataset, regardless of the selected bundled translation. Choose **Interlinear verse**, use a verse’s interlinear icon while the tab is active, or select scripture and choose **Interlinear** in the selection toolbar. Verse actions also follow chapters loaded in continuous reading. The same data remains available under **Online resources → Original words**.

Choose **Resource verse** to focus on a verse or read the whole chapter. Resources follow the chapter opened in the reader; in continuous mode they refer to the chapter named at the top of the resources pane. The Free Use Bible API supplies comparison resources. Annotations, backups and reading history use the 13 bundled translations. The separate ESV reader is online only.

No API key or migration is required. The server calls the fixed `https://bible.helloao.org/` endpoint only after the panel is opened. JSON requests have an eight-second timeout, coalesce concurrent requests, and use a one-hour cache capped at 100 entries per process. Failed requests are evicted and can retry. Input validation maps the app’s 66 book IDs to USFM IDs and validates sources against the live catalog. Audio streams directly from the HTTPS URL supplied by the API when playback begins. The bundled reader remains independent of API availability.

Routes: `GET /bible/resources/catalog?kind=translation|commentary` and `GET /bible/resources/chapter?kind=translation|commentary|interlinear&source=BSB&book=john&chapter=3`. Interlinear uses `source=bsb-interlinear`. Invalid inputs return 400, unknown resources/missing chapters return 404, and upstream failures return 503 with a retry message.

Each resource displays publisher, chapter source, license links, and supplied license notices. Formatting is adapted to plain text and verse cards; no upstream HTML is executed. Individual resources retain their own licenses; the SDK’s MIT license is not a license for every hosted text. [Attribution details](public/licenses/helloao.txt).

Focused validation (fixture-based, no external API required):

```sh
PORT=3351 node ace test unit functional browser --files=bible_resources
pnpm typecheck
pnpm build
```

## Strong’s concordance

API integration: [Free Use Bible API / STEPBible lexicon integration](STRONGS_API_INTEGRATION.md) retains the [API reference](https://bible.helloao.org/docs/reference/), coverage checks, identifier mapping, and implementation details. STEPBible now enriches the concordance and word-study dialog with separate senses, glosses, parts of speech, and definitions. Its full snapshot is bundled locally; no live API call is required for dictionary search or lookup.

Open **Word Study** to search 18,085 Hebrew, Aramaic, and Greek entries by English rendering, definition, original word, transliteration, sense ID, gloss, part-of-speech code, or Strong’s number (for example, `G25` or `H7225`). The original 14,197 entries retain their definitions, derivations, available pronunciation, KJV renderings, and tagged verses. STEPBible adds 3,888 entries and separately attributed word senses. Expand a sense to read its definition; possible meanings are not automatic interpretations of the selected verse. Additional entries explicitly identify when they have no matches in our KJV tagging. Counts are distinct tagged verses, not original-word token counts. Search, entry selection, filters, and pagination are shareable in the URL.

The snapshot contains **21,232 senses** across 18,085 entries. The **Original words** interlinear popup also preserves the selected word’s Berean gloss, transliteration, and grammar alongside these dictionary senses. The offline reader decompresses the requested chapter locally and restores original word order from the saved Berean positions. Import/rebuild the lexicon with `node scripts/import-stepbible.mjs --download`; cached sources support resumable downloads and offline rebuilds. See [snapshot provenance](resources/bible/stepbible/NOTICE.md) and [STEPBible attribution](public/licenses/stepbible.txt).

In **Bible**, turn on **Word study**. The setting is saved in this browser. Try **Psalm 23:1** in BSB and select **want**. The dialog highlights the phrase and shows the Hebrew form used in this verse, its transliteration and grammar, the dictionary form, the English meaning “to lack,” and the root information recorded by Strong’s. In **John 3:16**, choose **loved** and expand the comparison with **John 3:19**. Single-entry lookups show the nearest other verse in the chapter with a verified KJV tag when available. Dictionary links and the concordance preserve the return passage and translation.

KJV and BSB support underlined phrases. If a name has an original-language link, **Word study** opens the dictionary first. Select **Explore background** for people and places. For places with a known or proposed location, choose **Show on map** in Explainer to open the 3D atlas. Linked verbs split by “not” show the whole phrase in the popup with a separate explanation of the negation. In all thirteen translations, use the languages button after a verse or select text and choose **Word study**. The dialog highlights the selection in context and lets you choose a phrase from the Berean interlinear in English order. Untranslated words retain their original spelling. KJV matches use the same Strong’s number in the same verse and may include several forms. Only aligned BSB links identify an exact Berean position.

The [local Berean snapshot](resources/bible/berean/NOTICE.md) includes 443,625 words. The reader verifies the complete ordered English word sequence before linking BSB text (30,172 matching verses). Elsewhere it offers the interlinear wording separately. Empty verses and missing tags are labeled. The app serves one verse at a time through `GET /concordance/verse?reference=John%203%3A16`. Rebuild with `node scripts/import-berean.mjs --download`.

The tagged CrossWire KJV matches our ordered verse words in 30,247 of 31,102 verses. The remaining 855 display a **Word study** action that opens explicitly labeled CrossWire source wording; no inline mapping is guessed. The existing Bible text is unchanged. Dictionary data comes from Open Scriptures; full attribution, retained license notices, pinned revisions, source hashes, and transformation details are in `resources/bible/strongs/` and `/licenses/strongs-sources.txt`. No local PDF was imported. See [the data notice](resources/bible/strongs/NOTICE.md).

```sh
python3 scripts/import-strongs.py --download
```

The importer requires only Python 3’s standard library, verifies pinned source checksums, validates complete verse coverage, and bundles a compressed server-side dataset. Runtime lookup requires no third-party API. If the existing KJV file changes, the concordance must be rebuilt before serving word links.

## Personal reading and study notebook

**Section headings** now appear throughout all 1,189 chapters, including KJV. Supplemental titles come from the 3,107 headings in the bundled Berean Standard Bible; existing translation headings take precedence at the same verse. These are editorial reading aids, displayed separately from the unchanged verse text. The chapter outline shows named sections with verse ranges, and passage mode follows those section boundaries while flowing mode keeps its paragraph breaks.

The Bible reader now includes the working reading and notebook features from [Scripture Scribbles](https://github.com/DaveWyborn/scripture-scribbles), adapted to this app’s React/Inertia architecture and browser-local notebook model.

- **Translations:** Thirteen editions are bundled: KJV (the default), WEB, ASV, BSB, WEB British, BBE, LSV, YLT, Darby, Revised Version (1885), WEB Updated, World Messianic Bible, and World Messianic Bible British. The selector and chapter links retain the translation in the URL. Online chapter requests return one chapter, including original verse numbers, available headings, and footnotes. Existing Names, Topics, Cross References, and atlas citations continue to use KJV.
- Open **Appearance** in **Settings** or **Reading settings** to choose Classic, Pappayrus, Schema, Nord, Tokyo Night, or Catppuccin. Pick **Light**, **Dark**, or **System** to follow your device. The header sun and moon switch to a fixed mode and keep your palette. Choices are saved in this browser and shared across tabs. Set **Reader theme** to **Match app** to use the palette for Scripture too.
- **Reading settings:** verse-by-verse, flowing paragraphs, or one passage at a time; paragraph outline; superscript, margin, or hidden verse numbers; font size from 14–42px; line, letter, and word spacing; nine upstream themes plus the app theme and custom colors. Atkinson Hyperlegible and OpenDyslexic fonts are served locally. A movable reading guide offers highlight, underline ruler, and focus styles, with keyboard movement, height, color, and opacity controls.
- **Reading outside the app:** choose **Log reading** on the Dashboard or in the Bible’s expanded books panel. Choose a translation on the Dashboard, or use the current bundled translation in the reader. Select individual verses, chapters, or books. **Select all** adds the remaining verses in the displayed chapter, all chapters in the displayed book, or all books in the translation, depending on the selected view. Switch views to combine selections, then choose **Mark as read**. Existing marks and your reading position are preserved. Outside reading counts toward progress without adding chapter visits.
- **Progress:** select scripture and choose **Mark as read** to record individual verses. Saving annotations or questions, inserting scripture into sermon notes, and studying verses with Threads, Word study, Explainer, Analysis, Interlinear or the map also count toward progress. Passage mode supports marking a passage unread. Optional end-of-chapter marking waits for enough reading time when the end becomes visible. Reading position and completed verses are stored per translation and chapter. In the books panel, each chapter fills from left to right as you mark verses read. An outline identifies the open chapter. Right-click a chapter number or heading to mark the entire chapter read or unread without leaving your place. Passage mode restores the saved section; explicit verse links take precedence. Optional continuous reading loads the next chapter across book boundaries, with an error/retry action.
- **Annotations:** select a verse number or **Annotate passage**, choose a range, add one of six highlight colors or an underline, write a note, and attach colored tags. Study, Church, Home Group, and Personal sets keep annotations separate. Full, grayscale, and hidden display modes affect presentation without deleting notes. Annotations belong to their original translation. The editor opens with the note field focused. Use the arrow keys to change highlight colors. **Notebook** links to annotations in the current chapter. Choose **Edit annotation** to revise a note in the library.
- **Notebook** brings notes, annotations and questions together in the study pane. Switch between **Note**, **Annotate** and **Question** to carry your text and selected passage into an empty editor. Returning to a draft keeps its own edits. Tap the verse reference or quote on a note, annotation or question to jump to that passage. Tap the note or question itself to edit it. Select scripture and choose **Ask a question** to include the exact text and verse range. The Notebook tab starts with the selected chapter. Choose **All** to search notes, questions, answers and passages across the library. Choose a highlight color when asking or reopening a question. The color marks the question in the notebook and its verses in the matching translation. Choose **None** to clear it. Tags on annotations and questions take priority over the passage highlight. Multiple tags blend into a gradient. Select a tag chip at the end of the last verse to reopen its annotation or question. Raised verse markers reopen annotations and questions. Strong’s selection lookup uses verified KJV or BSB links when available and offers the Berean phrases by verse otherwise. Questions and answers persist locally and are included in JSON backup/merge and Markdown export. Older notebooks and backups remain supported.
- **Sermons:** open **Sermon notes** beside the reader, or use **Notebook → Sermons**. Notes have a title, speaker, date, formatting toolbar, and automatic local saving. Insert a current-chapter verse range as text with a link or as a reference only. Desktop uses a split view; small screens offer Bible/Notes tabs and horizontal swipe switching. Rich text is limited to a sanitized subset; images, scripts, remote links, and arbitrary pasted HTML are not retained.
- **Links** at `/links` groups notebook items, passages, cross-references, library results and custom entries into ordered chains. Use the pencil beside the chain title to name the chain or restore its default title from the first card. The tag buttons on the chain and on each card let you choose or create tags. Search chains by title, tag, or content. Write a reflection on each card. Break a connection to start a second chain, or use **Add link → Join chain** to reconnect them. Removing a card keeps its source. JSON backups and Markdown exports include chain titles, tags, and reflections.
- **Study library:** `/study-notes` searches annotations and sermons, filters annotations by set or tag, resumes reading history, manages sets, and renames, merges, recolors, or removes tags. Removing a tag keeps its notes.
- **Backup:** export all local study data as JSON, or notes as Markdown for Obsidian. JSON import validates the complete file before writing and previews counts. Merging retains existing notes, deduplicates IDs, and keeps newer edits; restoring preferences is optional. Version 2 includes the notebook, study plan progress and 3D Atlas place notes and bookmarks. Older schema-1 notebooks still import. The JSON file limit is 20 MiB.

Personal data uses IndexedDB (`bible-study`, workspace store) in the current browser. Transactions preserve independent writes from multiple tabs; a BroadcastChannel refreshes other open tabs. Storage failures show an explicit error and do not overwrite existing data. After the [offline download](#offline-reading), reopening the app and reading additional chapters work without the server. Clearing site data removes the notebook, so use the JSON backup.

The integration is pinned to upstream commit `dcc4210632400615985382745130cd7b04259d6e`. Its current code provides nine themes and nine public translations; its older README lists 24 themes and three translations. Private, access-controlled translations are not imported. Source hashes, normalized output hashes, and transformation details live in `resources/bible/scribbles/source.json`. The converter retains text, numbered verses, headings, footnotes, and WEB-derived paragraph boundaries, removes source presentation markup and word alignments, and fixes the ASV metadata label. Existing KJV text and its license are unchanged.

```sh
# Rebuild from a local checkout of the pinned source repository:
node scripts/import-scripture-scribbles.mjs /path/to/scripture-scribbles
pnpm exec prettier --write shared/bible_catalog.ts
```

The upstream MIT license is retained in `resources/bible/scribbles/LICENSE` and `/licenses/scripture-scribbles.txt`. LSV retains Covenant Press attribution and its CC BY-SA 4.0 license; other imported versions retain their upstream public-domain notices. Accessible font licenses and sources are in `public/licenses/`. See `resources/bible/scribbles/NOTICE.md` for provenance.

Four additional public-domain English editions come from [thiagobodruk/bible](https://github.com/thiagobodruk/bible), pinned to `4c8b8a4a7bd75fee381e1b55523b152191d6a1a5`. RV, WEBU, WMB, and WMBBE have separate bundled datasets and correct source links. The importer validates source hashes, all 66 books and 1,189 chapters, and expected verse counts before writing. It restores reference numbers where upstream arrays collapsed omitted verses; it retains the WEBU/WMB Romans doxology at 14:24–26. Dashboard coverage and notebook backups include the new editions.

```sh
node scripts/import-thiagobodruk.mjs /path/to/thiagobodruk-bible
```

Verse strings are preserved exactly, including upstream inline notes and punctuation artifacts; these datasets are not proofread publisher editions. Structured footnotes and paragraph boundaries are not supplied. See `resources/bible/thiagobodruk/NOTICE.md` and `source.json` for edition notices, numbering corrections, hashes, and limitations. The upstream formatting license is retained at `/licenses/thiagobodruk-bible.txt`; its MIT license does not cover every translation in that repository. Only the four reviewed editions above are enabled.

## Topics

Open **Topics** to explore 24 Bible categories, including faith, love, prayer, and forgiveness. Search categories by topic or related words, filter passages by testament, and select any reference to see its full chapter with the passage highlighted. “Also in” links connect passages shared by multiple categories. Category, search, and testament selections are stored in the URL for sharing and browser history.

The editorial catalog in `app/data/bible_topics.ts` contains selected topical cross-references, not an exhaustive concordance. All displayed verse text comes directly from the bundled KJV. This feature needs no database or external API.

## Cross References

Open **Cross-references** to look up a single verse (for example, Matthew 4:4) and follow its connections to other passages. Results include KJV previews, testament filters, 20 connections per page, chapter dialogs, and links to explore a connected verse. Query, filter, and pagination are shareable and work with browser history. Topics remains a separate library.

Both **List** and **Graph** support book → chapter → verse browsing. Selecting a book reveals its chapters and referenced books; selecting a chapter reveals its verses and narrows the connections. Select a referenced book to open a clickable reference preview. In List, hovering or focusing a referenced book also opens its preview; press Arrow Down to navigate it. Choose a reference to read its highlighted KJV verses. Previews show the source verse, paginate all connections, and split multi-chapter ranges into valid chapter links. Graph book labels expand chapters when selected; hovering graph books, chapters, or verses does not open a tooltip. Book/chapter selections survive refresh, browser history, and switching views. Preview data is fetched on demand in pages of 20 from `/cross-references/book-references`.

The tab starts with an empty search. **Recent references** lists the last 10 distinct references successfully searched or clicked, newest first. Selecting a reference again moves it to the top; chapter previews retain their verse ranges. History persists only in this browser’s `localStorage` (`bible.cross-reference-history`), never in the database. Invalid searches are not recorded.

The bundled dataset contains **344,799 connections across 29,363 source verses**, from [trekhleb/bible-cross-references](https://github.com/trekhleb/bible-cross-references), pinned to commit `23bf0908858c949e519abe7a4ce7f4492f5fb3ba` (OpenBible snapshot 2026-09-21). Its underlying [OpenBible.info cross-reference data](https://www.openbible.info/labs/cross-references/) is attributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Connections include quotations, shared language, and thematic parallels; they are not all explicit self-quotations. The original community vote scores determine ordering, not a claim of certainty.

The **Cross** and **Graph** tabs share the selected verse. Graph draws every dataset connection using Canvas, with the 66 books along the bottom in canonical order. Select a source book to expand chapter nodes beneath the book axis, then select a chapter to expand its verse nodes on the same graph. Colored lines connect every chapter or verse to its referenced books; hover or keyboard-focus a node to highlight its lines and destination markers. The lower lines use destination-book colors and aggregate references by book, including passages that cross book boundaries. Dashed branches connect the expanded book and chapter to their next level. Empty nodes stay selectable with a dashed outline. Select a verse to inspect its linked passages and open chapter previews. Each line begins at the source verse’s position within its book and ends at the first verse of the linked passage; the passage list preserves the full target range. Books have equal width so even short books remain selectable. On small screens, the graph scrolls horizontally inside the page. Verse and book selections are shareable in the URL.

`resources/bible/cross-references.json.gz` stores a compact server-side index. The Cross tab receives only one page of passages. Graph lazily fetches all source/target verse ordinals from `/cross-references/graph-data`, compressed with gzip and cached in the browser; verse text and vote scores are not included in that graph payload. Canvas draws in cancellable batches to keep controls responsive. No database or external request is required at runtime. Multi-chapter ranges retain their full extent and offer individual chapter previews. Following the upstream normalization, five references to 3 John 1:15 map to KJV 1:14, which contains the corresponding text. These connections are retained, including their full cross-book ranges. Archive/text SHA-256 hashes, the five remaps, and provenance are recorded in `resources/bible/cross-references-source.json`.

Rebuild the data with `node scripts/import-cross-references.mjs`, or pass a downloaded source file as its argument. The import checks the pinned archive/text hashes, maps references to canonical KJV verse ordinals, preserves ranges and votes, and fails on invalid rows or unexpected counts before writing output. Downloads require `unzip`; a local extracted TSV can be passed for offline rebuilding. Keep the generated data and source metadata together when updating the Bible text.

### Threads in the Bible reader

Open **Cross-references** in the reader toolbar or study pane. The chapter diagram draws each verse’s connections to a spine of all 66 Bible books; selecting a verse highlights its threads. Verse markers in the reading text and the verse selector open that verse’s connections. Choose outgoing, incoming, or both directions, and either the default four-or-more community votes or all connections. Incoming links include every verse within a target range. Self-links appear once in Both; distinct directed links remain distinct.

Passage previews follow your translation. A labeled KJV fallback appears when the selected version omits verses. Expand **Chapter threads** to see the diagram. **Show in List** and **Show in Graph** beside the verse carries over direction and vote filters, and the return link reopens Threads. On phones, use the Threads button or study tab to open the pane, and Bible to return to reading.

`/bible/threads` returns only chapter-level book counts and 20 selected-verse previews at a time. The full graph stays on the server during ordinary online reading. The **Commentary & cross-references** bundle includes the compressed index. Loading, empty, failure/retry, and pagination states are provided. Threads is adapted to this app’s reader from the linked project’s interaction model; its MIT notice is retained at `/licenses/trekhleb-bible-cross-references.txt`. OpenBible data remains attributed under CC BY 4.0.

## 3D Bible atlas

Open **Study atlas → 3D atlas**, select **Map selected scripture** in the reader, or visit
`/atlas-3d/?ref=Luke%202%3A4-7`. The passage map frames indexed locations, links place
names in the KJV preview and restores the selected verse range and reader translation.
Expand the passage to see all verses and commentary. A reference with no indexed places
keeps a regional view. Select **Explore all places** to browse freely, then use the
Atlas menu to resume the passage. On phones, tap or drag the panel handle to resize it.

- The 3D atlas requires WebGL 2. Select a marker to see its name and passages.
  Hollow markers show proposed locations. **Map layers** adjusts terrain height,
  switches to top-down view, shows optional modern cities and boundaries, and
  compares two historical periods without moving the camera. Use **Places** to find
  locally saved places. Notes and bookmarks use local storage and are included in manual backups and optional sync.
- Use the sun or moon beside **Map layers** to switch between light and dark themes.
  The atlas shares this setting with the app. Enable **Larger map labels** in
  **Map layers** to enlarge place names. This setting is saved in your browser.
- Choose **The Land** to see low-poly groves, circling birds,
  camel caravans and a giant fish that occasionally surfaces off Joppa. These are
  illustrations. Turn off **Trees, wildlife and waves** in **Map layers** to hide
  them. The scenery stays still when your device requests reduced motion.
- **Journeys** offers 19 routes for 15 biblical figures alongside the original
  12 atlas routes, with 275 guided stops in total. Search by person or journey,
  follow a route, play it automatically, or listen to a stop using browser speech
  synthesis when available. Open `/atlas-3d/?figure=abraham` for Abraham's eight
  stops or `/atlas-3d/?figure=paul&journey=2` for Paul's third missionary journey.
  **Measure** samples terrain along straight segments. Walking hours assume 4 km/h,
  without allowing for slopes, detours, water or rest.
- Open Jerusalem and expand **Jerusalem through time** to rotate six schematic models.
  The scenes illustrate changes in the biblical narrative and historical record.
  Their architecture, placement and proportions are conjectural.
- **Study links** include original names from tagged KJV verses. Profiles only connect
  to events and people when a single nearby catalog entry matches the name.
  Coordinates and historical outlines are approximate. The 3D terrain’s optional modern lines come from
  [Natural Earth](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/).
  Rebuild them with `node scripts/import-atlas-modern.mjs`.
- Run `PORT=3379 node ace test functional browser --files=atlas_3d`. After refreshing
  the place registry, review the original journey order against `public/atlas-3d/data/stops.json`.
  Figure routes, readings and additional sites live in `public/atlas-3d/data/figure-journeys.json`.
  See [source and distribution notes](public/licenses/atlas-3d.txt) before publishing.
  Redistribution permission for the underlying Anselm adaptation remains unconfirmed.

## Study atlas: dictionary, people, maps, and timelines

In **Maps & journeys**, numbered stops match the itinerary. Use the 3D link to find more journeys. Returning from a place or passage restores the map and journey.

Open **Study atlas** to browse **4,371 entries**: the original 28 editorial entries enriched with Theographic’s 3,067 people and 1,296 places. Twenty individually reviewed source IDs connect to existing editorial pages; names alone never merge identities. Search names, aliases, groups, and source-linked Easton’s dictionary text, filter by type, and browse 40 results per page. Search and pagination retain the active KJV passage.

The reader renders linked people, places, and dictionary terms in **bold within the Scripture text**. Selecting a term opens its meaning, background, location notes, citations, and sources in the right-column **Explainer**, without leaving the passage. With word data available, Explainer also shows the Hebrew, Aramaic, or Greek dictionary form, transliteration, meaning, and matching Berean verse forms. Choose **Open word study** for definitions, grammar, and other occurrences. Without a direct word link, Explainer labels a comparison when the selected phrase matches a single Strong’s number in the Berean wording of the same verse. Otherwise you can browse the verse’s words. Aliases and qualified names match whole words; verse links distinguish shared names where possible, and ambiguous matches retain each identity. Search highlighting, Strong’s word study, and continuous chapters work alongside these links. On mobile, selection opens the study pane. Opening the full atlas entry preserves the selected verse in `passage=`, and **Return to…** restores it. Missing source tags do not establish absence from Scripture. The existing curated article, verified aliases, location qualifications, and relationship notes take precedence.

Entity pages include immediate family connections, source-supplied birth/death locations, group membership, Easton’s dictionary articles, and associated events. Imported relationships are qualified source claims: shared verse mentions are not presented as independent evidence of a specific relationship. Joseph’s household relationship to Jesus retains its non-biological qualification. Large families use the accessible relationship list instead of a crowded diagram. BibleAsk’s Names library retains its separate source identities.

**Maps & journeys** overlays [OpenBible.info Bible Geocoding Data](https://github.com/openbibleinfo/Bible-Geocoding-Data) on a pan-and-zoom OpenStreetMap basemap. The locally bundled catalog contains **1,342 biblical places**, of which **1,335** have resolved coordinates. Search biblical names and alternate spellings, filter by coordinate region or KJV passage, and select a marker or text-list item for passage previews and source evidence. The highest-scored candidate is shown by default; **Alternative locations** reveals the remaining candidates. Filled green points indicate a source score of at least 1000; hollow amber points indicate uncertainty. Scores express the source’s assessment, not independent verification. Region/river coordinates are representative points, not boundaries; unresolved places stay unplotted.

Enable **Study entry locations** to show the existing curated/Theographic markers. Selecting an event or the Luke 2 journey focuses this layer and temporarily hides OpenBible locations; clearing the selection restores the layers. Existing disputed study coordinates (including the curated Sinai entry) remain unplotted. Journey lines show narrative sequence, not reconstructed roads. Modern map labels and borders do not describe ancient geography. Map tiles require an internet connection; imported place data and the text alternative remain local.

The OpenBible import is pinned to **7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f**. Rebuild with `node scripts/import-openbible-geocoding.mjs /path/to/Bible-Geocoding-Data`. The importer verifies source files against that revision, preserves ancient IDs and alternative locations, converts longitude/latitude order, validates KJV references (including two explicit source verse remaps), and records hashes and transformations in `resources/bible/openbible-geocoding/source.json`. Data is **CC BY 4.0**, with the source license at `/licenses/openbible-geocoding.txt`. Images and polygon geometry are not imported. Leaflet is loaded only in the browser; the map shows visible OpenStreetMap attribution and only requests tiles for the viewed area.

**Timeline** retains seven editorial narrative/historical events and adds **450 Theographic events** in a separate chronology model. Theographic follows Floyd Nolen Jones, with Acts dates supplied by Todd Atwood; it is not presented as historical consensus. Astronomical year 0 becomes 1 BCE. Record-level warnings from the upstream quality ledger accompany affected events. Timelines and long passage lists reveal additional results on demand.

The importer uses `books.json`, `verses.json`, `people.json`, `places.json`, `events.json`, `easton.json`, and `peopleGroups.json` from [Theographic Bible Metadata](https://github.com/robertrouse/theographic-bible-metadata), pinned to **8100f4704f1284e179e01011f3b062f7d7ec6788**. Reproduce the bundle with:

```sh
node scripts/import-theographic.mjs /path/to/theographic-bible-metadata
```

The checkout must be at that revision, with unmodified input JSON. The importer validates IDs and KJV reference alignment, compacts contiguous verses, resolves record links, retains source warnings, and produces `resources/bible/theographic/atlas.json.gz`. The adjacent `source.json` records input/output SHA-256 hashes, record counts, the explicit identity crosswalk, and transformations. License, bibliography, chronology documentation, and the quality ledger are retained beside the bundle. The adapted Theographic catalog is **CC BY-SA 4.0**; its public license is `/licenses/theographic.txt`. Easton text is credited to M. G. Easton / CCEL; person tagging credits STEPBible TIPNR and genealogy sources; geographic data credits OpenBible.info and Theographic’s bibliography.

The editorial catalog remains in `app/data/study_atlas.ts`; the server loads the imported catalog once through `app/data/theographic_atlas.ts` and combines it in `app/services/study_atlas.ts`. Data is bundled for production by the existing `resources/bible/**` build rule. No external API, database migration, or runtime download is needed for the atlas.

## Chronological timeline

Open **Explore → Bible timeline** at `/timeline`. The same chart appears in **Family tree → Chronological timeline** and **Study atlas → Lifespans & reigns**, keeping the current family selection or study passage in place. Choose one of six overlapping eras. Scroll sideways on a trackpad, Shift-scroll, drag, or use the arrow keys to pan. Vertical scrolling moves through rows. Use + and − to zoom. The highlighted era follows the center of the visible years. The list shows the same interval. Search covers all eras. Select a bar or event to see contemporaries, preview a linked KJV passage where available, or focus on that period. A chevron marks a span that continues beyond the visible years.

The 143 entries in `shared/chronology.ts` are an editorial selection inspired by [Blue Letter Bible’s adaptation of the 1885 Parallel Bible](https://www.blueletterbible.org/study/parallel/timeline/index.cfm). The early genealogy uses the traditional 4,004 BC starting date. Later dates include estimates for reigns, prophetic activity, classical history and the early church. These dates are approximate and combine several sources. **About the dates** gives the references. The Study atlas retains its separate event models.

Three.js draws the bars with an orthographic camera. HTML buttons provide the labels, keyboard controls and a visual fallback when WebGL 2 is unavailable. The illustration is bundled at `public/timeline-valley.jpg`.

## Family tree

Open **Family tree** at `/family-tree` to explore the supplied hierarchy in separate **Fan-out tree** and **Graphical view** tabs; the latter uses a radial layout. Search names, choose any available generation depth or **All generations** (all 75 from Adam), and select an entry for its details and family links. Both views have a scrollbar-free canvas: drag to pan, scroll or pinch to zoom, Shift-scroll to pan sideways, and Fit to recover the full branch. Keyboard controls are arrow keys to pan, +/− to zoom, and 0 or Home to fit. No entry-count cap truncates the selected generations. A selected entry can become the starting point for a branch. Changing the generation depth animates the affected people and connectors unless reduced motion is enabled. The name panel includes Hebrew spellings, transliterations, suggested meanings and Strong’s numbers when the bundled lexicon has a match, including offline.

The page loads all **1,005 entries** from `doc:bible/family-tree.json`, including branches stored under `_children`. Entries retain separate identities based on their positions in the hierarchy, so repeated names are not merged with one another or with Study atlas identities. Relationships, descriptions, and dates are presented as supplied by this source; dates are not independently verified historical chronology.

## Syncing Bible names

As a library operator, open **People & Names** and choose **Sync names** to fetch the endpoint in `endpoints/name.http`. If the endpoint returns a Cloudflare challenge or another error, try syncing again later. File imports are no longer available.

The sync service accepts an array of name records, or arrays under `names`, `data`, `items`, or `results`. Each record must contain a `name` field (case insensitive); string arrays are also supported. A source ID is used for updates when present; otherwise the name is the identity. Duplicate identities and malformed records reject the entire sync. Syncing again updates records instead of duplicating them. Existing records absent from a later response are retained.

Each record is stored in PostgreSQL's `bible_names` table with an indexed name, stable source key, full JSONB source record and metadata, endpoint URL, and import timestamp. The table shows name, category, testament, description, verse count, and expandable references; gender, subtype, and aliases appear under the name. All additional source fields are retained in PostgreSQL. Search covers all source fields and shows exact names first, followed by other matches in alphabetical order, 50 per page. Searching for “Issac” brings up Isaac first and still includes Issachar.

The supplied response contains `meta: { source: "database", translation: "KJV", total: 3435 }` and 3,435 records in `names`. All records were imported. The source ID, `verseCount`, `testament`/`testaments`, `category`/`categories`, `description`, `gender`, `subtype`, `letter`, `refs`, `seoSlug`, `aliasOf`, and `indexable` fields are preserved. Syncs validate `meta.total` when present so incomplete responses cannot be mistaken for the full dataset. Sync also supports WordPress `X-WP-TotalPages` and `total_pages`/`totalPages` metadata.

## Bible name meanings

The **Hebrew name & meaning** column and name details show the pointed Hebrew spelling, transliteration, and suggested meaning in English. Follow the Strong’s number to read the full dictionary entry. Where a Greek form has a sourced Hebrew counterpart, both entries are linked. A Hebrew spelling alone does not establish the language of origin. The library shows alternatives for ambiguous names and leaves unmatched names unfilled.

The lookup uses the bundled [STEPBible lexicon](https://github.com/STEPBible/STEPBible-Data) and [Open Scriptures Strong’s dictionaries](https://github.com/openscriptures/strongs). It matches name headings and KJV renderings by category, using gender to resolve alternatives. Explicit exceptions and short glosses are in `app/services/hebrew_names.ts`. The initial Hebrew enrichment found spellings for 2,789 of 3,435 records and meanings for 2,788. Names and global search accept Hebrew with or without vowel points, transliterations with or without syllable dots, and words from the meanings.

The Meaning column uses factual etymological glosses from [Behind the Name's biblical list](https://www.behindthename.com/names/usage/biblical), reviewed on November 5, 2026. The checked-in catalog contains all 658 entries from its three pages, with linked root entries for spelling variants. It stores short meanings or explicit uncertainty notes, not the site's historical articles. Each displayed meaning links to its source entries.

```sh
node ace migration:run --connection=names
node ace names:meanings
```

The initial enrichment matched 575 of the 3,435 saved records; the remaining 2,860 have no verified personal-name match in this catalog.

The command enriches existing records. Future syncs automatically apply both catalogs. Hebrew entries are stored in `hebrew_data` and Behind the Name meanings in `meaning_data`, preserving the original BibleAsk response and import metadata. Search includes the meaning text.

Behind the Name matching ignores case and hyphens/apostrophes, but does not guess similar spellings. Known place, nation, object, and title records are excluded because a matching personal name does not establish their etymology. Unmatched records show “No Behind the Name entry.” Unknown origins remain explicitly unknown. Distinct Hebrew names sharing an English spelling show alternatives; Noah uses the record's gender when available. To update the reviewed catalog, edit `app/data/biblical_name_meanings.ts`, retaining uncertainty and source URLs, then rerun `names:meanings`.

## Devotional previews and source settings

The Devotionals page shows the last successful import. **Refresh latest 30** updates the shared library and keeps the current filters.

Open **Settings → Devotional sources** to import Impactus daily devotionals. Choose the latest 30 posts for a quick refresh, or the full archive to backfill and refresh all available posts. The same page saves the browser’s preview length (160, 240, or 360 characters), results per page (12, 24, or 48), and whether source images appear. Imports update the shared library. Display choices apply to this browser.

Open **Devotionals** to search titles, previews, author names, scripture labels/references, weekly themes, categories, and tags. Search is case/accent-insensitive and matches every whitespace-separated search term. Author, category, tag, inclusive publication date range, and newest/oldest/title sorting combine with search. Filters and pagination live in the URL. Source category and tag links narrow the results; the scripture disclosure shows source-supplied passage text. Open the original article on Impactus while connected, or choose **Read saved devotional** to read downloaded text in the app. Offline display preferences apply only to the current browser.

```sh
node ace migration:run
node ace devotionals:sync            # latest 30
node ace devotionals:sync --archive  # all pages
```

The importer uses the public WordPress posts API at `https://www.impactus.org/wp-json/wp/v2/posts`, restricted to Daily Devotional category 191. It embeds author, taxonomy, and featured-image metadata. HTML is parsed into plain text; upstream markup is never rendered. SQLite stores stable source/WordPress identities, titles, slugs, a bounded source excerpt, local publication date, UTC publication/modification timestamps, author details, source/API URLs, featured-image URL/alt text, scripture fields, theme, taxonomy IDs/names/slugs/links, import timestamp, and selected source metadata. The server does not persist or serve full article bodies. A source without an excerpt uses a bounded text excerpt from its body instead. Image files remain hosted by Impactus.

Indexed author/date fields and a normalized taxonomy join table support filtering; normalized metadata supports literal substring search. The preview query selects only display fields, keeping import metadata off browser responses. Repeat imports update the same source IDs and replace their taxonomy associations. Records missing from a later source response are retained. A complete import checks every page, required embedded metadata, source totals, and duplicate IDs before saving in one transaction. Failed fetches or malformed pages preserve existing previews and record a retryable error. A database lease prevents overlapping imports and expires after an interrupted process; network work has a four-minute overall deadline. Imports are manual; no background scheduler is installed. A full import is needed to pick up edits to older posts.

The source permits noncommercial sharing under its [permissions policy](https://www.impactus.org/permissions/). When the reader requests full devotionals, the browser retrieves the articles directly from Impactus and saves plain text in local Cache Storage. Each saved article credits Impactus and links to the original. Images and embeds stay online.

Implementation: `app/services/impactus_parser.ts`, `app/services/devotionals.ts`, `shared/devotionals.ts`, and the `devotionals`, `devotional_terms`, and `devotional_settings` SQLite tables. Focused checks:

```sh
PORT=3336 node ace test unit functional browser --files=impactus_parser --files=devotionals
```

## Verification

```sh
node ace codegen
pnpm typecheck
pnpm lint
pnpm build
PORT=3335 node ace test unit functional browser
```

The test runner creates and removes a temporary SQLite file and a unique PostgreSQL schema for each run. The configured PostgreSQL role needs permission to create schemas in the test database. Browser tests also require Playwright Chromium. The suites verify persistence, repeated saves, validation, removed endpoints, navigation, search, pagination, and small-screen layout.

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

**Exports and limitations.** CSV and JSON reports include all metric groups and book/translation/tag/set/color/tool/hour/day breakdowns, even from unopened dashboard sections, with selected and comparison period boundaries. CSV protects text cells against spreadsheet formulas. Reports are snapshots, not restorable notebook backups; Notebook → Backup still preserves the notebook. Clearing site data removes local metrics. There is no cross-device or all-user aggregation, inferred reading speed, reading-plan completion, memorization score, external-link engagement, or unimplemented-feature activity. The names database can be unavailable independently: its counts then read **Unavailable**, never zero. Bundled inventories are computed once per server process; names counts are queried on each dashboard request.

The implementation lives in `shared/dashboard.ts`, `shared/study_activity.ts`, `app/services/dashboard.ts`, and `inertia/hooks/use_activity.ts`. Add typed counters to the shared registry and emit them only after a measurable action succeeds; the detailed activity view and reports include registry counters automatically. Tests cover progress deduplication, versification gaps, empty and populated notebooks, session boundaries, calendar ranges, streaks, successful saves, multi-tab persistence, idle/blur behavior, storage failure, exports, and responsive light/dark layouts.


### Global workspace tools

The app header stays visible while scrolling. Use the master search (or Cmd/Ctrl+K) from any tab to jump to a book, chapter, verse or verse range, or search the selected bundled translation, Strong’s entries, topics, cross references, atlas entries, family members, names, imported devotional previews, and local study notes. Results are grouped by source; library tabs with their own search offer a link to all matches. Passage jumps respect the translation selected in the Bible reader. Exact phrases rank above scattered words, and exact topic names appear near the top. Choose **Show KJV matches** to see fallback results when available. Select **Cross-references** on a verse result or press Alt+Enter to explore its connections. Local notes never leave the browser during search.

The **Notebook** button opens the same searchable list of notes, questions, answers, annotations and sermons as **Notebook → All notes**. Choose **New note** to start writing. Titles, tags and colors are optional. Notes save automatically and include a link to their source. Choose **Ask a question** to start a thread from anywhere. **Answer in notebook** opens the corresponding discussion question from a study plan, including any earlier reflections. **Notebook → Backup** includes notes and questions in JSON and Markdown exports. Older backups and links still work.

Collapse the main navigation with the top-left button to give the reader and notebook more room. This preference survives reloads. On narrow screens, swipe right from the left edge to open navigation and swipe left to close it. On a phone, swipe right from the left third of the Bible text to choose a chapter. The notebook overlays the content and can be closed with its close button or Escape.

Focused validation: `PORT=3337 node ace test unit functional browser --files=global_notebook --files=global_search --files=global_workspace`.

## BibleTalk study plans

Open **Study Plan** in the main navigation to browse BibleTalk.tv's guided plans. Each plan preserves the source's series and lesson order. Start a plan, watch video or listen to audio in the app, read the lesson text, and use the discussion questions for reflection. Previous/next lesson links stay inside the application; the video player offers an embedded YouTube fallback when the direct video cannot play. Source and license links are provided separately for attribution.

**Mark lesson complete** explicitly records completion and can be undone. Cards show the total lessons and the length of the first series when the source is available. Each lesson remembers its format and reading paragraph on this browser. These display preferences are separate from backed-up progress. Plan summaries offer **Continue studying**, resuming the last unfinished lesson or the next incomplete lesson. Progress is saved under `bible-study-plans-v1` in this browser's local storage, follows the browser workspace selected by Shared device mode, and is included in JSON backups and optional manual account sync. This app does not issue BibleTalk certificates or submit source quizzes.

The server consumes `https://bibletalk.tv/plans.json`, `/plans/{slug}.json`, `/{lesson}.json`, and the lesson's `.body.html` transcript endpoint. Plan and lesson membership are checked before fetching details. Responses have a 12-second timeout, a 4 MB limit, and a bounded 15-minute in-memory cache with concurrent request deduplication. Source failures display a retry action; a transcript failure does not prevent video or audio access. Upstream text is parsed to plain text and rendered by React, never injected as HTML. Direct media URLs are restricted to HTTPS BibleTalk.tv URLs; source iframe HTML is never trusted.

The offline snapshot in `resources/bible/study-plans.json.gz` includes six plans with 781 lesson transcripts and their available discussion questions. Run `node --import=@poppinss/ts-exec scripts/import_study_plans.ts --download` to fill the resumable source cache in `tmp/bibletalk-source/`. Omit `--download` to rebuild from cached sources.

Materials are attributed to [BibleTalk.tv](https://bibletalk.tv/data-api) under its stated [CC BY-NC-SA 4.0 license](https://creativecommons.org/licenses/by-nc-sa/4.0/), with source scripture copyrights retained. No API key or migration is needed. Focused verification:

```sh
PORT=3347 node ace test unit browser --files=study_plans
```
