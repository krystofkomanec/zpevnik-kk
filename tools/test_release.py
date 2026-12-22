"""Regression cases for release-blocking checks and real abbreviated scores."""
import unittest

import build
import check_arrangements as ck
import check_release as gate


def errors(text, old=None, manual=None, review=None, verified=None):
    song = {'cho': text, 'review': review or {}}
    return list(gate.problems(song, {'cho': old} if old else None, verified or {}, manual or {}))


class ReleaseTests(unittest.TestCase):
    def test_cues_even_before_solo_and_partial_ending(self):
        for heading in ('Refrén', 'Refrén 2×', 'Verse III', '3. sloka', 'Chorus · Reprise'):
            for cue in ('(2x)', '2×', '(x2)', '…', '...', '. . .', '*:', '...... [G]last line'):
                with self.subTest(heading=heading, cue=cue):
                    score = '[G]Intro\n{comment: ' + heading + '}\n\n# note\n' + cue + '\n[D] [G]'
                    self.assertIn((5, ck.CUE), errors(score))
                    self.assertIn('section', ck.reader_checks(score, {}, {})['5'])

    def test_empty_section_before_recitation_and_at_end(self):
        for end in ('{comment: Recitativ – inzerát}\nWords', '{language: cs}', ''):
            self.assertIn((2, ck.EMPTY), errors('[A]Intro\n{comment: Refrén}\n\n' + end))

    def test_playable_and_intentionally_quiet_passages(self):
        for part in ('[C] [G]\nOne\nTwo\nThree', '[N.C.]Rest\nOne\nTwo\nThree',
                     '{sot}\n... |----3----|\n{eot}', '{comment: (2x + fade)}\n[G]Sing',
                     '[A]Sing\n2x', '[D]Words ending in ...'):
            with self.subTest(part=part):
                self.assertFalse(errors('[G]Intro\n{comment: Chorus}\n' + part))
        self.assertFalse(errors('[G]Intro\n{comment: Rap}\nOne\nTwo\nThree\nFour'))

    def test_removing_changes_is_not_offset_by_adding_them_elsewhere(self):
        old = '[C]First [G]line\n[A]Second line'
        new = '[C]First line\n[A]Second [G]line'
        self.assertEqual([n for n, _ in errors(new, old)], [1])
        self.assertFalse(errors(new, old, {'1': 'placement'}, {'1': ['placement']}))
        self.assertTrue(errors('First line\n[A]Second [G]line', old,
                               {'1': 'placement'}, {'1': ['placement']}))
        self.assertFalse(errors('[G] [C]\nFirst line\n[A]Second line', old))

    def test_deleted_refrain_and_changing_only_wrapping(self):
        verse = '[G]The opening line\n[D]A second sentence\n'
        chorus = '{comment: Chorus}\n[C]Come back again\n[F]Sing along with me\n'
        old = verse + chorus + verse + chorus
        self.assertTrue(any('Repeated passage' in m for _, m in errors(verse + chorus + verse, old)))
        self.assertFalse(errors(old.replace('again\n', 'again '), old))

    def test_equal_frequency_endings_have_no_majority(self):
        phrase = '[A]We [D]sing [G]again'
        self.assertFalse(ck.issues((phrase + ' [Em]\n' + phrase + '\n') * 3))

    def test_short_repeat_without_a_second_reference(self):
        score = '[G]Zpívejme!\nZpívejme!'
        self.assertIn('repeat:1', ck.reader_checks(score, {}, {})['2'])
        self.assertTrue(errors(score))
        self.assertFalse(errors('[G]Zpívejme!\n[C] [D]\nZpívejme!'))

    def test_chart_regression_and_explicit_rewrite_are_scoped_to_one_change(self):
        old = '[D] [G] [A] [*2×]\n{start_of_tab}\n[C]----\n{end_of_tab}'
        new = old.replace('[G] ', '')
        self.assertEqual(gate.chord_count(old), 3)
        message = errors(new, old)[0][1]
        self.assertIn('Fewer playable', message)
        approval = {message.split('(')[-1].rstrip(')'): 'Removed duplicate change'}
        self.assertFalse(errors(new, old, verified=approval))
        self.assertTrue(errors(new.replace('[D]', '[F]'), old, verified=approval))

    def test_single_deleted_chord_in_every_real_score(self):
        # Mutate in memory. Prefer lyrics, then use a standalone grid for
        # chart-based songs. Exercise matching even when a score has no headings.
        files = list((ck.ROOT / 'ChordPro').glob('*.cho'))
        self.assertTrue(files)
        for path in files:
            with self.subTest(file=path.name):
                _, original = build.read_arrangement(path)
                rows = original.splitlines()
                target = next((n for n, key, tags, quiet in gate.lines(original)
                               if tags and not quiet and len(key) >= 6), None)
                n = target or next(i for i, row in enumerate(rows, 1)
                                   if gate.chord_count(row))
                rows[n-1] = ck.MARK.sub('', rows[n-1], count=1)
                findings = list(gate.regressions(original, '\n'.join(rows), {}))
                self.assertIn('Fewer playable', findings[0][1])
                if target:
                    self.assertTrue(any(line == n and 'same lyric' in message
                                        for line, message in findings))

    def test_auto_question_alone_does_not_authorize_an_omission(self):
        score = '[D]Intro\n\nFirst words\nSecond line'
        review = ck.reader_checks(score, {}, {})
        self.assertTrue(errors(score, review=review))
        self.assertFalse(errors(score, manual={'3': 'missing'}, review=review))
        self.assertTrue(errors(score, manual={'3': 'missing'}, review={}))
        self.assertTrue(errors('[G]Words\n[Am D7]More words'))
        self.assertTrue(errors('Without accompaniment anywhere'))

    def test_real_repeats_are_present_with_chords(self):
        # Independent assertions on the source, without hard-coding line numbers.
        for file, count in [('Lucie - Medvídek.cho', 3),
                            ('Michal Tučný - Báječná ženská.cho', 3),
                            ('Olympic - Dej mi víc své lásky (kapo 2).cho', 2),
                            ('Red Hot Chili Peppers - Californication.cho', 5),
                            ('Spirituál kvintet - Starý příběh.cho', 3)]:
            with self.subTest(file=file):
                _, text = build.read_arrangement(ck.ROOT / 'ChordPro' / file)
                opening = text.split('{comment: Refrén}\n', 1)[1].splitlines()[:2]
                self.assertTrue(all(ck.MARK.search(line) for line in opening))
                self.assertGreaterEqual(text.count('\n'.join(opening)), count)
                self.assertFalse(list(ck.section_omissions(text.splitlines())))
