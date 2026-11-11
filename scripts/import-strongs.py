"""Build the concordance from pinned upstream sources using only Python's stdlib.

python3 scripts/import-strongs.py [source-directory] [--download]
No source JavaScript is executed. Existing KJV text is never modified.
"""
import collections
import gzip
import hashlib
import json
from pathlib import Path
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(next((a for a in sys.argv[1:] if not a.startswith('--')), ROOT / 'tmp/strongs-source'))
DICT_REV = '0acd2f251c2d35ff8db2dece4e0593979d3ac223'
KJV_REV = 'd490be7e34762deb2c76cb2c1306d4808e27890d'
URLS = {
    'greek.js': f'https://raw.githubusercontent.com/openscriptures/strongs/{DICT_REV}/greek/strongs-greek-dictionary.js',
    'hebrew.js': f'https://raw.githubusercontent.com/openscriptures/strongs/{DICT_REV}/hebrew/strongs-hebrew-dictionary.js',
    'kjv.xml': f'https://gitlab.com/crosswire-bible-society/kjv/-/raw/{KJV_REV}/kjv.osis.xml',
    'kjv.conf': f'https://gitlab.com/crosswire-bible-society/kjv/-/raw/{KJV_REV}/kjv.conf',
}
HASHES = {
    'greek.js': '7624ee738ae47e80f1a352223e28a26d011c9cd4898822cee52f47a010c04efd',
    'hebrew.js': '5ce6aeed551c709f49bcfa341cadf2f34bc7599b85d9de9e6ac2ecbf60fc3739',
    'kjv.xml': '4bcbfe45722fca396adbeac9c81025bbb173cb1e30296da90864f0400cb0e3f5',
    'kjv.conf': 'd9a0d1a471f0f121fa7e31e40349cbf69823e3daeeb8cafd0c1cac65c4e4fa00',
}
SOURCE.mkdir(parents=True, exist_ok=True)
if '--download' in sys.argv:
    for name, url in URLS.items():
        (SOURCE / name).write_bytes(urllib.request.urlopen(url, timeout=120).read())
for name, expected in HASHES.items():
    if hashlib.sha256((SOURCE / name).read_bytes()).hexdigest() != expected:
        raise ValueError(f'{name}: checksum differs from pinned source; refusing import')

entries = {}
licenses = []
for name in ['hebrew.js', 'greek.js']:
    raw = (SOURCE / name).read_text()
    licenses.append(raw[:raw.index('var strongs')].strip())
    data = json.loads(raw[raw.index('{'):raw.rindex('}') + 1])
    for key, item in data.items():
        assert re.fullmatch(r'[HG][1-9]\d*', key)
        entries[key] = {
            'id': key, 'lemma': item.get('lemma', ''),
            'language': 'Greek' if key[0] == 'G' else ('Aramaic' if '(Aramaic)' in item.get('derivation', '') else 'Hebrew'),
            'transliteration': item.get('translit', item.get('xlit', '')),
            'pronunciation': item.get('pron', ''),
            'definition': item.get('strongs_def', '').strip(),
            'derivation': item.get('derivation', ''),
            'renderings': item.get('kjv_def', ''),
        }

books = json.loads((ROOT / 'resources/bible/kjv.json').read_text())
osis = 'Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev'.split()
assert len(osis) == len(books) == 66
canonical = {}
references = {}
for code, book in zip(osis, books):
    for c, chapter in enumerate(book['chapters'], 1):
        for v, text in enumerate(chapter, 1):
            ref = f'{code}.{c}.{v}'
            canonical[ref] = text
            references[ref] = f'{book["id"]}:{c}:{v}'

# OSIS uses start/end milestones, which can cross container boundaries.
verses = {}
current = None
parts = []
groups = []
missing = collections.Counter()
def tag(element):
    return element.tag.split('}')[-1]

def walk(element, inherited=None):
    global current, parts, groups
    kind = tag(element)
    if kind in ('note', 'title', 'header', 'rdg') or element.get('type') == 'colophon':
        return
    if kind == 'verse':
        if element.get('sID'):
            assert current is None
            current = element.get('sID')
            parts, groups = [], []
        elif element.get('eID'):
            assert current == element.get('eID') and current not in verses
            verses[current] = (''.join(parts), groups)
            current = None
        return
    active = inherited
    if kind == 'w' and current:
        ids = list(dict.fromkeys(f'{p}{int(n)}' for p, n in re.findall(r'strong:([HG])(\d+)', element.get('lemma', ''))))
        for key in ids:
            if key not in entries:
                missing[key] += 1
        # Preserve even untranslated tags in the verse occurrence index.
        active = {'text': '', 'ids': ids, 'offset': sum(map(len, parts))}
        groups.append(active)
    def append(text):
        if current and text:
            parts.append(text)
            if active is not None:
                active['text'] += text
    append(element.text)
    for child in element:
        walk(child, active)
        append(child.tail)

walk(ET.parse(SOURCE / 'kjv.xml').getroot())
assert set(verses) == set(canonical), 'Source verse coverage differs from canonical KJV'
word_re = re.compile(r'\w+(?:[\x27’]\w+)*', re.UNICODE)
output = {}
unaligned = []
for ref, (source_text, words) in verses.items():
    text = canonical[ref]
    source_words = list(word_re.finditer(source_text))
    target_words = list(word_re.finditer(text))
    # Only transfer tags when the entire verse has the same ordered words.
    # Case, punctuation and whitespace may differ; spelling may not.
    normalize = lambda m: m.group().lower().replace('’', "'")
    aligned = list(map(normalize, source_words)) == list(map(normalize, target_words))
    spans = []
    for word in words:
        start, end = word['offset'], word['offset'] + len(word['text'])
        if aligned and word['ids']:
            positions = [i for i, token in enumerate(source_words) if token.start() >= start and token.end() <= end]
            if positions:
                spans.append({'start': target_words[positions[0]].start(), 'end': target_words[positions[-1]].end(), 'ids': word['ids']})
        del word['offset']
        word['text'] = word['text'].strip()
    if not aligned:
        unaligned.append(references[ref])
    assert all(a['end'] <= b['start'] for a, b in zip(spans, spans[1:])), f'Overlapping tags: {ref}'
    output[references[ref]] = {'words': words, 'spans': spans if aligned else None, 'sourceText': ' '.join(source_text.split())}

target = ROOT / 'resources/bible/strongs'
target.mkdir(parents=True, exist_ok=True)
payload = json.dumps({'entries': entries, 'verses': output}, ensure_ascii=False, separators=(',', ':')).encode()
(target / 'concordance.json.gz').write_bytes(gzip.compress(payload, mtime=0))
manifest = {
    'schema': 1, 'dictionaryRevision': DICT_REV, 'kjvRevision': KJV_REV,
    'sources': {name: {'url': url, 'sha256': hashlib.sha256((SOURCE / name).read_bytes()).hexdigest()} for name, url in URLS.items()},
    'canonicalKjvSha256': hashlib.sha256((ROOT / 'resources/bible/kjv.json').read_bytes()).hexdigest(),
    'outputSha256': hashlib.sha256(payload).hexdigest(),
    'entries': len(entries), 'verses': len(output), 'inlineAlignedVerses': len(output) - len(unaligned),
    'unalignedVerses': unaligned, 'tagsWithoutDictionaryEntries': dict(missing),
    'method': 'Preserve OSIS word/phrase groups and all Strong tags, including untranslated words. Exclude notes, titles, alternate readings and colophons. Transfer inline spans only if every lexical token in the verse matches in order, ignoring case and punctuation. Occurrence counts are distinct tagged verses, not word-token counts. Original KJV text is unchanged.',
}
(target / 'source.json').write_text(json.dumps(manifest, indent=2) + '\n')
notice = '\n\n'.join(licenses) + '\n\nCrossWire KJV source configuration:\n' + (SOURCE / 'kjv.conf').read_text()
(target / 'LICENSE-SOURCES.txt').write_text(notice)
(ROOT / 'public/licenses/strongs-sources.txt').write_text(notice)
print(json.dumps({k: v for k, v in manifest.items() if k not in ('sources', 'unalignedVerses', 'method')}, indent=2))
print('Unaligned examples:', unaligned[:15])
