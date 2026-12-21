import React, { useState, useRef, useId, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

type Option = { value: string; label?: string; disabled?: boolean };
export function Glass({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option[];
  value: string;
  onChange: (v: string) => void;
}) {
  const button = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null),
    id = useId();
  const [open, toggle] = useState(false),
    [active, mark] = useState(0);
  const current = options.findIndex((o) => o.value === value);
  const enabled = options.flatMap((o, i) => (o.disabled ? [] : [i]));
  function show() {
    mark(enabled.includes(current) ? current : enabled[0]);
    toggle(true);
  }
  function choose(i: number) {
    if (!enabled.includes(i)) return;
    toggle(false);
    button.current?.focus({ preventScroll: true });
    onChange(options[i].value);
  }
  useLayoutEffect(() => {
    if (!open) return;
    const b = button.current!,
      p = panel.current!;
    function place() {
      const r = b.getBoundingClientRect(),
        width = Math.min(innerWidth - 20, Math.max(r.width, 155));
      const up = r.bottom + 356 > innerHeight && r.top > innerHeight - r.bottom;
      Object.assign(p.style, {
        width: width + "px",
        left: Math.max(10, Math.min(innerWidth - 10 - width, r.left)) + "px",
        maxHeight:
          Math.max(
            70,
            Math.min(352, (up ? r.top : innerHeight - r.bottom) - 16),
          ) + "px",
        top: up ? "auto" : r.bottom + 6 + "px",
        bottom: up ? innerHeight - r.top + 6 + "px" : "auto",
      });
    }
    function outside(e: Event) {
      if (!p.contains(e.target as Node) && !b.contains(e.target as Node))
        toggle(false);
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (open)
      panel.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);
  return (
    <>
      <button
        type="button"
        className="glassField"
        ref={button}
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? id + "-" + active : undefined}
        disabled={!enabled.length}
        onClick={() => (open ? toggle(false) : show())}
        onKeyDown={(e) => {
          if (e.key === "Tab" || e.key === "Escape") {
            toggle(false);
            return;
          }
          if (
            !["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(
              e.key,
            )
          )
            return;
          e.preventDefault();
          if (!open) {
            show();
            return;
          }
          if (e.key === "Enter" || e.key === " ") {
            choose(active);
            return;
          }
          const n = enabled.indexOf(active);
          mark(
            enabled[
              e.key === "Home"
                ? 0
                : e.key === "End"
                  ? enabled.length - 1
                  : Math.max(
                      0,
                      Math.min(
                        enabled.length - 1,
                        n + (e.key === "ArrowDown" ? 1 : -1),
                      ),
                    )
            ],
          );
        }}
      >
        {options[current]?.label ?? value}
        <ChevronDown />
      </button>
      {open &&
        createPortal(
          <div
            role="listbox"
            aria-label={label}
            className="glassMenu"
            id={id}
            ref={panel}
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.map((o, i) => (
              <div
                key={o.value}
                id={id + "-" + i}
                role="option"
                aria-selected={current === i}
                aria-disabled={!!o.disabled}
                className={i === active ? "highlight" : ""}
                onPointerMove={(e) => {
                  if (e.pointerType === "mouse" && !o.disabled) mark(i);
                }}
                onClick={() => choose(i)}
              >
                {o.label ?? o.value}
                {current === i && <Check />}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

export function Confirm({
  title,
  details,
  accept,
  cancel,
  confirm,
}: {
  title: string;
  details: string;
  accept: string;
  cancel: () => void;
  confirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId();
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return createPortal(
    <dialog
      className="glassDialog"
      aria-labelledby={id}
      ref={ref}
      onCancel={cancel}
    >
      <h2 id={id}>{title}</h2>
      <p>{details}</p>
      <div>
        <button type="button" className="textbtn" onClick={cancel}>
          Odustani
        </button>
        <button type="button" className="action cancelled" onClick={confirm}>
          {accept}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
