import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Clock3,
  UsersRound,
  Minus,
  Plus,
  Check,
  RotateCcw,
  RefreshCw,
  DoorOpen,
  Leaf,
} from "lucide-react";
import {
  clock,
  initialSlot,
  localTime,
  minutes,
  slots,
  validSlot,
  type Input,
  type Receipt,
  type Slot,
} from "../shared/rules.ts";
import { api, ApiError } from "./api.ts";

type Place = { id: number; capacity: number; state: "free" | "small" | "busy" };
type Attempt = { input: Input; key: string };
const states = { free: "Slobodan", busy: "Zauzet", small: "Premalen" };
export const humanDate = (d: string) => d.split("-").reverse().join(". ") + ".";
const range = (t: string) => t + " – " + clock(minutes(t) + 90);
const places = (n: number) => n + " mjesta";
function Furniture({ n, id }: { n: number; id: number }) {
  return (
    <span aria-hidden="true" className={"furniture seats" + n}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} />
      ))}
      <b>{String(id).padStart(2, "0")}</b>
    </span>
  );
}
function readPending(key: string): Attempt | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
export default function BookingForm({
  phone = false,
  defaultDate,
  onSave,
}: {
  phone?: boolean;
  defaultDate?: string;
  onSave?: (d: string) => void;
}) {
  const storage = phone ? "pending-call" : "pending-web";
  const [pending, setPending] = useState<Attempt | null>(() =>
    readPending(storage),
  );
  const [slot, setSlot] = useState<Slot>(() =>
    defaultDate ? { ...initialSlot(), date: defaultDate } : initialSlot(),
  );
  const [name, setName] = useState("");
  const [choice, choose] = useState<number>();
  const [placesList, setList] = useState<Place[]>([]);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState<Receipt>();
  const [version, setVersion] = useState(0);
  const lock = useRef(false);
  const refresh = () => setVersion((x) => x + 1);
  const { date, time, partySize } = slot;
  useEffect(() => {
    let active = true;
    if (!validSlot(slot)) {
      setLoading(false);
      setList([]);
      setLoadError("Odaberi budući termin.");
      return;
    }
    setLoading(true);
    setLoadError("");
    api<Place[]>(
      "availability?" +
        new URLSearchParams({ date, time, partySize: String(partySize) }),
    )
      .then((data) => {
        if (active) {
          setList(data);
          choose((id) =>
            data.some((t) => t.id === id && t.state === "free")
              ? id
              : undefined,
          );
        }
      })
      .catch(() => {
        if (active) {
          setLoadError("Ne mogu dohvatiti stolove. Osvježi prikaz.");
          setList([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [date, time, partySize, version]);
  function edit(patch: Partial<Slot>) {
    if (Object.entries(patch).every(([k, v]) => slot[k as keyof Slot] === v))
      return;
    setError("");
    setSlot({ ...slot, ...patch });
    choose(undefined);
    setList([]);
  }
  function remember(attempt: Attempt | null) {
    setPending(attempt);
    try {
      if (attempt) sessionStorage.setItem(storage, JSON.stringify(attempt));
      else sessionStorage.removeItem(storage);
    } catch {}
  }
  async function submit(attempt: Attempt) {
    if (lock.current) return;
    lock.current = true;
    setSending(true);
    setError("");
    remember(attempt);
    try {
      const result = await api<Receipt>(
        phone ? "staff/phone" : "reservations",
        "POST",
        attempt.input,
        attempt.key,
      );
      remember(null);
      setSuccess(result);
      setName("");
      choose(undefined);
      onSave?.(result.date);
    } catch (e) {
      if (e instanceof ApiError && e.status < 500) {
        if (e.status !== 401) remember(null);
        setError(e.message);
        refresh();
      } else setError("Ishod spremanja nije poznat. Provjeri isti zahtjev.");
    } finally {
      lock.current = false;
      setSending(false);
    }
  }
  if (success)
    return (
      <section className="finish box" role="status">
        <span className="tick">
          <Check />
        </span>
        <h2>Rezervacija potvrđena</h2>
        <p>
          {humanDate(success.date)} · {range(success.time)} · Stol{" "}
          {success.tableId} · {success.partySize} os.
        </p>
        <small>Broj potvrde</small>
        <strong className="ref">{success.id}</strong>
        <button
          className="primary"
          onClick={() => {
            setSuccess(undefined);
            refresh();
          }}
        >
          Nova rezervacija <Plus />
        </button>
      </section>
    );
  if (pending)
    return (
      <section className="box finish">
        <h2>{sending ? "Spremam rezervaciju…" : "Provjera rezervacije"}</h2>
        <p>
          Stol {pending.input.tableId} · {humanDate(pending.input.date)} u{" "}
          {pending.input.time}
        </p>
        <p role="status">
          {error ||
            (!sending
              ? "Potvrda još nije stigla. Ponovi isti zahtjev za provjeru."
              : "")}
        </p>
        {!sending && (
          <>
            <button className="primary" onClick={() => submit(pending)}>
              Provjeri ishod <RotateCcw />
            </button>
            <button
              type="button"
              className="textbtn"
              onClick={() => {
                if (
                  confirm(
                    "Ovo neće otkazati eventualnu rezervaciju. Prekinuti provjeru?",
                  )
                ) {
                  remember(null);
                  setError("");
                  refresh();
                }
              }}
            >
              Prekini provjeru
            </button>
          </>
        )}
      </section>
    );
  const selected = placesList.find(
    (s) => s.id === choice && s.state === "free",
  );
  return (
    <form
      className="booking"
      onSubmit={(e) => {
        e.preventDefault();
        if (!selected || !name.trim() || loading) return;
        submit({
          input: { ...slot, tableId: selected.id, guestName: name.trim() },
          key: crypto.randomUUID(),
        });
      }}
    >
      <section className="box details">
        <h2>{phone ? "Telefonski unos" : "Detalji posjeta"}</h2>
        <div className="pair">
          <label>
            <span>
              <CalendarDays />
              Datum
            </span>
            <input
              aria-label="Datum posjeta"
              type="date"
              required
              min={localTime().date}
              value={date}
              onChange={(e) => edit({ date: e.target.value })}
            />
          </label>
          <label>
            <span>
              <Clock3 />
              Vrijeme
            </span>
            <div className="select">
              <select
                aria-label="Vrijeme"
                value={time}
                onChange={(e) => edit({ time: e.target.value })}
              >
                {slots.map((t) => (
                  <option disabled={!validSlot({ ...slot, time: t })} key={t}>
                    {t}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </div>
          </label>
        </div>
        <div className="party">
          <span>
            <UsersRound />
            Broj gostiju
          </span>
          <div>
            <button
              aria-label="Manje gostiju"
              type="button"
              disabled={partySize === 1}
              onClick={() => edit({ partySize: partySize - 1 })}
            >
              <Minus />
            </button>
            <strong>{partySize}</strong>
            <button
              type="button"
              aria-label="Više gostiju"
              disabled={partySize === 8}
              onClick={() => edit({ partySize: partySize + 1 })}
            >
              <Plus />
            </button>
          </div>
        </div>
        <label>
          Ime gosta
          <input
            aria-label="Ime gosta"
            required
            autoComplete="off"
            placeholder="npr. Gost 1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
          />
        </label>
        <div className="note">Školski projekt · Koristi izmišljeno ime.</div>
        <div className="summary">
          {selected ? "Stol " + selected.id : "Odaberi stol na tlocrtu"}
          <b>{range(time)}</b>
        </div>
        {error && <p role="alert">{error}</p>}
        <button
          type="submit"
          className="primary"
          disabled={!selected || loading || !name.trim()}
        >
          {phone ? "Spremi rezervaciju" : "Potvrdi rezervaciju"} <ArrowRight />
        </button>
      </section>
      <section className="box mapbox">
        <div className="row">
          <h2>Odabir stola</h2>
          <button
            className="textbtn"
            type="button"
            onClick={refresh}
            aria-label="Osvježi stolove"
          >
            <RefreshCw />
            Osvježi
          </button>
        </div>
        <div className="legend">
          <span>Slobodan</span>
          <span>Odabran</span>
          <span>Zauzet</span>
          <span>Premalen</span>
        </div>
        <div className="map" aria-label="Tlocrt restorana">
          <div className="wall">
            <i />
            Pogled na more
            <i />
          </div>
          <div className="floor">
            {loadError || loading ? (
              <div className="empty" role="status">
                {loadError || "Dohvaćam stolove…"}
              </div>
            ) : (
              placesList.map((s) => {
                const active = s.id === choice;
                return (
                  <button
                    aria-pressed={active}
                    className={"table " + s.state + (active ? " chosen" : "")}
                    type="button"
                    key={s.id}
                    disabled={s.state !== "free"}
                    onClick={() => {
                      choose(s.id);
                      setError("");
                    }}
                    aria-label={
                      "Stol " +
                      s.id +
                      ", " +
                      places(s.capacity) +
                      ", " +
                      states[s.state]
                    }
                  >
                    <Furniture n={s.capacity} id={s.id} />
                    <small>
                      {s.state === "free"
                        ? active
                          ? "Odabran"
                          : places(s.capacity)
                        : states[s.state]}
                    </small>
                  </button>
                );
              })
            )}
          </div>
          <div className="entrance">
            <Leaf />
            <span>
              <DoorOpen /> Ulaz
            </span>
            <Leaf />
          </div>
        </div>
        <div className="mapcaption" role="status">
          {!loading && !loadError && !placesList.some((s) => s.state === "free")
            ? "Nema mjesta za tu grupu. Pokušaj drugi termin."
            : "Jedan stol po rezervaciji · Boravak 90 min"}
        </div>
      </section>
    </form>
  );
}
