# STOL – sustav za rezervaciju stolova

[Web-aplikacija](https://stol-kova489.onrender.com) · [Dokumentacija API-ja](docs/API.md) · [Rezultati automatiziranih provjera](https://github.com/kova489/STOL/actions)

STOL objedinjuje internetske i telefonske rezervacije u jednom rasporedu za izmišljeni restoran **Claire** u Splitu. Gost može odabrati konkretan stol, a osoblje prati zauzetost, evidentira dolaske i planira sljedeće termine.

Glavni tehnički izazov nastaje kada gost na internetu i član osoblja tijekom telefonskog razgovora istodobno pokušaju rezervirati isti stol. Oboje mogu vidjeti slobodan termin. Sustav zato provjerava preklapanje i pri upisu u bazu, gdje samo jedna od dviju konkurentnih rezervacija može biti potvrđena.

## Kako restoran upravlja rezervacijama

**Gost** odabire datum, vrijeme i broj osoba. Interaktivni 3D tlocrt i popis prikazuju iste podatke o stolovima te razlikuju zauzete stolove od onih koji su premali za odabranu grupu. Nakon uspješnog upisa gost dobiva broj potvrde koji osoblje može pronaći u rasporedu.

**Osoblje** u dnevnom rasporedu pretražuje i filtrira rezervacije te unosi telefonske dogovore. Prikaz *Sada* razlikuje slobodan stol, stol za koji je termin počeo, ali gosti još nisu stigli, i stol za kojim gosti već sjede. Prikaz *Sljedeći dolazak* izdvaja sve grupe koje stižu u najbližem potvrđenom terminu, neovisno o trenutačnim filtrima.

**Promjene u restoranu** utječu i na buduće rezervacije. Osoblje može dodavati stolove, mijenjati kapacitet i arhivirati stolove uz očuvanje povijesti. Sustav odbija arhiviranje stola s aktivnom rezervacijom i smanjenje kapaciteta ispod broja osoba u rezerviranoj grupi.

## Arhitektura sustava

Aplikacija ima tri sloja. Korisničko sučelje radi u pregledniku, poslužitelj na Renderu obrađuje zahtjeve, a PostgreSQL na Supabaseu trajno čuva podatke. Oba korisnička sučelja pristupaju bazi preko istog API-ja.

```mermaid
flowchart TD
    G[Sučelje gosta] <-->|HTTPS · JSON| E[Node.js i Express na Renderu]
    O[Sučelje osoblja] <-->|HTTPS · JSON| E
    E <-->|SQL preko TLS veze| P[(PostgreSQL na Supabaseu)]
```

| Sloj | Tehnologije i odgovornosti |
| --- | --- |
| [Korisničko sučelje](client/) | React i TypeScript povezuju obrazac, tlocrt i raspored. Vite priprema aplikaciju za preglednik. |
| [Poslužitelj](server/) | Express u okruženju Node.js provjerava ovlasti, valjanost termina i kapacitet stola. Biblioteka `pg` povezuje poslužitelj s PostgreSQL-om. |
| [Baza podataka](database/) | Tablice `stol.tables` i `stol.bookings` povezuju stolove i rezervacije. Ograničenja baze sprječavaju preklapanje aktivnih termina. PGlite omogućuje lokalni razvoj i testiranje. |

[Zajednička pravila](shared/rules.ts) definiraju termine i vremenske izračune za sučelje i poslužitelj. Restoran radi od 12:00 do 23:00 po vremenu u Splitu (`Europe/Zagreb`). Rezervacija traje 90 minuta, pa je posljednji mogući početak u 21:30.

## Obrada rezervacije

Pri odabiru termina preglednik šalje `GET /api/availability`. Odgovor sadrži identifikatore stolova, kapacitete i dostupnost. Imena gostiju ostaju izvan javnog odgovora. Odabir stola vrijedi samo u pregledniku do trenutka potvrde.

Zahtjev `POST /api/reservations` pokreće provjeru i upis. PostgreSQL uspoređuje vremenski raspon nove rezervacije s aktivnim rezervacijama istog stola. Sljedeći primjer prikazuje tri uzastopna zahtjeva za stol 3.

| Traženi termin | Odgovor | Obrazloženje |
| --- | --- | --- |
| 19:00 – 20:30 | `201 Created` | Stol je slobodan tijekom cijelog termina. |
| 20:00 – 21:30 | `409 Conflict` | Prvih 30 minuta preklapa se s potvrđenom rezervacijom. |
| 20:30 – 22:00 | `201 Created` | Nova rezervacija počinje točno kada prethodna završava. |

Druga vrsta problema nastaje kada baza spremi rezervaciju, ali se mrežna veza prekine prije nego što gost primi potvrdu. Preglednik uz svaki pokušaj šalje jedinstveni ključ `Idempotency-Key`. Ponavljanje istog zahtjeva s istim ključem omogućuje povrat izvorne potvrde bez dodatnog upisa.

## Dostupnost i latencija

Dok je prikaz otvoren, aplikacija pet sekundi nakon prethodnog odgovora ponovno provjerava dostupnost. Promjena na drugom uređaju zato postaje vidljiva pri sljedećem uspješnom dohvaćanju.

Tijekom osvježavanja stolovi zadržavaju boje i statuse iz posljednjeg odgovora. Potvrda čeka provjeru dostupnosti, a neuspješan dohvat označava podatke kao zastarjele. Time se izbjegava treperenje statusa čak i kada mreža odgovara sporo.

Pri brzom mijenjanju odabira sučelje čeka 150 ms prije slanja upita i prekida zastarjele zahtjeve. Predmemorija od pet sekundi ubrzava povratak na nedavno pregledani termin. Te optimizacije smanjuju broj zahtjeva i vrijeme tijekom kojeg korisnik čeka prikaz stolova.

## Razvoj i provjera kvalitete

Razvoj je organiziran u Visual Studio Codeu uz pomoć Codexa. Glavni agent koordinira zadatke, a [tri specijalizirana QA agenta](.codex/agents/) provjeravaju API i bazu (`qa_api`), korisničke scenarije (`qa_ui`) te neovisno pregledavaju rezultate (`qa_review`). Aplikacija obrađuje rezervacije bez pozivanja jezičnog modela.

[Automatizirani testovi](qa/) provjeravaju poslovna pravila, komunikaciju između slojeva i ponašanje sučelja. Node.js i Supertest pokrivaju istodobne upise, prava pristupa i ponavljanje zahtjeva. Playwright provjerava rad gosta i osoblja u pregledniku, uključujući mobilni prikaz i osvježavanje pri sporoj vezi. [GitHub Actions](.github/workflows/ci.yml) izvršava provjere uz zasebnu PostgreSQL bazu.

## Opseg projekta

STOL je školski projekt za jedan restoran. U javnom demonstracijskom načinu svi posjetitelji mogu pristupiti funkcijama osoblja i mijenjati zajednički raspored. Taj je način rada namijenjen isključivo izmišljenim podacima.

[Postavljanje na Renderu](docs/RENDER.md) · [Migracija baze na Supabase](docs/SUPABASE_MIGRATION.md) · [Postupak testiranja](docs/QA.md)

**Autor projekta** · Mateo Kovačević, 4.d
