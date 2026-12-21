import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { connect } from "./database.ts";
import { makeApp } from "./app.ts";
const port = Number(process.env.PORT || 3000);
const code = process.env.STAFF_CODE || randomBytes(6).toString("hex");
const db = await connect(
  process.env.STOL_TEST === "1" ? undefined : resolve("data"),
  process.env.STOL_TEST === "1" ? undefined : process.env.DATABASE_URL,
);
const server = makeApp(db, code, true).listen(port, "127.0.0.1", () => {
  console.log("STOL  http://127.0.0.1:" + port);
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
