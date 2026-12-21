# STOL 1.0.0 — Windows QA

Rezultati Faze 2 od 21. prosinca 2026. na Windowsu x64 uz Node.js 26.15.1, npm 11.21.3, Supertest 7.3.2, Playwright 1.58.2 i Microsoft Edge. Izvještaj prenosi prethodno mjerenje. Pri pripremi Git verzije testovi nisu ponovno pokretani.

## Rezultati koordinatora

| Naredba | Ishod | Trajanje naredbe |
|---|---|---:|
| `npm.cmd run check` | TypeScript bez prijavljenih pogrešaka | 1,70 s |
| `npm.cmd run build` | Vite 7.3.8, 1.707 modula | 2,24 s |
| `npm.cmd test` | 3/3 pravila i 8/8 API i baza, testovi 3,77 s | 4,16 s |
| `npm.cmd run qa:ui` | 5/5 u Edgeu, Playwright 6,7 s | 8,05 s |
| `npm.cmd run qa:latency` | 200/200 uspješnih čitanja | 2,00 s |

Svih pet završnih naredbi vratilo je izlazni kod 0. Ukupno je prošlo 16 funkcionalnih testova. Mjerenje latencije vodi se zasebno.

## Agenti i poteškoće

Nakon uspješnih provjera tipova i izgradnje dva su agenta radila paralelno.

- **qa_api** provjerio je pravila i integraciju baze. Tri testa pravila prošla su, a sandbox je blokirao lokalni HTTP zahtjev uz EACCES na 127.0.0.1. Koordinator je reproducirao problem.
- **qa_ui** analizirao je korisničke tokove i pristupačnost. Playwright se zaglavio, a njegov testni poslužitelj zadržao je port 3088. Koordinator je provjerio stablo procesa i uz odobrenje zaustavio samo zaglavljenu QA grupu.

Koordinator je uz odobrenje izvan sandboxa uspješno ponovio oba paketa na izoliranim bazama. Playwright je prijavio upozorenja DEP0205 i NO_COLOR/FORCE_COLOR. Nakon oba izvještaja **qa_review** usporedio je dokaze, kod testova i zahtjeve te procijenio spremnost za demonstraciju bez dodatnog izvršavanja testova.

## Kako ponoviti provjeru u PowerShellu

Otvori korijen projekta s instaliranim ovisnostima. Pokreći redom i nastavi tek nakon uspjeha svake naredbe.

```powershell
npm.cmd run check
npm.cmd run build
$env:QA_DATABASE_URL = $null
npm.cmd test
```

U istom prozoru postavi putanju i pokreni Playwright. Edge na ovoj putanji zamjenjuje zasebno instalirani Playwrightov Chromium.

```powershell
$env:QA_CHROME = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
if (!(Test-Path -LiteralPath $env:QA_CHROME -PathType Leaf)) {
    throw "Provjeri putanju do Microsoft Edgea."
}
npm.cmd run qa:ui
```

Varijable vrijede za trenutačni proces i njegove potomke. Playwright sam pokreće izolirani poslužitelj na 127.0.0.1:3088 uz STOL_TEST=1. Ako je port zauzet, provjeri koji ga proces koristi prije zaustavljanja. API testovi koriste PGlite u memoriji i privremenu mapu za provjeru trajnosti.

## Što je potvrđeno

Pravila pokrivaju zagrebačku vremensku zonu, radno vrijeme, kalendarske datume i prošle termine. API testovi pokrivaju privatnost, ovlasti, kapacitet, preklapanje, duplikate, promjene statusa i ponovno otvaranje lokalne baze. Pri sukobu weba i telefona za isti stol jedan zahtjev dobio je 201, drugi 409, a spremljen je jedan zapis.

| Playwright scenarij | Trajanje |
|---|---:|
| Odvojene sesije gosta i osoblja, potvrda i otkaz | 1,20 s |
| Mobilna rezervacija na 390 × 844 i dio navigacije tipkovnicom | 436 ms |
| Oporavak iste potvrde nakon prekida i osvježavanja | 510 ms |
| Telefonski unos, dolazak, završetak i odjava | 663 ms |
| Sukob pri zastarjelom prikazu | 505 ms |

## Latencija

Nakon revizije pokrenut je `npm.cmd run qa:latency`. Lokalni Express i zagrijani PGlite u memoriji sadržavali su 1.000 izmišljenih rezervacija. Dnevni odgovor sadržavao je pet zapisa i 821 bajt.

| Istodobna čitanja | Uspješna | Pogreške | p50 | p95 |
|---:|---:|---:|---:|---:|
| 1 | 100 | 0 | 0,82 ms | 1,37 ms |
| 10 | 100 | 0 | 7,49 ms | 10,77 ms |

p50 je medijan. Pri deset istodobnih čitanja 95 od 100 zahtjeva završilo je za približno 10,77 ms ili brže. Mjerenje uključuje lokalni HTTP dohvat i parsiranje JSON-a. Ne obuhvaća mrežu do javnog poslužitelja, hladno pokretanje, upise, prikaz Reacta ni dugotrajno opterećenje.

## Granice zaključka

U testiranim tokovima nema potvrđenog blokatora za lokalnu školsku demonstraciju. U ovoj provjeri nisu ispitani POKRENI.cmd, zasebni PostgreSQL, obnova sigurnosne kopije, fizički mobilni uređaj, čitač zaslona ni potpuna navigacija tipkom Tab. Preostaju dodatni scenariji za istek sesije, HTTP 429, nedolazak gosta, istodobne promjene statusa i ponavljanje zahtjeva nakon otkaza. Spremnost za javnu uporabu nije potvrđena.
