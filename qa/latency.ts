import { connect } from "../server/database.ts";
import { makeApp } from "../server/app.ts";
import { nextDay, localTime } from "../shared/rules.ts";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { platform, arch } from "node:os";
// Samo lokalni Express na privremenom portu i izdvojena baza u memoriji.
const db = await connect();
const date = nextDay(localTime().date);
const code = randomUUID();
const server = makeApp(db, code).listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const address = server.address();
  if (!address || typeof address === "string") throw Error("Nedostupan port");
  const url = "http://127.0.0.1:" + address.port + "/api/";
  for (let i = 0; i < 1000; i++) {
    await db.create(
      randomUUID(),
      {
        date: nextDay(date, Math.floor(i / 5)),
        time: "19:00",
        guestName: "Gost " + i,
        tableId: (i % 5) + 1,
        partySize: 2,
      },
      "web",
    );
  }
  const login = await fetch(url + "login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw Error("Prijava nije uspjela");
  for (const route of ["reservations", "staff/overview"]) {
    const schedule = url + route + "?date=" + date;
    const headers = { cookie };
    const warm = await fetch(schedule, { headers });
    const bytes = (await warm.arrayBuffer()).byteLength;
    console.log({
      node: process.version,
      platform: platform(),
      arch: arch(),
      route,
      bytes,
    });
    for (const parallel of [1, 10]) {
      const durations: number[] = [];
      let errors = 0;
      await Promise.all(
        Array.from({ length: parallel }, async () => {
          for (let i = 0; i < 100 / parallel; i++) {
            const start = performance.now();
            try {
              const r = await fetch(schedule, {
                headers,
                signal: AbortSignal.timeout(10000),
              });
              const body = await r.json();
              if (!r.ok || (route === "reservations" ? body : body.rows).length !== 5) errors++;
              else durations.push(performance.now() - start);
            } catch {
              errors++;
            }
          }
        }),
      );
      durations.sort((a, b) => a - b);
      const q = (p: number) =>
        durations[Math.ceil(p * durations.length) - 1]?.toFixed(2);
      console.log({
        parallel,
        ok: durations.length,
        errors,
        p50_ms: q(0.5),
        p95_ms: q(0.95),
      });
      if (errors) process.exitCode = 1;
    }
  }
} finally {
  server.close();
  await db.close();
}
