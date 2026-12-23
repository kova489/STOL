# STOL · Claire

Web-aplikacija za rezervaciju stolova u restoranu Claire u Splitu. Gost bira konkretan stol, a osoblje na istom rasporedu prati internetske i telefonske rezervacije.

**[Otvori aplikaciju](https://stol-kova489.onrender.com)** · [Provjeri vezu s bazom](https://stol-kova489.onrender.com/api/health)

Školski projekt · Mateo Kovačević, 4.d

## Rezervacija iz perspektive gosta

1. Odaberi datum, vrijeme i broj gostiju od 1 do 8. Restoran radi od 12 do 23 sata. Rezervacija traje 90 minuta pa je posljednji početak u 21:30 po splitskom vremenu.
2. U **3D tlocrtu** ili **Popisu** odaberi slobodan stol. Ponovni klik poništava odabir. Možeš mijenjati prikaz bez pomicanja ostatka obrasca.
3. Unesi ime, potvrdi rezervaciju i sačuvaj broj potvrde. Za školsku demonstraciju koristi izmišljene podatke.

Odabir stola još ne zauzima termin. Ako netko u međuvremenu potvrdi isti stol, aplikacija će zatražiti novi odabir.

## Osoblje

U javnom školskom načinu ispod polja za prijavu piše **Mali hint: 1234**. Svi posjetitelji tada mogu pregledavati i mijenjati zajednički raspored i stolove. Koristi samo izmišljena imena. [Otvori Osoblje](https://stol-kova489.onrender.com/#osoblje)

| Prikaz ili radnja | Što omogućuje |
| --- | --- |
| **Sada** | Prikaz trenutačne situacije u restoranu. Razlikuje slobodne stolove, započete termine bez evidentiranog dolaska i stolove za kojima su gosti stigli. |
| **Sljedeći dolazak** | Prikazuje sve grupe u najbližem potvrđenom terminu, neovisno o filtrima dnevnog rasporeda. |
| **Dnevni raspored** | Pretraživanje i filtriranje rezervacija, telefonski unos, otkazivanje, evidentiranje dolaska, nedolaska i završetka posjeta. |
| **Uredi stolove** | Dodavanje, promjena kapaciteta i arhiviranje. Povijest rezervacija ostaje sačuvana. |

Stol s aktivnom rezervacijom ne može se arhivirati. Ako je za njega rezervirano četvero mjesta, kapacitet se ne može smanjiti na tri.

## Kako sustav radi

```mermaid
flowchart TD
    G[Gost] --> R[React u pregledniku]
    O[Osoblje] --> R
    R <-->|HTTPS i JSON| E[Node.js i Express na Renderu]
    E <-->|SQL preko TLS veze| P[(PostgreSQL na Supabaseu)]
```

- **React i TypeScript** upravljaju obrascem, tlocrtom i rasporedom. Vite priprema datoteke koje poslužitelj isporučuje pregledniku.
- **Express** provjerava unos, ovlasti, radno vrijeme i kapacitet. Gost nema izravan pristup bazi.
- **PostgreSQL** sprječava preklapanje aktivnih rezervacija čak i kad dva zahtjeva stignu istodobno. Za lokalni razvoj dostupan je PGlite.

### Primjer dviju rezervacija

Ako je stol 3 rezerviran u 19:00, zahtjev za 20:00 preklapa se s postojećim terminom i vraća HTTP 409. U 20:30 prethodni termin završava pa nova rezervacija može početi. Ako se nakon upisa izgubi odgovor, ponavljanje istog zahtjeva s istim ključem `Idempotency-Key` omogućuje dohvat postojeće potvrde bez dvostrukog upisa.

### Osvježavanje dostupnosti

Otvoreni prikaz periodično dohvaća podatke u pozadini, s razmakom od pet sekundi. Dok odgovor stiže, stolovi zadržavaju prethodne boje i statuse. Potvrda čeka provjeru dostupnosti. Ako dohvat ne uspije, sučelje označava zastarjele podatke.

Kratkotrajna predmemorija od pet sekundi ubrzava povratak na prethodni termin. Kod brzih promjena odabira aplikacija čeka 150 ms prije slanja upita i prekida zastarjele zahtjeve.

## Lokalno pokretanje

Preporučeni su Node.js 24 i npm. Za lokalnu probu koristi čistu kopiju projekta bez produkcijskog okruženja i bez postavljenog `DATABASE_URL`.

```sh
git clone https://github.com/kova489/STOL.git
cd STOL
npm ci
npm run dev
```

Otvori [localhost na portu 3000](http://127.0.0.1:3000). Terminal ostavi otvoren dok aplikacija radi. Za zaustavljanje pritisni Ctrl+C. U Windows PowerShellu možeš koristiti `npm.cmd` umjesto `npm`.

## Karta projekta

| Putanja | Sadržaj |
| --- | --- |
| `client/` | React komponente, prikazi gosta i osoblja te pozivi API-ju |
| `server/` | Pokretanje poslužitelja, Express rute i pristup podacima |
| `shared/` | Zajednička pravila za termine, vrijeme i podatke |
| `database/` | SQL shema i migracija za Claire |
| `qa/` | Testovi pravila, API-ja i sučelja te mjerenja latencije |
| `.codex/agents/` | Uloge za provjeru API-ja, sučelja i neovisni pregled rezultata |
| `.github/workflows/` | Automatizirane provjere na GitHubu |
| `docs/` | Tehničke upute i izvještaji o provjerama |

## Provjera kvalitete

Pokreni u razvojnom okruženju s izoliranim testnim podacima.

```sh
npx playwright install chromium
npm run qa
```

Naredba provjerava TypeScript, gradi aplikaciju, pokreće testove poslovnih pravila i API-ja te provjerava korisničke scenarije u Playwrightu. Za mjerenje vremena odgovora koristi `npm run qa:latency`.

Za provjeru javnog načina postavi `STAFF_CODE=1234` u lokalnom `.env` prije pokretanja. Druga vrijednost skriva hint i postaje jedini važeći kod.

U lokalnoj provjeri za reviziju `91bede9` prošlo je **28 od 28 testova**. Od toga 15 pokriva API i poslovna pravila, a 13 provjerava sučelje. [GitHub Actions](https://github.com/kova489/STOL/actions) prikazuje rezultate za pojedine revizije.

## Objava

Render pokreće aplikaciju iz grane `main`. Objava se pokreće ručno nakon provjera. Sama promjena na GitHubu ne mijenja aktivnu verziju na Renderu. Nakon mirovanja prvo otvaranje može potrajati.

Produkcijska baza koristi zasebno pripremljenu shemu. Prije promjena sheme provjeri sigurnosnu kopiju i postupak obnove. Lokalne postavke, tajne i sigurnosne kopije ostaju izvan repozitorija.

[Postavljanje Rendera](docs/RENDER.md) · [Migracija na Supabase](docs/SUPABASE_MIGRATION.md) · [Provjere kvalitete](docs/QA.md)
