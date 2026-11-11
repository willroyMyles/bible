# Strong’s concordance sources

Dictionary: Open Scriptures Strong’s Hebrew/Aramaic and Greek dictionaries, pinned to `0acd2f251c2d35ff8db2dece4e0593979d3ac223` at https://github.com/openscriptures/strongs. The source headers identify the JSON editions as © 2009/2010 Open Scriptures, CC-BY-SA, derived from XML. Full source headers and upstream contributor credits are retained in `LICENSE-SOURCES.txt` and `/licenses/strongs-sources.txt`. The normalized dictionary data retains the upstream CC-BY-SA notice. Fields were renamed, whitespace trimmed, and language labels derived from the Greek/Hebrew dictionary identity and explicit “(Aramaic)” derivation marker. Pronunciation is supplied only where present.

Verse tagging: CrossWire Bible Society KJV OSIS, pinned to `d490be7e34762deb2c76cb2c1306d4808e27890d` at https://gitlab.com/crosswire-bible-society/kjv. The source configuration is retained in full, including its distribution license metadata and its statement granting use of this text for any purpose. It credits Bible Foundation for OT Strong’s data and CrossWire’s KJV2003 project for NT tagging. Source access: https://wiki.crosswire.org/CrossWire_KJV.

The app’s existing Arul John KJV text and license are unchanged. The local concordance PDF is not an ingestion source. The interface presents derivation followed by definition as one entry because the upstream field split sometimes places part of the definition in the derivation field; both fields are preserved without paraphrase.

## Transformation and coverage

`scripts/import-strongs.py` parses the pinned dictionary objects as JSON without executing JavaScript. Its OSIS parser follows verse milestones, preserves word/phrase groups and multiple tags, includes tags for untranslated words, and excludes notes, titles, alternate readings and colophons. All source files are checksum-verified before import. `source.json` records source hashes, output hash, the canonical KJV hash and every unaligned verse.

The import contains 14,197 dictionary entries and all 31,102 numbered KJV verses. All tags resolve to dictionary entries. Counts are distinct tagged verses; split phrases and repeated tags in a verse do not inflate them. Zero-occurrence dictionary entries remain searchable. This is an index of the selected source’s tags, not a claim that every English token has an original-language equivalent.

Inline offsets transfer only when the source and reader verse have identical ordered lexical tokens, ignoring case, punctuation and whitespace. The displayed KJV text is never rewritten. This succeeds for 30,247 verses. The remaining 855 have no transferred offsets and expose source-wording lookup separately. Empty source word groups remain in the occurrence index even though they cannot become clickable English words. KJV offsets are never transferred to other translations.

Rebuild with Python 3 (standard library only):

```sh
python3 scripts/import-strongs.py --download
# Or from already downloaded, checksum-verified sources:
python3 scripts/import-strongs.py tmp/strongs-source
```

The bundled data is served locally; no external API is called during lookup. Initial application loads still require the app server. The runtime checks that the KJV checksum matches the concordance manifest before exposing word links.
