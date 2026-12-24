# Nyelvedző: telepítés az iPhone-ra

1. A MacBookon az App Store-ból telepítsd az ingyenes **Xcode** programot (legalább 16-os), és nyisd meg egyszer. Ha kéri, telepítsd az iOS-támogatást is.
2. Csomagold ki a zipet, és kattints duplán az `app` mappában a `Nyelvedzo.xcodeproj` fájlra.
3. Xcode > Settings > Accounts (újabb Xcode-ban Apple Accounts): a + gombbal add hozzá az Apple-fiókodat.
4. Bal oldalt kattints a legfelső kék **Nyelvedzo** ikonra, majd a **Signing & Capabilities** fülre. A **Team** mezőben válaszd ki a neved (Personal Team).
5. Kösd össze az iPhone-t kábellel a Mackel, a telefonon koppints a „Megbízom” gombra.
6. A telefonon: Beállítások > Adatvédelem és biztonság > **Fejlesztői mód** bekapcsolása, majd újraindítás. (A menüpont csak azután jelenik meg, hogy a telefont az Xcode már látta.)
7. Az Xcode tetején válaszd ki a telefonodat, és nyomd meg a lejátszás gombot.
8. Ha a telefon nem engedi megnyitni: Beállítások > Általános > VPN és eszközfelügyelet > koppints a fiókodra > Megbízom.

Ha az Xcode azt írja, hogy a **Bundle Identifier** nem elérhető, a Signing & Capabilities fülön írj a végére még pár betűt.

Ingyenes fiókkal az app 7 nap után nem indul el. Ilyenkor kösd össze újra, és nyomd meg a lejátszás gombot. A haladásod megmarad, amíg nem törlöd az appot.

Ha piros hibaüzenetet látsz, készíts róla képernyőképet, és küldd el Claude-nak.

Szavakat szerverről is frissíthetsz, ezt a `szerver` mappa OLVASSEL fájlja írja le. Az első próbához nem kell.

Az ismétlésütemező az FSRS-5 algoritmus képleteit használja (open-spaced-repetition, MIT licenc).
