import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { connect } from "../server/database.ts";
import { makeApp } from "../server/app.ts";
import { localTime, nextDay } from "../shared/rules.ts";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = process.env.QA_DATABASE_URL;
if (url && !/^postgres(ql)?:\/\/[^/]*@127\.0\.0\.1:\d+\/stol_qa$/.test(url))
  throw Error("QA prihvaća samo izdvojenu lokalnu bazu stol_qa.");
const db = await connect(undefined, url);
after(() => db.close());
const app = makeApp(db, "test-code");
const p = {
  date: nextDay(localTime().date),
  time: "19:00",
  guestName: "Gost A",
  partySize: 4,
  tableId: 3,
};
const guest = request(app);
const staff = request.agent(app);
await staff.post("/api/login").send({ code: "test-code" }).expect(200);
const post = (input = p, key = crypto.randomUUID()) =>
  guest.post("/api/reservations").set("Idempotency-Key", key).send(input);
const list = (date: string) =>
  staff.get("/api/reservations").query({ date }).expect(200);
const phone = (input = p) =>
  staff
    .post("/api/staff/phone")
    .set("Idempotency-Key", crypto.randomUUID())
    .send(input);
test("Javni prikaz ne otkriva imena, kapacitet i zauzetost imaju točne oznake", async () => {
  const data = { ...p, date: nextDay(p.date, 1) };
  await post(data).expect(201);
  const r = await guest
    .get("/api/availability")
    .query({ date: data.date, time: p.time, partySize: 4 })
    .expect(200);
  assert.deepEqual(
    r.body.map((s: { state: string }) => s.state),
    ["small", "small", "busy", "free", "free", "free"],
  );
  assert.deepEqual(Object.keys(r.body[2]).sort(), ["capacity", "id", "state"]);
});
test("Dvije osobe istodobno traže stol preko weba i telefona", async () => {
  const results = await Promise.all([
    post(),
    phone({ ...p, guestName: "Gost B" }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal((await list(p.date)).body.length, 1);
});
test("Paralelni duplikati i ponavljanje nakon gubitka odgovora", async () => {
  const key = crypto.randomUUID(),
    data = { ...p, date: nextDay(p.date, 2) };
  const [a, b] = await Promise.all([
    post(data, key).expect(201),
    post(data, key).expect(201),
  ]);
  assert.deepEqual(a.body, b.body);
  assert.deepEqual((await post(data, key).expect(201)).body, a.body);
  await post({ ...data, guestName: "Promjena" }, key).expect(409);
  assert.equal((await list(data.date)).body.length, 1);
});
test("Zauzeće s obje strane intervala, dopuštena točna granica", async () => {
  const x = { ...p, date: nextDay(p.date, 3) };
  await post(x).expect(201);
  for (const time of ["18:00", "20:00"]) await post({ ...x, time }).expect(409);
  for (const time of ["17:30", "20:30"]) await post({ ...x, time }).expect(201);
});
test("Valjanost, kapacitet i izvor unosa kontroliraju se na poslužitelju", async () => {
  for (const patch of [
    { date: "2000-01-01" },
    { date: "2032-02-31" },
    { time: "19:05" },
    { time: "22:00" },
    { tableId: 1 },
    { guestName: " " },
    { partySize: 1.5 },
  ])
    await post({ ...p, ...patch }).expect(400);
  const x = { ...p, date: nextDay(p.date, 4), source: "phone" };
  await post(x).expect(201);
  assert.equal((await list(x.date)).body[0].source, "web");
});
test("Bez prijave nema čitanja, telefonskog upisa ni promjene", async () => {
  await guest.get("/api/reservations").query({ date: p.date }).expect(401);
  await guest.post("/api/staff/phone").send(p).expect(401);
  await guest
    .patch("/api/reservations/" + crypto.randomUUID())
    .send({ status: "cancelled" })
    .expect(401);
  await guest.post("/api/login").send({ code: "pogrešno" }).expect(401);
  const session = request.agent(app);
  await session.post("/api/login").send({ code: "test-code" }).expect(200);
  await session.post("/api/logout").send({}).expect(200);
  await session.get("/api/reservations").query({ date: p.date }).expect(401);
});
test("Nedopušten prijelaz, otkazivanje, ponovno rezerviranje, dolazak i završetak", async () => {
  const x = { ...p, date: nextDay(p.date, 5) };
  const { body } = await phone(x).expect(201);
  const change = (id: string, status: string) =>
    staff.patch("/api/reservations/" + id).send({ status });
  await change(body.id, "completed").expect(409);
  await change(body.id, "cancelled").expect(200);
  await change(body.id, "arrived").expect(409);
  const second = await post(x).expect(201);
  await change(second.body.id, "arrived").expect(200);
  await post(x).expect(409);
  await change(second.body.id, "completed").expect(200);
});
test("Ponovno otvaranje lokalne baze čuva rezervaciju", async () => {
  const folder = await mkdtemp(join(tmpdir(), "stol-test-"));
  try {
    const first = await connect(folder);
    const r = await first.create(crypto.randomUUID(), p, "web");
    await first.close();
    const second = await connect(folder);
    try {
      assert.deepEqual((await second.list(p.date))[0], r);
    } finally {
      await second.close();
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
