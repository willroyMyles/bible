# Additional Bible translations

Text source: <https://github.com/thiagobodruk/bible>, pinned at
`4c8b8a4a7bd75fee381e1b55523b152191d6a1a5`.

Bundled editions: Revised Version (1885), World English Bible Updated, World
Messianic Bible, and World Messianic Bible (British). Each contains the reader's
66 books and 1,189 chapters. Existing translations are not replaced.

The upstream MIT license covers its formatting and structure, not the Bible
translations themselves. The imported texts are public domain; their notices are:

- RV: <https://ebible.org/eng-rv/copyright.htm>
- WEB Updated: <https://ebible.org/engwebu/copyright.htm>
- WMB: <https://ebible.org/engwmb/copyright.htm>
- WMB British: <https://ebible.org/engwmbb/copyright.htm>

World English Bible and World Messianic Bible are trademarks of their respective
publishers. Verse strings are retained exactly as supplied, including upstream
inline footnote prose and punctuation artifacts. This is not a proofread publisher
edition. We do not infer footnote boundaries or silently rewrite Scripture text.

The importer maps books by stable upstream abbreviations, validates all chapters,
checks pinned source hashes, and restores reference numbers where the source
arrays collapsed omitted verses. No missing verse text is invented. The explicit
gap maps are recorded in `source.json`; numbering references are the corresponding
numbered eBible.org editions. WEBU/WMB keep their doxology at Romans 14:24–26,
with Romans 16 ending at verse 24. This is an edition difference, not missing text.

Source data does not supply structured paragraphs, headings, or footnotes. Each
chapter starts a paragraph at verse 1; the reader adds the same separate BSB
editorial section headings used by the existing editions.

`source.json` records source and output SHA-256 hashes, counts and transformations.
Reproduce from a checkout of the pinned revision:

```sh
node scripts/import-thiagobodruk.mjs /path/to/thiagobodruk-bible
```

The importer validates every input before writing output and rejects changed data
until its numbering and provenance have been reviewed. Other upstream editions
are not automatically enabled: some have restricted distribution, different
canons, or source quality/numbering issues requiring separate review.
