import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { CalendarCheck, LayoutDashboard, MapPin, Clock3 } from "lucide-react";
import BookingForm from "./BookingForm.tsx";
import Staff from "./Staff.tsx";
import "./style.css";

function App() {
  const [staff, setStaff] = useState(location.hash === "#osoblje");
  const [date, setDate] = useState("");
  const name = "Claire",
    city = "Split";
  React.useEffect(() => {
    const sync = () => setStaff(location.hash === "#osoblje");
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  React.useEffect(() => {
    document.title = "STOL · " + name + " / " + city;
  }, [name, city]);
  return (
    <>
      <header>
        <nav className="shell">
          <a
            className="brand"
            href="#gost"
          >
            <svg viewBox="0 0 42 42" aria-hidden="true">
              <defs>
                <linearGradient id="glass" x2="1" y2="1">
                  <stop stopColor="#79f5e1" />
                  <stop offset=".46" stopColor="#3080fc" />
                  <stop offset="1" stopColor="#7655f0" />
                </linearGradient>
              </defs>
              <rect
                x="2"
                y="2"
                width="38"
                height="38"
                rx="13"
                fill="url(#glass)"
              />
              <path d="M4 20Q5 1 21 4L32 5Q17 8 4 20" fill="#ffffff38" />
              <path
                d="M10 16H32M15 16L13 28M27 16L29 28M15 22H27"
                stroke="white"
                fill="none"
                strokeWidth="3.3"
                strokeLinecap="round"
              />
            </svg>
            STOL
          </a>
          <div className="tabs">
            <a
              href="#gost"
              aria-current={!staff ? "page" : undefined}
            >
              <CalendarCheck />
              Rezervacija
            </a>
            <a
              href="#osoblje"
              aria-current={staff ? "page" : undefined}
            >
              <LayoutDashboard />
              Osoblje
            </a>
          </div>
        </nav>
      </header>
      <main className="shell">
        <section className="identity">
          <div>
            <div className="title">
              <h1>{name}</h1>
            </div>
            <div className="metadata">
              <MapPin />
              {city}
              <i />
              <Clock3 />
              Svaki dan 12:00 – 23:00
            </div>
          </div>
        </section>
        {staff ? <Staff start={date} /> : <BookingForm onSave={setDate} />}
      </main>
      <footer className="shell">
        <span>STOL &nbsp; / &nbsp; Školski projekt</span>
        <span>
          Vrijeme restorana ? Europe/Zagreb
        </span>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
