# Tartalomszerver

Az app innen tölti le a szavakat. Nem kötelező: szerver nélkül az app a beépített szavakkal működik.

## Indítás a MacBookon

1. Telepítsd a Node.js LTS változatát: https://nodejs.org
2. Nyisd meg a Terminal programot, írd be, hogy `cd ` (szóközzel), húzd bele ezt a `szerver` mappát, majd Enter.
3. Írd be: `node server.js`
4. A kiírt címet (például `http://MacBook.local:3000`) írd be az appban: Beállítások > Szófrissítés. A telefon és a Mac ugyanazon a Wi-Fi-n legyen, és a telefonon engedélyezd a helyi hálózat elérését.

Az app minden indításkor magától is megnézi, van-e újabb csomag.

## Új szó hozzáadása

A `tartalom` mappában szövegszerkesztővel írj egy új sort az `alap.txt`, `kozep.txt` vagy `felso.txt` fájlba, és mentsd el. A mezők sorrendje a fájl tetején olvasható. Példa:

    spoon|kanál|n|d|I need a spoon.|Kell egy kanál.

Nem kell újraindítani semmit. Ha elírtál valamit, a Terminal kiírja a hibás sort, és addig a régi változat marad kint.

A vizsgafeladatok a `vizsga.json` fájlban vannak, a kevert szópárok a `parok.txt`-ben.

## Interneten keresztül, GitHubbal

A GitHub nem futtat folyamatosan Node.js szervert, de itt nem is kell: minden feltöltéskor lefuttatja a `server.js` ellenőrzését, és az elkészült szócsomagot közzéteszi a GitHub Pages oldalon.

1. A GitHubon a repó Settings > Pages oldalán a Source legyen **GitHub Actions**. Ingyenes fiókkal ehhez nyilvános repó kell.
2. Az Actions fülön indítsd el a „Szócsomag közzététele” folyamatot (később magától fut, ha a `szerver` mappa változik).
3. Az appban ez a cím már be van állítva: `https://markusz9624.github.io/nyelvedzo`

Új szót a GitHub weboldalán, telefonról is felvehetsz: nyisd meg a megfelelő fájlt a `szerver/tartalom` mappában, és szerkeszd. Hibás sornál a közzététel megáll, és a régi szócsomag marad kint.

Igazi, folyamatosan futó szerver akkor kell majd, ha a haladásodat is menteni akarod, vagy a kiejtést pontozzuk.
