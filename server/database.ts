import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import pg from "pg";
import { postgresConfig } from "./postgres.ts";
import {
  clock,
  minutes,
  transitions,
  type Booking,
  type Input,
  type Status,
} from "../shared/rules.ts";

export async function connect(directory?: string, url?: string) {
  // Samo izolirani PostgreSQL testovi bez direktorija koriste lokalni CI servis.
  const qa = !directory && url && url === process.env.QA_DATABASE_URL &&
    /^postgres(ql)?:\/\/[^/]*@127\.0\.0\.1:\d+\/stol_qa$/.test(url) &&
    URL.parse(url)?.hostname === "127.0.0.1";
  const pool = url
    ? new pg.Pool(qa ? { connectionString: url, max: 10 } : await postgresConfig(url))
    : undefined;
  const local = pool
    ? undefined
    : new PGlite(directory ?? "memory://", { extensions: { btree_gist } });
  if (local || qa) {
    const sql = await readFile(new URL("../database/schema.sql", import.meta.url), "utf8");
    const migration = await readFile(new URL("../database/claire.sql", import.meta.url), "utf8");
    if (local) await local.exec(sql + migration);
    else await pool!.query(sql + migration);
  }
  async function rows<T>(
    statement: string,
    args: unknown[] = [],
  ): Promise<T[]> {
    const result = pool
      ? await pool.query(statement, args)
      : await local!.query(statement, args);
    return result.rows as T[];
  }
  // Fail startup if the separate Claire migration is missing.
  await rows('SELECT archived FROM stol.tables LIMIT 0');
  const fields =
    'id, day::text as date, start_min, table_id AS "tableId", party_size AS "partySize", guest_name AS "guestName",source,status';
  type Row = Omit<Booking, "time"> & { start_min: number };
  const booking = ({ start_min, ...data }: Row): Booking => ({
    ...data,
    time: clock(start_min),
  });
  return {
    inventory: () =>
      rows<{ id: number; capacity: number }>(
        "SELECT id,capacity FROM stol.tables WHERE NOT archived ORDER BY id",
      ),
    async updateTable(id: number | null, capacity: number | null) {
      const changed =
        id === null
          ? await rows(
              "INSERT INTO stol.tables(capacity) VALUES ($1) RETURNING id",
              [capacity],
            )
          : await rows(
              `UPDATE stol.tables t SET archived=($2::smallint IS NULL), capacity=coalesce($2::smallint,t.capacity)
             WHERE id=$1 AND NOT archived RETURNING id`,
              [id, capacity],
            );
      return !!changed.length;
    },
    close: () => (pool ? pool.end() : local!.close()),
    health: () => rows("SELECT 1"),
    async busy(date: string, time: string) {
      const hits = await rows<{ table_id: number }>(
        `SELECT table_id FROM stol.bookings WHERE day=$1 AND status IN ('confirmed','arrived') AND int4range(start_min,start_min+90,'[)') && int4range($2::int,$2::int+90,'[)')`,
        [date, minutes(time)],
      );
      return hits.map((r) => r.table_id);
    },
    async arrivals(day: string, minute: number) {
      const hits = await rows<Row>(
        `SELECT ${fields} FROM stol.bookings
      WHERE status='confirmed' AND (day,start_min) = (
        SELECT day,start_min FROM stol.bookings WHERE status='confirmed' AND (day,start_min)>=($1::date,$2::integer)
        ORDER BY day,start_min LIMIT 1
      ) ORDER BY table_id`,
        [day, minute],
      );
      return hits.map(booking);
    },
    async list(day: string) {
      return (
        await rows<Row>(
          `SELECT ${fields} FROM stol.bookings WHERE day=$1 ORDER BY start_min,table_id,created_at`,
          [day],
        )
      ).map(booking);
    },
    async find(key: string) {
      const [r] = await rows<Row>(
        `SELECT ${fields} FROM stol.bookings WHERE request_key=$1`,
        [key],
      );
      return r && booking(r);
    },
    async create(key: string, p: Input, source: Booking["source"]) {
      // Jedan INSERT je atomski. PostgreSQL odlučuje i kad dva procesa pišu istodobno.
      const [r] = await rows<Row>(
        `INSERT INTO stol.bookings(request_key,day,start_min,table_id,capacity,party_size,guest_name,source)
     SELECT $1,$2,$3,id,capacity,$5,$6,$7 FROM stol.tables WHERE id=$4 AND NOT archived AND capacity >= $5
     RETURNING ${fields}`,
        [
          key,
          p.date,
          minutes(p.time),
          p.tableId,
          p.partySize,
          p.guestName,
          source,
        ],
      );
      if (!r) throw Object.assign(Error("Table changed"), { code: "23P01" });
      return booking(r);
    },
    async change(id: string, status: Status) {
      const allowed = (Object.keys(transitions) as Status[]).filter((s) =>
        transitions[s].includes(status),
      );
      const [r] = await rows<Row>(
        `UPDATE stol.bookings SET status=$2 WHERE id=$1 AND status=ANY($3::text[]) RETURNING ${fields}`,
        [id, status, allowed],
      );
      return r && booking(r);
    },
  };
}
export type DB = Awaited<ReturnType<typeof connect>>;
