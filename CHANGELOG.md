# Povijest promjena

## 1.0.0 – 21. prosinca 2026.

Prva lokalna stabilna verzija za školsku demonstraciju restorana Bistro Riva.

- Gost može provjeriti slobodne stolove, rezervirati termin i ponovno dobiti istu potvrdu nakon prekida veze.
- Osoblje se prijavljuje privremenim kodom, prati dnevni raspored, unosi telefonske rezervacije i mijenja statuse.
- Express provjerava ovlasti i ulazne podatke. SQL ograničenje sprječava preklapanje aktivnih rezervacija istog stola.
- Lokalni PGlite čuva rezervacije između pokretanja. Projekt podržava i zasebnu razvojnu PostgreSQL bazu.
- [Windows QA provjera](docs/QA_REPORT_WINDOWS.md) obuhvatila je 16 testova i 200 čitanja rasporeda. Za javnu uporabu potrebna je dodatna provjera.
