-- Privatna shema za STOL. Primijeni samo na razvojnoj bazi.
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SCHEMA IF NOT EXISTS stol;
REVOKE ALL ON SCHEMA stol FROM PUBLIC;
CREATE TABLE IF NOT EXISTS stol.tables (
 id smallint PRIMARY KEY,
 capacity smallint NOT NULL CHECK (capacity BETWEEN 1 AND 8),
 UNIQUE (id,capacity)
);
INSERT INTO stol.tables VALUES (1,2),(2,2),(3,4),(4,4),(5,6),(6,8) ON CONFLICT (id) DO NOTHING;
CREATE TABLE IF NOT EXISTS stol.bookings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_key uuid NOT NULL UNIQUE,
 table_id smallint NOT NULL,
 capacity smallint NOT NULL,
 FOREIGN KEY (table_id,capacity) REFERENCES stol.tables(id,capacity),
 day date NOT NULL,
 start_min int NOT NULL CHECK (start_min BETWEEN 720 AND 1290 AND start_min%30=0),
 party_size smallint NOT NULL CHECK (party_size BETWEEN 1 AND capacity),
 guest_name text NOT NULL CHECK (length(trim(guest_name)) BETWEEN 1 AND 80),
 source text NOT NULL CHECK (source IN ('web','phone')),
 status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','arrived','completed','cancelled','no_show')),
 created_at timestamptz NOT NULL DEFAULT now(),
 -- [19:00,20:30) dopušta novu rezervaciju u 20:30.
 EXCLUDE USING gist (table_id WITH =, day WITH =, int4range(start_min,start_min+90,'[)') WITH &&)
 WHERE (status IN ('confirmed','arrived'))
);
CREATE INDEX IF NOT EXISTS bookings_day ON stol.bookings(day,start_min);
