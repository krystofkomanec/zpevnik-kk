# Zadání pro nezávislou kontrolu akordů

> Vezmi si kytaru jako měřítko. Hráč má zvládnout skladbu od první sloky po poslední dohru bez listování zpět. U každé změny potřebuje poznat **co zahrát, kdy přehmátnout a jak dlouho akord držet**. Projdi i místa bez otazníku. Ke každé navržené opravě ukaž důkaz a zkus najít hudební důvod, proč by současný zápis mohl být správně.

Začni nezávislým čtením zápisu. Teprve potom porovnej své nálezy s našimi otázkami a výjimkami. V prvním průchodu nic nepřepisuj. Pokud máš za úkol i opravy, odděl je od diagnostiky. Bez výslovného zadání nic nevydávej.

## Proč se k tomu pořád vracíme

Dokážeme poměrně dobře zjistit, že při úpravě **ubyl akord**. Hůř poznáme, že už v předchozí verzi seděl na špatné slabice, že má zaznít jiný akord nebo že chybí celé opakování. Přenesením první sloky do všech ostatních můžeme stejnou chybu rozmnožit. Shoda několika kopií odvozených z jediného vzoru je pořád jen jeden důkaz.

| Co jsme zkusili | Co tím dál uniká |
|---|---|
| Při importu PDF rozlišujeme sloupce, přenášíme akordy nad textem do ChordPro a kontrolujeme OCR. | Souřadnice na stránce nemusí vystihnout nástup slabiky. Značka refrénu nalepená na akord v **Já budu chodit po špičkách** prošla původním rozpoznáním nadpisů. |
| Počítali jsme označené víceřádkové sloky a refrény bez akordů. Přidali jsme krátké vstupy, neoznačené odstavce, části slok a zkratky jako `(2x)` a `. . .`. | Jeden akord na začátku může zakrýt chybějící druhou polovinu. V **Baroku** prošel rozšířený refrén kvůli výjimce pro `Rem`. Bylo potřeba obnovit i závěrečný rozpis. |
| Porovnáváme opakování oběma směry, včetně spojených řádků, drobných překlepů a dvojic řádků proti minulému vydání. | Poslední refrén může mít jinou kadenci, druhá sloka předtaktí nebo víc slabik. Většinová varianta nemusí platit. U krátkého samostatného zvolání často chybí srovnání. |
| Zpracovali jsme zpětnou vazbu z tabletu u 16 skladeb, doplnili 50 dalších aranží a později prověřili celý katalog. V nejistých pasážích jsme navrhli i držení akordu. | Potvrzení hráče platí pro konkrétní místo a verzi. Návrh držet akord pořád může zakrývat chybějící změnu. Zkontroluj zejména **A loď pluje** od řádku 11 a **Tichý muž** na řádcích 13 a 22. |
| Zalamujeme podle frází, měříme překryvy a ořezy. Test zkusí v paměti odebrat jeden akord z každé skladby. | Čitelný akord může být hudebně špatně. Čtečka také přidává prostor pro sousední značky. Viditelná mezera nemusí existovat ve zdroji. |

Historii a zdroje k jednotlivým opravám najdeš v [auditu knihovny 24](AUDIT-24.md). Příklady výše zahrnují i opravené chyby. Použij je jako kontrolní případy, automaticky je znovu neotvírej.

## Ověř si slepé místo

Z kořene repozitáře spusť v Pythonu tento pokus. Pracuje pouze v paměti. Předlohou je vymyšlený řádek s přechodem na G na začátku slova „volá“.

```python
import sys
sys.path.insert(0, "tools")
import check_arrangements as ck
import check_release as cr

old = "[C]Ráno mě [G]volá les.\n"
for new in [
    "[C]Ráno mě vo[G]lá les.\n",
    "[C]Ráno mě [D]volá les.\n",
    "[G]Ráno mě [C]volá les.\n",
]:
    print(new.strip(), list(ck.issues(new)),
          list(cr.problems({"cho": new}, {"cho": old}, {}, {})))
```

V knihovně 24 vyjdou třikrát dva prázdné seznamy. Počet značek i text zůstal stejný. Navrhni, jak **upozornit na změnu** polohy, identity a pořadí akordů. Samotný rozdíl ještě nedokazuje chybu. Jako protiklad vyzkoušej oprávněnou změnu závěru, jednotnou transpozici i změnu zalomení bez posunu vůči textu.

V [check_release.py](tools/check_release.py) porovnává `regressions` u spárovaných řádků hlavně počty změn. Všechny tři ukázky mají dva akordy. Funkce `problems` navíc srovnání verzí přeskočí, pokud je zápis totožný. Pro audit publikované knihovny proto potřebujeme i kontrolu uvnitř jedné verze.

**Zkus najít chybu, kterou naše pravidla neumějí pojmenovat.** Vyber dvě podobné fráze a vedle sebe vypiš sled akordů, slova a slabiky pod nimi, vstupní akord z minulé fráze a pokračování za koncem řádku. Porovnej výsledek s nezávislou předlohou. Každý nový vzorec pak vyhledej v celé knihovně včetně potvrzených výjimek. Uveď počet zásahů, kolik jsi skutečně prověřil a které správné případy by pravidlo označilo omylem. Až podle toho doporuč, zda má pravidlo zastavit vydání, nabídnout otázku hráči, nebo sloužit jen při auditu.

## Jak projít skladbu

1. **Zmapuj formu.** Vypiš pořadí částí včetně předtaktí, krátkých odpovědí, přechodů, mezihry, sóla a posledního návratu. Zahrň neoznačené odstavce i to, co naznačuje jen značka opakování. U každého výskytu urči, odkud doprovod vychází a kde končí. Prověř, že se hráč dostane z konce jedné části na začátek další. Samostatný rozpis nepřenášej přes hranici části bez opory v předloze.
2. **Porovnej fráze.** Srovnej začátek, vnitřní změny i zakončení. Při hledání protějšku můžeš odhlédnout od diakritiky, interpunkce a zalomení. Pro určení polohy se vrať k původním slovům. Ke každé značce zapiš konkrétní slabiku nebo dobu mezi slovy. Sleduj přízvuk, slabiku přes více dob, pauzu, posun začátku zpěvu a změny po posledním slově. Neodvozuj rytmus z procenta délky řádku.
3. **Ověř harmonii.** Zkontroluj tóninu, kapodastr, změnu tóniny, bas za lomítkem a české B/H proti mezinárodnímu B/B♭. Jazyk textu sám o sobě konvenci neurčuje. V **Californication** ověř `{x-chord-notation: en}`, zobrazení Bm jako Hm a po zvýšení o půltón jako Cm. Odlišné zakončení ověř zvlášť, například G7 v **Andělovi**.
4. **Rozliš ticho, držení a ztrátu.** U každého místa bez značek rozhodni, jestli patří k rozpisu, tabulatuře, pokynu, mluvenému slovu, explicitní pauze nebo stále znějícímu akordu. U držení uveď poslední doložený akord a místo další změny. Pokyn ke hmatu C* v **If It Makes You Happy** na řádcích 61–63 je dobrá negativní kontrola. Nevkládej akord jen kvůli splnění kontroly.
5. **Najdi vrstvu, kde problém vznikl.** Porovnej dostupnou předlohu, `ChordPro/*.cho`, odpovídající `song.cho` v `library.json` a skutečné zobrazení ve skladbě i při hraní. V [cteni.js](cteni.js) sleduj `drawLine`, `phraseBreaks`, `wrapVerses` a `scoreBreaks`. U **Želvy** změň šířku, velikost písma a transpozici. Jestli se mezera objeví až s širším názvem akordu, prověř čtečku dřív, než upravíš text.
6. **Dohledej důkaz.** Přednost má stejná verze aranže, její předloha nebo odpovídající nahrávka s časem. U jiné verze nejprve porovnej tóninu, kapodastr, strukturu a konec. Pokud předloha chybí nebo nahrávku nedokážeš poslechnout, uveď to. Bez rytmického vodítka ponech přesnou slabiku jako otázku pro hráče.

## Kde hledat i mimo seznam nálezů

Výchozí stav je vydání `library-49-1`, knihovna 24. Při dalším auditu zapiš vlastní výchozí revizi a přepočítej rozsah.

- **602 skladeb.** [Zdrojová kontrola](ARRANGEMENT-CHECKS.md) uvádí 74 kandidátních řádků ve 46 skladbách. Projdi i skladby s nulou nálezů. Sleduj zvlášť změny oproti minulé verzi a vady přítomné v obou verzích.
- **940 řádků s otázkami ve 312 skladbách.** Čtečka je před místními potvrzeními slučuje do 851 skupin. U **Anděla** jde o 9 řádků a 5 skupin. V `reviewGroups` rozhoduje přesné znění včetně akordů, typy otázek a obsah odkazované předlohy. Zkontroluj i jednotlivé výskyty, zvlášť když se liší následující část.
- **871 ručně přiřazených otázek** v [review-hints.json](tools/review-hints.json) zahrnuje 334 poloh, 353 návrhů harmonie a 32 držení. Překrývají se s ostatními počty. V [verified-lines.json](tools/verified-lines.json) znovu posuď všech 7 výjimek pro konkrétní nález a 15 výjimek pro přechod mezi zápisy. U každé ověř původní zdůvodnění a rozsah.
- **Mezery ve vykreslení.** V kontrolním běhu nad knihovnou 24 mělo při šířce 390 px příznak `gaps` 77 řádků, při 800 px jich bylo 90. Všech 77 se vyskytlo i v širší verzi. Skript zaznamenává vzdálenosti od 3,9 odhadované šířky znaku. Rozliš `within` a `between` a podívej se na obrazovku. Například **Wish You Were Here**, řádek 23, má při 800 px hodnotu 30,5 mezi značkami repetice kolem samostatných akordů. Nejde o roztržené slovo.

## Rozhodnutí a předání

| Závěr | Co udělat |
|---|---|
| Doložená chyba | Uveď zápis před a po, přesné místo a důkaz. Při opravě změň zdroj nebo příslušnou funkci čtečky. Zachovej ID skladby a varianty, které hráč potvrdil. |
| Hudebně nejisté | Dej hráči jednu konkrétní otázku na správném řádku. Například „Přechází G už na ‚vo‘, nebo až na ‚lá‘?“ Použij nejbližší existující kód jako `placement`, `harmony`, `hold`, `missing`, `variant` či `gap`. Přesnou otázku napiš do výstupu auditu. Kód v aplikaci používá společný text z `reviewPrompt`. |
| Záměr nebo falešný poplach | Vysvětli hudební nebo typografický důvod. Výjimku omez na daný kontext. Plošné vypnutí pravidla ani přidání výjimky pouze kvůli průchodu testů není řešení. |

U exportu připomínek porovnej ID, revizi, řádek, druh kontroly, komentář a případnou transpozici `displayShift`. Ověř sousední řádky a předlohu. Potvrzení `as-written` bez komentáře nepropaguj automaticky na jiné skladby. Do repozitáře nevkládej osobní export.

Při úpravě `tools/review-hints.json` počítej řádky od 1 včetně direktiv a prázdných řádků v `song.cho`. Po změně projdi všechny otázky v dotčené skladbě a až poté aktualizuj otisk z textu vráceného funkcí `read_arrangement` v [build.py](tools/build.py). Ruční změny v generovaném HTML a JSON se při sestavení ztratí.

**Odevzdej tabulku** s jedním řádkem na nezávislé rozhodnutí. U slučovaných výskytů uveď všechna čísla řádků.

| Skladba, ID a revize | Část a řádky | Co se děje | Důkaz a protidůkaz | Návrh nebo otázka | Jistota | Regresní test |
|---|---|---|---|---|---|---|
| Ukázková fráze | Sloka 2, ř. 1 | G až na „lá“ | První sloka má G na „vo“, rytmus druhé neověřen | Ověřit nástup G při hraní | Nízká | Posun uvnitř slova se stejným počtem značek |

U každé nové třídy chyb přidej při implementaci test, který původní problém reprodukuje, a podobný správný případ, který musí zůstat beze změny. Odděl [kontrolu zápisu](tools/test_arrangements.py), [srovnání verzí](tools/test_release.py), [sestavení](tools/test_build.py) a [chování čtečky](tests/songbook.spec.js).

### Ověření po opravách

V pracovní větvi nejprve ulož změny zdrojů skladeb do Gitu, protože sestavení čte historii revizí. Příkazy spouštěj z kořene projektu s Pythonem v režimu UTF-8, nainstalovanými závislostmi projektu a Chromiem pro Playwright. Pro jinou výchozí verzi nahraď značku vydání.

```sh
python -X utf8 -m unittest discover -s tools
python -X utf8 tools/build.py
python -X utf8 tools/check_arrangements.py
python -X utf8 tools/check_release.py --base library-49-1
node tools/check_layout.cjs
npx playwright test --output=test-results/playwright
```

Prohlédni také `gaps` v souborech `test-results/arrangement-layout/layout390.json` a `layout800.json`. Velké mezery samy o sobě běh nezastaví. Porovnej ID a seznam skladeb před a po, zkontroluj diff a samostatně vykazuj pokrytí, doložené opravy, sporné případy a nezkontrolovaná místa. Uveď, co jsi ověřil z nahrávky nebo při hraní a co jen ze zápisu.
