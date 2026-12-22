# Arrangement checks

Reader questions before grouping repeated lines: 937 rows in 313 arrangements.
Empty or abbreviated verse and chorus openings: 0.
The release check also compares chord changes and repeated passages to the previous published library.

Multi-line verses and choruses without accompaniment: 0 in 0 arrangements.
Counts explicit section headings only. Separate chord charts and explicit rests are allowed.

Additional coverage scan: 11 passages in 10 arrangements.
Checks short named sections, unlabelled paragraphs and runs of three or more lines. These are review candidates, including possible instructions and sustained chords.

Checked 602 arrangements. Review 61 of them against the source sheets.
Candidate lines: 99

This list covers source rules. The reader also shows score-specific questions and rendered spacing issues from `tools/review-hints.json`.

A line can trigger more than one check. Repeated passages may deliberately change harmony, and a chord grid may apply to several verses. Verify the source before changing any song.

Run `python3 tools/check_arrangements.py` to refresh this list. After building, run `python3 tools/check_release.py` to check for regressions and `node tools/check_layout.cjs` after building the HTML to measure the rendered score separately.

## Notation and conversion (0)


## Spacing and alignment (41)

- [Cop - Pár minut, line 7](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Cop%20-%20P%C3%A1r%20minut.cho#L7) — Long trailing chord run on a lyric line
- [Cop - Pár minut, line 15](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Cop%20-%20P%C3%A1r%20minut.cho#L15) — Long trailing chord run on a lyric line
- [Cop - Pár minut, line 23](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Cop%20-%20P%C3%A1r%20minut.cho#L23) — Long trailing chord run on a lyric line
- [Cop - Pár minut, line 31](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Cop%20-%20P%C3%A1r%20minut.cho#L31) — Long trailing chord run on a lyric line
- [Cop - Pár minut, line 35](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Cop%20-%20P%C3%A1r%20minut.cho#L35) — Long trailing chord run on a lyric line
- [Cop - Pár minut, line 39](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Cop%20-%20P%C3%A1r%20minut.cho#L39) — Long trailing chord run on a lyric line
- [Druhá tráva - Letní romance, line 30](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Druh%C3%A1%20tr%C3%A1va%20-%20Letn%C3%AD%20romance.cho#L30) — Consecutive chords may split a sung word or create a large gap
- [Druhá tráva - Letní romance, line 48](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Druh%C3%A1%20tr%C3%A1va%20-%20Letn%C3%AD%20romance.cho#L48) — Consecutive chords may split a sung word or create a large gap
- [František Sahula - Stíny na duši, line 13](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Franti%C5%A1ek%20Sahula%20-%20St%C3%ADny%20na%20du%C5%A1i.cho#L13) — Long trailing chord run on a lyric line
- [František Sahula - Stíny na duši, line 24](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Franti%C5%A1ek%20Sahula%20-%20St%C3%ADny%20na%20du%C5%A1i.cho#L24) — Long trailing chord run on a lyric line
- [Janek Ledecký - Proklínám, line 22](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Janek%20Ledeck%C3%BD%20-%20Prokl%C3%ADn%C3%A1m.cho#L22) — Consecutive chords may split a sung word or create a large gap
- [Jaromír Nohavica - Dokud se zpívá, line 18](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Jarom%C3%ADr%20Nohavica%20-%20Dokud%20se%20zp%C3%ADv%C3%A1.cho#L18) — Consecutive chords may split a sung word or create a large gap
- [Jaromír Nohavica - Dokud se zpívá, line 28](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Jarom%C3%ADr%20Nohavica%20-%20Dokud%20se%20zp%C3%ADv%C3%A1.cho#L28) — Consecutive chords may split a sung word or create a large gap
- [Jaromír Nohavica - Dokud se zpívá, line 38](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Jarom%C3%ADr%20Nohavica%20-%20Dokud%20se%20zp%C3%ADv%C3%A1.cho#L38) — Consecutive chords may split a sung word or create a large gap
- [Jiří Schelinger - Holubí dům, line 16](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Ji%C5%99%C3%AD%20Schelinger%20-%20Holub%C3%AD%20d%C5%AFm.cho#L16) — Consecutive chords may split a sung word or create a large gap
- [Jiří Schelinger - Holubí dům, line 32](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Ji%C5%99%C3%AD%20Schelinger%20-%20Holub%C3%AD%20d%C5%AFm.cho#L32) — Consecutive chords may split a sung word or create a large gap
- [Jiří Schelinger - Holubí dům, line 42](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Ji%C5%99%C3%AD%20Schelinger%20-%20Holub%C3%AD%20d%C5%AFm.cho#L42) — Consecutive chords may split a sung word or create a large gap
- [Kabát - Na sever, line 13](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Kab%C3%A1t%20-%20Na%20sever.cho#L13) — Long trailing chord run on a lyric line
- [Keks - Víš, line 20](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Keks%20-%20V%C3%AD%C5%A1.cho#L20) — Consecutive chords may split a sung word or create a large gap
- [Michal Tučný a Tučňáci - Účty (Jak to doopravdy bylo s Babinským), line 11](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Michal%20Tu%C4%8Dn%C3%BD%20a%20Tu%C4%8D%C5%88%C3%A1ci%20-%20%C3%9A%C4%8Dty%20%28Jak%20to%20doopravdy%20bylo%20s%20Babinsk%C3%BDm%29.cho#L11) — Consecutive chords may split a sung word or create a large gap
- [Monty Python - Always look on the bright Side of Life, line 9](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Monty%20Python%20-%20Always%20look%20on%20the%20bright%20Side%20of%20Life.cho#L9) — Consecutive chords may split a sung word or create a large gap
- [Mulholland Drive, line 46](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Mulholland%20Drive.cho#L46) — Long trailing chord run on a lyric line
- [Oasis - Don’t Look Back in Anger, line 34](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Oasis%20-%20Don%E2%80%99t%20Look%20Back%20in%20Anger.cho#L34) — Long trailing chord run on a lyric line
- [Pavel Žalman Lohonka - Jdem zpátky do lesů, line 18](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Pavel%20%C5%BDalman%20Lohonka%20-%20Jdem%20zp%C3%A1tky%20do%20les%C5%AF.cho#L18) — Consecutive chords may split a sung word or create a large gap
- [Pavel Žalman Lohonka - Jdem zpátky do lesů, line 20](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Pavel%20%C5%BDalman%20Lohonka%20-%20Jdem%20zp%C3%A1tky%20do%20les%C5%AF.cho#L20) — Consecutive chords may split a sung word or create a large gap
- [Pavel Žalman Lohonka - Jdem zpátky do lesů, line 34](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Pavel%20%C5%BDalman%20Lohonka%20-%20Jdem%20zp%C3%A1tky%20do%20les%C5%AF.cho#L34) — Consecutive chords may split a sung word or create a large gap
- [Pavel Žalman Lohonka - Jdem zpátky do lesů, line 36](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Pavel%20%C5%BDalman%20Lohonka%20-%20Jdem%20zp%C3%A1tky%20do%20les%C5%AF.cho#L36) — Consecutive chords may split a sung word or create a large gap
- [Pink Floyd - Comfortably Numb, line 70](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Pink%20Floyd%20-%20Comfortably%20Numb.cho#L70) — Consecutive chords may split a sung word or create a large gap
- [Samson - Už to nenapravím, line 6](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Samson%20-%20U%C5%BE%20to%20nenaprav%C3%ADm.cho#L6) — Consecutive chords may split a sung word or create a large gap
- [Samson - Už to nenapravím, line 21](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Samson%20-%20U%C5%BE%20to%20nenaprav%C3%ADm.cho#L21) — Consecutive chords may split a sung word or create a large gap
- [Samson - Už to nenapravím, line 36](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Samson%20-%20U%C5%BE%20to%20nenaprav%C3%ADm.cho#L36) — Consecutive chords may split a sung word or create a large gap
- [Spirituál kvintet - Pískající cikán, line 12](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Spiritu%C3%A1l%20kvintet%20-%20P%C3%ADskaj%C3%ADc%C3%AD%20cik%C3%A1n.cho#L12) — Consecutive chords may split a sung word or create a large gap
- [Spirituál kvintet - Pískající cikán, line 18](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Spiritu%C3%A1l%20kvintet%20-%20P%C3%ADskaj%C3%ADc%C3%AD%20cik%C3%A1n.cho#L18) — Consecutive chords may split a sung word or create a large gap
- [Spirituál kvintet - Pískající cikán, line 24](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Spiritu%C3%A1l%20kvintet%20-%20P%C3%ADskaj%C3%ADc%C3%AD%20cik%C3%A1n.cho#L24) — Consecutive chords may split a sung word or create a large gap
- [Spirituál kvintet - Pískající cikán, line 30](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Spiritu%C3%A1l%20kvintet%20-%20P%C3%ADskaj%C3%ADc%C3%AD%20cik%C3%A1n.cho#L30) — Consecutive chords may split a sung word or create a large gap
- [Spirituál kvintet - Pískající cikán, line 36](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Spiritu%C3%A1l%20kvintet%20-%20P%C3%ADskaj%C3%ADc%C3%AD%20cik%C3%A1n.cho#L36) — Consecutive chords may split a sung word or create a large gap
- [Spirituál kvintet - Pískající cikán, line 42](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Spiritu%C3%A1l%20kvintet%20-%20P%C3%ADskaj%C3%ADc%C3%AD%20cik%C3%A1n.cho#L42) — Consecutive chords may split a sung word or create a large gap
- [Spirituál kvintet - Růžička, line 48](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Spiritu%C3%A1l%20kvintet%20-%20R%C5%AF%C5%BEi%C4%8Dka.cho#L48) — Consecutive chords may split a sung word or create a large gap
- [Táborové písně - Hvězda na vrbě, line 16](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/T%C3%A1borov%C3%A9%20p%C3%ADsn%C4%9B%20-%20Hv%C4%9Bzda%20na%20vrb%C4%9B.cho#L16) — Consecutive chords may split a sung word or create a large gap
- [Čechomor - Tady jsem doma, line 18](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/%C4%8Cechomor%20-%20Tady%20jsem%20doma.cho#L18) — Long trailing chord run on a lyric line
- [Čechomor - Tady jsem doma, line 34](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/%C4%8Cechomor%20-%20Tady%20jsem%20doma.cho#L34) — Long trailing chord run on a lyric line

## Compare accompaniment with the source (58)

- [+44 - No, It Isn’t, line 36](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/%2B44%20-%20No%2C%20It%20Isn%E2%80%99t.cho#L36) — Check missing accompaniment in a stanza
- [Alex Clare - Too Close, line 28](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Alex%20Clare%20-%20Too%20Close.cho#L28) — Repeated lyric has fewer chord changes (compare line 52)
- [Alex Clare - Too Close, line 66](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Alex%20Clare%20-%20Too%20Close.cho#L66) — Repeated lyric has fewer chord changes (compare line 52)
- [Anna K. - Nebe, line 32](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Anna%20K.%20-%20Nebe.cho#L32) — Check missing accompaniment in a stanza
- [Biffy Clyro - Opposite, line 36](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Biffy%20Clyro%20-%20Opposite.cho#L36) — Different harmony in an otherwise repeated passage (compare line 32)
- [Bratři Ryvolové - Odjíždím, line 62](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Brat%C5%99i%20Ryvolov%C3%A9%20-%20Odj%C3%AD%C5%BEd%C3%ADm.cho#L62) — Repeated lyric has fewer chord changes (compare line 18)
- [Chinaski - Dobrák od kosti, line 29](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Chinaski%20-%20Dobr%C3%A1k%20od%20kosti.cho#L29) — Check missing accompaniment in a stanza
- [Chinaski - Schody, line 17](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Chinaski%20-%20Schody.cho#L17) — Repeated lyric has fewer chord changes (compare line 25)
- [David Stypka - Jericho, line 16](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/David%20Stypka%20-%20Jericho.cho#L16) — Repeated lyric has fewer chord changes (compare line 31)
- [Druhá tráva - Návrat, line 14](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Druh%C3%A1%20tr%C3%A1va%20-%20N%C3%A1vrat.cho#L14) — Repeated lyric has fewer chord changes (compare line 11)
- [Druhá tráva - Návrat, line 29](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Druh%C3%A1%20tr%C3%A1va%20-%20N%C3%A1vrat.cho#L29) — Repeated lyric has fewer chord changes (compare line 11)
- [Druhá tráva - Návrat, line 44](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Druh%C3%A1%20tr%C3%A1va%20-%20N%C3%A1vrat.cho#L44) — Repeated lyric has fewer chord changes (compare line 11)
- [Ed Sheeran - I See Fire, line 101](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Ed%20Sheeran%20-%20I%20See%20Fire.cho#L101) — Different harmony in an otherwise repeated passage (compare line 56)
- [Elton John - Your Song, line 65](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Elton%20John%20-%20Your%20Song.cho#L65) — Different harmony in an otherwise repeated passage (compare line 33)
- [Glass Animals - Heat Waves, line 103](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Glass%20Animals%20-%20Heat%20Waves.cho#L103) — Different harmony in an otherwise repeated passage (compare line 14)
- [Goo Goo Dolls - Iris, line 75](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Goo%20Goo%20Dolls%20-%20Iris.cho#L75) — Repeated lyric has fewer chord changes (compare line 23)
- [Karel Kryl - Anděl, line 20](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Karel%20Kryl%20-%20And%C4%9Bl.cho#L20) — Different harmony in an otherwise repeated passage (compare line 19)
- [Marsyas - Zmrzlinář, line 22](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Marsyas%20-%20Zmrzlin%C3%A1%C5%99.cho#L22) — Check missing accompaniment in a stanza (compare line 7)
- [Marsyas - Zmrzlinář, line 31](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Marsyas%20-%20Zmrzlin%C3%A1%C5%99.cho#L31) — Check missing accompaniment in a stanza
- [Marsyas - Zmrzlinář, line 35](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Marsyas%20-%20Zmrzlin%C3%A1%C5%99.cho#L35) — Check missing accompaniment in a stanza
- [Matthew and the Atlas - I Will Remain, line 41](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Matthew%20and%20the%20Atlas%20-%20I%20Will%20Remain.cho#L41) — Check missing accompaniment in a stanza (compare line 48)
- [Mulholland Drive, line 52](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Mulholland%20Drive.cho#L52) — Different harmony in an otherwise repeated passage (compare line 23)
- [No Doubt - Don’t Speak, line 28](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/No%20Doubt%20-%20Don%E2%80%99t%20Speak.cho#L28) — Different harmony in an otherwise repeated passage (compare line 24)
- [No Doubt - Don’t Speak, line 71](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/No%20Doubt%20-%20Don%E2%80%99t%20Speak.cho#L71) — Repeated lyric has fewer chord changes (compare line 24)
- [Oasis - Champagne Supernova, line 90](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Oasis%20-%20Champagne%20Supernova.cho#L90) — Different harmony in an otherwise repeated passage (compare line 11)
- [Oasis - Stop Crying Your Heart Out, line 36](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Oasis%20-%20Stop%20Crying%20Your%20Heart%20Out.cho#L36) — Different harmony in an otherwise repeated passage (compare line 17)
- [Ozzy Osbourne - Mama, I’m Coming Home, line 38](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Ozzy%20Osbourne%20-%20Mama%2C%20I%E2%80%99m%20Coming%20Home.cho#L38) — Different harmony in an otherwise repeated passage (compare line 63)
- [Passenger - Let Her Go, line 18](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Passenger%20-%20Let%20Her%20Go.cho#L18) — Repeated lyric has fewer chord changes (compare line 62)
- [Queen - I Want It All, line 48](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Queen%20-%20I%20Want%20It%20All.cho#L48) — Different harmony in an otherwise repeated passage (compare line 24)
- [Rise Against - Swing Life Away, line 70](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Rise%20Against%20-%20Swing%20Life%20Away.cho#L70) — Repeated lyric has fewer chord changes (compare line 67)
- [Rybičky 48 - Slibuju že nebudu pít, line 73](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Rybi%C4%8Dky%2048%20-%20Slibuju%20%C5%BEe%20nebudu%20p%C3%ADt.cho#L73) — Different harmony in an otherwise repeated passage (compare line 28)
- [Sam Fender - Hypersonic Missiles, line 65](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Sam%20Fender%20-%20Hypersonic%20Missiles.cho#L65) — Repeated lyric has fewer chord changes (compare line 25)
- [Simple Plan - Welcome To My Life, line 68](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Simple%20Plan%20-%20Welcome%20To%20My%20Life.cho#L68) — Different harmony in an otherwise repeated passage (compare line 24)
- [Skillet - Lucy, line 39](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Skillet%20-%20Lucy.cho#L39) — Different harmony in an otherwise repeated passage (compare line 67)
- [Stu Larsen - San Francisco, line 21](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Stu%20Larsen%20-%20San%20Francisco.cho#L21) — Different harmony in an otherwise repeated passage (compare line 22)
- [Stu Larsen - San Francisco, line 68](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Stu%20Larsen%20-%20San%20Francisco.cho#L68) — Different harmony in an otherwise repeated passage (compare line 58)
- [Tenacious D - Beelzeboss, line 87](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Tenacious%20D%20-%20Beelzeboss.cho#L87) — Check missing accompaniment in a stanza (compare line 23)
- [Tenacious D - Beelzeboss, line 140](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Tenacious%20D%20-%20Beelzeboss.cho#L140) — Check missing accompaniment in a stanza (compare line 23)
- [The High Kings - The Parting Glass, line 12](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/The%20High%20Kings%20-%20The%20Parting%20Glass.cho#L12) — Different harmony in an otherwise repeated passage (compare line 16)
- [The Killers - Exitlude (verze 2), line 15](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/The%20Killers%20-%20Exitlude%20%28verze%202%29.cho#L15) — Different harmony in an otherwise repeated passage (compare line 23)
- [Traband - A loď pluje, line 11](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20A%20lo%C4%8F%20pluje.cho#L11) — Check missing accompaniment in a stanza
- [Traband - Dej mi, Bože, dobrou ženu, line 11](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Dej%20mi%2C%20Bo%C5%BEe%2C%20dobrou%20%C5%BEenu.cho#L11) — Check missing accompaniment in a stanza
- [Traband - Dušan, line 24](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Du%C5%A1an.cho#L24) — Check missing accompaniment in a stanza
- [Traband - Moji učitelé, line 41](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Moji%20u%C4%8Ditel%C3%A9.cho#L41) — Check missing accompaniment in a stanza
- [Traband - Na konci cesty, line 8](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Na%20konci%20cesty.cho#L8) — Different harmony in an otherwise repeated passage (compare line 5)
- [Traband - Paní z koloniálu, line 32](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Pan%C3%AD%20z%20koloni%C3%A1lu.cho#L32) — Check missing accompaniment in a stanza
- [Traband - Paní z koloniálu, line 41](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Pan%C3%AD%20z%20koloni%C3%A1lu.cho#L41) — Long lyric passage without chord markers (lines 41–48)
- [Traband - Partyzán, line 16](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Partyz%C3%A1n.cho#L16) — Long lyric passage without chord markers (lines 16–21)
- [Traband - Partyzán, line 32](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Partyz%C3%A1n.cho#L32) — Check missing accompaniment in a stanza
- [Traband - Ve stejném okamžiku, line 5](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Ve%20stejn%C3%A9m%20okam%C5%BEiku.cho#L5) — Check missing accompaniment in a stanza
- [Traband - Ve stejném okamžiku, line 13](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Ve%20stejn%C3%A9m%20okam%C5%BEiku.cho#L13) — Check missing accompaniment in a stanza
- [Traband - Ve stejném okamžiku, line 17](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Ve%20stejn%C3%A9m%20okam%C5%BEiku.cho#L17) — Check missing accompaniment in a stanza
- [Traband - Ve stejném okamžiku, line 24](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Ve%20stejn%C3%A9m%20okam%C5%BEiku.cho#L24) — Check missing accompaniment in a stanza
- [Traband - Ve stejném okamžiku, line 35](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Ve%20stejn%C3%A9m%20okam%C5%BEiku.cho#L35) — Check missing accompaniment in a stanza
- [Traband - Vetřelec, line 55](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Vet%C5%99elec.cho#L55) — Check missing accompaniment in a stanza (compare line 5)
- [Traband - Vetřelec, line 58](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Vet%C5%99elec.cho#L58) — Check missing accompaniment in a stanza (compare line 8)
- [Zdeněk Svěrák, Jaroslav Uhlíř - Ani k stáru, line 19](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Zden%C4%9Bk%20Sv%C4%9Br%C3%A1k%2C%20Jaroslav%20Uhl%C3%AD%C5%99%20-%20Ani%20k%20st%C3%A1ru.cho#L19) — Repeated lyric has fewer chord changes (compare line 18)
- [twenty one pilots - Heathens, line 53](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/twenty%20one%20pilots%20-%20Heathens.cho#L53) — Different harmony in an otherwise repeated passage (compare line 7)

## Verified against the supplied sheets

- [Anna K. - Nebe, line 51](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Anna%20K.%20-%20Nebe.cho#L51) — The source sustains one vowel across chord changes.
- [Kamelot - Amulet, line 23](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Kamelot%20-%20Amulet.cho#L23) — Confirmed during play. Keep the adjacent C and Cmaj7 in this word.
- [Kamelot - Amulet, line 25](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Kamelot%20-%20Amulet.cho#L25) — Confirmed during play. Keep the adjacent C and Cmaj7 in this word.
- [Lady Gaga & Bradley Cooper - Shallow, line 57](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Lady%20Gaga%20%26%20Bradley%20Cooper%20-%20Shallow.cho#L57) — The bridge sustains one sung vowel across these chords.
- [Oasis - Stop Crying Your Heart Out, line 51](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Oasis%20-%20Stop%20Crying%20Your%20Heart%20Out.cho#L51) — The two lines describe an alternate electric guitar arrangement.
- [Sheryl Crow - If It Makes You Happy, line 61](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Sheryl%20Crow%20-%20If%20It%20Makes%20You%20Happy.cho#L61) — Fingering instructions for C*, outside the sung text.
- [Traband - Paní z koloniálu, line 48](https://github.com/krystofkomanec/zpevnik-kk/blob/main/ChordPro/Traband%20-%20Pan%C3%AD%20z%20koloni%C3%A1lu.cho#L48) — The source deliberately prints the shopping request as one continuous word.
