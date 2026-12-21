# Claire · proba obnove 6B

Na grani feature/claire uz Node 26, instalirane ovisnosti, Git s commitom 571baa1 i PostgreSQL 17 bin u PATH-u pokreni iz korijena projekta

```powershell
node qa/postgres.mjs
```

Skripta podiže privremeni lokalni klaster za izmišljene podatke i nakon provjere uklanja klaster i probne kopije. Izvodi ove naredbe u vlastitom okruženju za svaki naziv kopije (before_claire i after_claire).

```sh
pg_dump -Fc -f before_claire.dump stol_qa
createdb before_claire
pg_restore --single-transaction --exit-on-error -d before_claire before_claire.dump
```

Na Windowsu i PostgreSQL-u 17.7 obje obnove sačuvale su sve retke stolova i rezervacija. Stari podatkovni sloj pročitao je izvornu potvrdu, novi je pročitao otkazanu rezervaciju s arhiviranim stolom. Nakon obnove sljedeći ID bio je 9. Ponovljena migracija sačuvala je podatke. API paket prošao je 11/11, uključujući konkurentne upise. Test ponovnog otvaranja lokalne mape koristi PGlite.

GitHub Actions koristi postgres:17 za QA API na svježoj bazi. Ova zasebna proba obnove zahtijeva lokalne alate i povijest Gita.

## Prije produkcijske migracije

Dogovoriti prekid upisa, zabilježiti vrijeme i potvrditi dostupnu kopiju Supabasea i mogućnost obnove u odvojenom okruženju. Provjeriti retke, ovlasti, ekstenziju btree_gist i slijed ID-jeva. Lokalna proba obuhvaća jednu aplikacijsku bazu s istom ulogom vlasnika na obje strane. Supabaseove upravljane uloge i servisi zahtijevaju zasebnu provjeru.

Stara verzija nakon promjene inventara odbija pokretanje. Za povratak nakon ponovnog otvaranja upisa prvo sačuvati novije rezervacije i uskladiti ih s obnovljenom kopijom u zasebnoj bazi. Vraćanje stare kopije preko aktivne baze izgubilo bi naknadne upise.
