# Izvještaj provjere · 21. prosinca 2026.

Polazište je bio STOL_AI_starter. Njegovih osam testova lokalne logike prošlo je prije izrade nove verzije. Stara verzija imala je lokalnu pohranu, nacrt SQL-a i nezaštićen raspored. Nova izvedba radi iz zasebne mape, s jednim poslužiteljem i zasebnim sesijama u pregledniku.

## Rezultati nove verzije

| Provjera | Ishod |
| --- | --- |
| Čista instalacija npm ci, Vite build i ponovno pokretanje s rezervacijom | Prošlo na Linuxu x64 uz Node.js 24.24.0 |
| TypeScript | Prošlo |
| Testovi vremena i pravila | 3/3 |
| API i baze | 8/8 |
| Preglednik Chromium, pet Playwright scenarija | 5/5 |
| Ponovljeni API paket uz zaseban lokalni PostgreSQL 19 | 8/8. Test ponovnog otvaranja ostaje na lokalnom PGliteu |

Ukupno 16 različitih testova. U ponovljenom paketu zasebni PostgreSQL provjerava i sukob weba s telefonskim upisom. Isti ključ ponavlja istu potvrdu, različiti pokušaji za isti stol daju jedan 201 i jedan 409. U testu prekida Playwright je propustio zahtjev do servera, zadržao broj potvrde, prekinuo dostavu odgovora i nakon osvježavanja usporedio vraćeni broj s prvotnim.

Prvi prolaz kroz preglednik otkrio je da ponovni izbor istog termina može isprazniti popis stolova bez novog dohvata. Funkcija edit sada preskače nepromijenjene vrijednosti. Ponovno su pokrenuti svi scenariji.

## Latencija za lokalnu probu

Node.js 24.24.0, Linux x64, Express preko loopbacka, zagrijani PGlite u memoriji, 1.000 izmišljenih rezervacija, pet na odabrani dan, JSON od 821 bajta. Vrijeme obuhvaća HTTP dohvat i parsiranje odgovora.

| Istodobna čitanja | Uspješno | Pogreške | p50 | p95 |
| --- | --- | --- | --- | --- |
| 1 | 100 | 0 | 2,17 ms | 3,70 ms |
| 10 | 100 | 0 | 17,84 ms | 50,49 ms |

p95 od 50,49 ms znači da je 95 od 100 čitanja trajalo najviše toliko. Mjerenje ne uključuje internet, hladno pokretanje, iscrtavanje Reacta ili hosting.

## Što još treba provjeriti

Windows pokretač, lokalno pokretanje u korisnikovu Codexu, GitHub Actions i hosting nisu pokrenuti u ovoj provjeri. Tri datoteke QA agenata su konfiguracija. Rezultati pripadaju izvršenim automatiziranim testovima. Nije obavljena zasebna AI revizija triju agenata. Mobilni prikaz je ispitan u Chromiumu na širini 390 px. Testovi osoblja i gosta koriste odvojene sesije istog računala.

Prije javne uporabe treba odvojiti zaposleničke račune, definirati prava i rokove čuvanja podataka, provjeriti oporavak baze, postaviti HTTPS i provesti zasebnu provjeru sigurnosti. Koristi samo testna imena.
