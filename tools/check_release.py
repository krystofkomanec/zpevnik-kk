"""Catch losses against the last published scores, independently of the generated report."""
from difflib import SequenceMatcher
import argparse
import hashlib
import json
import re
import subprocess

import check_arrangements as ck


def chord_count(text):
    """Include standalone charts. Ignore printed counts, rests and tablature."""
    count = 0
    tab = False
    for line in text.splitlines():
        line = line.strip()
        if line.startswith('{'):
            if line in ('{sot}', '{start_of_tab}'):
                tab = True
            elif line in ('{eot}', '{end_of_tab}'):
                tab = False
        elif not tab and not line.startswith('#'):
            count += sum(bool(ck.SYMBOL.fullmatch(t)) and t[0] in 'ABCDEFGH'
                         for t in ck.MARK.findall(line))
    return count


def lines(text):
    """Match sung lines by content, excluding tabs, cues and separate chord grids."""
    rows = text.splitlines()
    return [(n, key, tags, quiet) for _, group in ck.stanzas(rows)
            for n, key, tags, quiet in group if not re.match(
                r'^(?:sólo|solo)\s*\(', rows[n-1].strip(), re.I)]


def charts(text):
    """Keep chord-only rows in their original section, including repeated headings."""
    section = ('', 0)
    seen = {}
    grids = {}
    tab = False
    for n, raw in enumerate(text.splitlines(), 1):
        row = raw.strip()
        if tab:
            tab = row not in ('{eot}', '{end_of_tab}')
        elif row in ('{sot}', '{start_of_tab}'):
            tab = True
        elif row.startswith('{'):
            if ck.section_kind(row) or re.match(r'^\{(?:c|comment):', row):
                seen[row] = seen.get(row, 0) + 1
                section = (row, seen[row])
        elif row and not row.startswith('#') and not ck.folded(row):
            count = chord_count(row)
            if count:
                grids.setdefault(section, []).append((n, count))
    return grids


def regressions(previous, current, hints):
    old_count, new_count = chord_count(previous), chord_count(current)
    if new_count < old_count:
        yield 1, f'Fewer playable chord symbols ({old_count} to {new_count})'
    before, after = lines(previous), lines(current)
    a, b = [[item[1] for item in group] for group in (before, after)]
    old_grids, new_grids = charts(previous), charts(current)
    for section, old_grid in old_grids.items():
        new_grid = new_grids.get(section, [])
        if sum(v for _, v in new_grid) < sum(v for _, v in old_grid):
            yield old_grid[0][0], 'Shortened or removed chord chart (previous line number)'
        elif len(new_grid) == len(old_grid):
            for (_, old), (n, new) in zip(old_grid, new_grid):
                if new < old:
                    yield n, 'Chord changes moved between chart rows'
    # Compare occurrences in order. New chords elsewhere must not compensate
    # for removing a single change from an otherwise identical line.
    for op, i, end, j, stop in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op not in ('equal', 'replace'):
            continue
        for _, key, old, silent in before[i:end]:
            if op == 'equal':
                n, _, new, quiet = after[j]
                j += 1
            else:
                similar = [(SequenceMatcher(None, key, item[1], autojunk=False).ratio(), item)
                           for item in after[j:stop] if abs(len(key) - len(item[1])) <= 3]
                score, match = max(similar, default=(0, None))
                if score < .86:
                    continue
                n, _, new, quiet = match
            if silent or quiet or len(new) >= len(old):
                continue
            if new and hints.get(str(n)) in ('placement', 'harmony'):
                continue  # Deliberate redistribution with a visible question.
            label = 'same lyric' if op == 'equal' else 'edited lyric'
            yield n, f'Lost chord changes on the {label} ({len(old)} to {len(new)})'
    # Deleted refrains no longer have a row for a line-level checker to flag.
    # Require two neighbouring lines and ignore printed line breaks.
    old_text, new_text = ''.join(a), ''.join(b)
    if old_text != new_text:
        for index, (x, y) in enumerate(zip(a, a[1:])):
            pair = x + y
            count = old_text.count(pair)
            if count > 1 and new_text.count(pair) < count:
                yield before[index][0], 'Repeated passage removed or changed (previous line number)'
                break


def problems(song, prior, verified, hints):
    text = song['cho']
    rows = text.splitlines()
    review = song.get('review', {})
    signals = ck.issues(text)
    findings = [(n, m) for n, m in signals
                if ck.review_signature(rows, n, m) not in verified]
    for n, message in findings:
        if message in (ck.BROKEN, ck.PACKED, ck.INVALID, ck.TAB_END, ck.NO_CHORDS,
                       ck.INLINE_DIRECTIVE, ck.OCR_CHORD):
            yield n, message
        if message in (ck.CUE, ck.EMPTY, 'Unexpanded verse reference') and hints.get(str(n)) != 'section':
            yield n, message
    sung = lines(text)
    played = {key for _, key, tags, quiet in sung if tags and not quiet}
    for n, key, tags, quiet in sung:
        if (not quiet and not tags and len(key) >= ck.REPEAT_MIN and key in played
                and hints.get(str(n)) != 'missing'):
            yield n, 'Repeated lyric has lost all accompaniment'
    for n, end in ck.bare_passages(rows):
        if any(n <= line <= end and message.startswith((ck.STANZA, ck.RUN, ck.REPEAT))
               and ck.review_signature(rows, line, message) in verified for line, message in signals):
            continue
        if not any(hints.get(str(k)) == 'missing' and 'missing' in review.get(str(k), [])
                   for k in range(n, end + 1)):
            yield n, f'Unreviewed passage without accompaniment through line {end}'
    for n, code in hints.items():
        if code not in {value.split(':')[0] for value in review.get(n, [])}:
            yield n, f'Manual question missing from built library ({code})'
    if prior and prior['cho'] != text:
        # A reviewed simplification applies only to this exact pair of scores.
        key = 'transition:' + hashlib.sha256((prior['cho'] + '\0' + text).encode()).hexdigest()
        if not verified.get(key):
            for n, message in regressions(prior['cho'], text, hints):
                yield n, f'{message} ({key})'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', help='Git revision to compare against (default: latest ancestor release)')
    args = parser.parse_args()
    base = args.base or subprocess.check_output(
        ['git', 'describe', '--tags', '--match', 'library-*', '--abbrev=0'], cwd=ck.ROOT, text=True
    ).strip()
    previous = json.loads(subprocess.check_output(
        ['git', 'show', f'{base}:library.json'], cwd=ck.ROOT))
    prior = {s['id']: s for s in previous['songs']}
    hints = json.loads((ck.ROOT / 'tools/review-hints.json').read_text(encoding='utf-8'))
    verified = json.loads((ck.ROOT / 'tools/verified-lines.json').read_text(encoding='utf-8'))
    songs = json.loads((ck.ROOT / 'library.json').read_text(encoding='utf-8'))['songs']
    errors = 0
    for song in songs:
        file = song['file']
        for n, message in problems(song, prior.get(song['id']), verified.get(file, {}),
                                   hints.get(file, {}).get('lines', {})):
            print(f'{file}:{n}: {message}')
            errors += 1
    print(f'Compared {len(songs)} arrangements against {base}. Blocking findings: {errors}')
    if errors:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
