import { Glass, Confirm } from "./Glass.tsx";
import React, { useState } from "react";
import { api } from "./api.ts";
export default function Manager({
  tables,
  done,
}: {
  tables: { id: number; capacity: number }[];
  done: () => void;
}) {
  const [next, set] = useState<Record<number, number>>({ 0: 4 }),
    [busy, lock] = useState(false),
    [error, report] = useState("");
  const [removing, ask] = useState<number>();
  const [failed, failedAt] = useState<number>();
  async function save(id: number, action: string) {
    if (busy) return;
    ask(undefined);
    failedAt(id);
    lock(true);
    report("");
    try {
      await api("tables", "POST", { id, action, capacity: next[id] });
      done();
    } catch (e) {
      report(e instanceof Error ? e.message : "Osvježi prikaz.");
    } finally {
      lock(false);
    }
  }
  return (
    <section className="box manager">
      <h2>Stolovi i kapacitet</h2>
      <p>
        {tables.length} stolova · Ukupno mjesta{" "}
        {tables.reduce((a, t) => a + t.capacity, 0)}
      </p>
      <div className="deskgrid">
        {[{ id: 0, capacity: 4 }, ...tables].map(({ id, capacity }) => (
          <div key={id}>
            <b>{id ? "Stol " + id : "Novi stol"}</b>
            <Glass
              label={id ? "Kapacitet stola " + id : "Novi kapacitet"}
              value={String(next[id] ?? capacity)}
              onChange={(v) => set({ ...next, [id]: +v })}
              options={Array.from({ length: 8 }, (_, i) => ({
                value: String(i + 1),
                label: i + 1 + (i ? " mjesta" : " mjesto"),
              }))}
            />
            <button
              className="textbtn"
              disabled={busy || (!!id && (next[id] ?? capacity) === capacity)}
              onClick={() => save(id, id ? "edit" : "add")}
            >
              {id ? "Spremi" : "Dodaj stol"}
            </button>
            {!!id && (
              <button
                className="action cancelled"
                disabled={busy}
                onClick={() => {
                  report("");
                  ask(id);
                }}
              >
                Ukloni
              </button>
            )}
            {failed === id && error && (
              <p role="alert">
                Stol {id || "novi"} · {error}
              </p>
            )}
          </div>
        ))}
      </div>
      {removing !== undefined && (
        <Confirm
          title={"Ukloniti stol " + removing + "?"}
          details="Stol će nestati iz tlocrta i popisa. Povijest rezervacija ostaje spremljena."
          accept="Ukloni stol"
          cancel={() => ask(undefined)}
          confirm={() => save(removing, "remove")}
        />
      )}
      <p>
        Spremi svaku promjenu zasebno. Stol s aktivnom rezervacijom ostaje u
        ponudi.
      </p>
    </section>
  );
}
