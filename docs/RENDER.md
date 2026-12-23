# STOL na Renderu

Na postojećem servisu stol-kova489 pričekaj uspješan STOL QA za točan main commit. U Manual Deploy odaberi Deploy a specific commit, provjeri SHA i potvrdi Deploy. Migracija 6C već je primijenjena. Zadrži URL i postavke servisa.

| Postavka | Vrijednost |
|---|---|
| Service Type | Web Service |
| Repository / Branch | kova489/STOL / main |
| Root Directory | ostaviti prazno |
| Runtime | Node |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `node server/start.ts` |
| Health Check Path | `/api/health` |
| Auto-Deploy | Off |
| Instances | 1 |

## Environment

- `NODE_ENV=production` uključuje vezanje na 0.0.0.0, Secure kolačiće i postavke proxyja.
- Node.js 24 odabire datoteka `.node-version`. Ukloni eventualnu drugačiju vrijednost NODE_VERSION na Renderu.
- `PORT` postavlja Render. Zadana produkcijska vrijednost je 10000.
- `DATABASE_URL` postavi kao tajnu. Koristi Supabase Session pooler, port 5432, s URL-kodiranom lozinkom i pripremljenom shemom stol. Dopušten je samo parametar sslmode. Aplikacija uvijek provjerava CA i naziv poslužitelja.
- Za javnu školsku demonstraciju postavi `STAFF_CODE=1234` i ponovno pokreni servis s novim kodom aplikacije. Svi posjetitelji tada imaju pristup rezervacijama i uređivanju stolova. Koristi isključivo izmišljene podatke. Za privatni način zamijeni vrijednost dugim nasumičnim kodom i ponovno pokreni servis. Hint se prikazuje samo u javnom načinu. Nemoj koristiti prefiks VITE_ za tajne.
- `SUPABASE_CA_FILE` ostavi prazno. Repozitorij uključuje javni certifikat certs/prod-ca-2021.crt. Zamijeni ga prije isteka 26. travnja 2031. ili pri promjeni izdavatelja.
- Ne postavljaj STOL_TEST, QA_DATABASE_URL ni NODE_TLS_REJECT_UNAUTHORIZED.

## Provjera nakon objave

Health provjerava vezu s bazom i vraća samo ok uz HTTP 200 ili 503. Nema automatskih migracija. Koristi HTTPS. Prije javnog pristupa potvrdi da posljednji pouzdani proxy postavlja stvarni IP klijenta na desni kraj X-Forwarded-For i da nema izravnog pristupa aplikaciji mimo proxyja. Express vjeruje jednom koraku. Ako mrežna topologija odstupa, prilagodi povjerenje prije uporabe.

Sesija traje četiri sata uz HttpOnly, SameSite=Strict, Secure i putanju /api. Nakon osam pogrešnih prijava ista IP adresa dobiva 429 do kraja minutnog prozora. Produkcija dopušta deset javnih pokušaja rezervacije i 120 drugih API zahtjeva po IP adresi u minuti, osim health provjere. Ograničenja i sesije vrijede po procesu te nestaju pri ponovnom pokretanju.

Izvori su [Render Web Services](https://render.com/docs/web-services), [Node.js](https://render.com/docs/node-version), [health provjere](https://render.com/docs/health-checks), [objave](https://render.com/docs/deploys) i [Express proxy](https://expressjs.com/en/guide/behind-proxies.html).
