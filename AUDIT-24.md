# Kontrola doprovodu ve všech 602 skladbách

Srovnání vydání 48 (knihovna 23) a knihovny 24. Změnil se zápis 241 skladeb. Názvy, interpreti, pořadí a identifikátory zůstaly zachované.

| Co kontrolujeme | Knihovna 23 | Knihovna 24 |
|---|---:|---:|
| Skladby zcela bez akordů | 2 | 0 |
| Výslovně označené víceřádkové sloky a refrény bez doprovodu | 0 | 0 |
| Prázdné nebo zkrácené začátky slok a refrénů | 18 ve 13 skladbách | 0 |
| Pasáže k prověření podle rozšířené kontroly | 354 ve 166 skladbách | 1 pokyn ke hmatu |
| Řádky k prověření podle pravidel příslušné verze v ARRANGEMENT-CHECKS.md | 541 ve 233 skladbách | 74 ve 46 skladbách |

Původní údaj o nulovém počtu prázdných slok zahrnoval jen výslovně označené delší části. Rozšířená kontrola běžela nad oběma knihovnami. Hledá i krátké pojmenované části, odstavce bez nadpisu a souvislé úseky alespoň tří řádků. Zohledňuje samostatné rozpisy akordů, pauzy a mluvené úseky. Každý nález může znamenat také držený akord nebo pokyn pro hráče.

## Proč předchozí kontroly nestačily

- Kontrola nejprve odstranila krátké řádky a interpunkci. Zápisy jako „. . .“, „(2x)“ a „*:“ pak neměla s čím porovnat. Teď kontroluje i samotný začátek oddílu. Refrény v písních Medvídek, Báječná ženská a Californication jsou rozepsané podle původního zápisu v téže skladbě.
- Report jen vypisoval nálezy. Před sestavením APK se nyní porovnává počet akordů, doprovod u stejných řádků i výskyty opakovaných dvojic řádků s posledním vydáním. Nevyřešená mezera musí mít výslovnou poznámku k ověření nebo doloženou výjimku. Ztracené značky, překryvy a ořezy při kontrole rozložení zastaví vydání.
- Změna jediného znaku mohla vyřadit všechny ruční otázky ke skladbě. Sestavení teď ohlásí zastaralé přiřazení a zastaví se. Nová místní potvrzení bez osobní poznámky přežijí posun řádku, pokud se shodují text včetně akordů, okolní řádky, druh otázky a případná předloha. Starší potvrzení bez těchto údajů a vlastní poznámky zůstávají u původní revize.
- Regresní test smaže v paměti jeden akord z každé skladby. V 600 skladbách zkouší doprovod přímo v textu, u dalších dvou samostatný rozpis. Samostatné testy hlídají i přesun akordu na jiný řádek při nezměněném součtu a vypuštění opakovaného refrénu.

## Co ověřit při hraní

U shodných opakování se doprovod přenesl podle odpovídající pasáže. Kde se text, délka nebo rytmus liší, jde místy o odhad. Ve 181 z 241 upravených skladeb zůstala alespoň jedna otázka na harmonii, tóninu, držení nebo přesné umístění akordu. Hudební správnost všech návrhů vyžaduje kontrolu při hraní.

V celé knihovně se před započtením osobních potvrzení zobrazuje 851 skupin otázek ve 312 skladbách. Zpěvník slučuje opakované výskyty a zahrnuje i ruční poznámky, nejisté akordy, převod textu a rozestupy. Počty z tabulky se proto nesčítají. Konkrétní řádky automatické kontroly uvádí [přehled nálezů](ARRANGEMENT-CHECKS.md).

### Jak jsme zpracovali původních 11 pasáží

První řádek tabulky je vysvětlení hmatu. U dalších deseti pasáží v devíti písních je navrženo držení posledního akordu do další změny. Tato varianta má vlastní otazník. Zůstává k ověření při hraní. Čísla odkazují na zdrojové soubory knihovny 24.

| Skladba | Řádky | Původní důvod kontroly |
|---|---|---|
| [If It Makes You Happy](ChordPro/Sheryl%20Crow%20-%20If%20It%20Makes%20You%20Happy.cho#L61) | 61–63 | Pokyn ke hmatu C*, bez otazníku |
| [No, It Isn’t](ChordPro/%2B44%20-%20No%2C%20It%20Isn%E2%80%99t.cho#L36) | 36 | Nedokončená fráze |
| [Nebe](ChordPro/Anna%20K.%20-%20Nebe.cho#L32) | 32–33 | Krátký pěvecký vstup |
| [Dobrák od kosti](ChordPro/Chinaski%20-%20Dobr%C3%A1k%20od%20kosti.cho#L29) | 29 | Napojení na další část |
| [A loď pluje](ChordPro/Traband%20-%20A%20lo%C4%8F%20pluje.cho#L11) | 11–14 | Odlišná mezihra po Emi |
| [Dušan](ChordPro/Traband%20-%20Du%C5%A1an.cho#L24) | 24–26 | Nepravidelná mezihra |
| [Moji učitelé](ChordPro/Traband%20-%20Moji%20u%C4%8Ditel%C3%A9.cho#L41) | 41–45 | Závěrečná část |
| [Paní z koloniálu](ChordPro/Traband%20-%20Pan%C3%AD%20z%20koloni%C3%A1lu.cho#L32) | 32–35 | Rytmický výčet |
| [Paní z koloniálu](ChordPro/Traband%20-%20Pan%C3%AD%20z%20koloni%C3%A1lu.cho#L41) | 41–49 | Navazující výčet |
| [Partyzán](ChordPro/Traband%20-%20Partyz%C3%A1n.cho#L16) | 16–21 | Možné držení Dmi |
| [Ve stejném okamžiku](ChordPro/Traband%20-%20Ve%20stejn%C3%A9m%20okam%C5%BEiku.cho#L5) | 5–7 | Možné pokračování předchozího akordu |

## Dodatečné opravy po auditu

Ve 25 skladbách se po prvním auditu změnil zápis. Na 32 řádcích v 15 skladbách je návrh držet předchozí akord. Tato místa nepovažujeme za potvrzená z nahrávky.

- [Californication](https://gtr.institute/songs/red-hot-chili-peppers/californication) používá pro sólo mezinárodní Bm. Direktivou `{x-chord-notation: en}` nastavujeme zápis nezávisle na řeči textu. Čtečka zobrazí Hm, po zvýšení o půltón Cm.
- [Slow Dancing in a Burning Room](https://www.proguitarchords.com/slow-dancing-in-a-burning-room-chords-and-lyrics-john-mayer/) má po opravě převodu C#m7 přímo nad slabikou. Za závěrem The Man Who Sold The World zmizela řada náhodných písmen.
- [Tichý muž](https://ktweb.cz/ezpevnik/kytarohrani.pdf/#page=87) má u obou hlášených míst v rapu viditelné Ami. Doprovod je návrh pro hraní.
- U [Anděla](https://plnyzpevnik.cz/zpevnik/karel-kryl/andel) je opravené zakončení s G7. V [Já budu chodit po špičkách](https://plnyzpevnik.cz/zpevnik/petr-novak/ja-budu-chodit-po-spickach) používáme Ami a D a opravili jsme nadpis přilepený k akordu.
- [Čas rozchodů](https://kytaristka.cz/zpevnik/kamelot/cas-rozchodu) má v obou hlášených pasážích Ami9. U [Námořnické](https://www.zpevnicek.cz/UkazText.php?id=424&tr=0) jsme sjednotili začátky slok v D.
- Další srovnání doprovodu se týkalo skladeb [Touha](https://akordy.kytary.cz/song/touha), [Zmrzlinář](https://kytaristka.cz/zpevnik/marsyas/zmrzlinar) a [Psáno na březové kůře](https://pisnicky-akordy.cz/kamelot/psano-na-brezove-kure).

Před vydáním se hlídá také úbytek akordů v samostatných rozpisech, přesun změny spojený s malým překlepem a vymizení všech výskytů opakované dvojice řádků. Patnáct ručně ověřených přestaveb zápisu má v `tools/verified-lines.json` popsáno, proč se změnilo členění. Každý záznam platí pouze pro shodnou starou a novou podobu skladby.

## Příklady ověření zápisu

- U [Domů](https://akkordov.net/akkordi/david-stypka/454389-dom) a [Za vodou, za horou](https://pisnicky-akordy.cz/javory/za-vodou-za-horou?format=pdf#page=1) původně chyběly akordy v celé skladbě. Doprovod vychází z odkazovaných rozpisů. Odvozená místa je potřeba ověřit.
- U [Tichého muže](https://ktweb.cz/ezpevnik/kytarohrani.pdf/#page=87) se prostřední rapovaná pasáž posuzuje samostatně. U [Vlaštovek](https://prase.cz/soustredeni/dvd/lipovalazne_2022_zpevnik.pdf#page=26) se liší doprovod sloky a refrénu.
- Při opravách [Čaruj](https://plnyzpevnik.cz/zpevnik/david-stypka/caruj) a [God and Satan](https://www.biffyclyro.com/lyrics/god-and-satan/) bylo nutné rozplést řádky ze dvou sloupců. [Bílý koně](https://zpevnik.antonio.cz/print/hoptrop.pdf#page=7) zůstávají ve zpěvníku jako neúplný úryvek.

## Opakování kontroly

Z kořene projektu spusťte `python tools/check_arrangements.py` pro přehled zdrojových nálezů. Po sestavení pomocí `python tools/build.py` spusťte `python tools/check_release.py` pro srovnání s posledním vydáním a `python -m unittest discover -s tools` pro regresní testy. Rozložení ověříte příkazem `node tools/check_layout.cjs`. Rozložení je kontrolováno pro šířky 390 a 800 pixelů. Kontrola vzhledu nedokáže posoudit správnost harmonie.
