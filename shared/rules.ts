// Jedan restoran u Splitu. Datum i vrijeme predstavljaju lokalno vrijeme restorana.
export const tables = [2, 2, 4, 4, 6, 8].map((capacity, i) => ({
  id: i + 1,
  capacity,
}));
export const labels = {
  confirmed: "Potvrđena",
  arrived: "Stigli",
  completed: "Završena",
  cancelled: "Otkazana",
  no_show: "Nisu došli",
};
export type Status = keyof typeof labels;
export const transitions: Record<Status, Status[]> = {
  confirmed: ["arrived", "cancelled", "no_show"],
  arrived: ["completed"],
  completed: [],
  cancelled: [],
  no_show: [],
};
export type Slot = { date: string; time: string; partySize: number };
export type Input = Slot & { tableId: number; guestName: string };
export type Booking = Input & {
  id: string;
  source: "web" | "phone";
  status: Status;
};
export type Receipt = Omit<Booking, "guestName" | "status" | "source">;
export const duration = 90;
export const pad = (n: number) => String(n).padStart(2, "0");
export const clock = (minutes: number) =>
  pad(Math.floor(minutes / 60)) + ":" + pad(minutes % 60);
export const slots = Array.from({ length: 20 }, (_, i) => clock(720 + 30 * i));
export function minutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
export function localTime(now = new Date()) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Zagreb",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: [p.year, p.month, p.day].join("-"),
    time: [p.hour, p.minute, p.second].join(":"),
  };
}
export const nextDay = (date: string, step = 1) =>
  new Date(Date.parse(date + "T00:00:00Z") + step * 86400000)
    .toISOString()
    .slice(0, 10);
export function validDate(d: unknown): d is string {
  return (
    typeof d === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    nextDay(d, 0) === d &&
    d >= "2000-01-01" &&
    d < "2100-01-01"
  );
}
export function validSlot(s: Slot, now = new Date()) {
  const today = localTime(now);
  return (
    validDate(s.date) &&
    slots.includes(s.time) &&
    Number.isInteger(s.partySize) &&
    s.partySize >= 1 &&
    s.partySize <= 8 &&
    (s.date > today.date ||
      (s.date === today.date && s.time + ":00" >= today.time))
  );
}
export const initialSlot = (): Slot => {
  const { date, time } = localTime();
  const free = slots.find((t) => t >= "19:00" && t + ":00" > time);
  return {
    date: free ? date : nextDay(date),
    time: free ?? "19:00",
    partySize: 2,
  };
};

export type Overview = {
  now: ReturnType<typeof localTime>;
  rows: Booking[];
  tables: { id: number; capacity: number }[];
  arrivals: Booking[];
};
export function liveState(
  rows: Booking[],
  tableId: number,
  now: Overview["now"],
) {
  const day = rows.filter((r) => r.date === now.date && r.tableId === tableId);
  if (day.some((r) => r.status === "arrived")) return "busy";
  const minute = minutes(now.time);
  if (
    day.some(
      (r) =>
        r.status === "confirmed" &&
        minutes(r.time) <= minute &&
        minute < minutes(r.time) + duration,
    )
  )
    return "expected";
  return "free";
}
