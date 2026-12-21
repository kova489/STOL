import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clock,
  minutes,
  slots,
  localTime,
  validDate,
  validSlot,
} from "../shared/rules.ts";
test("Zimsko i ljetno vrijeme grada Splita", () => {
  assert.equal(localTime(new Date("2030-01-01T10:00:00Z")).time, "11:00:00");
  assert.equal(localTime(new Date("2030-07-01T10:00:00Z")).time, "12:00:00");
});
test("Radno vrijeme i zatvaranje", () => {
  assert.equal(slots.length, 20);
  assert.equal(slots[0], "12:00");
  assert.equal(clock(minutes(slots.at(-1)!) + 90), "23:00");
});
test("Stvarni kalendarski dani i početak u prošlosti", () => {
  assert.ok(validDate("2032-02-29"));
  assert.ok(!validDate("2031-02-29"));
  assert.ok(
    !validSlot(
      { date: "2030-01-01", time: "19:00", partySize: 4 },
      new Date("2030-01-01T18:00:01Z"),
    ),
  );
});
