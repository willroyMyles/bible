# Passage analysis data

`commentary.json.gz` contains CCEL's public-domain Matthew Henry Concise
commentary, indexed as plain text by canonical book, chapter, and verse range.
Only requested overlapping notes reach the client. No runtime network source
or database is required.

See [the attribution and indexing notice](../../../public/licenses/passage-analysis.txt)
and `source.json` for provenance, coverage, and explicit indexing corrections.
Original editorial context lives in `app/data/analysis_books.ts` and
`app/data/analysis_settings.ts`. The source's missing Matthew 13:36–43 note is
handled separately and labeled editorial in `app/services/passage_analysis.ts`.

Rebuild after downloading the source XML:

```sh
python3 scripts/import-passage-analysis.py /path/to/mhcc.xml
```

The importer validates all 66 books, 1,189 chapters, and coverage of every KJV
verse except the explicitly recorded missing range. It fails on new gaps.
