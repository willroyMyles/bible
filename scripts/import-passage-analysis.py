"""Import the public-domain CCEL Matthew Henry Concise commentary.

Usage: python3 scripts/import-passage-analysis.py /path/to/mhcc.xml
Source: https://www.ccel.org/ccel/henry/mhcc.xml
No source HTML or executable markup is retained.
"""
import gzip
import hashlib
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]).read_bytes()
tree = ET.fromstring(source)
catalog = json.loads((ROOT / 'resources/bible/kjv.json').read_text())
by_name = {b['name']: b for b in catalog}
result = {}
# These paragraphs contain exposition for subsequent verses despite truncated XML labels.
# Retain the printed range as provenance, and document the indexing repair.
range_repairs = {
    ('deuteronomy', 20, 10): 20,
    ('proverbs', 14, 12): 13,
    ('proverbs', 16, 9): 10,
    ('proverbs', 16, 19): 20,
    ('proverbs', 22, 28): 29,
    ('john', 3, 1): 21,
}

def text(element):
    return re.sub(r'\s+', ' ', ''.join(element.itertext())).strip()

def bounds(ref):
    parts = ref.get('parsed', '').split('|')
    if len(parts) < 6 or not parts[3].isdigit() or int(parts[3]) < 1:
        return None
    return int(parts[3]), int(parts[5]) or int(parts[3])

for book in tree.findall('.//div1'):
    name = book.get('title')
    if name not in by_name:
        continue
    canonical = by_name[name]
    chapters = {}
    chapter_nodes = book.findall('div2')
    # 2 Kings 1 is directly under the book node in CCEL's XML.
    if book.find('div[@class="Commentary"]') is not None or name == '2 Chronicles':
        chapter_nodes = [book, *chapter_nodes]
    for chapter in chapter_nodes:
        number = 1 if chapter is book else int(re.search(r'\d+', chapter.get('title')).group())
        outlines = []
        for row in chapter.findall('./table/tr'):
            cells = row.findall('td')
            if len(cells) != 2:
                continue
            refs = [bounds(r) for r in cells[1].iter('scripRef')]
            refs = [r for r in refs if r]
            if refs:
                outlines.append((min(r[0] for r in refs), max(r[1] for r in refs), text(cells[0])))
        # Ecclesiastes–Joel use inline outlines and bold range labels instead of tables/divs.
        if not outlines:
            for paragraph in chapter.findall('p'):
                if paragraph.find('b') is not None:
                    continue
                previous = paragraph.text or ''
                for ref in paragraph.findall('scripRef'):
                    span = bounds(ref)
                    if span:
                        title = re.sub(r'^[\s).,]+|[\s(]+$', '', previous)
                        outlines.append((*span, title))
                    previous = ref.tail or ''
        notes = []
        for node in chapter.findall('div[@class="Commentary"]'):
            match = re.fullmatch(r'Bible:[^.]+\.(\d+)\.(\d+)(?:-[^.]+\.(\d+)\.(\d+))?', node.get('id', ''))
            if not match:
                raise ValueError(node.attrib)
            start, end = int(match[2]), int(match[4] or match[2])
            paragraphs = [text(p) for p in node.findall('p') if text(p)]
            notes.append({'start': start, 'end': end, 'paragraphs': paragraphs})
        if not notes:
            for paragraph in chapter.findall('p'):
                ref = paragraph.find('b/scripRef')
                if ref is None or not bounds(ref):
                    continue
                start, end = bounds(ref)
                bold = paragraph.find('b')
                body = text(paragraph).removeprefix(text(bold)).strip()
                notes.append({'start': start, 'end': end, 'paragraphs': [body]})
        if not notes:
            paragraphs = [text(p) for p in chapter.findall('p') if text(p)]
            assert paragraphs, (name, number)
            # Whole-chapter notes have a plain-text outline followed by exposition.
            outline = paragraphs.pop(0) if len(paragraphs) > 1 else ''
            end = len(canonical['chapters'][number - 1])
            if outline:
                outlines = [(1, end, outline)]
            notes = [{'start': 1, 'end': end, 'paragraphs': paragraphs}]
        for note in notes:
            repaired = range_repairs.get((canonical['id'], number, note['start']))
            if repaired:
                note['sourceEnd'] = note['end']
                note['end'] = repaired
            note['outline'] = list(dict.fromkeys(title for start, end, title in outlines
                                                if start <= note['end'] and end >= note['start']))
            assert note['paragraphs'], (name, number, note)
        chapters[str(number)] = {'sourcePath': chapter.get('id'), 'notes': notes}
    assert len(chapters) == len(canonical['chapters']), name
    result[canonical['id']] = chapters

assert len(result) == 66
# Fail rather than silently shipping a chapter or verse without commentary.
gaps = []
for book in catalog:
    for index, verses in enumerate(book['chapters'], 1):
        notes = result[book['id']][str(index)]['notes']
        for verse in range(1, len(verses) + 1):
            if not any(n['start'] <= verse <= n['end'] for n in notes):
                gaps.append(f"{book['name']} {index}:{verse}")
# CCEL omits the exposition for this range. Do not borrow an unrelated note.
assert gaps == [f'Matthew 13:{v}' for v in range(36, 44)], gaps
out = ROOT / 'resources/bible/analysis'
out.mkdir(exist_ok=True)
payload = json.dumps(result, ensure_ascii=False, separators=(',', ':')).encode()
(out / 'commentary.json.gz').write_bytes(gzip.compress(payload, mtime=0))
(out / 'source.json').write_text(json.dumps({
    'title': 'Matthew Henry’s Concise Commentary on the Bible',
    'source': 'https://www.ccel.org/ccel/henry/mhcc.xml',
    'sourceSha256': hashlib.sha256(source).hexdigest(),
    'rights': 'Public Domain (source DC.Rights)',
    'books': len(result),
    'chapters': sum(len(b) for b in result.values()),
    'notes': sum(len(c['notes']) for b in result.values() for c in b.values()),
    'coveredVerses': 31102 - len(gaps),
    'missingRanges': ['Matthew 13:36-43'],
    'indexRepairs': [{'book': b, 'chapter': c, 'start': s, 'end': e}
                     for (b, c, s), e in range_repairs.items()],
}, indent=2) + '\n')
print((out / 'source.json').read_text())
