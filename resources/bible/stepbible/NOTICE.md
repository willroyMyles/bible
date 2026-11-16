# STEPBible lexicon snapshot

TBESH and TBESG by **STEPBible.org / Tyndale House, Cambridge**, provided through the [Free Use Bible API](https://bible.helloao.org/docs/reference/datasets/#lexicon), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source: https://github.com/STEPBible/STEPBible-Data. Attribution and transformations are retained in [the public notice](../../../public/licenses/stepbible.txt).

`source.json` records the source URL, import timestamp, upstream dataset identifier/hash, catalog and individual response hashes, output hash, counts, and license metadata. Its `output` property names the immutable compressed artifact used by the app. The server verifies the artifact checksum on startup. The artifact contains every base entry and all returned senses; the original padded IDs and extended sense IDs are preserved. Local keys remove padding to join the existing concordance.

The importer validates catalog membership, dataset consistency, entry IDs, sense IDs, languages, and field types. It writes the complete artifact before atomically replacing the manifest. Incomplete imports cannot replace the active snapshot. KJV text, tags, occurrence counts, and Open Scriptures definitions are unchanged.

```sh
# Initial download or resume a partially downloaded snapshot:
node scripts/import-stepbible.mjs --download
# Rebuild from cached source responses without network access:
node scripts/import-stepbible.mjs
```

Source responses are cached in `tmp/stepbible-source/`. To deliberately refresh to a new upstream version, archive that directory and start with an empty cache; `--download` resumes the existing snapshot rather than silently refreshing individual files. Commit the new manifest and its referenced artifact together after checking the coverage diff. The build already copies `resources/bible/**`.

The lexicon is a dictionary, not a verse-to-sense annotation corpus. Multiple senses remain possible meanings, and additional entries can have no matches in our KJV tagging. Runtime lookup and search use the bundled snapshot, with no upstream request.
