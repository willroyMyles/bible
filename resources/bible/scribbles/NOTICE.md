# Scripture Scribbles integration

Source: https://github.com/DaveWyborn/scripture-scribbles
Revision: dcc4210632400615985382745130cd7b04259d6e

The application features, reader palette values, and WEB paragraph map are adapted from Scripture Scribbles. Copyright (c) 2025 Scripture Scribbles. The MIT license is reproduced in LICENSE and public/licenses/scripture-scribbles.txt.

The compressed data files contain normalized chapter text from the upstream public data directory. See source.json for SHA-256 hashes and the import transformations. Translation names are assigned from the file identity because upstream ASV metadata incorrectly identifies itself as WEB. Our pre-existing KJV dataset is retained separately without changes. Word-level Strong’s alignments are not imported or presented as verified lexical data.

WEB, ASV, BSB, WEB British, BBE, YLT, and Darby retain the upstream Public Domain notices.

Literal Standard Version (LSV): © Covenant Press, licensed under Creative Commons Attribution-ShareAlike 4.0 International: https://creativecommons.org/licenses/by-sa/4.0/. Text and attribution were supplied in upstream data/lsv-bible-enhanced.json.gz. The normalized lsv.json.gz is distributed under the same license. Conversion changes: removed USFM/HTML presentation markers and word alignments; retained numbered text, headings and footnotes; supplied WEB paragraph breaks. Source publisher: https://www.lsvbible.com/.

These files do not include any private or access-controlled translation or any upstream service configuration, account data, or credentials.

At runtime, the reader supplements missing section headings in every translation (including KJV) from the 3,107 headings in the bundled BSB data. Existing headings at the same verse take precedence; headings are attached only to verse numbers present in the selected translation. They remain editorial metadata, separate from verse text, and power the chapter outline and passage navigation.
