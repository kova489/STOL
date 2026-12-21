import React, { useEffect, useRef, useState } from "react";
import { Box, List, Check, LockKeyhole, Users } from "lucide-react";
export type Place = {
  id: number;
  capacity: number;
  state: "free" | "small" | "busy" | "expected";
};
const states = {
  expected: "Rezerviran",
  free: "Slobodan",
  busy: "Zauzet",
  small: "Premalen",
};
type Props = {
  data: Place[];
  choice?: number;
  onPick: (id: number) => void;
  live?: boolean;
  staff?: boolean;
  loading?: boolean;
  error?: string;
};
export default function RoomView({
  data,
  choice,
  onPick,
  live,
  staff,
  loading,
  error,
}: Props) {
  const [list, setList] = useState(false),
    [marks, setMarks] = useState<number[][]>([]),
    [fallback, fail] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(data.length / 6)),
    current = Math.min(page, pages - 1);
  const slice = data.slice(current * 6, current * 6 + 6);
  const capacities = slice.map((s) => s.capacity).join(",");
  const plain = list || fallback;
  useEffect(() => {
    if (!capacities && canvas.current) canvas.current.width = 1;
    if (plain || !capacities) return;
    let alive = true,
      watch: ResizeObserver | undefined;
    import("./room.ts")
      .then(({ paint }) => {
        if (!canvas.current || !alive) return;
        const node = canvas.current;
        let size = 0;
        const render = () => {
          if (!alive || !node.clientWidth || size === node.clientWidth) return;
          size = node.clientWidth;
          try {
            setMarks(
              paint(
                node,
                15,
                capacities.split(",").map(Number),
                0,
              ),
            );
          } catch {
            fail(true);
          }
        };
        render();
        watch = new ResizeObserver(render);
        watch.observe(node);
      })
      .catch(() => {
        if (alive) fail(true);
      });
    return () => {
      alive = false;
      watch?.disconnect();
    };
  }, [capacities, plain]);
  const control = (s: Place, i: number) => {
    const active = choice === s.id,
      label =
        "Stol " +
        s.id +
        ", " +
        s.capacity +
        (s.capacity === 1 ? " mjesto, " : " mjesta, ") +
        states[s.state],
      where = marks[i] || [50, 50];
    return (
      <button
        key={s.id}
        type="button"
        className={"table " + s.state + (active ? " chosen" : "")}
        disabled={!staff && s.state !== "free"}
        style={plain ? {} : { left: where[0] + "%", top: where[1] + "%" }}
        aria-label={
          staff ? "Filtriraj po stolu " + s.id + ", " + states[s.state] : label
        }
        aria-pressed={active}
        onClick={() => onPick(s.id)}
        title={label}
      >
        <b>
          {active ? (
            <Check />
          ) : s.state === "busy" ? (
            <LockKeyhole />
          ) : s.state === "small" ? (
            <Users />
          ) : null}
          {s.id}
        </b>
        <span>
          {s.capacity} {s.capacity === 1 ? "mjesto" : "mjesta"}
        </span>
        <em>{active ? "Odabran" : states[s.state]}</em>
      </button>
    );
  };
  return (
    <div className="mapbox">
      <div className="maphead row">
        <div className="switch">
          {!fallback && (
            <button
              type="button"
              onClick={() => setList(false)}
              aria-pressed={!plain}
            >
              <Box />
              3D tlocrt
            </button>
          )}
          <button
            type="button"
            onClick={() => setList(true)}
            aria-pressed={plain}
          >
            <List />
            Popis
          </button>
        </div>
      </div>
      <div
        aria-label="Tlocrt restorana"
        className={plain ? "roomFrame" : "scene"}
        aria-busy={!!loading}
      >
        {!plain && <canvas ref={canvas} aria-hidden="true" />}
        {error || loading ? (
          <div className="waiting">{error || "Dohvaćam stolove…"}</div>
        ) : data.length > 0 && !plain && !marks.length ? (
          <div className="waiting">Pripremam prostor…</div>
        ) : !data.length ? (
          <div className="waiting">Nema stolova.</div>
        ) : plain ? (
          <div className="listroom">{data.map(control)}</div>
        ) : (
          slice.map(control)
        )}
      </div>
      {pages > 1 && (
        <div
          className="pagination"
          style={{ visibility: plain ? "hidden" : "visible" }}
          aria-hidden={plain}
        >
          <button
            type="button"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            ← Prethodni
          </button>
          {current + 1} / {pages}
          <button
            type="button"
            disabled={current === pages - 1}
            onClick={() => setPage(current + 1)}
          >
            Sljedeći →
          </button>
        </div>
      )}
      <div className="mapfoot row">
        <div className="legend">
          <span>Slobodan</span>
          <span>Odabran</span>
          <span>Zauzet</span>
          {live && <span className="expectedKey">Rezerviran</span>}
          {!staff && <span>Premalen</span>}
        </div>
      </div>
    </div>
  );
}
