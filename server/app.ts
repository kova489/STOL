import express, {
  type RequestHandler,
  type ErrorRequestHandler,
} from "express";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { performance } from "node:perf_hooks";
import {
  labels,
  localTime,
  minutes,
  validDate,
  validSlot,
  type Booking,
  type Input,
} from "../shared/rules.ts";
import type { DB } from "./database.ts";

const uuid = (s: unknown): s is string =>
  typeof s === "string" &&
  /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(s);
const receipt = ({ id, date, time, partySize, tableId }: Booking) => ({
  id,
  date,
  time,
  partySize,
  tableId,
});
export function makeApp(db: DB, staffCode: string, logging = false, production = false) {
  const app = express();
  if (production) app.set("trust proxy", 1);
  const cookie = {
    httpOnly: true, sameSite: "strict" as const, secure: production, path: "/api",
  };
  const sessions = new Map<string, number>();
  const attempts = new Map<string, { count: number; until: number }>();
  const requests = new Map<string, { count: number; until: number }>();
  if (production) {
    setInterval(() => {
      const now = Date.now();
      for (const map of [attempts, requests])
        for (const [key, rate] of map) if (rate.until <= now) map.delete(key);
      for (const [key, end] of sessions) if (end <= now) sessions.delete(key);
    }, 60000).unref();
  }
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const start = performance.now();
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "default-src 'self'; img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      "Cache-Control": "no-store",
    });
    if (logging)
      res.on("finish", () =>
        console.log(
          JSON.stringify({
            method: req.method,
            route: req.route?.path ?? "static",
            status: res.statusCode,
            ms: Math.round(performance.now() - start),
          }),
        ),
      );
    if (
      req.method !== "GET" &&
      req.method !== "HEAD" &&
      !req.is("application/json")
    )
      return res.status(415).json({ error: "Očekujem JSON." });
    next();
  });
  if (production) {
    app.use("/api", (req, res, next) => {
      if (req.path === "/health") return next();
      const booking = req.method === "POST" && /^\/reservations\/?$/i.test(req.path);
      const key = (booking ? "book:" : "api:") + req.ip;
      const now = Date.now();
      let rate = requests.get(key);
      if (!rate || rate.until <= now) {
        rate = { count: 0, until: now + 60000 };
        requests.set(key, rate);
      }
      if (++rate.count > (booking ? 10 : 120))
        return res.set("Retry-After", String(Math.ceil((rate.until - now) / 1000)))
          .status(429).json({ error: "Previše zahtjeva. Pokušaj kasnije." });
      next();
    });
  }
  app.use(express.json({ limit: "5kb" }));
  const auth: RequestHandler = (req, res, next) => {
    const token =
      req.headers.cookie?.match(/(?:^|; *)stol=([a-f0-9]+)/)?.[1] ?? "";
    if ((sessions.get(token) ?? 0) <= Date.now())
      return res.status(401).json({
        error: "Prijavi se kao osoblje.",
        ...(staffCode === "1234" ? { publicDemo: true } : {}),
      });
    res.locals.token = token;
    next();
  };
  app.post("/api/login", (req, res) => {
    const address = req.ip ?? "local";
    let rate = attempts.get(address);
    if (!rate || rate.until < Date.now())
      rate = { count: 0, until: Date.now() + 60000 };
    if (rate.count >= 8)
      return res
        .status(429)
        .json({ error: "Pričekaj jednu minutu prije ponovnog pokušaja." });
    const code = Buffer.from(
      typeof req.body?.code === "string" ? req.body.code : "",
    );
    if (
      !staffCode ||
      code.length !== Buffer.byteLength(staffCode) ||
      !timingSafeEqual(code, Buffer.from(staffCode))
    ) {
      rate.count++;
      attempts.set(address, rate);
      return res.status(401).json({ error: "Neispravan kod." });
    }
    attempts.delete(address);
    for (const [k, end] of sessions) if (end <= Date.now()) sessions.delete(k);
    const token = randomBytes(32).toString("hex");
    const ttl = 4 * 3600000;
    sessions.set(token, Date.now() + ttl);
    res
      .cookie("stol", token, { ...cookie, maxAge: ttl })
      .json({ ok: true });
  });
  app.post("/api/logout", auth, (_, res) => {
    sessions.delete(res.locals.token);
    res.clearCookie("stol", cookie).json({ ok: true });
  });
  app.get("/api/health", async (_, res) => {
    try {
      await db.health();
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false });
    }
  });
  app.get("/api/availability", async (req, res) => {
    const { date, time } = req.query;
    const partySize = Number(req.query.partySize);
    if (
      typeof date !== "string" ||
      typeof time !== "string" ||
      typeof req.query.partySize !== "string" ||
      !validSlot({ date, time, partySize })
    )
      return res
        .status(400)
        .json({ error: "Odaberi budući termin za 1 do 8 osoba." });
    const ids = await db.busy(date, time);
    res.json(
      (await db.inventory()).map((t) => ({
        ...t,
        state: ids.includes(t.id)
          ? "busy"
          : t.capacity < partySize
            ? "small"
            : "free",
      })),
    );
  });
  app.get("/api/tables", auth, async (_, res) => {
    res.json(await db.inventory());
  });
  app.post("/api/tables", auth, async (req, res) => {
    const { action, id, capacity } = req.body ?? {};
    if (
      !["add", "edit", "remove"].includes(action) ||
      (action !== "add" && (!Number.isInteger(id) || id < 1 || id > 32767)) ||
      (action !== "remove" &&
        (!Number.isInteger(capacity) || capacity < 1 || capacity > 8))
    )
      return res
        .status(400)
        .json({ error: "Provjeri stol i kapacitet (1–8)." });
    if (
      !(await db.updateTable(
        action === "add" ? null : id,
        action === "remove" ? null : capacity,
      ))
    )
      return res.status(409).json({
        error:
          "Provjeri aktivne rezervacije tog stola i osvježi raspored. Kapacitet mora pokriti sve rezervirane grupe.",
      });
    res.json({ ok: true });
  });
  const create =
    (source: Booking["source"]): RequestHandler =>
    async (req, res) => {
      const key = req.get("Idempotency-Key");
      const { date, time, partySize, tableId, guestName } = req.body ?? {};
      if (
        !uuid(key) ||
        typeof guestName !== "string" ||
        !guestName.trim() ||
        guestName.length > 80 ||
        !Number.isInteger(tableId)
      )
        return res
          .status(400)
          .json({ error: "Provjeri ime gosta, broj osoba i odabrani stol." });
      const input: Input = {
        date,
        time,
        partySize,
        tableId,
        guestName: guestName.trim(),
      };
      function replay(r: Booking) {
        if (
          r.source !== source ||
          r.time !== time ||
          r.date !== date ||
          r.tableId !== tableId ||
          r.guestName !== input.guestName ||
          r.partySize !== partySize
        )
          return res
            .status(409)
            .json({ error: "Ključ je već iskorišten za drugi zahtjev." });
        return res.status(201).json(receipt(r));
      }
      const existing = await db.find(key);
      if (existing) return replay(existing);
      if (
        !validSlot(input) ||
        !(await db.inventory()).some(
          (t) => t.id === tableId && t.capacity >= partySize,
        )
      )
        return res
          .status(400)
          .json({ error: "Provjeri datum, vrijeme i broj osoba." });
      try {
        return res
          .status(201)
          .json(receipt(await db.create(key, input, source)));
      } catch (e) {
        if (!["23505", "23P01"].includes((e as { code: string }).code)) throw e;
        const repeated = await db.find(key);
        if (repeated) return replay(repeated);
        return res.status(409).json({
          error:
            "Netko je upravo rezervirao taj stol. Odaberi drugi stol ili termin.",
        });
      }
    };
  app.post("/api/reservations", create("web"));
  app.post("/api/staff/phone", auth, create("phone"));
  app.get("/api/staff/overview", auth, async (req, res) => {
    const now = localTime();
    const day = req.query.date === "now" ? now.date : req.query.date;
    if (!validDate(day))
      return res.status(400).json({ error: "Neispravan datum." });
    const [rows, tables, arrivals] = await Promise.all([
      db.list(day),
      db.inventory(),
      db.arrivals(now.date, minutes(now.time)),
    ]);
    res.json({ now, rows, tables, arrivals });
  });
  app.get("/api/reservations", auth, async (req, res) => {
    if (!validDate(req.query.date))
      return res.status(400).json({ error: "Neispravan datum." });
    res.json(await db.list(req.query.date));
  });
  app.patch("/api/reservations/:id", auth, async (req, res) => {
    const status = req.body?.status;
    if (
      !uuid(req.params.id) ||
      typeof status !== "string" ||
      !Object.hasOwn(labels, status)
    )
      return res.status(400).json({ error: "Neispravna promjena." });
    const updated = await db.change(req.params.id, status as Booking["status"]);
    if (!updated)
      return res
        .status(409)
        .json({ error: "Promjena više nije moguća. Osvježi raspored." });
    res.json(updated);
  });
  app.use("/api", (_, res) =>
    res.status(404).json({ error: "Zahtjev nije pronađen." }),
  );
  app.use(express.static("dist"));
  const fail: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err.status === 400 || err.status === 413)
      return res.status(err.status).json({ error: "Neispravan zahtjev." });
    console.error("Greška obrade", err.code ?? "unknown");
    res.status(503).json({ error: "Poslužitelj trenutačno nije dostupan." });
  };
  app.use(fail);
  return app;
}
