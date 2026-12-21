import { test, expect, type Page } from "@playwright/test";
import { localTime, nextDay } from "../shared/rules.ts";
const date = (n: number) => nextDay(localTime().date, n);
async function fill(page: Page, day: number) {
  await page.getByLabel("Datum posjeta").fill(date(day));
  await page.getByLabel("Vrijeme", { exact: true }).selectOption("19:00");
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
  second.on("dialog", (d) => d.accept());
  await second.getByRole("button", { name: "Otkaži" }).click();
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
