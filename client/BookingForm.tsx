import { Glass } from "./Glass.tsx";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  UsersRound,
  Minus,
  Plus,
  Check,
  RotateCcw,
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

import RoomView, { type Place } from "./RoomView.tsx";
export const humanDate = (d: string) => d.split("-").reverse().join(". ") + ".";
const range = (t: string) => t + " – " + clock(minutes(t) + 90);
type Attempt = { input: Input; key: string };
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
  const formOpen = !success && !pending;
  useEffect(() => {
    if (!formOpen) return;

    let active = true;
    let inFlight = false;
    let timer: number | undefined;
    const stopTimer = () => window.clearTimeout(timer);

    async function readAvailability() {
      if (!active || inFlight) return;
      stopTimer();
      // Near closing time a previously valid slot can expire.
      if (!validSlot({ date, time, partySize })) {
        setLoading(false);
        setList([]);
        choose(undefined);
        setLoadError("Odaberi budući termin.");
        return;
      }
      inFlight = true;
      try {
        const data = await api<Place[]>(
          "availability?" +
            new URLSearchParams({ date, time, partySize: String(partySize) }),
        );
        if (!active) return;
        setList(data);
        setLoadError("");
        choose((id) =>
          data.some((t) => t.id === id && t.state === "free") ? id : undefined,
        );
      } catch {
        if (active) {
          setLoadError("Ne mogu dohvatiti stolove. Pokušavam ponovno…");
        }
      } finally {
        inFlight = false;
        if (active) {
          setLoading(false);
          // Schedule after completion to avoid overlapping poll requests.
          if (!document.hidden)
            timer = window.setTimeout(() => void readAvailability(), 5000);
        }
      }
    }

    function onVisibilityChange() {
      stopTimer();
      if (!document.hidden) void readAvailability();
    }

    // Only the first fetch for a changed form shows the loading state.
    setLoading(true);
    setLoadError("");
    void readAvailability();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onVisibilityChange);
    return () => {
      active = false;
      stopTimer();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onVisibilityChange);
    };
  }, [date, time, partySize, version, formOpen]);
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
        if (!selected || !name.trim() || loading || loadError) {
          setError("Odaberi slobodan stol i upiši ime gosta.");
          return;
        }
        submit({
          input: { ...slot, tableId: selected.id, guestName: name.trim() },
          key: crypto.randomUUID(),
        });
      }}
    >
      <section className="box details">
        <h2>{phone ? "Telefonski unos" : "Rezerviraj stol"}</h2>
        <p className="intro">Odaberi termin i stol. Boravak traje 90 minuta.</p>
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
            <Glass
              label="Vrijeme"
              value={time}
              onChange={(time) => edit({ time })}
              options={slots.map((t) => ({
                value: t,
                disabled: !validSlot({ ...slot, time: t }),
              }))}
            />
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
            placeholder="Npr. Gost 1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
          />
        </label>
        <div className="note">Koristi izmišljeno ime.</div>
        {!loading &&
          !loadError &&
          !placesList.some((s) => s.state === "free") && (
            <p role="alert">
              Nema slobodnog stola za ovu grupu. Pokušaj drugi termin.
            </p>
          )}
        <div className="summary" aria-live="polite">
          {selected
            ? "Stol " + selected.id + " · " + selected.capacity + " mjesta"
            : "Odaberi stol"}
          <b>{range(time)}</b>
        </div>
        {error && <p role="alert">{error}</p>}
        <button
          type="submit"
          className="primary"
          disabled={!selected || loading || !!loadError || !name.trim()}
        >
          {phone ? "Spremi rezervaciju" : "Potvrdi rezervaciju"} <ArrowRight />
        </button>
      </section>
      <RoomView
        data={placesList}
        choice={choice}
        onPick={(id) => {
          choose((current) => (current === id ? undefined : id));
          setError("");
        }}
        loading={loading}
        error={loadError}
      />
    </form>
  );
}
