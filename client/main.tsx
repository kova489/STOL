import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Waves, Clock3, MapPin, UserRound } from "lucide-react";
import BookingForm from "./BookingForm.tsx";
import Staff from "./Staff.tsx";
import Coast from "./Coast.tsx";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./style.css";

function App() {
  const [staff, setStaff] = useState(location.hash === "#osoblje");
  const [date, setDate] = useState("");
  React.useEffect(() => {
    const sync = () => setStaff(location.hash === "#osoblje");
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return (
    <>
      <header>
        <nav className="shell">
          <a className="brand" href="#gost">
            <Waves />
            stol<span>.</span>
          </a>
          <div>
            <a href="#gost" aria-current={!staff ? "page" : undefined}>
              Rezervacija
            </a>
            <a href="#osoblje" aria-current={staff ? "page" : undefined}>
              <UserRound />
              Osoblje
            </a>
          </div>
        </nav>
      </header>
      <main className="shell">
        {staff ? (
          <Staff start={date} />
        ) : (
          <>
            <section className="banner">
              <Coast />
              <div>
                <strong>
                  <MapPin />
                  BISTRO RIVA · SPLIT
                </strong>
                <h1>Rezerviraj stol.</h1>
                <p>
                  <Clock3 /> Svaki dan od 12:00 do 23:00
                </p>
              </div>
            </section>
            <BookingForm onSave={setDate} />
          </>
        )}
      </main>
      <footer className="shell">
        <span>STOL. &nbsp; / &nbsp; Školski projekt</span>
        <span>Vrijeme restorana · Europe/Zagreb</span>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
