# QA u tri uloge

1. Otvori cijelu mapu STOL u VS Codeu s lokalnim Codexom. Prije prvog pregleda pokreni npm ci pa npx playwright install chromium. U Windows PowerShellu mogu se koristiti npm.cmd i npx.cmd.
2. U Codex zalijepi sadržaj PRVI-ZADATAK.txt. Uloge se nalaze u .codex/agents. Ako klijent nema dostupne podagente, ista tri zadatka možeš zadati zasebno. Nikome ne šalji privremeni kod osoblja ili .env.
3. Koordinator prvo izgradi aplikaciju i pošalje odvojene zadatke. qa_api čita SQL i provjerava pravila, qa_ui prolazi aplikaciju u pregledniku, a qa_review uspoređuje nalaze sa zahtjevima i traži nedostatke u pokrivenosti. Agenti nasljeđuju dozvole glavnog klijenta. Upute o radu bez promjene koda nisu tehnička izolacija.
4. Prije prihvaćanja izmjena traži stvarni rezultat naredbe i primjer greške. Zatim traži ispravak s testom koji bi ulovio istu grešku.

## Naredbe

Ako je port 3088 zauzet, prije pokretanja u PowerShellu postavi `$env:QA_PORT='31888'`. Testni poslužitelj koristi izoliranu bazu u memoriji.

| Naredba | Što dokazuje |
| --- | --- |
| npm run check | TypeScript provjera |
| npm run build | Vite izrađuje dist |
| npm test | 4 testa zajedničkih pravila i 11 API/integracijskih testova |
| npm run qa:ui | 11 Playwright scenarija nakon builda, privremeni poslužitelj na portu 3088 |
| npm run qa | Sve četiri prethodne provjere redom |
| npm run qa:latency | Mjerenje samo na novom lokalnom procesu i bazi u memoriji |

Izolirani testovi koriste izmišljene goste i privremene baze. Za ponavljanje API testova na vanjskom PostgreSQL poslužitelju koristi svježu lokalnu bazu stol_qa iz CI konfiguracije. Ovaj test dodaje zapise pa svako izvođenje zahtijeva praznu testnu bazu. GitHub Actions pokreće naredbe iz .github/workflows/ci.yml na push i pull request ili ručno kad je projekt u repozitoriju s uključenim Actions. Nema automatske objave ni LLM poziva u CI-ju.

## Vježba koju možeš pokazati profesoru

Otvori dva prozora na istom terminu. U oba odaberi stol 3, zatim u prvom potvrdi. U drugom potvrdi bez osvježavanja. Očekuješ poruku o zauzetom stolu i samo jedan zapis u rasporedu. Razmisli zašto provjera u Reactu sama ne bi bila dovoljna.

Za sljedeću izmjenu pokušaj s ovim zahtjevom agentu.

> Dodaj filtar Web / Telefon u dnevni raspored. Prvo napiši Playwright test koji prikazuje po jedan zapis iz svakog kanala i dokaži da pada prije izmjene. Implementiraj filtar bez promjene API-ja. Ponovno pokreni provjere i objasni mi kako se u Reactu filtrira niz rezervacija.
