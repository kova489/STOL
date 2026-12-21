# STOL — početna migracija Supabasea

Faza 4E primijenjena je jednom na projekt određen lokalnim DATABASE_URL. Node.js i pg koristili su server/postgres.ts uz provjereni CA i TLS 1.3. Prije upisa uspoređen je otisak cilja s prethodnom provjerom i potvrđene su baza postgres, sheme auth i storage te uloge anon i authenticated.

1. Unutar BEGIN ponovno provjeriti da stol i btree_gist ne postoje i da je ekstenzija dostupna i premjestiva. Ako se stanje razlikuje, zaustaviti postupak.
2. Izvršiti sljedeći uvod umjesto uvodnih naredbi iz database/schema.sql kako bi objekti ekstenzije ostali u privatnoj shemi.

```sql
CREATE SCHEMA stol;
REVOKE ALL ON SCHEMA stol FROM PUBLIC, anon, authenticated;
CREATE EXTENSION btree_gist WITH SCHEMA stol;
```

3. Izvršiti database/schema.sql od CREATE TABLE IF NOT EXISTS stol.tables do kraja. Potom izvršiti `REVOKE ALL ON ALL TABLES IN SCHEMA stol FROM PUBLIC, anon, authenticated;`.
4. Nakon SAVEPOINT sample upisati izmišljenu rezervaciju za stol 3 u 19:00. Postaviti SAVEPOINT conflict. Za 20:00 očekivati SQLSTATE 23P01, izvršiti ROLLBACK TO conflict i potvrditi da 20:30 prolazi. ROLLBACK TO sample uklanja probne upise.
5. Prije COMMIT provjeriti strukturu i efektivna prava preko pg_class.oid, has_schema_privilege, has_table_privilege i has_any_column_privilege. Svaka neočekivana pogreška prije potvrde zahtijeva ROLLBACK. Nakon COMMIT ponoviti provjeru.

Prvi pokušaj poništen je zbog 42P01 u provjeri ovlasti. Prije drugog potvrđeno je početno stanje. Nakon uspješne migracije postoje dvije tablice, šest indeksa, 12 ograničenja tipova p/u/f/x/c, šest stolova kapaciteta 2, 2, 4, 4, 6 i 8 te nula rezervacija. Obje uloge nemaju izravna prava na shemu, tablice ni stupce.
