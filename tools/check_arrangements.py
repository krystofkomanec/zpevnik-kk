"""Publish a line-level review queue for suspicious ChordPro conversions."""
import re
import unicodedata
from difflib import SequenceMatcher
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
NO_PLAY = re.compile(r'\b(?:a\s*cap+p?ella|spoken|recitativ|bez akordů|no chords)\b|N\.C\.', re.I)
SPOKEN_SECTION = re.compile(r'\{(?:comment|c):\s*(?:rap|recitativ|spoken)\s*\}', re.I)


def rest_cue(row):
    # A sung sentence can itself contain the words "bez akordů".
    return bool(re.search(r'\bN\.C(?![a-z])\.?', row, re.I) or NO_PLAY.match(row.lstrip(' ([')))


BROKEN = 'Unmatched or nested chord brackets'
INLINE_DIRECTIVE = 'ChordPro directive embedded in a lyric or chord line'
OCR_CHORD = 'Damaged standalone chord or OCR debris'
PACKED = 'Multiple chords in one bracket. The reader may drop them'
INVALID = 'Non-chord text or damaged chord symbol in brackets'
RAW = 'Likely chord notation left as ordinary text'
HEADER = 'Possible PDF watermark or site footer'
REPEAT = 'Repeated lyric lacks chords'
REPEAT_MIN = 7  # Exclude very short calls and echoes such as "Hey you".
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
CUE = 'Refrain cue without the sung lines'
REFRAIN_CUE = re.compile(
    r'(?:\d+\s*[x×]\s*)?(?:R:|Rf:|Ref[.:]|Refrén|Refrain|Chorus)(?:\s*\d+\s*[x×])?', re.I)
PLACEHOLDER = re.compile(r'(?:\.{2,}|\.\s+\.\s*\.|…)|(?:\*:\s*|\(?\s*(?:\d+\s*[x×]|[x×]\s*\d+)\s*\)?)$', re.I)
HEADING = re.compile(
    r'\{(?:comment|c):\s*(?:\d+\.\s*)?(?:sloka|refrén|verse|chorus|bridge|intro|outro)(?:\s+\d+)?\s*\}', re.I)
NO_CHORDS = 'No chord markers anywhere in this arrangement'


def lyric_key(line):
    return ' '.join(re.findall(r'[^\W\d_]+', TAG.sub('', line).casefold()))


def line_signals(row):
    """Check structure separately from errors requiring musical judgement."""
    if re.search(r'\{\s*(?:[\w-]+\s*:|(?:[se]o[tvcb]|start_of_\w+|end_of_\w+)\s*\})', row, re.I):
        yield INLINE_DIRECTIVE
    tokens = row.split()
    if (re.fullmatch(r'\s*[A-H][^\W\d_]*[^\x00-\x7f][a-z]*m(?:aj)?\d+\s*', row)
            or (len(tokens) >= 8 and all(re.fullmatch('[A-Z]{2,5}', t) for t in tokens)
                and len(set(''.join(tokens))) <= 4 and len(set(tokens)) >= 4)):
        yield OCR_CHORD
    if DEBRIS.search(row) or re.search(r'\(akordy a text\)|\b\d{1,2}\.\s*20\d\d .+ - ', row, re.I):
        yield HEADER
    if re.search(r'©|[^\W\d_]5[^\W\d_]|\b5[ei]\b|\b(?:p es|k íž\w*|b íšk\w*)\b', TAG.sub('', row)):
        yield OCR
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
            if HEADING.fullmatch(value) or SECTION.fullmatch(value):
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
            if not re.fullmatch(r'\{[^{}]*\}', value):
                findings.add((n, INLINE_DIRECTIVE))
            if not value.endswith('}'):
                findings.add((n, 'Incomplete ChordPro directive'))
            silent = bool(SPOKEN_SECTION.fullmatch(value) or NO_PLAY.search(value))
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
        if not key or (tags and re.fullmatch(r'(?:x|hold|single strum|x very short|th fret)', key)):
            grid = bool(tags)
            block.append((n, '', tags, True))
            continue
        if first_lyric is None and len(key) >= 10 and not (notation_issue(row) or DEBRIS.search(row)):
            first_lyric = n
        quiet = silent or grid or rest_cue(row)
        block.append((n, key, tags, quiet))
        grid = False
        if (not quiet and n < len(rows) and len(key) >= 10 and re.search(r'\w\[[^\]]+\]$', value)
                and re.fullmatch(r'[^\W\d_]{2,18}[.,!?]*', rows[n].strip())):
            findings.add((n, SPLIT))
        if not quiet and len(key) >= 12:
            occurrences[key].append((n, tags))
            spacing = lyric_key(re.sub(r"(?<=\w)['’](?=\w)", '', TAG.sub('', row)))
            spacings[spacing.replace(' ', '')].append((n, spacing))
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
            elif count >= 2 and count > sequences[ch] and len(ch) < len(common) and len(common) >= 3:
                # A subsequence is more specific than merely a shorter arrangement.
                # Equally frequent endings have no majority reference.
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


VARIANT = 'Different harmony in an otherwise repeated passage'
STANZA = 'Check missing accompaniment in a stanza'
OCR = 'Possible transcription error in lyrics'
SECTION = re.compile(
    r'\{(?:comment|c):\s*(?:(?:\d+[.)]|poslední)\s*)?'
    r'(sloka|verse|refrén|refrain|chorus|pre[- ]?chorus|post[- ]?chorus|bridge)'
    r'(?:\s*(?:\d+\s*[×x]?|[IVX]+))?(?:\s*·[^}]*)?\s*\}', re.I)


def section_kind(row):
    match = SECTION.fullmatch(row)
    if match:
        name = match[1].casefold()
        if name in ('refrén', 'chorus', 'refrain'):
            return 'chorus'
        return 'verse' if name == 'sloka' else name
    for name in ('verse', 'chorus', 'bridge'):
        if row.startswith(('{start_of_' + name, '{so' + name[0] + '}')):
            return name
    return ''


def section_omissions(rows):
    """Inspect the start of the section before stripping punctuation or short rows.

    An ellipsis can hide a whole refrain even if a chorded ending or a solo
    follows it. A chart, a tab or a rest can legitimately open a section.
    """
    heading = None
    tab = False
    for n, raw in enumerate(rows + ['{end}'], 1):
        row = raw.strip()
        if not row or row.startswith('#'):
            continue
        if tab:
            tab = row not in ('{eot}', '{end_of_tab}')
            continue
        tab = row in ('{sot}', '{start_of_tab}')
        if heading:
            if re.match(r'^\{(?:comment|c):\s*\(', row, re.I):
                continue  # Parenthetical performance instructions.
            if PLACEHOLDER.match(row):
                yield n, CUE
            elif (row.startswith('{') and not tab and not row.startswith('{image:')
                  and not re.search(r'(?i)bez akordů|a cap+p?ella|no chords|N\.C\.', row)):
                yield heading, EMPTY
        heading = n if section_kind(row) in ('verse', 'chorus') else None


def folded(row):
    # Compare sung letters, ignoring punctuation, OCR spaces and diacritics.
    return ''.join(c for c in unicodedata.normalize('NFD', lyric_key(row)) if c.isalpha())


def trailing_chords(row):
    """Multiple changes after the last sung letters, excluding standalone grids."""
    if row.lstrip().startswith(('{', '#')):
        return ()
    marks = list(MARK.finditer(row))
    if len(marks) < 2 or not folded(row):
        return ()
    end = len(row)
    suffix = []
    for mark in reversed(marks):
        gap = row[mark.end():end]
        if '|' in gap or any(c.isalpha() for c in gap):
            break
        symbol = mark[1]
        if not COUNT.fullmatch(symbol):
            suffix.append(symbol)
        end = mark.start()
    return tuple(reversed(suffix)) if len(suffix) >= 2 else ()


def stanzas(rows):
    """Keep labelled verses intact across blank lines, even in mixed-format songs."""
    kind, block = '', []
    tab = quiet = note = spoken = False
    grid = False
    for n, raw in enumerate(rows + ['{end}'], 1):
        row = raw.strip()
        if row.startswith('#'):
            continue
        if tab:
            if row in ('{end_of_tab}', '{eot}'):
                tab = False
            continue
        if not row or row.startswith('{'):
            note = False
        if row.startswith('{') or (not row and not kind):
            if block:
                yield kind, block
            kind, block = section_kind(row), []
            # A recitation can span several paragraphs and start on a chord.
            # The next directive, including a sung chorus, ends its scope.
            if row:
                spoken = bool(SPOKEN_SECTION.fullmatch(row))
            quiet, grid = spoken or bool(NO_PLAY.search(row)), False
            tab = row in ('{start_of_tab}', '{sot}')
            continue
        if not row:
            continue
        tags = tuple(x for x in MARK.findall(row) if not COUNT.fullmatch(x))
        if tags:
            note = False
        if re.match(r'^(?:note:|or you can play\b|\(play the same way)', row, re.I):
            note = True
        if note:
            continue
        key = folded(row)
        if tags and key in ('hold', 'singlestrum', 'xveryshort', 'thfret'):
            grid = True
            continue
        if re.match(r'^(?:intro = |Rec\.|Solo flute|\(listen to |\(When the higher |\(Same pattern)', row, re.I):
            continue
        if len(key) < 3 or re.fullmatch(r'(?:riff|solo|intro|outro|refrén|refren|chorus|mezihra)', key):
            grid = bool(tags) or grid  # Include diagrams separated by counts.
            continue
        block.append((n, key, tags, quiet or grid or rest_cue(row)))
        grid = False
        if tags:
            quiet = spoken or tags[-1] in ('N.C.', 'N.C')


def bare_passages(rows):
    """Audit visible lyric blocks independently of heading and verse length.

    Check blank-separated paragraphs even within a named verse. A separate
    chart immediately before the text or a stated rest counts as coverage.
    A chord on the first lyric does not cover an arbitrary number of lines.
    """
    for kind, group in stanzas(rows):
        paragraphs = [[]]
        for item in group:
            part = paragraphs[-1]
            if part and any(not r.strip() for r in rows[part[-1][0]:item[0]-1]):
                paragraphs.append([])
            paragraphs[-1].append(item)
        for part in paragraphs:
            if part[0][3] and not any(t for _, _, t, _ in part):
                continue
            start = None
            for idx, (n, key, tags, quiet) in enumerate(part + [(0, '', (), True)]):
                if not tags and not quiet:
                    if start is None:
                        start = idx
                    continue
                if start is not None:
                    length = idx - start
                    whole = length == len(part)
                    if length >= 3 or (whole and (length >= 2 or kind in ('verse', 'chorus'))):
                        yield part[start][0], part[idx-1][0]
                    start = None


def structural_issues(rows, existing):
    """Compare both directions. Never generate chords from a structural match."""
    groups = list(stanzas(rows))
    by_key, patterns = defaultdict(list), defaultdict(list)
    covered = set()
    for n, m in existing:
        if m.startswith((RUN, NO_CHORDS, REPEAT, PARTIAL, 'Verse has no chords')):
            end = re.search(r'–(\d+)\)', m)
            covered.update(range(n, int(end[1])+1 if end else n+1))
    results = set()

    def flag(n, message, ref=None):
        if n not in covered:
            covered.add(n)
            results.add((n, message + (f' (compare line {ref})' if ref else '')))

    for kind, group in groups:
        for n, key, tags, quiet in group:
            if tags and not quiet:
                by_key[key].append((n, tags))
        if (len(group) >= 2 and sum(bool(v[2]) for v in group) >= .75*len(group)
                and not any(v[3] for v in group)):
            patterns[kind, len(group)].append(group)
    if not by_key:
        return results
    # Compare two lines to one as well as one to two. Use only material
    # inside a block, so a change of heading cannot splice two refrains.
    pairs = defaultdict(list)
    for _, group in groups:
        for x, y in zip(group, group[1:]):
            if not (x[3] or y[3]) and len(x[1]+y[1]) >= 18:
                pairs[x[1]+y[1]].append((x, y))
    for key, entries in pairs.items():
        for x, y in entries:
            if not x[2] and not y[2] and key in by_key:
                flag(x[0], REPEAT, by_key[key][0][0])
            elif x[2] and y[2]:
                by_key[key].append((x[0], x[2]+y[2]))

    for kind, group in groups:
        previous = -1
        for n, key, tags, quiet in group:
            refs = by_key.get(key)
            if not tags and not quiet and not refs and len(key) >= 18:
                for other, examples in by_key.items():
                    if (abs(len(key)-len(other)) <= 3 and len(examples[0][1]) >= 2
                            and (key[:6] == other[:6] or key[-6:] == other[-6:])
                            and SequenceMatcher(None, key, other).ratio() >= .90):
                        flag(n, REPEAT, examples[0][0])
                        break
            if quiet or not refs or len(key) < REPEAT_MIN:
                continue
            common, count = Counter(t for _, t in refs).most_common(1)[0]
            ref = next(r for r, t in refs if t == common)
            if not tags:
                flag(n, REPEAT, ref)
            # A permutation preserves both count and chord inventory. Ask about
            # a single outlier, never rewrite a potentially intentional ending.
            elif (len(key) >= 9 and count >= 2 and len(tags) == len(common) and len(tags) >= 2
                  and (sum(a != b for a, b in zip(tags, common)) == 1
                       or (tags != common and sorted(tags) == sorted(common)))
                  and sum(t == tags for _, t in refs) == 1
                  and not any(NO_PLAY.search(chord) or chord == 'N.C' for chord in tags + common)
                  and n != previous+1):
                flag(n, VARIANT, ref)
                previous = n
        # Compare different words at equivalent positions in numbered verses.
        candidates = patterns.get((kind, len(group)), [])
        if candidates and (kind or len(candidates) >= 2 or not any(v[2] for v in group)):
            start = None
            for i, (n, key, tags, quiet) in enumerate(group):
                matches = [g[i] for g in candidates if g[i][2]]
                if quiet or tags or not matches or len(key) < (7 if kind else 9):
                    start = None
                elif start is None:
                    start = n
                    flag(n, STANZA, matches[0][0])

        # Shorter omissions, including unlabeled stanzas and sections with
        # a different number of printed lines. Respect supplied chord grids.
        run = []
        for n, key, tags, quiet in group + [(0, '', (), True)]:
            if not quiet and not tags and len(key) >= 5:
                run.append((n, key))
                continue
            if run and not any(j in covered for j, _ in run):
                size = sum(len(k) for _, k in run)
                whole = len(run) == len(group)
                if ((len(run) >= 3 and size >= 48)
                        or (len(run) >= 2 and size >= 46)
                        or (whole and len(run) >= 2 and size >= 32)
                        or (whole and kind in ('verse', 'chorus') and size >= 15)):
                    flag(run[0][0], STANZA)
            run = []
        # A labelled section can consist entirely of short lines. Skip chord
        # charts, spoken cues and sections already covered by another finding.
        if (kind in ('verse', 'chorus') and len(group) >= 2
                and not any(tags or quiet or n in covered for n, _, tags, quiet in group)):
            flag(group[0][0], STANZA)
    return results


def priority(message):
    """The review queue is advisory, never an instruction to rewrite a score."""
    if message.startswith((JOIN, SPLIT, SPACING, CLUSTER, PADDED, EMPTY)) or 'space' in message:
        return 'Spacing and alignment'
    if message.startswith((REPEAT, PARTIAL, RUN, STANZA, VARIANT, NO_CHORDS, 'Verse has no chords')):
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
        if re.match(r'^\s*=\s*\d+\b', row):
            problems.append((number, 'Unexpanded verse reference'))
        # A standalone "Chorus" followed by the words is a heading. A bare
        # repeat count is meaningful here only below an explicit chorus heading.
        following = rows[number].strip() if number < len(rows) else ''
        cue = REFRAIN_CUE.fullmatch(row.strip()) or (
            number > 1 and section_kind(rows[number-2].strip()) == 'chorus'
            and re.fullmatch(r'\d+\s*[x×]', row.strip(), re.I))
        if cue and (not following or following.startswith('{')):
            problems.append((number, CUE))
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
    signals = set(problems) | extended_issues(rows)
    signals.update(section_omissions(rows))
    signals.update(structural_issues(rows, signals))
    for first, last in bare_passages(rows):
        if notation_issue(rows[first-1]) or any(n == first and m in (CUE, RAW, HEADER) for n, m in signals):
            continue
        if not any(first <= n <= last and m.startswith(
                (STANZA, REPEAT, RUN, NO_CHORDS, 'Verse has no chords')) for n, m in signals):
            signals.add((first, STANZA))
    return sorted(signals)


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
        elif message == OCR:
            code = 'ocr'
        elif message.startswith(VARIANT):
            code = 'variant'
        elif message.startswith((RUN, STANZA, NO_CHORDS, 'Verse has no chords')):
            code = 'missing'
        elif message in (RAW, PACKED, 'Sequence of unmarked chords in lyrics'):
            code = 'plain'
        elif message in (EMPTY, CUE, 'Unexpanded verse reference'):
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
        if code.startswith('repeat:') and 'missing' in checks[n]:
            checks[n].remove('missing')
        if code == 'missing' and any(v.startswith('repeat:') for v in checks[n]):
            continue
        if code not in checks[n]:
            checks[n].append(code)
    # Layout observations and manual questions apply only to this exact score.
    if extra.get('hash') == hashlib.sha256(text.encode()).hexdigest():
        for number, code in extra['lines'].items():
            n = int(number)
            if not any(v.split(':')[0] == code for v in checks[n]):
                checks[n].append(code)
    return {str(n): codes for n, codes in sorted(checks.items())}


def chordless_sections(rows):
    """Find complete named verses and choruses with multiple lines but no chart.

    Unlike a run of bare lyrics, a section can span several blank lines and
    contain a separate chord grid. Count playable symbols only, not repeats.
    """
    start = None
    for n, raw in enumerate([*rows, '{end}'], 1):
        row = raw.strip()
        if row.startswith('{'):
            if start and lyrics >= 2 and not accompanied:
                yield start
            start = n if section_kind(row) in ('verse', 'chorus') else None
            lyrics, accompanied = 0, False
        elif start and row and not row.startswith('#'):
            if rest_cue(row) or any(SYMBOL.fullmatch(ch) for ch in MARK.findall(row)):
                accompanied = True
            if len(folded(row)) >= 3:
                lyrics += 1


def main():
    from build import read_arrangement
    entries = defaultdict(list)
    confirmed = []
    flagged = set()
    uncovered = []
    passages = []
    cue_count = 0
    reader_rows = reader_songs = 0
    hints = json.loads((ROOT / 'tools/review-hints.json').read_text(encoding='utf-8'))
    reviews = json.loads((ROOT / 'tools/verified-lines.json').read_text(encoding='utf-8'))
    paths = sorted((ROOT / 'ChordPro').glob('*.cho'), key=lambda p: p.name)
    for path in paths:
        # Use the same input as the reader. A trailing UUID must not change
        # verification signatures or invalidate a question near the end.
        _, text = read_arrangement(path)
        rows = text.splitlines()
        checks = reader_checks(text, reviews.get(path.name, {}), hints.get(path.name, {}))
        reader_rows += len(checks)
        reader_songs += bool(checks)
        cue_count += len(list(section_omissions(rows)))
        uncovered.extend((path.name, n) for n in chordless_sections(rows))
        passages.extend((path.name, a, b) for a, b in bare_passages(rows))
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
        f'Reader questions before grouping repeated lines: {reader_rows} rows in {reader_songs} arrangements.',
        f'Empty or abbreviated verse and chorus openings: {cue_count}.',
        'The release check also compares chord changes and repeated passages to the previous published library.', '',
        f'Multi-line verses and choruses without accompaniment: {len(uncovered)} in {len({f for f, _ in uncovered})} arrangements.',
        'Counts explicit section headings only. Separate chord charts and explicit rests are allowed.', '',
        *(f'- {name}, line {n}' for name, n in uncovered),
        f'Additional coverage scan: {len(passages)} passage(s) in {len({f for f, _, _ in passages})} arrangement(s).',
        'Checks short named sections, unlabelled paragraphs and runs of three or more lines. '
        'These are review candidates, including possible instructions and sustained chords.', '',
        f'Checked {len(paths)} arrangements. Review {len({f for f, _ in flagged})} of them against the source sheets.',
        f'Candidate lines: {len(flagged)}', '',
        'This list covers source rules. The reader also shows score-specific questions and rendered spacing issues from `tools/review-hints.json`.', '',
        'A line can trigger more than one check. Repeated passages may deliberately change harmony, '
        'and a chord grid may apply to several verses. Verify the source before changing any song.', '',
        'Run `python3 tools/check_arrangements.py` to refresh this list. After building, run '
        '`python3 tools/check_release.py` to check for regressions and '
        '`node tools/check_layout.cjs` after building the HTML to measure the rendered score separately.',
    ]
    for group in ('Notation and conversion', 'Spacing and alignment', 'Compare accompaniment with the source'):
        lines.extend(['', f'## {group} ({len(entries[group])})', '', *entries[group]])
    lines.extend(['', '## Verified against the supplied sheets', '', *confirmed])
    (ROOT / 'ARRANGEMENT-CHECKS.md').write_text('\n'.join(lines)+'\n', encoding='utf-8')


if __name__ == '__main__':
    main()
