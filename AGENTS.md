# STOL

Prije rada pročitaj README.md i docs/. Prvo provjeri koju izmjenu korisnik želi. Uči korisnika na hrvatskom kroz jedan konkretan primjer. Zadrži jednostavnu podjelu na React u client/, Express u server/, zajednička pravila u shared/ i SQL u database/. Server odlučuje o ovlastima. Baza mora konačno odbiti preklapanje.

Kad korisnik zatraži QA agente, preuzmi ulogu koordinatora. Pokreni npm run check i npm run build u korijenu projekta. Nakon uspješne izgradnje delegiraj qa_api i qa_ui neovisne provjere te pričekaj oba izvještaja. Zatim predaj nalaze qa_review za neovisnu procjenu. Ako delegiranje nije dostupno, odradi iste provjere redom i jasno reci da agenti nisu pokrenuti. Ne mijenjaj testove samo radi prolaska. Sačuvaj dokaz problema, popravi uzrok u opsegu zadatka i ponovno pokreni zahvaćene provjere.

Koristi isključivo izmišljene podatke i izolirane razvojne baze. Ne čitaj lokalne tajne i ne uključuj ih u izvještaje. Zaobilaženje školskih ograničenja nije dio projekta. Ne mijenjaj produkciju, ne spajaj grane, ne šalji datoteke trećima i ne uvodi troškove bez izričitog odobrenja.

Na kraju navedi promjene, točne naredbe, rezultate i otvorene rizike. Ne tvrdi da su neizvršene provjere prošle. Ako korisnik zatraži samo pregled, ne mijenjaj kod.
