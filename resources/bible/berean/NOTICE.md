# Local word study

The Berean Standard Bible interlinear tables are public domain. This snapshot comes from
[Free Use Bible API / AO Lab](https://bible.helloao.org/api/d/bsb-interlinear/books.json),
which adapted the [Berean Bible](https://berean.bible/terms.htm) data for its API.

Run `node scripts/import-berean.mjs --download` to fill the cache in `tmp/berean-source`.
Run without the flag for an offline rebuild. The importer verifies the catalog revision,
canonical chapter and verse numbering and total counts. It orders each verse by English
position, strips zero padding from Strong’s IDs, prefers expanded grammar, and stores
each chapter as a separate gzip member. The manifest contains byte ranges, the source
revision and the output checksum. The offline reader uses `positions.json.gz` to restore
the original Hebrew and Greek word order. Empty verses, absent IDs and untranslated words are
retained. The reader only links English spans in BSB when the full word sequence agrees
with the local edition, optionally including its exact heading. Other versions keep their
own wording. A shared Strong’s ID identifies a dictionary entry, not a unique word form.
