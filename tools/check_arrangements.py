"""Publish a line-level review queue for suspicious ChordPro conversions."""
import re
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
TAG = re.compile(r'\[[^\]]+\]')
VERSE = re.compile(r'\{(?:start_of_verse|sov)(?:[:}])|\{(?:comment|c):\s*(?:\d+\.\s*sloka|sloka\b|verse\b)', re.I)


# These are review signals. Keep chord runs in tablature and instrumental grids valid.
SOURCE_NOISE = re.compile(r'https?://|www\.|(?:%[0-9a-f]{2}){2}|\b(?:view=detail|mid=[a-f0-9]{12,}|Page \d+ of \d+)|^\d{1,2}/\d{1,2}/20\d\d.+(?:akord|chords)|[\w.+-]+@[\w.-]+\.[a-z]{2,}', re.I)
RAW_CHORD = re.compile(r'[A-H](?:#|b|is|es)?(?:maj|min|mi|m|sus|add|dim|aug|[0-9+#])*(?:/[A-H][#b]?)?')
SECTION_TOKEN = re.compile(r'\[(?:(?:pre-|post-)?chorus|verse|intro|outro|solo|instrumental|bridge|middle 8)(?:\s+\d+)?\]',re.I)


def notation_issue(row):
    if SOURCE_NOISE.search(row):
        return 'Possible source link, credit or page header inside the arrangement'
    if SECTION_TOKEN.search(row):
        return 'Section name appears among chord or lyric tokens'
    bare = TAG.sub(' ', row).split()
    if any(all(RAW_CHORD.fullmatch(x) for x in bare[i:i+3]) for i in range(len(bare)-2)):
        return 'Sequence of unmarked chords in lyrics'
    if re.search(r'[-=|]{5,}', row) and re.search(r'[0-9]|[-=|]{10,}',row):
        return 'Possible tablature outside a tab block'
    if any(len(word) >= 28 for word in re.findall(r'[^\W\d_]+',TAG.sub('',row))):
        return 'Possible joined lyric words'
    return None


# Review-only rules. Do not feed these heuristics into import_pdf.notation_issue:
# a possible musical variation must never block a musician's PDF import.
DEBRIS = re.compile(
    r'\bULTIMATE\s*$|\bG\s+GUITAR\s*\|?\s*$|yousongs\.cz\b|'
    r'\b\w+(?:hotmail|gmail|seznam)\.(?:cz|com)\b|'
    r'\b(?:page|strana)\s+\d+\s*(?:of|z|/)\s*\d+\b', re.I)
COUNT = re.compile(r'\*\d+×')
MARK = re.compile(r'\[([^\[\]]*)\]')
# Roots in both Czech and international spelling. Preserve optional voicing
# annotations, numeric extensions, slash bass and explicit rests.
SYMBOL = re.compile(
    r"(?:N\.?C\.?|[A-H](?:is|es|s(?!us)|[#b♯♭])?"
    r"(?:maj|min|mi|m(?!i|aj)|dim|aug|sus|add|no|omit|alt|[0-9+#b♯♭°øΔ(),-])*"
    r"(?:/(?:[A-H](?:is|es|s|[#b♯♭])?|\d+))?\*?)")
NO_PLAY = re.compile(r'\b(?:a\s*cap+p?ella|spoken|recitativ|bez akordů|no chords|rem)\b|N\.C\.', re.I)
BROKEN = 'Unmatched or nested chord brackets'
PACKED = 'Multiple chords in one bracket. The reader may drop them'
INVALID = 'Non-chord text or damaged chord symbol in brackets'
RAW = 'Likely chord notation left as ordinary text'
HEADER = 'Possible PDF watermark or site footer'
REPEAT = 'Repeated lyric lacks chords'
PARTIAL = 'Repeated lyric has fewer chord changes'
RUN = 'Long lyric passage without chord markers'
SPACING = 'Consecutive chords may split a sung word or create a large gap'
CLUSTER = 'Long trailing chord run on a lyric line'
JOIN = 'Word spacing differs from another occurrence'
SPLIT = 'Possible chord detached from its lyric at the line break'
TAB_END = 'Tab block was not closed'
COUNT_ERROR = 'Detached repeat count'
PADDED = 'Large whitespace run next to lyrics'
EMPTY = 'Section heading without content before the next heading'
HEADING = re.compile(
    r'\{(?:comment|c):\s*(?:\d+\.\s*)?(?:sloka|refrén|verse|chorus|bridge|intro|outro)(?:\s+\d+)?\s*\}', re.I)
NO_CHORDS = 'No chord markers anywhere in this arrangement'


def lyric_key(line):
    return ' '.join(re.findall(r'[^\W\d_]+', TAG.sub('', line).casefold()))


def line_signals(row):
    """Check structure separately from errors requiring musical judgement."""
    if DEBRIS.search(row):
        yield HEADER
    rest = MARK.sub('', row)
    if '[' in rest or ']' in rest:
        yield BROKEN
    for m in MARK.finditer(row):
        value = m[1]
        if COUNT.fullmatch(value):
            if not re.search(r'\[[^][]+\]$', row[:m.start()]):
                yield COUNT_ERROR
            continue
        if SECTION_TOKEN.fullmatch(m[0]) or DEBRIS.search(value):
            continue  # The original checker already covers this.
        if len(value.split()) > 1 and sum(bool(RAW_CHORD.fullmatch(x)) for x in value.split()) >= 2:
            yield PACKED
        elif (len(value) > 40 or not SYMBOL.fullmatch(value)
              or value.count('(') != value.count(')') or re.fullmatch(r'[A-H]m[#♯]', value)):
            yield INVALID
    # Catch lowercase accidentals, commas, merged bass chords and OCR damage.
    # An isolated Czech "A" or an English "Am" is not sufficient evidence.
    bare = TAG.sub(' ', row).strip()
    words = re.findall(r'[\w/#♯♭]+', bare)
    tokens = [w[0].upper()+w[1:] for w in words if w[0].isupper() or re.match('[a-h][#♯]', w)]
    hits = [w for w in tokens if RAW_CHORD.fullmatch(w)]
    if (re.match(r'^[a-h][#♯](?:mi|m)?\b', bare)
            or re.search(r'(?<!\w)[A-H](?:[#♯]m|mi)[A-H](?:\b|mi)', bare)
            or re.search(r'(?:^|\s)[A-H](?:mi|m|7)? [a-h] [A-H](?:\s|$)', bare)
            or (len(hits) >= 2 and len(hits)*2 >= len(words)
                and any(len(w) > 1 for w in hits) and not TAG.search(row))):
        if not notation_issue(row):
            yield RAW
    # Consecutive changes inside a word are spaced apart by drawLine. Ignore
    # instrumental grids, trailing turnarounds and the [*2×] counting syntax.
    tag = r'\[(?!\*)[^][]+\]'
    if (re.search(r'[^\W\d_](?:'+tag+r'){2,}[^\W\d_]', row) or
            re.search(r'\w\s*(?:'+tag+r'\s*){3,}[^\W\d_]', row)):
        yield SPACING
    if re.search(r'(?:\s{5,}|[\t\u00a0\u202f\u200b]{2,})[^\W\d_]', row) and len(lyric_key(row)) >= 6:
        yield PADDED
    if len(lyric_key(row)) >= 10 and re.search(r'(?:'+tag+r'\s*){6,}[.,:|!… ]*$', row):
        yield CLUSTER
    if '\ufffd' in row or re.search(r'\d@\w|%\s*%', bare):
        yield 'Possible OCR corruption'
    if re.fullmatch(r'\s*-{2,}\|\s*', row):
        yield 'Orphaned tab fragment outside a tab block'


def extended_issues(rows):
    findings = set()
    occurrences = defaultdict(list)
    spacings = defaultdict(list)
    blocks, block = [], []
    tab = None
    silent = False
    markers = 0
    previous_heading = None
    first_lyric = None
    grid = False
    for n, row in enumerate(rows, 1):
        value = row.strip()
        if value and not value.startswith('#') and not tab:
            if HEADING.fullmatch(value):
                if previous_heading:
                    findings.add((previous_heading, EMPTY))
                previous_heading = n
            else:
                previous_heading = None
        if value in ('{start_of_tab}', '{sot}'):
            if tab:
                findings.add((n, 'Nested tab block'))
            tab = n
            continue
        if value in ('{end_of_tab}', '{eot}'):
            if not tab:
                findings.add((n, 'Tab end without a matching start'))
            tab = None
            continue
        if tab or row.lstrip().startswith('#'):
            continue
        if value.startswith('{'):
            if not value.endswith('}'):
                findings.add((n, 'Incomplete ChordPro directive'))
            silent = bool(NO_PLAY.search(value))
            grid = False
            if block:
                blocks.append(block)
                block = []
            continue
        if not value:
            grid = False
            if block:
                blocks.append(block)
                block = []
            continue
        findings.update((n, message) for message in line_signals(row))
        tags = tuple(x for x in MARK.findall(row) if not COUNT.fullmatch(x))
        markers += len(tags)
        key = lyric_key(row)
        if not key:
            grid = bool(tags)
            block.append((n, '', tags, True))
            continue
        if first_lyric is None and len(key) >= 10 and not (notation_issue(row) or DEBRIS.search(row)):
            first_lyric = n
        quiet = silent or grid or bool(NO_PLAY.search(row))
        block.append((n, key, tags, quiet))
        grid = False
        if (not quiet and n < len(rows) and len(key) >= 10 and re.search(r'\w\[[^\]]+\]$', value)
                and re.fullmatch(r'[^\W\d_]{2,18}[.,!?]*', rows[n].strip())):
            findings.add((n, SPLIT))
        if not quiet and len(key) >= 12:
            occurrences[key].append((n, tags))
            spacings[key.replace(' ', '')].append((n, key))
    if block:
        blocks.append(block)
    if tab:
        findings.add((tab, TAB_END))
    if first_lyric and not markers:
        findings.add((first_lyric, NO_CHORDS))
    for variants in spacings.values():
        reference, count = Counter(k for _, k in variants).most_common(1)[0]
        if count >= 2:
            ref = next(n for n, k in variants if k == reference)
            for n, k in variants:
                if k != reference:
                    findings.add((n, f'{JOIN} (compare line {ref})'))
    candidates = {}
    for key, group in occurrences.items():
        sequences = Counter(ch for _, ch in group if len(ch) >= 2)
        if not sequences:
            continue
        common, count = sequences.most_common(1)[0]
        ref = next(n for n, ch in group if ch == common)
        for n, ch in group:
            if not ch:
                candidates[n] = (ref, count, len(common))
            elif count >= 2 and len(ch) < len(common) and len(common) >= 3:
                # A subsequence is more specific than merely a shorter arrangement.
                seq = iter(common)
                if all(c in seq for c in ch):
                    findings.add((n, f'{PARTIAL} (compare line {ref})'))
    for n, (ref, count, length) in candidates.items():
        if count >= 2 or (n-1 in candidates or n+1 in candidates) or length >= 4:
            findings.add((n, f'{REPEAT} (compare line {ref})'))
    for group in blocks:
        run = []
        for n, key, tags, quiet in group + [(0, '', (), True)]:
            if not quiet and not tags and len(key) >= 6:
                run.append((n, key))
                continue
            if markers and len(run) >= 6 and sum(len(k) for _, k in run) >= 100:
                findings.add((run[0][0], f'{RUN} (lines {run[0][0]}–{run[-1][0]})'))
            run = []
    return findings


def priority(message):
    """The review queue is advisory, never an instruction to rewrite a score."""
    if message.startswith((JOIN, SPLIT, SPACING, CLUSTER, PADDED, EMPTY)) or 'space' in message:
        return 'Spacing and alignment'
    if message.startswith((REPEAT, PARTIAL, RUN, NO_CHORDS, 'Verse has no chords')):
        return 'Compare accompaniment with the source'
    return 'Notation and conversion'


def issues(text):
    rows = text.splitlines()
    problems = []
    sections = []
    verse = None
    in_tab = False
    for number, row in enumerate(rows, 1):
        if row.strip() in ('{start_of_tab}', '{sot}'):
            in_tab = True
        if row.strip() in ('{end_of_tab}', '{eot}'):
            in_tab = False
        if in_tab:
            continue
        if row.startswith('{'):
            if VERSE.match(row):
                verse = []
                sections.append(verse)
            else:
                verse = None
            continue
        if not row.strip() or row.startswith('#'):
            continue
        signal = notation_issue(row)
        if signal:
            problems.append((number, signal))
        if re.match(r'^\s*(?:\[[^\]]+\]\s*){4,}(?!x\d+\s*$)(?=[^\W\d_])', row):
            problems.append((number, 'Four or more chords before the first lyric word'))
        if re.fullmatch(r'\s*\d\s+[A-H](?:m|mi|7|#|b)?\s*', row):
            problems.append((number, 'Possible OCR substitution in chord line'))
        if re.match(r'^\s*(?:p?age)\s+\d+\s*/\s*\d+\s*$', row, re.I):
            problems.append((number, 'Page footer in lyrics'))
        if re.fullmatch(r'\s*=\s*\d+\.?\s*', row):
            problems.append((number, 'Unexpanded verse reference'))
        if re.search(r'\w {2,}\w', row):
            problems.append((number, 'Repeated spaces between lyric characters'))
        if verse is not None:
            verse.append((number, row))
    if not sections:
        # Unlabelled arrangements often use a blank line as the stanza boundary.
        block = []
        for number, row in enumerate(rows + [''], 1):
            if not row.strip() or row.startswith('{'):
                if block:
                    sections.append(block)
                    block = []
            elif not row.startswith('#'):
                block.append((number, row))
    templates = set()
    for group in sections:
        lyrics = [r for _,r in group if re.search(r'[^\W\d_]{2}', TAG.sub('',r))]
        with_chords = sum(bool(TAG.search(r)) for _,r in group)
        if len(lyrics) >= 2 and with_chords >= len(lyrics) * .75:
            templates.add(len(lyrics))
        elif len(lyrics) in templates and not with_chords:
            problems.append((group[0][0], 'Verse has no chords; an earlier verse of the same length has chords'))
    return sorted(set(problems) | extended_issues(rows))


def review_signature(rows, number, message):
    # A changed line or its local context makes the finding eligible for review again.
    context = '\n'.join(rows[max(0, number-3):number+2])
    return hashlib.sha256((message+'\n'+context).encode()).hexdigest()


def reader_checks(text, verified, extra):
    """Emit short codes only. The reader supplies localized, plain-text prompts."""
    rows = text.splitlines()
    checks = defaultdict(list)
    for n, message in issues(text):
        if review_signature(rows, n, message) in verified:
            continue
        if message.startswith((PARTIAL, REPEAT)):
            code = 'repeat'
        elif message.startswith((RUN, NO_CHORDS, 'Verse has no chords')):
            code = 'missing'
        elif message in (RAW, PACKED, 'Sequence of unmarked chords in lyrics'):
            code = 'plain'
        elif message == EMPTY:
            code = 'section'
        elif message.startswith(JOIN):
            code = 'word'
        elif priority(message) == 'Spacing and alignment':
            code = 'gap'
        elif message in (HEADER, 'Possible source link, credit or page header inside the arrangement'):
            code = 'footer'
        else:
            code = 'notation'
        ref = re.search(r'compare line (\d+)', message)
        if ref:
            code += ':' + ref[1]
        if code not in checks[n]:
            checks[n].append(code)
    # Layout observations and manual questions apply only to this exact score.
    if extra.get('hash') == hashlib.sha256(text.encode()).hexdigest():
        for number, code in extra['lines'].items():
            n = int(number)
            if code not in checks[n]:
                checks[n].append(code)
    return {str(n): codes for n, codes in sorted(checks.items())}


def main():
    entries = defaultdict(list)
    confirmed = []
    flagged = set()
    reviews = json.loads((ROOT / 'tools/verified-lines.json').read_text(encoding='utf-8'))
    paths = sorted((ROOT / 'ChordPro').glob('*.cho'))
    for path in paths:
        text = path.read_text(encoding='utf-8')
        rows = text.splitlines()
        for number, message in issues(text):
            name = path.stem.replace('[', r'\[').replace(']', r'\]')
            url = 'https://github.com/krystofkomanec/zpevnik-kk/blob/main/'+quote('ChordPro/'+path.name)
            link = f'- [{name}, line {number}]({url}#L{number})'
            signature = review_signature(rows, number, message)
            note = reviews.get(path.name, {}).get(signature)
            if note:
                confirmed.append(f'{link} — {note}')
            else:
                flagged.add((path.name, number))
                entries[priority(message)].append(f'{link} — {message}')
    lines = [
        '# Arrangement checks', '',
        f'Checked {len(paths)} arrangements. Review {len({f for f, _ in flagged})} of them against the source sheets.',
        f'Candidate lines: {len(flagged)}', '',
        'A line can trigger more than one check. Repeated passages may deliberately change harmony, '
        'and a chord grid may apply to several verses. Verify the source before changing any song.', '',
        'Run `python3 tools/check_arrangements.py` to refresh this list. Run '
        '`node tools/check_layout.cjs` after building the HTML to measure the rendered score separately.',
    ]
    for group in ('Notation and conversion', 'Spacing and alignment', 'Compare accompaniment with the source'):
        lines.extend(['', f'## {group} ({len(entries[group])})', '', *entries[group]])
    lines.extend(['', '## Verified against the supplied sheets', '', *confirmed])
    (ROOT / 'ARRANGEMENT-CHECKS.md').write_text('\n'.join(lines)+'\n', encoding='utf-8')


if __name__ == '__main__':
    main()
