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
  const [hasSnapshot, setHasSnapshot] = useState(false);
  const [showIndicator, setShowIndicator] = useState(false);
  const cache = useRef(new Map<string, { data: Place[]; expires: number }>());
  const debounceParty = useRef(false);
  const validUntil = useRef(0);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState<Receipt>();
  const [version, setVersion] = useState(0);
  const lock = useRef(false);
  const refresh = () => setVersion((x) => x + 1);
  const { date, time, partySize } = slot;
  const formOpen = !success && !pending;
  useEffect(() => {
    if (!formOpen) return;

    const controller = new AbortController();
    const { signal } = controller;
    const key = new URLSearchParams({
      date, time, partySize: String(partySize),
    }).toString();
    let timer: number | undefined;
    let indicator: number | undefined;
    let inFlight = false;
    const debounce = debounceParty.current;
    debounceParty.current = false;

    function display(data: Place[], expires: number) {
      validUntil.current = expires;
      setList(data);
      setHasSnapshot(true);
      setLoadError("");
      setLoading(false);
      choose((id) =>
        data.some((t) => t.id === id && t.state === "free") ? id : undefined,
      );
      if (!document.hidden)
        timer = window.setTimeout(readAvailability, Math.max(0, expires - Date.now()));
    }

    async function readAvailability() {
      if (signal.aborted || inFlight) return;
      window.clearTimeout(timer);
      validUntil.current = 0;
      if (!validSlot({ date, time, partySize })) {
        setLoading(false);
        choose(undefined);
        setLoadError("Odaberi budući termin.");
        return;
      }
      setLoading(true);
      inFlight = true;
      indicator = window.setTimeout(() => setShowIndicator(true), 500);
      try {
        const data = await api<Place[]>("availability?" + key, signal);
        if (signal.aborted) return;
        const expires = Date.now() + 5000;
        cache.current.set(key, { data, expires });
        display(data, expires);
      } catch {
        if (signal.aborted) return;
        cache.current.clear();
        setLoading(false);
        setLoadError("Ne mogu dohvatiti stolove. Pokušavam ponovno…");
        if (!document.hidden) timer = window.setTimeout(readAvailability, 5000);
      } finally {
        window.clearTimeout(indicator);
        inFlight = false;
        if (!signal.aborted) setShowIndicator(false);
      }
    }

    function resume() {
      window.clearTimeout(timer);
      cache.current.clear();
      if (!document.hidden) void readAvailability();
    }

    setShowIndicator(false);
    setLoadError("");
    for (const [id, entry] of cache.current)
      if (entry.expires <= Date.now()) cache.current.delete(id);
    const cached = cache.current.get(key);
    if (cached && validSlot({ date, time, partySize })) {
      display(cached.data, cached.expires);
    } else if (debounce) {
      timer = window.setTimeout(readAvailability, 150);
    } else {
      void readAvailability();
    }
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      controller.abort();
      window.clearTimeout(indicator);
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
    };
  }, [date, time, partySize, version, formOpen]);
  function edit(patch: Partial<Slot>) {
    if (Object.entries(patch).every(([k, v]) => slot[k as keyof Slot] === v))
      return;
    setError("");
    debounceParty.current = patch.partySize !== undefined;
    setHasSnapshot(false);
    validUntil.current = 0;
    setLoading(true);
    setSlot({ ...slot, ...patch });
    choose(undefined);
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
    setHasSnapshot(false);
    cache.current.clear();
    validUntil.current = 0;
    setLoading(true);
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
        if (Date.now() >= validUntil.current || !validSlot(slot)) {
          cache.current.clear();
          refresh();
          return;
        }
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

        {hasSnapshot &&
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
        hasSnapshot={hasSnapshot}
        showIndicator={showIndicator && !hasSnapshot}
        error={loadError && hasSnapshot ? "Podaci su zastarjeli. " + loadError : loadError}
      />
    </form>
  );
}
