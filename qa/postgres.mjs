import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import pg from "pg";
import { connect } from "../server/database.ts";

const work = mkdtempSync(join(tmpdir(), "stol-qa-"));
mkdirSync("tmp", { recursive: true });
const old = mkdtempSync(resolve("tmp/legacy-"));
const port = 52000 + Math.floor(Math.random() * 10000);
const password = randomUUID();
const env = { ...process.env, PGHOST: "127.0.0.1", PGPORT: String(port),
  PGUSER: "qa", PGPASSWORD: password, PGDATABASE: "postgres", PGSSLMODE: "disable" };
const run = (cmd, ...args) => execFileSync(cmd, args, { env, stdio: cmd === "pg_ctl" ? "ignore" : ["ignore","pipe","inherit"], windowsHide: true, encoding: "utf8" });
const data = join(work, "data");
const pass = join(work, "pass");
const url = "postgres://qa:" + password + "@127.0.0.1:" + port + "/stol_qa";
process.env.QA_DATABASE_URL = env.QA_DATABASE_URL = url;
const client = new pg.Client({ connectionString: url });
const sql = async statement => (await client.query(statement)).rows;
const snapshot = name => run("psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-d", name, "-c",
  "SELECT row_to_json(t) FROM stol.tables t ORDER BY id; SELECT row_to_json(b) FROM stol.bookings b ORDER BY id");
function restore(label) {
  const file = join(work, label + ".dump");
  run("pg_dump", "-Fc", "-f", file, "stol_qa");
  run("createdb", label);
  run("pg_restore", "--single-transaction", "--exit-on-error", "-d", label, file);
  assert.equal(snapshot(label), snapshot("stol_qa"));
  console.log(label, "restore matches every row");
}
let started = false;
try {
  writeFileSync(pass, password);
  run("initdb", "-D", data, "-U", "qa", "-A", "scram-sha-256", "--pwfile=" + pass, "--locale=C", "-E", "UTF8");
  run("pg_ctl", "-D", data, "-l", join(work, "server.log"), "-o", "-h 127.0.0.1 -p " + port, "-w", "start");
  started = true;
  run("createdb", "stol_qa");
  await client.connect();
  console.log(await sql("SHOW server_version"));
  const version = (await sql("SHOW server_version_num"))[0].server_version_num;
  assert.equal(Math.floor(Number(version) / 10000), 17);
  for (const path of ["server/database.ts","server/postgres.ts","shared/rules.ts","database/schema.sql"]) {
    mkdirSync(join(old, path.split("/")[0]), {recursive:true});
    writeFileSync(join(old,path), run("git","show","571baa1:" + path));
  }
  const legacy = await import(pathToFileURL(join(old,"server/database.ts")).href);
  await sql("CREATE SCHEMA stol; CREATE EXTENSION btree_gist WITH SCHEMA stol");
  const original = await legacy.connect(undefined, url);
  const input = { date:"2032-05-01", time:"19:00", tableId:3, partySize:4, guestName:"Test" };
  const saved = await original.create(randomUUID(), input, "web");
  await original.close();
  restore("before_claire");
  const before = snapshot("stol_qa").split("\n").at(-2);
  const migration = readFileSync("database/claire.sql","utf8");
  await sql(migration);
  await sql(migration);
  assert.equal(snapshot("stol_qa").split("\n").at(-2), before);
  const compatible = await legacy.connect(undefined,url);
  assert.deepEqual((await compatible.list(input.date))[0],saved);
  await compatible.close();
  const current = await connect(undefined,url);
  assert.deepEqual((await current.list(input.date))[0],saved);
  assert.equal(await current.updateTable(3,3),false);
  assert.equal(await current.updateTable(3,null),false);
  assert.equal(await current.updateTable(3,6),true);
  assert.equal((await sql("SELECT capacity FROM stol.bookings"))[0].capacity,4);
  await current.change(saved.id,"cancelled");
  assert.equal(await current.updateTable(3,null),true);
  await Promise.all([current.updateTable(null,5),current.updateTable(null,7)]);
  assert.equal((await current.inventory()).length,7);
  await current.close();
  const changed = snapshot("stol_qa");
  await sql(migration);
  assert.equal(snapshot("stol_qa"), changed);
  restore("after_claire");
  assert.equal(run("psql","-XAt","-d","after_claire","-c","INSERT INTO stol.tables(capacity) VALUES(2) RETURNING id").split(/\s/)[0],"9");
  console.log("History, archive, parallel adds, identity and rerun OK");
  // The legacy connector leaves its pool open on startup failure. Isolate that process.
  const probe = 'import {connect} from "' + pathToFileURL(join(old,"server/database.ts")).href +
    '"; try {await connect(undefined,process.env.QA_DATABASE_URL);process.exit(1)} catch(e){process.exit(e.message.includes("Uskladi kapacitete")?0:2)}';
  run(process.execPath,"--input-type=module","-e",probe);
  console.log("Legacy starts before table changes and rejects changed inventory as expected");
  await client.end();
  const rename = (from, to) => run("psql", "-X", "-v", "ON_ERROR_STOP=1", "-c",
    "ALTER DATABASE " + from + " RENAME TO " + to);
  rename("stol_qa", "migrated_qa");
  rename("before_claire", "stol_qa");
  const recoveredOld = await legacy.connect(undefined, url);
  assert.deepEqual((await recoveredOld.list(input.date))[0], saved);
  await recoveredOld.close();
  rename("stol_qa", "before_claire");
  rename("after_claire", "stol_qa");
  const recoveredNew = await connect(undefined, url);
  assert.deepEqual((await recoveredNew.list(input.date))[0], { ...saved, status: "cancelled" });
  assert.equal((await recoveredNew.inventory()).some(t => t.id === 3), false);
  await recoveredNew.close();
  console.log("Both releases read the corresponding restored booking");
  rename("stol_qa", "after_claire");
  run("createdb","stol_qa");
  execFileSync(process.execPath, ["--test","qa/api.test.ts"], {env, stdio:"inherit"});
} finally {
  await client.end().catch(() => {});
  if (started) run("pg_ctl", "-D", data, "-m", "fast", "-w", "stop");
  rmSync(old, {recursive:true,force:true});
  rmSync(work, {recursive:true,force:true});
}
