import { Glass, Confirm } from "./Glass.tsx";
import RoomView from "./RoomView.tsx";
import Manager from "./Manager.tsx";
import {
  liveState,
  localTime,
  nextDay,
  type Overview,
  minutes,
  slots,
} from "../shared/rules.ts";
import React, { useEffect, useState } from "react";
import {
  Clock3,
  CalendarClock,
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
  const [live, setLive] = useState(false);
  const [now, setNow] = useState(() => localTime());
  const [arrivals, setArrivals] = useState<Booking[]>([]);
  const [notice, notify] = useState("");
  const [stale, flag] = useState(false);
  const [code, setCode] = useState("");
  const [publicDemo, setPublicDemo] = useState(false);
  const [login, setLogin] = useState(false);
  const [rows, setRows] = useState<Booking[]>([]);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [call, setCall] = useState(false);
  const [at, setAt] = useState(initialSlot().time);
  const [desk, pickDesk] = useState<number>();
  const [source, setSource] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [tables, inventory] = useState<{ id: number; capacity: number }[]>([]);
  const [manage, toggle] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const refresh = () => {
    setVersion((i) => i + 1);
    setError("");
  };
  function fail(e: unknown) {
    if (e instanceof ApiError && e.status === 401) {
      setPublicDemo(e.publicDemo);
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
  const day = live ? "now" : date;
  useEffect(() => {
    if (login) return;
    let active = true,
      busy = false,
      timer: number | undefined;
    setLoaded(false);
    setRows([]);
    flag(false);
    async function read() {
      if (!active || busy) return;
      window.clearTimeout(timer);
      busy = true;
      try {
        const info = await api<Overview>("staff/overview?date=" + day);
        if (!active) return;
        setRows(info.rows);
        inventory(info.tables);
        setArrivals(info.arrivals);
        setNow(info.now);
        if (day === "now") setDate(info.now.date);
        flag(false);
        setLoaded(true);
      } catch (e) {
        if (!active) return;
        if (e instanceof ApiError && e.status === 401) {
          setPublicDemo(e.publicDemo);
          setLogin(true);
          setRows([]);
          setCall(false);
          ask(undefined);
          setError("");
          notify("");
          return;
        }
        flag(true);
      } finally {
        busy = false;
        if (active && !document.hidden) timer = window.setTimeout(read, 5000);
      }
    }
    function resume() {
      window.clearTimeout(timer);
      if (!document.hidden) void read();
    }
    void read();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [day, version, login]);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => notify(""), 6500);
    return () => clearTimeout(t);
  }, [notice]);
  function navigate(d: string, time: string, isLive: boolean) {
    setLive(isLive);
    setDate(d);
    setAt(time);
    pickDesk(undefined);
    setQuery("");
    setStatus("");
    setSource("");
    setCall(false);
    toggle(false);
    refresh();
  }
  const first = arrivals[0];
  const delta = first ? minutes(first.time) - minutes(now.time) : 0;
  const when = first
    ? first.date === now.date
      ? delta === 0
        ? "Sada"
        : delta < 60
          ? "Za " + delta + " min"
          : "Za " +
            Math.floor(delta / 60) +
            " h" +
            (delta % 60 ? " " + (delta % 60) + " min" : "")
      : first.date === nextDay(now.date)
        ? "Sutra"
        : first.date.split("-").reverse().join(". ") + "."
    : "";
  const [pending, ask] = useState<{ r: Booking; to: Status }>();
  async function change(r: Booking, to: Status, approved = false) {
    if (!approved && (to === "cancelled" || to === "no_show")) {
      ask({ r, to });
      return;
    }
    ask(undefined);
    try {
      await api("reservations/" + r.id, "PATCH", { status: to });
      if (to === "no_show")
        notify(
          "Nedolazak je zabilježen. Stol " +
            r.tableId +
            " je oslobođen za termin u " +
            r.time +
            ".",
        );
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
            setLogin(false);
            refresh();
          } catch (err) {
            fail(err);
          }
        }}
      >
        <LockKeyhole />
        <h2>Prijava osoblja</h2>
        <p>Unesi svoj kod za pristup rasporedu.</p>
        <label>
          Kod osoblja
          <input
            type="password"
            autoComplete={publicDemo ? "off" : "current-password"}
            aria-describedby={publicDemo ? "staff-hint" : undefined}
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        {publicDemo && (
          <small id="staff-hint" style={{ fontSize: "0.85rem" }}>Mali hint: 1234</small>
        )}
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
      (!status || b.status === status) &&
      (!source || b.source === source) &&
      (!desk || desk === b.tableId),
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
              pickDesk(undefined);
              setSource("");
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
                setLive(false);
                setDate(e.target.value);
                setError("");
              }
            }}
          />
        </label>
        <button
          type="button"
          className="textbtn nowButton"
          aria-pressed={live}
          onClick={() => navigate(now.date, at, true)}
        >
          <Clock3 />
          Sada
        </button>
        <button className="textbtn" onClick={refresh}>
          <RefreshCw />
          Osvježi
        </button>
        <button
          className="textbtn"
          disabled={!loaded}
          onClick={() => {
            toggle(!manage);
            setCall(false);
          }}
        >
          {manage ? "Zatvori uređivanje" : "Uredi stolove"}
        </button>
        <button disabled={!loaded} className="textbtn" onClick={download}>
          <Download />
          Izvezi dan
        </button>
        <button
          className="primary"
          onClick={() => {
            setCall(!call);
            toggle(false);
          }}
        >
          <Phone />
          {call ? "Zatvori unos" : "Telefonski unos"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {stale && (
        <p role="alert">
          Veza je prekinuta. Prikaz može biti zastario. Pokušavam ponovno…
        </p>
      )}
      {notice && (
        <p className="savedNotice" role="status">
          {notice}
        </p>
      )}
      {loaded && !call && (
        <section className="box arrivals" aria-label="Sljedeći dolazak">
          <div className="arrivalTitle">
            <CalendarClock />
            <h2>Sljedeći dolazak</h2>
          </div>
          {first ? (
            <>
              <div className="eta">
                <strong>{first.time}</strong>
                <span>{when}</span>
              </div>
              <div className="groups">
                {arrivals.map((r) => (
                  <div key={r.id}>
                    <b>Stol {r.tableId}</b> · {r.partySize} os. · {r.guestName}
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="textbtn"
                onClick={() => navigate(first.date, first.time, false)}
              >
                Prikaži termin <ArrowRight />
              </button>
            </>
          ) : (
            <span>Nema nadolazećih rezervacija.</span>
          )}
        </section>
      )}
      {call && (
        <BookingForm
          phone
          defaultDate={date}
          onSave={(d) => {
            setLive(false);
            setDate(d);
            setStatus("");
            setQuery("");
            pickDesk(undefined);
            setSource("");
            refresh();
          }}
        />
      )}
      {pending && (
        <Confirm
          title={
            pending.to === "cancelled"
              ? "Otkazati rezervaciju?"
              : "Označiti nedolazak?"
          }
          details={
            pending.r.guestName +
            " · Stol " +
            pending.r.tableId +
            " · " +
            pending.r.time +
            (pending.to === "no_show"
              ? ". Potvrdom oslobađaš stol za ovaj termin."
              : "")
          }
          accept={pending.to === "no_show" ? "Potvrdi nedolazak" : "Potvrdi"}
          cancel={() => ask(undefined)}
          confirm={() => change(pending.r, pending.to, true)}
        />
      )}
      {manage && loaded && (
        <Manager
          tables={tables}
          done={() => {
            pickDesk(undefined);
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
          <div className={call ? "work single" : "work"}>
            {!call && (
              <div className="staffroom box">
                <div className="row">
                  <h2>
                    Tlocrt
                    {live && <small> · Sada {now.time.slice(0, 5)}</small>}
                  </h2>
                  <Glass
                    label="Početak termina"
                    value={live ? "now" : at}
                    onChange={(v) =>
                      v === "now"
                        ? navigate(now.date, at, true)
                        : (setLive(false), setAt(v))
                    }
                    options={[
                      { value: "now", label: "Sada" },
                      ...slots.map((value) => ({ value })),
                    ]}
                  />
                </div>
                <RoomView
                  staff
                  live={live}
                  choice={desk}
                  onPick={(id) => pickDesk(desk === id ? undefined : id)}
                  data={tables.map((t) => ({
                    ...t,
                    state: live
                      ? liveState(rows, t.id, now)
                      : active.some(
                            (r) =>
                              r.tableId === t.id &&
                              Math.abs(minutes(r.time) - minutes(at)) < 90,
                          )
                        ? "busy"
                        : "free",
                  }))}
                />
                <p className="note">
                  {live
                    ? "Zauzet znači da su gosti stigli. Rezerviran znači da je termin u tijeku, a dolazak još nije evidentiran."
                    : "Prikaz zauzeća za 90 min od " + at + "."}{" "}
                  Odaberi stol za filtriranje dnevnog popisa.
                </p>
              </div>
            )}
            <section className="box records">
              {desk && (
                <button className="textbtn" onClick={() => pickDesk(undefined)}>
                  Stol {desk} · Ukloni filtar ×
                </button>
              )}
              <div className="row filters">
                <h2>Rezervacije</h2>
                <input
                  placeholder="Ime, broj stola ili potvrda"
                  aria-label="Pretraži"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <Glass
                  label="Izvor"
                  value={source}
                  onChange={setSource}
                  options={[
                    { value: "", label: "Svi izvori" },
                    { value: "phone", label: "Telefon" },
                    { value: "web", label: "Web" },
                  ]}
                />
                <Glass
                  label="Status"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "", label: "Svi statusi" },
                    ...Object.entries(labels).map(([value, label]) => ({
                      value,
                      label,
                    })),
                  ]}
                />
              </div>
              {!show.length && (
                <p className="empty">Nema rezervacija za ovaj prikaz.</p>
              )}
              {!!show.length && (
                <div role="table" aria-label="Dnevne rezervacije">
                  <div role="row" className="columns">
                    <span role="columnheader">Termin i stol</span>
                    <span role="columnheader">Gost i izvor</span>
                    <span role="columnheader">Status</span>
                    <span role="columnheader">Radnje</span>
                  </div>
                  {show.map((r) => (
                    <article key={r.id} role="row">
                      <b role="cell">
                        {r.time} · Stol {r.tableId}
                      </b>
                      <div role="cell">
                        <strong>{r.guestName}</strong> · {r.partySize} os. ·{" "}
                        {r.source === "phone" ? "Telefon" : "Web"}
                        <small>{r.id}</small>
                      </div>
                      <span role="cell" className={"status " + r.status}>
                        {labels[r.status]}
                      </span>
                      <div role="cell">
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
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
