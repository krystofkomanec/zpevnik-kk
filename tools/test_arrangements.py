"""Regression checks for independent PDF columns and ChordPro notation."""
import unittest

import check_arrangements as ck
from check_arrangements import issues
from import_pdf import align, chord_row, reading_order


class ConversionTests(unittest.TestCase):
    def test_section_coverage_keeps_charts_local_to_their_section(self):
        rows = ['[D]Intro', '{comment: 2. sloka}', 'First line', '', 'Second line',
                '{comment: Refrén}', '[G] [D]', 'One', 'Two',
                '{comment: Chorus}', '[*2×]', 'Three', 'Four']
        self.assertEqual(list(ck.chordless_sections(rows)), [2, 10])
        rows[2] = '[N.C.] One'
        rows[-1] = 'Last [Am]line'
        self.assertEqual(list(ck.chordless_sections(rows)), [])

    def test_isolated_refrain_cues_are_not_complete_choruses(self):
        for cue in ('R:', '2x Refrén', '2× Ref.', 'CHORUS', 'Refrén 2×'):
            with self.subTest(cue=cue):
                score = '[G]Intro\n\n' + cue + '\n'
                self.assertIn('section', ck.reader_checks(score, {}, {})['3'])
        self.assertIn((3, ck.CUE), issues('[G]Intro\n{comment: Refrén}\n2x'))
        for text in ('R: [G]Sing', '{comment: Refrén}\n[C]Sing',
                     'CHORUS\n[C]Sing', '[D]Intro\n2x',
                     '[G]Chorus', '{start_of_tab}\nR:\n{end_of_tab}'):
            self.assertNotIn(ck.CUE, [m for _, m in issues(text)])

    def test_short_chordless_chorus_but_not_chart_or_rest(self):
        prefix = '[D]Longer introduction\n{comment: Refrén}\n'
        self.assertIn((3, ck.STANZA), issues(prefix + 'Hej\nHou'))
        for lead in ('[G] [D]\n', '[N.C.]\n'):
            self.assertNotIn(ck.STANZA, [m for _, m in issues(prefix + lead + 'Hej\nHou')])

    def test_two_columns_remain_in_reading_order(self):
        words = [(y, x, x+20, label) for y in range(10, 70, 10)
                 for x, label in ((30, "left"), (95, "side"), (320, "right"), (390, "side"))]
        rows = reading_order(words, 600, 3)
        self.assertEqual([row[0][2] for row in rows], ["left"]*6 + ["right"]*6)

    def test_right_aligned_chords_do_not_create_a_column(self):
        words = [(y, x, x+6, label) for y in range(10, 70, 10)
                 for x, label in ((30, "G"), (320, "C"))]
        self.assertEqual(len(reading_order(words, 600, 3)), 6)

    def test_trailing_chords_keep_their_order(self):
        self.assertEqual(align([(10,30,"word")], [(45,"A"),(60,"G")]), "word[A][G]")
        self.assertEqual(align([(10,30,"word")],
                               [(10,"D"),(30,"Am"),(42,"Em"),(57,"D"),(60,"C"),(68,"D")]),
                         "[D]word[Am][Em][D][C][D]")

    def test_isolated_chord_permutation_is_a_question_not_an_automatic_correction(self):
        phrase = '[C]Another ending'
        first, last = phrase + '[Am][G]', phrase + '[G][Am]'
        def prompts(*rows):
            return ck.reader_checks('\n\n'.join(rows), {}, {})
        self.assertEqual(prompts(first, first, last), {'5': ['variant:1']})
        self.assertFalse(prompts(first, last))
        self.assertFalse(prompts(first, last, first, last))
        self.assertFalse(prompts(first, first, first))

    def test_counted_chords_keep_their_printed_anchors(self):
        chords = chord_row([(10, 16, "E5"), (40, 46, "C5"), (50, 60, "(2)")])
        self.assertEqual(align([(10, 30, "one"), (40, 65, "two")], chords),
                         "[E5]one [C5][*2×]two")
        self.assertFalse(chord_row([(10, 20, "(2)")]))

    def test_source_debris_is_reported_by_line(self):
        self.assertEqual([n for n,_ in issues("text https://example.org/song\nG D Am lyric")], [1, 2])
        self.assertFalse(issues("{start_of_tab}\ne|--0--2--3--|\n{end_of_tab}\n[G] [D] [Am]"))


class ReviewTests(unittest.TestCase):
    def test_passage_scan_includes_short_paragraphs_and_partial_sections(self):
        rows = ['[D]Intro', '', 'Hej', 'Hou', '', '{comment: Verse}',
                '[C]First', 'Second', 'Third', 'Fourth',
                '', 'Fifth', '', '{comment: Chorus}', 'Again...']
        self.assertEqual(list(ck.bare_passages(rows)), [(3, 4), (8, 10), (12, 12), (15, 15)])
        self.assertIn('missing', ck.reader_checks('\n'.join(rows), {}, {})['3'])

    def test_passage_scan_respects_charts_tabs_and_spoken_sections(self):
        rows = ['{comment: Rap}', '[Am]Words', 'One', 'Two', 'Three', '',
                'More words', 'Still spoken', '{comment: Sloka}', '[G] [D]',
                'First', 'Second', 'Third', '{sot}', 'Strings', 'More strings', '{eot}',
                '{comment: Refrén}', 'Back to singing']
        self.assertEqual(list(ck.bare_passages(rows)), [(19, 19)])
        self.assertEqual(ck.reader_checks('\n'.join(rows), {}, {}), {'19': ['missing']})

    def test_reader_hints_respect_verification_and_content_changes(self):
        text = 'sing[C][D]ing'
        signature = ck.review_signature([text], 1, ck.SPACING)
        extra = {'hash': ck.hashlib.sha256(text.encode()).hexdigest(), 'lines': {'1': 'overlap'}}
        self.assertEqual(ck.reader_checks(text, {signature: 'Intentional'}, extra), {'1': ['overlap']})
        self.assertEqual(ck.reader_checks(text + ' now', {signature: 'Intentional'}, extra), {'1': ['gap']})
        self.assertEqual(ck.reader_checks('[G]singing', {}, extra), {})

    def test_bad_brackets_and_multiple_chords(self):
        for line, message in [("[A][D", ck.BROKEN), ("[[G]]", ck.BROKEN),
                              ("[ G D C ]", ck.PACKED), ("[C(add9]", ck.INVALID),
                              ("[So] fill", ck.INVALID), ("[Fm#]", ck.INVALID),
                              ("[*2×]lyrics", ck.COUNT_ERROR)]:
            with self.subTest(line=line):
                self.assertIn((1, message), issues(line))

    def test_czech_chords_slash_bass_grids_and_repeats(self):
        self.assertFalse(issues("[Hmi] [D/Fis] [Es] [B] [Asus4] [C(add9)]\n"
                                "[C][*2×]Sing it [N.C.]softly\n[G]    |[C]    |[D]"))

    def test_ocr_and_mixed_case_chords(self):
        for row in ("f#mi let us begin", "C#mE [G]sing", "A d E", "Am, D7"):
            self.assertIn((1, ck.RAW), issues(row))
        self.assertFalse(issues("A long way [Am]away\nAm I there yet?"))

    def test_watermarks_and_tab_fragments(self):
        self.assertIn((1, ck.HEADER), issues("by Artist G GUITAR"))
        self.assertIn((1, ck.HEADER), issues("lyrics on YouSongs.cz"))
        self.assertTrue(issues("--|"))
        self.assertFalse(issues("{sot}\n[ G D C ]\n--|\n{eot}"))
        self.assertIn((1, ck.TAB_END), issues("{start_of_tab}\n[ G D C ]"))

    def test_repeated_pair_and_partial_loss(self):
        full = "[A]Here [C]we [D]go again\n"
        pair = full + "[G]On the [Em]road again\nHere we go again\nOn the road again"
        self.assertIn((3, ck.REPEAT + " (compare line 1)"), issues(pair))
        self.assertIn((4, ck.REPEAT + " (compare line 2)"), issues(pair))
        partial = full * 2 + "[A]Here we [D]go again"
        self.assertIn((3, ck.PARTIAL + " (compare line 1)"), issues(partial))
        self.assertFalse(issues(full * 2 + "[F]Here we [G]go again"))

    def test_rem_does_not_hide_a_chordless_refrain(self):
        # The old Baroko conversion used "Rem" as an ambiguous heading.
        text = ("{comment: Rem}\nWe are going home\n"
                "{comment: Refrén}\n[F]We are [C]going [Dmi]home[B]\n")
        self.assertIn((2, ck.REPEAT + " (compare line 4)"), issues(text))
        self.assertEqual(ck.reader_checks(text, {}, {}), {"2": ["repeat:4"]})
        self.assertFalse(issues(text.replace("Rem", "Bez akordů")))

    def test_intentional_silence_and_short_repeats(self):
        self.assertFalse(issues("[G]Hey [D]you\nHey you\n[G] [D]\nHere we go again"))
        self.assertFalse(issues("[A]Here [C]we [D]go again\n" * 2 + "{comment: Spoken}\nHere we go again"))

    def test_chordless_song_and_long_passage(self):
        lines = "We sing along together\n" * 6
        self.assertIn((1, ck.NO_CHORDS), issues(lines))
        self.assertIn((2, ck.RUN + " (lines 2–7)"), issues("[A]Intro\n" + lines))
        self.assertFalse(issues("[A]Intro\n{comment: Bez akordů}\n" + lines))

    def test_missing_stanza_in_both_directions_with_blank_lines(self):
        full = '{comment: 2. sloka}\n[G]Slova druhé sloky\n\n[C]A další řádek\n'
        bare = '{comment: 1. sloka}\nSlova první sloky\n\nNa jinou notu\n'
        self.assertIn((2, ck.STANZA + ' (compare line 6)'), issues(bare + full))
        self.assertIn(6, [n for n, _ in issues(full + bare)])

    def test_joined_and_split_refrains(self):
        joined = '[G]Píseň na cestu [D]až do rána\n\n'
        split = 'Pisen na cestu\naž do rána'
        self.assertIn((3, ck.REPEAT + ' (compare line 1)'), issues(joined + split))
        self.assertIn((4, ck.REPEAT + ' (compare line 1)'),
                      issues('[G]Píseň na cestu\n[D]až do rána\n\nPisen na cestu až do rána'))

    def test_variation_grid_and_end_cue(self):
        full = '[C]We sing this [D]song again\n'
        variant = '[C]We sing this [G]song again'
        self.assertEqual(ck.reader_checks(full*2 + variant, {}, {}), {'3': ['variant:1']})
        self.assertFalse(issues(full*2 + '[G] [D]\nWe sing this song again'))
        self.assertIn((2, ck.EMPTY), issues(full + '{comment: Chorus}\n{language: en}'))

    def test_unlabelled_two_line_gap_and_near_match(self):
        score = '[G]První slova\n\nDlouhý řádek první sloky\nDalší řádek, úplně bez akordů'
        self.assertIn((3, ck.STANZA), issues(score))
        near = '[A]Slunce vyšlo, [D]a my budeme zpívat\nSlunce vyšlo a my budem zpívat'
        self.assertIn((2, ck.REPEAT + ' (compare line 1)'), issues(near))

    def test_cues_notes_and_explicit_rests(self):
        for intro in ('[N.C.]Singing alone', 'NOTE: Guitar fingering'):
            lines = intro + '\nSome words without symbols\nMore words without symbols\n[G]Now play'
            self.assertFalse(issues(lines))
        self.assertIn((2, 'Unexpanded verse reference'), issues('[G]Here\n=1. ... again'))

    def test_alignment_and_padded_lyrics(self):
        self.assertIn((1, ck.SPACING), issues("sing[C][D]ing"))
        self.assertIn((1, ck.CLUSTER), issues("One more time[A][B][C][D][E][F]"))
        self.assertIn((1, ck.PADDED), issues("[G]        Hello there"))
        self.assertIn((1, ck.SPLIT), issues("Here we walk[D]\ndown"))
        self.assertFalse(issues("[G] [A] [C] [D] [C] [D]\n[Am]sing[D]ing"))

    def test_word_spacing_needs_two_matching_references(self):
        base = "[G]Here we are again\n"
        variant = "[G]Herewe are again"
        self.assertFalse(issues(base + variant))
        self.assertIn((3, ck.JOIN + " (compare line 1)"), issues(base * 2 + variant))

    def test_section_headings_and_images(self):
        self.assertIn((1, ck.EMPTY), issues("{comment: 1. sloka}\n\n{comment: Refrén}"))
        self.assertFalse(issues('{comment: Verse}\n{image: src="tabs/x.png"}'))
        self.assertIn((3, ck.EMPTY), issues('{comment: Intro}\n{image: src="tabs/x.png"}\n{comment: Verse}'))

    def test_advisory_signals_leave_import_validation_unchanged(self):
        self.assertIsNone(ck.notation_issue("a[G][D]gain"))
        self.assertIn((1, ck.SPACING), issues("a[G][D]gain"))


if __name__ == "__main__":
    unittest.main()
