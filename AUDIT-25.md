# Kontrola zakončení a členění skladeb v knihovně 25

Porovnání s knihovnou 24 z `library-49-1`. Zůstalo všech 602 skladeb, jejich ID i pořadí. Zápis se změnil u 50 skladeb. Ve 49 se změnilo členění, ve dvou pořadí akordů. U Nothing Else Matters se obě úpravy překrývají.

## Šest oprav podle původních PDF

V původní verzi importéru (`6a4be3d`) se při vkládání zprava opakovaně použila délka už prodlouženého textu. Akordy za poslední slabikou se tak ukládaly pozpátku. [Dnešní importér](tools/import_pdf.py) používá původní délku textu, ale [sestavení](tools/build.py) shodný soubor znovu neimportuje. Starý převod proto zůstal v katalogu. Změnili jsme jen vypsané konce, všechny akordy pod zpěvem zůstaly na místě.

| Skladba a strana PDF | Řádek 24 → 25 | Původní konec | Opravený konec |
|---|---|---|---|
| [Stairway to Heaven, s. 2](inbox/Led%20Zeppelin%20-%20Stairway%20to%20Heaven.pdf#page=2) | 39 → 39 | D C D Em Am | Am Em D C D |
| Stairway to Heaven, s. 2 | 46 → 46 | D C D Em | Em D C D |
| [Stairway to Heaven, s. 3](inbox/Led%20Zeppelin%20-%20Stairway%20to%20Heaven.pdf#page=3) | 52 → 52 | Am G C | C G Am |
| Stairway to Heaven, s. 3 | 61 → 61 | Am G | G Am |
| [Nothing Else Matters, s. 1 a 2](inbox/Metallica%20-%20Nothing%20Else%20Matters.pdf) | 17 → 19, 28 → 30 | A C | C A |

Čtyři další řádky v první skladbě (19, 20, 28, 29) už odpovídaly pořadí v předloze. [Test zdrojů](tools/test_release.py) porovnává všech deset zakončení v pořadí výskytu. [Test čtečky](tests/arrangements.spec.js) ověřuje šest opravených řádků i s akordy pod zpěvem ve čtení i hraní.

## Jak číst kontrolu dalších 586 řádků

[Tabulka všech 596 zakončení](AUDIT-25-konce.csv) obsahuje cestu, čísla řádků, pořadí před a po, dostupnost předlohy a srovnávací řádky. Rozsah vychází z funkce `trailing_chords` v [check_arrangements.py](tools/check_arrangements.py). Hledá aspoň dvě značky za posledním písmenem, pomíjí holé rozpisy a oddělovače taktů. Zachytí i poškozený text s číslicemi. Pro porovnání textu používáme `folded`. Toto je mechanická kontrola pořadí. Správný rytmus, harmonii ani délky držení z ní nelze odvodit.

U 586 řádků chybí odpovídající místní PDF. Kontrola proběhla dvěma nezávislými postupy nad stejnými řádky. Starší zápis i opakování mohou nést stejnou původní chybu.

| Porovnání s dalšími výskyty textu ve stejné skladbě ve verzi 24 | Počet |
|---|---:|
| Všechny protějšky mají stejný konec | 212 |
| Některé mají stejný, jiné odlišný konec | 50 |
| Všechny mají jiný konec nebo chybí úplná dvojice akordů | 53 |
| Text nemá protějšek | 271 |

V původním katalogu `ce5c072` jsme hledali stejný soubor a stejný normalizovaný text. U 446 řádků se shoduje alespoň jeden konec. U 99 má stejný text jiné zakončení, u 39 se text nespároval a pro dva řádky chybí soubor pod stejným názvem. Bez dokladu stejné aranže jsme pořadí neměnili.

## Tři nové otázky ve skladbách

- **Don’t Look Back in Anger, ř. 85.** Má před poslední větou zůstat C–G–Am, nebo C–Am–G jako na ř. 63 a 77? Odlišné zakončení je už v nejstarším zápisu. Nová kontrola rozpozná také jednorázovou změnu pořadí při stejném obsahu a nejméně dvou stejných protějšcích. Dvě stejně časté varianty nechává být.
- **Perfect Acoustic, ř. 72.** Ověřit Cm oproti C#m na shodných místech v dalších opakováních. Podoba Cm je i v původním přepisu.
- **Dirt, ř. 56.** Ověřit zápis vokálu s nulami a desetinnou tečkou. Tento řádek prošel výběrem zakončení právě kvůli číslicím.

Ověřeno proti oběma knihovnám. Všech 940 původních řádků s otázkami má zachovaný text, druh kontroly a případné odkazy na odpovídající řádky. Nově je to 943 řádků a 854 skupin před osobními potvrzeními. Přenos místních potvrzení může záviset na změně sousedních řádků.

## Členění po skladbách

Všech 133 výskytů v 83 skladbách jsme posuzovali podle celých frází. Překrývající se výskyty jsou ve stejném řádku tabulky. Původní rozsahy a předěly odkazují na **knihovnu 24**. Číslo předělu označuje první řádek nového celku. Pomlčka znamená ponechání původního členění.

U Hurá! a Ženy jsme výslovně označili sloky kolem samostatných rozpisů. Při změně názvu oddílu považuje kontrola rozpis v původním oddílu za ztracený. Po ověření shody všech neprázdných řádků mimo nadpisy mají právě tyto dvě dvojice původního a nového zápisu doloženou výjimku v [verified-lines.json](tools/verified-lines.json). Při další změně se výjimka neuplatní. U Cest toulavých se pokyn k sólu zobrazuje jako nadpis.

| Skladba | Výskyty v delším odstavci | Předěl před řádkem | Důvod |
|---|---|---|---|
| [AURORA – Runaway](ChordPro/AURORA%20-%20Runaway.cho) | 51–56 | 54, 57 | Třikrát se vrací stejná prosba s odlišným zakončením. |
| [Alex Clare – Too Close](ChordPro/Alex%20Clare%20-%20Too%20Close.cho) | 50–52 | — | Opakování posledního řádku uzavírá frázi. |
| [All Time Low – Therapy](ChordPro/All%20Time%20Low%20-%20Therapy.cho) | 41–43, 56–58 | 61 | Dvě pětice refrénu. Pokyn powerchords zůstává u začátku. |
| [Amy Macdonald – This Is The Life](ChordPro/Amy%20Macdonald%20-%20This%20Is%20The%20Life.cho) | 63–71 | 21, 44, 59, 63, 67 | Stejná čtyřverší ve všech refrénech. Poslední odpověď ponechávám u čtvrtého. |
| [Avril Lavigne – I’m With You](ChordPro/Avril%20Lavigne%20-%20I%E2%80%99m%20With%20You%20%28verze%202%29.cho) | 72–75 | — | Trojí titulní odpověď zůstává spolu. |
| [Biffy Clyro – God And Satan](ChordPro/Biffy%20Clyro%20-%20God%20And%20Satan.cho) | 38–42, 48–51 | 38, 43, 52, 69 | Návrat úvodní pětice, přechod do refrénu, jeho rozšíření a závěrečný vokál. |
| [Biffy Clyro – Many Of Horror Acoustic](ChordPro/Biffy%20Clyro%20-%20Many%20Of%20Horror%20Acoustic.cho) | 39–43 | 44 | Po uzavřené pětici přichází změna motivu. Řádky 41 a 42 tvoří jednu větu. |
| [Biffy Clyro – Opposite](ChordPro/Biffy%20Clyro%20-%20Opposite.cho) | 47–50 | 47 | Druhé čtyřverší opakuje výzvu s jinou poslední větou. |
| [Cage the Elephant – Cigarette Daydreams](ChordPro/Cage%20the%20Elephant%20-%20Cigarette%20Daydreams.cho) | 37–40, 53–56 | 41, 57 | Druhá část refrénu začíná podmínkovou větou. |
| [Cage the Elephant – Trouble](ChordPro/Cage%20the%20Elephant%20-%20Trouble.cho) | 24–31, 61–68, 61–70 | 32, 69 | Samostatný vokál po uzavřené frázi. Krátká dokončení vět zůstávají u textu. |
| [Chinaski – Schody](ChordPro/Chinaski%20-%20Schody.cho) | 19–25 | 21 | Druhý cyklus akordů začíná na ř. 21. Titulní odpověď zůstává u něj. |
| [Chinaski – Tabáček](ChordPro/Chinaski%20-%20Tab%C3%A1%C4%8Dek.cho) | 34–37 | — | Závěrečné dvojverší navazuje na stejnou myšlenku. |
| [Coldplay – Paradise](ChordPro/Coldplay%20-%20Paradise.cho) | 46–49 | 46 | Návrat refrénu po třech řádcích. Pokyn k opakování zůstává na konci. |
| [Country – Život je jen náhoda](ChordPro/Country%20-%20%C5%BDivot%20je%20jen%20n%C3%A1hoda.cho) | 28–31 | — | Repríza poslední věty. |
| [David Guetta feat. Sia – Titanium](ChordPro/David%20Guetta%20feat.%20Sia%20-%20Titanium.cho) | 38–45 | 42 | Výrok a následující odpovědi. Krátké ozvěny zůstávají u zpěvu. |
| [David Stypka – Kříž](ChordPro/David%20Stypka%20-%20K%C5%99%C3%AD%C5%BE%20%28opraveno%29.cho) | 26–29 | 30 | Dvojice rytmických odpovědí po uzavřeném refrénu. |
| [Donots & Frank Turner – So Long](ChordPro/Donots%20%26%20Frank%20Turner%20-%20So%20Long.cho) | 104–109, 152–157 | 110, 158, 164 | Nová dvojice otázek a samostatná koda. Pokračování slov na dalším řádku nedělím. |
| [Elton John – Your Song](ChordPro/Elton%20John%20-%20Your%20Song.cho) | 59–67 | 68 | Opakování závěrečného souvětí včetně krátkých pokračování. |
| [Elán – Voda čo ma drží nad vodou](ChordPro/El%C3%A1n%20-%20Voda%20%C4%8Do%20ma%20dr%C5%BE%C3%AD%20nad%20vodou.cho) | 28–31 | — | Krátký vokál uzavírá poslední větu. |
| [Gary Jules – Mad World](ChordPro/Gary%20Jules%20-%20Mad%20World.cho) | 47–56 | — | Závěrečné čtyři řádky rozvíjejí jeden motiv. |
| [Ghost – Life Eternal](ChordPro/Ghost%20-%20Life%20Eternal.cho) | 23–25 | — | Dvě navazující otázky a odpovědi patří k sobě. |
| [Glass Animals – Heat Waves](ChordPro/Glass%20Animals%20-%20Heat%20Waves.cho) | 13–15, 60–63, 62–65, 89–92, 89–94, 91–94, 93–96 | 13, 64, 93 | Návrat motivu a dva celé cykly refrénu. Překrývající se dvojice nedělím. |
| [Glen Hansard & Markéta Irglová – Falling Slowly](ChordPro/Glen%20Hansard%20%26%20Mark%C3%A9ta%20Irglov%C3%A1%20-%20Falling%20Slowly.cho) | 41–44 | 45 | Odděluji závěrečnou odpověď od čtyřverší. |
| [Hans Williams – Skin](ChordPro/Hans%20Williams%20-%20Skin.cho) | 47–52, 53–58 | 53 | Druhý úplný průchod šestiřádkovým motivem. |
| [Jelen – Jelen](ChordPro/Jelen%20-%20Jelen.cho) | 14–17 | 18, 22 | Tři dějově uzavřená čtyřverší. |
| [John Denver – Leaving On A Jet Plane](ChordPro/John%20Denver%20-%20Leaving%20On%20A%20Jet%20Plane.cho) | 48–53 | 54 | Zopakování posledního trojverší. |
| [John Lennon – Imagine](ChordPro/John%20Lennon%20-%20Imagine.cho) | 25–27 | — | Závěrečný řádek dokončuje větu. |
| [Johnny Cash – Hurt](ChordPro/Johnny%20Cash%20-%20Hurt.cho) | 39–45 | 46 | Nová podmínková věta po dokončení refrénu. |
| [Kamelot – Slib](ChordPro/Kamelot%20-%20Slib.cho) | 43–46 | — | Zopakování posledního řádku. |
| [Karel Gott – Být stále mlád](ChordPro/Karel%20Gott%20-%20B%C3%BDt%20st%C3%A1le%20ml%C3%A1d.cho) | 32–36 | — | Shoda začíná uprostřed souvislé fráze. |
| [Karel Kryl – Anděl](ChordPro/Karel%20Kryl%20-%20And%C4%9Bl.cho) | 15–19, 34–38, 53–57, 95–99, 114–118 | — | Všech pět opakování končí dvojicí stejné věty. Nedělit. |
| [Keane – Dirt](ChordPro/Keane%20-%20Dirt.cho) | 43–47, 71–75 | 48, 76 | Druhá pětice mění text a vrací společné zakončení. |
| [Kryštof – Ženy](ChordPro/Kry%C5%A1tof%20-%20%C5%BDeny.cho) | 6–13 | 14, 17 | Recitativ odděluji od zpívané části. |
| [LEAP – Burnt Matches](ChordPro/LEAP%20-%20Burnt%20Matches.cho) | 49–53 | — | Poslední dvojice se opakuje vcelku. |
| [Linkin Park – One More Light](ChordPro/Linkin%20Park%20-%20One%20More%20Light.cho) | 62–64 | 63, 66 | Každá ze tří otázek zůstává se svou odpovědí. |
| [Lufťáci – Nebeskej dostih](ChordPro/Luf%C5%A5%C3%A1ci%20-%20Nebeskej%20dostih.cho) | 25–27, 32–34 | — | Poslední řádek dokončuje čtyřverší. |
| [MIG 21 – Hurá!](ChordPro/MIG%2021%20-%20Hur%C3%A1%21.cho) | 9–12, 33–36 | 9, 13, 22, 23, 27, 28, 33 | Čtyři zvolání oddělují sloky. Přesouvám prázdný řádek 31 za dokončení věty. |
| [Marta Kubišová – Modlitba](ChordPro/Marta%20Kubi%C5%A1ov%C3%A1%20-%20Modlitba.cho) | 18–20 | — | Navazující dvojverší uzavírá krátkou sloku. |
| [Matthew and the Atlas – I Will Remain](ChordPro/Matthew%20and%20the%20Atlas%20-%20I%20Will%20Remain.cho) | 46–50 | — | Poslední řádek je odpověď na předposlední. |
| [Metallica – Nothing Else Matters](ChordPro/Metallica%20-%20Nothing%20Else%20Matters.cho) | 6–9 | 10, 14 | Tři čtyřverší končící titulní frází. Předěly odpovídají první straně PDF. |
| [Michal Braxatoris – Na Bíledni](ChordPro/Michal%20Braxatoris%20-%20Na%20B%C3%ADledni.cho) | 18–24 | — | Jednořádková obměna závěru. |
| [Michal Tučný – Cesty toulavý](ChordPro/Michal%20Tu%C4%8Dn%C3%BD%20-%20Cesty%20toulav%C3%BD.cho) | 24–27 | 28 | Samostatný pokyn pro sólo za refrénem. |
| [Michal Tučný – Karolína](ChordPro/Michal%20Tu%C4%8Dn%C3%BD%20-%20Karol%C3%ADna.cho) | 31–34 | — | Poslední řádek je ozvěna. |
| [Michal Tučný – Modrá z džín](ChordPro/Michal%20Tu%C4%8Dn%C3%BD%20-%20Modr%C3%A1%20z%20d%C5%BE%C3%ADn.cho) | 21–23 | — | Čtvrtá věta dokončuje celý refrén. |
| [Sueco – Mulholland Drive](ChordPro/Mulholland%20Drive.cho) | 20–23, 38–41 | — | První řádek uvádí otázku a poslední na ni odpovídá. |
| [Mumford & Sons – Little Lion Man](ChordPro/Mumford%20%26%20Sons%20-%20Little%20Lion%20Man.cho) | 18–21, 35–38, 39–42 | 39 | Nový průchod čtyřverším. Krátká ozvěna patří ke konci. |
| [Mňága & Žďorp – Na stanici polární](ChordPro/M%C5%88%C3%A1ga%20%26%20%C5%BD%C4%8Forp%20-%20Na%20stanici%20pol%C3%A1rn%C3%AD.cho) | 49–53 | 54 | Závěrečné rozloučení po uzavřené sloce. |
| [Nedvědi – Skládanka](ChordPro/Nedv%C4%9Bdi%20-%20Skl%C3%A1danka.cho) | 26–30 | — | Krátké dozpívání patří k závěru. |
| [Neil Young – Old Man](ChordPro/Neil%20Young%20-%20Old%20Man.cho) | 7–12 | — | Pokyny k poloze ruky patří přímo k navazujícím řádkům. |
| [Neuvedený interpret – Song Jirky Káry](ChordPro/Neuveden%C3%BD%20interpret%20-%20Song%20Jirky%20K%C3%A1ry.cho) | 36–39 | — | Krátké dozpívání po čtyřverší. |
| [Nezmaři – Musíš jít dál](ChordPro/Nezma%C5%99i%20-%20Mus%C3%AD%C5%A1%20j%C3%ADt%20d%C3%A1l.cho) | 41–44 | — | Varianta poslední věty zůstává s předchozí. |
| [Nickelback – How You Remind Me](ChordPro/Nickelback%20-%20How%20You%20Remind%20Me.cho) | 63–65, 77–80, 79–82 | 62 | Opakování titulní fráze začíná už na ř. 62. Krátké střídání v dohře zůstává spolu. |
| [Nirvana – Where Did You Sleep Last Night](ChordPro/Nirvana%20-%20Where%20Did%20You%20Sleep%20Last%20Night%20%28Acoustic%29.cho) | 45–49 | 50 | Obrat z otázky do odpovědi po první pětici. |
| [Nothing But Thieves – Sorry](ChordPro/Nothing%20But%20Thieves%20-%20Sorry.cho) | 36–39, 37–40, 50–52 | 38 | Dvě trojice s odpovědí. Překryvy v mezihře neurčují jednoznačnou hranici. |
| [Oasis – Don’t Go Away](ChordPro/Oasis%20-%20Don%E2%80%99t%20Go%20Away.cho) | 35–38, 51–54, 55–58 | 55 | Druhé čtyřverší. Samostatnou dovětkovou větu v prvním výskytu nedělím. |
| [Oasis – Don’t Look Back in Anger](ChordPro/Oasis%20-%20Don%E2%80%99t%20Look%20Back%20in%20Anger.cho) | 72–77 | 78 | Návrat začátku refrénu s jiným závěrem. |
| [Of Monsters and Men – Destroyer](ChordPro/Of%20Monsters%20and%20Men%20-%20Destroyer.cho) | 42–47, 48–53 | 48 | Opakování celé šestice. |
| [Olympic – Dej mi víc své lásky](ChordPro/Olympic%20-%20Dej%20mi%20v%C3%ADc%20sv%C3%A9%20l%C3%A1sky%20%28kapo%202%29.cho) | 37–40 | — | Krátký vokální dovětek. |
| [Olympic – Osmý den](ChordPro/Olympic%20-%20Osm%C3%BD%20den.cho) | 26–29, 30–33 | 30 | Druhé čtyřverší má vlastní text a samostatný protějšek. |
| [Paolo Nutini – Through The Echoes](ChordPro/Paolo%20Nutini%20-%20Through%20The%20Echoes.cho) | 50–52, 53–55, 56–58 | 53, 56 | Tři uzavřené trojice se stejnou odpovědí. |
| [Passenger – Let Her Go](ChordPro/Passenger%20-%20Let%20Her%20Go.cho) | 15–17, 71–73, 74–76, 78–80 | 74 | Začíná další trojice. Samostatný akord a krátké odpovědi zůstávají u příslušného textu. |
| [Pink Floyd – Comfortably Numb](ChordPro/Pink%20Floyd%20-%20Comfortably%20Numb.cho) | 55–57 | 60 | Nová vzpomínka začíná až na ř. 60. Ruším zlom 61 uprostřed věty. |
| [Rangers (Plavci) – Zvedněte kotvy](ChordPro/Rangers%20%28Plavci%29%20-%20Zvedn%C4%9Bte%20kotvy.cho) | 36–40 | — | Ozvěna posledního řádku. |
| [Rise Against – Swing Life Away](ChordPro/Rise%20Against%20-%20Swing%20Life%20Away.cho) | 25–27, 44–47, 63–66 | 25, 67 | Druhá trojice sloky a závěrečný zpěv titulu. Krátký dovětek ř. 48 zůstává u refrénu. |
| [Rybičky 48 – Slibuju že nebudu pít](ChordPro/Rybi%C4%8Dky%2048%20-%20Slibuju%20%C5%BEe%20nebudu%20p%C3%ADt.cho) | 27–30, 31–34, 59–62, 63–66 | 31, 63 | Dva průchody čtyřverším, diakritika nemění členění. |
| [Simon & Garfunkel – Scarborough Fair](ChordPro/Simon%20%26%20Garfunkel%20-%20Scarborough%20Fair.cho) | 68–70 | — | První řádek uvádí pokračování stejné fráze. |
| [Simple Plan – Perfect Acoustic](ChordPro/Simple%20Plan%20-%20Perfect%20Acoustic.cho) | 23–26, 51–54, 72–77, 74–77, 74–79 | 80 | Sjednocuji osmiveršové refrény včetně závěrečného opakování. Ruším zlomy 27, 50, 82 a 87 uvnitř těchto celků. |
| [Simple Plan – Welcome To My Life](ChordPro/Simple%20Plan%20-%20Welcome%20To%20My%20Life.cho) | 63–67 | 63, 67 | Dvě čtyřverší a trojí závěrečné zvolání. |
| [Skillet – Lucy](ChordPro/Skillet%20-%20Lucy.cho) | 16–19, 56–59, 60–63 | 16, 60, 64, 68 | Čtyřřádkové změny pohledu v refrénu a závěru. |
| [Spirituál kvintet – Batalion](ChordPro/Spiritu%C3%A1l%20kvintet%20-%20Batalion.cho) | 28–31 | 32 | Vracím předěl před úvodní dvojverší označené hvězdičkou. |
| [TALK – Run Away To Mars](ChordPro/TALK%20-%20Run%20Away%20To%20Mars.cho) | 60–62 | — | Odpověď tvoří s otázkou celek. |
| [The Beatles – Yesterday](ChordPro/The%20Beatles%20-%20Yesterday.cho) | 39–42 | — | Závěrečný vokál zůstává u věty. |
| [The Lumineers – Where We Are](ChordPro/The%20Lumineers%20-%20Where%20We%20Are.cho) | 55–60, 58–63 | 55, 58, 61, 64, 67, 70 | Sedm trojic otázky a odpovědi. Šestice v předloze sdružují dvě trojice. |
| [The Script – It’s Not Right for You](ChordPro/The%20Script%20-%20It%E2%80%99s%20Not%20Right%20for%20You.cho) | 83–90 | — | Čtyřřádková odpověď začíná po úvodním zvolání, bez oddělení krátkého úvodu. |
| [Traband – O malém rytíři](ChordPro/Traband%20-%20O%20mal%C3%A9m%20ryt%C3%AD%C5%99i.cho) | 46–49 | 22, 28, 34, 40, 46 | Pět šestiverší podle opakované kadence F#7 a poté návrat úvodního čtyřverší. |
| [Traband – V oku dravce](ChordPro/Traband%20-%20V%20oku%20dravce.cho) | 5–7 | — | Dvě navazující trojice v jedné sloce. |
| [Traband – Zloděj & dezertér](ChordPro/Traband%20-%20Zlod%C4%9Bj%20%26%20dezert%C3%A9r.cho) | 12–14, 28–30 | — | Poslední dvojice dokončuje předešlou myšlenku. |
| [Wanastowi Vjecy – Sbírka zvadlejch růží](ChordPro/Wanastowi%20Vjecy%20-%20Sb%C3%ADrka%20zvadlejch%20r%C5%AF%C5%BE%C3%AD.cho) | 41–51 | 47 | Návrat druhé šestice s vlastním zakončením. |
| [Záviš – Čepice](ChordPro/Z%C3%A1vi%C5%A1%20-%20%C4%8Cepice.cho) | 30–33 | — | Izolované poslední slovo patří k opakování. |
| [twenty one pilots – Drag Path](ChordPro/twenty%20one%20pilots%20-%20Drag%20Path.cho) | 24–27 | 28 | Druhé čtyřverší končí stejnou otázkou. |
| [twenty one pilots – Heathens](ChordPro/twenty%20one%20pilots%20-%20Heathens.cho) | 6–9, 10–13 | 10 | Návrat celého prvního čtyřverší. |
| [Čechomor – Místečko](ChordPro/%C4%8Cechomor%20-%20M%C3%ADste%C4%8Dko.cho) | 31–34 | — | Označení recitativu zůstává u jeho textu. |
| [Čechomor – Tady jsem doma](ChordPro/%C4%8Cechomor%20-%20Tady%20jsem%20doma.cho) | 46–49 | — | Zopakování posledního řádku. |
