# STOL. | Claire, Split

Lokalni školski projekt za jedan izmišljeni restoran. Gost i osoblje koriste istu bazu. Poslužitelj sluša na ovom računalu. Za nastavu koristi izmišljene podatke.

Za produkciju pogledaj [Render postavke](docs/RENDER.md) i [postupak pripreme Supabase baze](docs/SUPABASE_MIGRATION.md). Lokalno ostavi NODE_ENV nepostavljen.

## Verzija 2.0.0

Claire prikazuje 3D tlocrt i popis stolova. Ponovni klik poništava odabir. Vidljivi prikaz osvježava se pet sekundi nakon odgovora. Osoblje može pratiti prikaz Sada, sljedeće dolaske i uređivati stolove. Uklanjanje arhivira stol uz očuvanje povijesti.

Za lokalnu provjeru pokreni 'npm run qa' uz Chromium ili Edge prema [QA uputama](docs/QA.md). Paket uključuje 15 testova API-ja i pravila te 13 scenarija u pregledniku. [Proba obnove](docs/POSTGRES_6B.md) opisuje dodatnu provjeru na PostgreSQL-u 17.

Git prati izvorni kod, konfiguraciju, predložak .env.example i dokumentaciju. Lokalni .env, data/, node_modules/, dist/ i testni artefakti ostaju izvan povijesti. Povratak na oznaku v1.0.0 ne vraća rezervacije.

## Od praznog računala do prve rezervacije

1. Na Windowsu instaliraj [Node.js](https://nodejs.org/) 24 LTS ili noviji. Ako ga već imaš, provjeri verziju naredbom `node -v`. VS Code je praktičan za učenje i uređivanje.
2. Raspakiraj cijelu mapu STOL. Dvaput klikni POKRENI.cmd. Prvi put treba internet za npm pakete. Skripta izgradi React i pokrene Express. Ako vidiš grešku, ostavi prozor otvoren i pogledaj zadnju poruku.
3. Otvori http://127.0.0.1:3000 u pregledniku. Ostaviti terminal otvoren tijekom rada. Izravno otvaranje index.html ne pokreće API.
4. Odaberi sutra u 19:00, četiri osobe i stol 3. Upiši Gost 1, potvrdi i kopiraj broj potvrde. U drugom privatnom prozoru otvori istu adresu i odaberi Osoblje. Prepiši privremeni kod iz terminala, odaberi sutrašnji datum i potraži potvrdu.
5. U 20:00 stol je još zauzet. U 20:30 je dostupan. Otkaži ga u sučelju osoblja pa osvježi tlocrt za 19:00. Isti se stol ponovno može rezervirati. Na rasporedu je gumb Osvježi za promjene iz drugih prozora.
6. Zaustavi poslužitelj tipkama Ctrl+C. Rezervacije ostaju u mapi data. Novi proces daje novi kod i prijave prestaju vrijediti. Nemoj istodobno otvarati dva procesa nad istom mapom.

### Ručno pokretanje u terminalu

Otvori mapu sa sadržajem package.json. U Windows Command Promptu ili na macOS-u / Linuxu upiši redom

```sh
npm ci
npm run dev
```

U PowerShellu možeš koristiti npm.cmd umjesto npm. Naredba dev izgradi sučelje i pokrene poslužitelj. Nakon izmjena zaustavi proces i ponovno pokreni dev. Kad sučelje već postoji u dist/, dovoljan je npm start. Ako je port zauzet, kopiraj .env.example u .env, promijeni PORT i otvori adresu koju terminal ispiše.

## Koji je dio za što?

| Otvori | Što pratiš |
| --- | --- |
| client/main.tsx | Odabir prikaza gosta i osoblja u Reactu |
| client/BookingForm.tsx | Odabir stola, slanje obrasca i provjera nakon prekida |
| client/api.ts | fetch, JSON i identifikator pokušaja |
| server/app.ts | Express rute, provjera podataka i sesije osoblja |
| server/database.ts | Parametrizirani SQL upiti |
| database/schema.sql | Tablice i zabrana preklapanja |
| shared/rules.ts | Zona Europe/Zagreb, radno vrijeme i statusi |
| qa/ i .codex/agents/ | Izvršivi testovi te zasebne upute QA agentima |

## Jedan primjer za usmenu obranu

Kad gost klikne Potvrdi, React šalje JSON na POST /api/reservations. Express provjerava datum i kapacitet. Baza u jednom upisu provjerava ključ zahtjeva i zauzetost. Tek nakon uspješnog spremanja React dobiva broj potvrde. Konobar koristi prijavljenu sesiju i dohvaća taj broj za odabrani dan.

Ako različiti gosti traže isti stol, baza prihvaća jedan upis i drugom vraćamo 409. Ako je gost izgubio odgovor nakon spremanja, gumb Provjeri ishod ponavlja isti zahtjev s istim ključem. Tako gost dobiva prvotni broj potvrde. Taj broj je potvrda izvornog upisa. Trenutačni status prikazuje osoblje.

## Baza i ograničenja

PGlite je ugrađena izvedba PostgreSQL-a za lokalnu demonstraciju. Bez postavljanja varijabli koristi mapu data/. Za Supabase postavi DATABASE_URL u .env i spremi službeni CA u certs/prod-ca-2021.crt ili postavi SUPABASE_CA_FILE. Veza provjerava certifikat i naziv poslužitelja. Udaljena baza mora već imati pripremljenu shemu stol s tablicama i kapacitetima iz database/schema.sql te aktivnu ekstenziju btree_gist. Produkcijska shema već uključuje database/claire.sql iz faze 6C. Pri objavi preskoči migraciju. Cloud migracije izvode se zasebno. Automatska inicijalizacija ostaje za PGlite i izolirani lokalni PostgreSQL stol_qa u testovima. Ne usmjeravaj to na produkciju. Stare rezervacije iz LocalStoragea nisu prenesene. Izvoz jednog dana je pregled podataka. Za kopiju cijelog lokalnog projekta i baze zaustavi proces i zasebno sačuvaj mapu data/.

Aplikacija ima zajednički privremeni kod osoblja i sesije na poslužitelju koje traju četiri sata. Ne sadrži individualne račune ni administraciju zaposlenika. Lokalni poslužitelj nije javno dostupan. Objavu, stvarne podatke, Supabase Auth, hosting i produkcijske tajne ostavi za zaseban korak. Izvorni ZIP ostaje neizmijenjen.

Za praktičan rad s AI-jem otvori docs/QA.md i PRVI-ZADATAK.txt. Testovi rade i bez Codexa.
