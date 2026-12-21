# Ugovor za React i Express

Sve su putanje pod /api. Zapisi su u JSON formatu. Za POST i PATCH postavi Content-Type na application/json. Datum je YYYY-MM-DD, vrijeme je HH:mm u zoni Europe/Zagreb. Claire u početku ima stolove 1–6 s kapacitetima 2, 2, 4, 4, 6 i 8. Termini počinju svakih 30 minuta od 12:00 do 21:30. Rezervacija traje 90 minuta bez pauze za pripremu.

| Ruta | Ulaz | Rezultat |
| --- | --- | --- |
| GET /tables | sesija | Aktivni stolovi i kapaciteti |
| POST /tables | sesija, action (add, edit, remove), id za edit/remove, capacity 1–8 za add/edit | Arhiviranje ili izmjena. Sukob s aktivnom rezervacijom daje 409 |
| GET /staff/overview | sesija, date (datum ili now) | now, rows, tables i arrivals za prvi sljedeći termin |
| GET /health | — | Dostupnost baze |
| GET /availability | date, time, partySize u upitu | Popis id, capacity, state (free, small ili busy) |
| POST /reservations | Podaci ispod i zaglavlje Idempotency-Key s UUID-om | 201 i potvrda |
| POST /login | code | Kolačić sesije osoblja |
| POST /logout | {} i sesija | Poništenje sesije |
| GET /reservations | date i sesija | Dnevni raspored s imenima, izvorom i statusom |
| POST /staff/phone | Kao javni upis uz sesiju | 201 i potvrda, izvor phone |
| PATCH /reservations/{id} | status i sesija | Izmijenjeni zapis |

Primjer tijela zahtjeva za upis

```json
{"date":"2030-06-15","time":"19:00","partySize":4,"tableId":3,"guestName":"Gost 1"}
```

Potvrda sadrži id, date, time, tableId i partySize. Za isti ključ i sadržaj ponavlja se izvorna uspješna potvrda. Konflikt sadržaja ili termina vraća 409. Odbijene pokušaje baza ne čuva. Pogrešan ulaz daje 400, nedostatak prijave 401, previše neuspjelih prijava 429. Kod mrežnog prekida ili greške 5xx klijent zadržava pokušaj u sessionStorageu kad je dostupan i nudi ponavljanje. Poslužiteljske pogreške imaju polje error.

Dozvoljeni prijelazi su confirmed → arrived, cancelled ili no_show i arrived → completed. Samo confirmed i arrived zauzimaju stol unutar planiranog intervala. Promjene statusa su ručne.
