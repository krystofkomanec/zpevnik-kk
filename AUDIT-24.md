# Kontrola doprovodu ve všech 602 skladbách

Srovnání vydání 48 (knihovna 23) a místní knihovny 24. Změnil se zápis 224 skladeb. Názvy, interpreti, pořadí a identifikátory zůstaly zachované.

| Co kontrolujeme | Knihovna 23 | Knihovna 24 |
|---|---:|---:|
| Skladby zcela bez akordů | 2 | 0 |
| Výslovně označené víceřádkové sloky a refrény bez doprovodu | 0 | 0 |
| Pasáže k prověření podle rozšířené kontroly | 354 ve 166 skladbách | 11 v 10 skladbách |
| Řádky k prověření podle pravidel příslušné verze v ARRANGEMENT-CHECKS.md | 541 ve 233 skladbách | 100 v 61 skladbách |

Původní údaj o nulovém počtu prázdných slok zahrnoval jen výslovně označené delší části. Rozšířená kontrola běžela nad oběma knihovnami. Hledá i krátké pojmenované části, odstavce bez nadpisu a souvislé úseky alespoň tří řádků. Zohledňuje samostatné rozpisy akordů, pauzy a mluvené úseky. Každý nález může znamenat také držený akord nebo pokyn pro hráče.

## Co ověřit při hraní

U shodných opakování se doprovod přenesl podle odpovídající pasáže. Kde se text, délka nebo rytmus liší, jde místy o odhad. Ve 170 z 224 upravených skladeb zůstala alespoň jedna otázka na harmonii nebo přesné umístění akordu. Hudební správnost všech návrhů vyžaduje kontrolu při hraní.

V celé knihovně se před započtením osobních potvrzení zobrazuje 845 skupin otázek ve 311 skladbách. Zpěvník slučuje opakované výskyty a zahrnuje i ruční poznámky, nejisté akordy, převod textu a rozestupy. Počty z tabulky se proto nesčítají. Konkrétní řádky automatické kontroly uvádí [přehled nálezů](ARRANGEMENT-CHECKS.md).

### Všech 11 pasáží z rozšířené kontroly

První řádek tabulky je vysvětlení hmatu. Zbylých deset pasáží v devíti písních má přímo v aplikaci otazník pro chybějící doprovod. Čísla odkazují na zdrojové soubory knihovny 24.

| Skladba | Řádky | Proč zde zůstala mezera |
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

## Příklady ověření zápisu

- U [Domů](https://akkordov.net/akkordi/david-stypka/454389-dom) a [Za vodou, za horou](https://pisnicky-akordy.cz/javory/za-vodou-za-horou?format=pdf#page=1) původně chyběly akordy v celé skladbě. Doprovod vychází z odkazovaných rozpisů. Odvozená místa je potřeba ověřit.
- U [Tichého muže](https://ktweb.cz/ezpevnik/kytarohrani.pdf/#page=87) se prostřední rapovaná pasáž posuzuje samostatně. U [Vlaštovek](https://prase.cz/soustredeni/dvd/lipovalazne_2022_zpevnik.pdf#page=26) se liší doprovod sloky a refrénu.
- Při opravách [Čaruj](https://plnyzpevnik.cz/zpevnik/david-stypka/caruj) a [God and Satan](https://www.biffyclyro.com/lyrics/god-and-satan/) bylo nutné rozplést řádky ze dvou sloupců. [Bílý koně](https://zpevnik.antonio.cz/print/hoptrop.pdf#page=7) zůstávají ve zpěvníku jako neúplný úryvek.

## Opakování kontroly

Z kořene projektu spusťte `python tools/check_arrangements.py` pro přehled zdrojových nálezů. Po sestavení pomocí `python tools/build.py` lze ověřit rozložení příkazem `node tools/check_layout.cjs`. Rozložení je kontrolováno pro šířky 390 a 800 pixelů. Kontrola vzhledu nedokáže posoudit správnost harmonie.
