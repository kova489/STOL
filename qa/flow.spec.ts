import { test, expect, type Page } from "@playwright/test";
import { localTime, nextDay } from "../shared/rules.ts";
const date = (n: number) => nextDay(localTime().date, n);
async function fill(page: Page, day: number) {
  await page.getByLabel("Datum posjeta").fill(date(day));
  await page.getByRole("combobox", { name: "Vrijeme", exact: true }).click();
  await page.getByRole("option", { name: "19:00" }).click();
  await page.getByLabel("Ime gosta").fill("Gost " + day);
  await page
    .getByRole("button", { name: /Stol 3, 4 mjesta, Slobodan/ })
    .click();
}
async function staff(page: Page, day: number) {
  await page.goto("/#osoblje");
  await page.getByLabel("Kod osoblja").fill("qa-only");
  await page.getByText("Prijavi se", { exact: true }).click();
  await page.getByLabel("Datum rasporeda").fill(date(day));
}
test("Odvojene sesije gosta i konobara prikazuju isti broj potvrde, otkaz oslobađa stol", async ({
  browser,
  page,
}) => {
  await page.goto("/");
  await fill(page, 1);
  await page.getByText("Potvrdi rezervaciju").click();
  const id = await page.locator(".ref").innerText();
  const second = await browser.newPage();
  await staff(second, 1);
  await expect(second.getByText(id)).toBeVisible();

  await second.getByRole("button", { name: "Otkaži" }).click();
  await second.getByRole("button", { name: "Potvrdi", exact: true }).click();
  await expect(second.locator("article")).toContainText("Otkazana");
  await page.getByText("Nova rezervacija").click();
  await expect(
    page.getByRole("button", { name: /Stol 3, 4 mjesta, Slobodan/ }),
  ).toBeEnabled();
  await second.close();
});
test("Mobilna rezervacija za četiri osobe i navigacija tipkovnicom", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const plus = page.getByLabel("Više gostiju");
  await plus.press("Enter");
  await plus.press("Enter");
  await fill(page, 2);
  await expect(
    page.getByRole("button", { name: /Stol 1, 2 mjesta, Premalen/ }),
  ).toBeDisabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByText("Potvrdi rezervaciju").press("Enter");
  await expect(page.getByText("Rezervacija potvrđena")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("4 os.");
});
test("Odgovor izgubljen nakon upisa, ponovni pokušaj poslije osvježavanja stranice", async ({
  page,
}) => {
  await page.goto("/");
  await fill(page, 3);
  let id = "";
  await page.route(
    "**/api/reservations",
    async (route) => {
      const res = await route.fetch();
      id = (await res.json()).id;
      await route.abort();
    },
    { times: 1 },
  );
  await page.getByText("Potvrdi rezervaciju").click();
  await expect(page.getByText("Provjeri ishod")).toBeVisible();
  await page.reload();
  await page.getByText("Provjeri ishod").click();
  expect(id).toBeTruthy();
  await expect(page.locator(".ref")).toHaveText(id);
});
test("Telefonski unos, dolazak, završetak i odjava", async ({ page }) => {
  await staff(page, 4);
  await page.getByText("Telefonski unos").click();
  await fill(page, 4);
  await page.getByText("Spremi rezervaciju").click();
  await expect(page.locator("article")).toContainText("Telefon");
  await page.getByRole("button", { name: "Stigli", exact: true }).click();
  await page.getByRole("button", { name: "Završi posjet" }).click();
  await expect(page.locator("article")).toContainText("Završena");
  await page.getByText("Odjava").click();
  await expect(page.getByLabel("Kod osoblja")).toBeVisible();
});
test("Zastarjeli prikaz nakon druge rezervacije prikazuje sukob", async ({
  page,
  browser,
}) => {
  const other = await browser.newPage();
  await page.goto("/");
  await other.goto("/");
  await fill(page, 5);
  await fill(other, 5);
  await page.getByText("Potvrdi rezervaciju").click();
  await expect(page.locator(".ref")).toBeVisible();
  await other.getByText("Potvrdi rezervaciju").click();
  await expect(other.getByRole("alert")).toContainText(
    "Netko je upravo rezervirao",
  );
  await expect(
    other.getByRole("button", { name: /Stol 3, 4 mjesta, Zauzet/ }),
  ).toBeDisabled();
  await other.close();
});
test("Ponovni odabir stola poništava izbor i čuva obrazac", async ({
  page,
}) => {
  await page.goto("/");
  await fill(page, 6);
  const table = page.getByRole("button", {
    name: /Stol 3, 4 mjesta, Slobodan/,
  });
  await table.click();
  await expect(table).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("Potvrdi rezervaciju")).toBeDisabled();
  await page.getByText("Popis", { exact: true }).click();
  await table.click();
  await expect(table).toHaveAttribute("aria-pressed", "true");
  await table.click();
  await expect(table).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByLabel("Ime gosta")).toHaveValue("Gost 6");
  await expect(page.getByLabel("Datum posjeta")).toHaveValue(date(6));
  await expect(
    page.getByRole("combobox", { name: "Vrijeme", exact: true }),
  ).toHaveText("19:00");
});

test("Automatska dostupnost zadržava slobodan izbor i uklanja zauzeti stol", async ({
  page,
}) => {
  test.setTimeout(35000);
  await page.goto("/");
  await fill(page, 7);
  const target = page.getByRole("button", {
    name: /Stol 3, 4 mjesta, Slobodan/,
  });
  await expect(
    page.getByRole("button", { name: "Osvježi stolove" }),
  ).toHaveCount(0);

  await page.waitForResponse((r) => r.url().includes("/api/availability?"), {
    timeout: 9000,
  });
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Ime gosta")).toHaveValue("Gost 7");

  const booking = await page.request.post("/api/reservations", {
    headers: { "Idempotency-Key": crypto.randomUUID() },
    data: {
      date: date(7),
      time: "19:00",
      partySize: 4,
      tableId: 3,
      guestName: "Drugi gost",
    },
  });
  expect(booking.status()).toBe(201);
  const busy = page.getByRole("button", { name: /Stol 3, 4 mjesta, Zauzet/ });
  await expect(busy).toBeDisabled({ timeout: 9000 });
  await expect(busy).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("Potvrdi rezervaciju")).toBeDisabled();
  await expect(page.getByLabel("Ime gosta")).toHaveValue("Gost 7");
  await expect(page.getByLabel("Datum posjeta")).toHaveValue(date(7));
});

test("Dostupnost se nakon prekida automatski oporavlja bez potvrde zastarjelog odabira", async ({
  page,
}) => {
  test.setTimeout(35000);
  await page.goto("/");
  await fill(page, 8);
  const target = page.getByRole("button", {
    name: /Stol 3, 4 mjesta, Slobodan/,
  });
  await page.route("**/api/availability?*", (route) => route.abort(), {
    times: 1,
  });
  await expect(
    page.getByText("Ne mogu dohvatiti stolove. Pokušavam ponovno…"),
  ).toBeVisible({ timeout: 9000 });
  await expect(page.getByText("Potvrdi rezervaciju")).toBeDisabled();
  await expect(target).toHaveAttribute("aria-pressed", "true", {
    timeout: 9000,
  });
  await expect(page.getByText("Potvrdi rezervaciju")).toBeEnabled();
  await expect(page.getByLabel("Ime gosta")).toHaveValue("Gost 8");
});

test("Claire prikazuje promjene stolova gostu bez ručnog osvježavanja", async ({
  page,
  browser,
}) => {
  test.setTimeout(40000);
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("Claire");
  await expect(page.getByLabel("Restoran", { exact: true })).toHaveCount(0);
  await page.getByText("Popis", { exact: true }).click();
  const admin = await browser.newPage();
  await staff(admin, 9);
  await admin.getByText("Uredi stolove", { exact: true }).click();
  await admin.getByRole("combobox", { name: "Novi kapacitet" }).click();
  await admin.getByRole("option", { name: "5 mjesta" }).click();
  await admin.getByText("Dodaj stol", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Stol 7, 5 mjesta/ }),
  ).toBeVisible({ timeout: 9500 });
  await admin.getByRole("combobox", { name: "Kapacitet stola 7" }).click();
  await admin.getByRole("option", { name: "8 mjesta" }).click();
  const row = admin.locator(".deskgrid > div").filter({ hasText: "Stol 7" });
  await row.getByText("Spremi", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Stol 7, 8 mjesta/ }),
  ).toBeVisible({ timeout: 9500 });

  await row.getByText("Ukloni", { exact: true }).click();
  await admin.getByText("Odustani").click();
  await expect(row).toBeVisible();
  await row.getByText("Ukloni", { exact: true }).click();
  await admin.getByRole("button", { name: "Ukloni stol", exact: true }).click();
  await expect(page.getByRole("button", { name: /Stol 7,/ })).toHaveCount(0, {
    timeout: 9500,
  });
  await expect(page.locator(".table")).toHaveCount(6);
  await admin.close();
});
test("Nedolazak potvrdom oslobađa stol, Sada vraća današnji datum", async ({
  page,
}) => {
  await page.goto("/");
  await fill(page, 11);
  await page.getByText("Potvrdi rezervaciju").click();
  await expect(page.locator(".ref")).toBeVisible();
  await staff(page, 11);
  await page.getByRole("button", { name: "Nisu došli" }).click();
  await page.getByText("Odustani").click();
  await expect(page.locator("article .status")).toHaveText("Potvrđena");
  await page.getByRole("button", { name: "Nisu došli" }).click();
  await page.getByText("Potvrdi nedolazak").click();
  await expect(page.locator("article .status")).toHaveText("Nisu došli");
  await expect(page.locator(".savedNotice")).toContainText("oslobođen");
  const result = await page.request.get(
    "/api/availability?date=" + date(11) + "&time=19:00&partySize=2",
  );
  expect(
    (await result.json()).find((t: { id: number }) => t.id === 3).state,
  ).toBe("free");
  await page.getByRole("button", { name: "Sada", exact: true }).click();
  await expect(page.getByLabel("Datum rasporeda")).toHaveValue(date(0));
  await expect(page.locator(".staffroom h2")).toContainText("Sada");
});
test("Visina i položaj sadržaja ostaju isti u oba prikaza", async ({
  page,
}) => {
  await page.goto("/");
  for (const [width, height] of [
    [390, 844],
    [900, 800],
    [1280, 720],
    [1440, 1000],
  ]) {
    await page.setViewportSize({ width, height });
    const pos = () =>
      page.evaluate(() =>
        [".mapbox", ".mapfoot", "footer"].map((q) => {
          const r = document.querySelector(q)!.getBoundingClientRect();
          return [r.y + scrollY, r.height];
        }),
      );
    await expect(page.locator(".table").first()).toBeVisible();
    const start = await pos();
    await page.getByText("Popis", { exact: true }).click();
    expect(await pos()).toEqual(start);
    await page.getByText("3D tlocrt", { exact: true }).click();
    expect(await pos()).toEqual(start);
  }
});

test("Spori odgovor zadržava tlocrt, a povratak na svježi termin prekida stari zahtjev", async ({ page }) => {
  await page.goto("/");
  const tables = page.locator(".scene .table");
  await expect(tables.first()).toBeEnabled();
  await expect(page.locator("footer span")).toHaveText(["STOL", "Mateo Kovačević 4.d"]);
  await expect(page.getByText("Koristi izmišljeno ime.")).toHaveCount(0);
  const day = page.getByLabel("Datum posjeta");
  const original = await day.inputValue();
  const canvas = await page.locator("canvas").elementHandle();
  await page.getByLabel("Ime gosta").fill("Gost QA");
  await tables.first().click();
  const confirm = page.getByText("Potvrdi rezervaciju");
  await expect(confirm).toBeEnabled();

  let requests = 0;
  let release!: () => void;
  const hold = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/availability?*", async (route) => {
    requests++;
    await hold;
    await route.abort();
  });
  const aborted = page.waitForEvent("requestfailed", {
    predicate: (request) => request.url().includes("date=" + date(16)),
  });
  try {
    await day.fill(date(16));
    await expect(tables).toHaveCount(6);
    await expect(tables.first()).toBeDisabled();
    await expect(confirm).toBeDisabled();
    await expect(page.getByText("Dohvaćam stolove…")).toBeHidden();
    await expect(page.getByText("Dohvaćam stolove…")).toBeVisible();
    await day.fill(original);
    await expect(tables.first()).toBeEnabled();
    await aborted;
    expect(requests).toBe(1);
    expect(await canvas?.evaluate((node) => node === document.querySelector("canvas"))).toBe(true);
  } finally {
    release();
  }
});

test("Osvježavanje istog termina čuva boje i statuse u tlocrtu i popisu", async ({ page }) => {
  await page.goto("/");
  await fill(page, 17);
  const tables = page.locator(".booking .table");
  const snapshot = () => tables.evaluateAll((buttons) =>
    buttons.map((button) => ({
      label: button.getAttribute("aria-label"),
      selected: button.getAttribute("aria-pressed"),
      color: getComputedStyle(button.querySelector("b")!).backgroundImage,
    })),
  );
  const toggle = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const scene = await snapshot();
  await toggle("Popis");
  const list = await snapshot();
  await toggle("3D tlocrt");

  let release!: () => void;
  const hold = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/availability?*", async (route) => {
    await hold;
    await route.abort();
  }, { times: 1 });
  const confirm = page.getByText("Potvrdi rezervaciju");
  try {
    await expect(page.locator(".scene")).toHaveAttribute("aria-busy", "true", { timeout: 9000 });
    await expect(confirm).toBeDisabled();
    expect(await snapshot()).toEqual(scene);
    await toggle("Popis");
    expect(await snapshot()).toEqual(list);
  } finally {
    release();
  }
  await expect(page.getByText(/Podaci su zastarjeli/)).toBeVisible();
  await expect(confirm).toBeDisabled();
  await expect(page.locator(".booking .table:enabled")).toHaveCount(0);
  await toggle("3D tlocrt");
  await expect(page.getByText(/Podaci su zastarjeli/)).toBeVisible();
});
