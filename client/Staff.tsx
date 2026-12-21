import React, { useEffect, useState } from "react";
import {
  LockKeyhole,
  LogOut,
  RefreshCw,
  Phone,
  ArrowRight,
  CalendarDays,
  Download,
} from "lucide-react";
import {
  initialSlot,
  labels,
  transitions,
  type Status,
  type Booking,
} from "../shared/rules.ts";
import BookingForm from "./BookingForm.tsx";
import { api, ApiError } from "./api.ts";
const actions: Partial<Record<Status, string>> = {
  cancelled: "Otkaži",
  arrived: "Stigli",
  no_show: "Nisu došli",
  completed: "Završi posjet",
};
export default function Staff({ start }: { start: string }) {
  const [date, setDate] = useState(start || initialSlot().date);
  const [code, setCode] = useState("");
  const [login, setLogin] = useState(false);
  const [rows, setRows] = useState<Booking[]>([]);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [call, setCall] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [loaded, setLoaded] = useState(false);
  const refresh = () => {
    setVersion((i) => i + 1);
    setError("");
  };
  function fail(e: unknown) {
    if (e instanceof ApiError && e.status === 401) {
      setLogin(true);
      setRows([]);
      setCall(false);
    }
    setError(
      e instanceof ApiError
        ? e.message
        : "Veza je prekinuta. Provjeri stanje u rasporedu.",
    );
  }
  useEffect(() => {
    let active = true;
    setLoaded(false);
    setRows([]);
    if (!date) return;
    api<Booking[]>("reservations?date=" + date)
      .then((data) => {
        if (active) {
          setRows(data);
          setLogin(false);
          setLoaded(true);
        }
      })
      .catch((e) => {
        if (active) {
          fail(e);
          if (e.status === 401) setError("");
        }
      });
    return () => {
      active = false;
    };
  }, [date, version]);
  async function change(r: Booking, to: Status) {
    if (
      (to === "cancelled" || to === "no_show") &&
      !confirm("Potvrdi promjenu za stol " + r.tableId + " u " + r.time + ".")
    )
      return;
    try {
      await api("reservations/" + r.id, "PATCH", { status: to });
      refresh();
    } catch (e) {
      fail(e);
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "raspored-" + date + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  if (login)
    return (
      <form
        className="box login"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("login", "POST", { code });
            setCode("");
            refresh();
          } catch (err) {
            fail(err);
          }
        }}
      >
        <LockKeyhole />
        <h2>Prijava osoblja</h2>
        <p>Unesi kod iz terminala u kojem si pokrenuo STOL.</p>
        <label>
          Kod osoblja
          <input
            type="password"
            autoComplete="current-password"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">
          Prijavi se <ArrowRight />
        </button>
      </form>
    );
  const active = rows.filter((b) =>
    ["arrived", "confirmed"].includes(b.status),
  );
  const show = rows.filter(
    (b) =>
      (b.id + " " + b.guestName + " " + b.tableId)
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!status || b.status === status),
  );
  return (
    <section className="staff">
      <div className="row">
        <h1>Dnevni raspored</h1>
        <button
          className="textbtn"
          onClick={async () => {
            try {
              await api("logout", "POST", {});
              setLogin(true);
              setRows([]);
              setCall(false);
              setError("");
              setQuery("");
            } catch (e) {
              fail(e);
            }
          }}
        >
          <LogOut />
          Odjava
        </button>
      </div>
      <div className="row controls">
        <label>
          <CalendarDays />
          <input
            type="date"
            aria-label="Datum rasporeda"
            value={date}
            required
            onChange={(e) => {
              if (e.target.value) {
                setDate(e.target.value);
                setError("");
              }
            }}
          />
        </label>
        <button className="textbtn" onClick={refresh}>
          <RefreshCw />
          Osvježi
        </button>
        <button disabled={!loaded} className="textbtn" onClick={download}>
          <Download />
          Izvezi dan
        </button>
        <button className="primary" onClick={() => setCall(!call)}>
          <Phone />
          {call ? "Zatvori unos" : "Telefonski unos"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {call && (
        <BookingForm
          phone
          defaultDate={date}
          onSave={(d) => {
            setDate(d);
            setStatus("");
            setQuery("");
            refresh();
          }}
        />
      )}
      {loaded && (
        <>
          <div className="stats">
            {[
              ["Aktivne rezervacije", active.length],
              [
                "Očekivani i prisutni gosti",
                active.reduce((a, b) => a + b.partySize, 0),
              ],
              [
                "Otkazane rezervacije",
                rows.filter((r) => r.status === "cancelled").length,
              ],
            ].map(([label, n]) => (
              <div className="box" key={label}>
                <b>{n}</b>
                {label}
              </div>
            ))}
          </div>
          <section className="box">
            <div className="row filters">
              <h2>Rezervacije</h2>
              <input
                placeholder="Ime, broj stola ili potvrda"
                aria-label="Pretraži"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <select
                aria-label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">Svi statusi</option>
                {Object.entries(labels).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            {!show.length && (
              <p className="empty">Nema rezervacija za ovaj prikaz.</p>
            )}
            {show.map((r) => (
              <article key={r.id}>
                <b>
                  {r.time} · Stol {r.tableId}
                </b>
                <div>
                  <strong>{r.guestName}</strong> · {r.partySize} os. ·{" "}
                  {r.source === "phone" ? "Telefon" : "Web"}
                  <small>{r.id}</small>
                </div>
                <span>{labels[r.status]}</span>
                <div>
                  {transitions[r.status].map((to) => (
                    <button
                      key={to}
                      className={"action " + to}
                      onClick={() => change(r, to)}
                    >
                      {actions[to]}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </section>
  );
}
