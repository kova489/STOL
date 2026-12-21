import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { connect } from "./database.ts";
import { makeApp } from "./app.ts";
const production = process.env.NODE_ENV === "production";
const test = !production && process.env.STOL_TEST === "1";
const port = Number(process.env.PORT || (production ? 10000 : 3000));
const host = production ? "0.0.0.0" : "127.0.0.1";
const url = test ? undefined : process.env.DATABASE_URL;
if (production && (!url?.trim() || !process.env.STAFF_CODE?.trim()))
  throw new Error("Produkcija zahtijeva DATABASE_URL i STAFF_CODE.");
const code = process.env.STAFF_CODE || randomBytes(6).toString("hex");
const db = await connect(test ? undefined : resolve("data"), url).catch(() => {
  throw new Error("Provjeri vezu s bazom, CA certifikat i shemu STOL.");
});
const server = makeApp(db, code, true, production).listen(port, host, () => {
  console.log("STOL  http://" + host + ":" + port);
  if (!process.env.STAFF_CODE)
    console.log("Privremeni kod osoblja za ovu sesiju: " + code);
});
for (const event of ["SIGINT", "SIGTERM"])
  process.once(event, () =>
    server.close(async () => {
      await db.close();
      process.exit();
    }),
  );
