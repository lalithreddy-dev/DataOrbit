import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  headless: true,
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
});
const errors = [];
page.on("pageerror", (err) => {
  errors.push(err.message);
  console.error(err.message);
});
page.on("console", (msg) => {
  if (msg.type() === "error") console.error(msg.text().slice(0, 300));
});
page.setDefaultTimeout(24000);
const click = async (text) =>
  page.getByText(text, { exact: true }).first().click();
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  assert(
    await page.evaluate(
      () =>
        document.querySelector(".nav-trigger").getBoundingClientRect().right <=
        document.querySelector(".brand-menu .brand").getBoundingClientRect()
          .left,
    ),
    "Menu precedes logo",
  );
  await page.screenshot({
    path: "docs/" + name + ".png",
    animations: "disabled",
  });
};
const fits = async () =>
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
    page.url() + " overflows",
  );
const open = async (key) => {
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.locator("#all-pages a[href='#" + key + "']").click();
  await page.waitForURL("**/#" + key);
  await fits();
};
try {
  await page.goto(process.env.APP_URL || "http://127.0.0.1:8021");
  await page.waitForSelector(".preview .metric");
  await page.waitForTimeout(1600);
  await page.waitForFunction(
    () =>
      document.querySelector(".metric .spark")?.getBoundingClientRect().height >
      20,
  );
  await shot("home");
  const toggleMenu = () =>
    page.getByRole("button", { name: "Open navigation" }).click();
  await toggleMenu();
  assert.equal(await page.locator("#all-pages a").count(), 17);
  await page.locator("#all-pages").getByText("Reports & exports").waitFor();
  await shot("menu");
  await page.keyboard.press("Escape");
  await page.locator("#all-pages").waitFor({ state: "hidden" });
  await page.getByLabel("Pause globe animation").click();
  await page.getByLabel("Play globe animation").click();
  const margin = page
    .locator('.preview [aria-label="Profit margin"] .scatterlayer .trace')
    .first();
  await margin.waitFor({ state: "attached" });
  await page.locator(".preview").scrollIntoViewIfNeeded();
  await margin.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1650);
  assert(
    await margin.evaluate((el) =>
      el.getAnimations().every((m) => m.playState === "finished"),
    ),
  );
  await shot("margins");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 390, height: 844 });
  await fits();
  await shot("mobile");
  await toggleMenu();
  await fits();
  await shot("menu-mobile");
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByLabel("Preview period").selectOption("6");
  await page.waitForFunction(
    () =>
      !document
        .querySelector(".preview .metric strong")
        .textContent.includes("600,878"),
  );
  await toggleMenu();
  await page.locator("#all-pages a[href='#overview']").click();
  await page.waitForSelector(".dashboard .js-plotly-plot .main-svg");
  await page.waitForTimeout(1500);
  await shot("overview");
  await toggleMenu();
  await page.mouse.click(1200, 46);
  await page.locator("#all-pages").waitFor({ state: "hidden" });
  const png = page.waitForEvent("download");
  await page.getByLabel("Download chart PNG").first().click();
  assert.match((await png).suggestedFilename(), /png$/);
  await page.getByLabel("Show data table").first().click();
  await page.waitForSelector(".chart table");
  await page.getByLabel("Show chart").first().click();
  await page.setViewportSize({ width: 820, height: 1000 });
  await fits();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator(".filters select").last().selectOption("East");
  await page.waitForSelector(".dashboard .metric");
  assert(
    !(await page.locator(".metric strong").first().innerText()).includes(
      "600,878",
    ),
  );
  await click("Reset");
  await page.waitForSelector(".dashboard .metric");
  await page.getByLabel("Switch color theme").click();
  await open("health");
  await page.waitForSelector("progress");
  await open("leaks");
  await page.waitForSelector(".bar");
  await open("recommendations");
  await page.waitForSelector(".bar");
  await open("customers");
  await page.waitForSelector("table");
  await open("forecast");
  await page.waitForSelector("table");
  await shot("forecast");
  await page
    .locator(".filters select")
    .first()
    .selectOption({ label: "Running watch" });
  await page.locator("label.check input").check();
  await page.waitForSelector("table");
  await click("Reset");
  await page.waitForSelector("table");
  await open("simulator");
  await page.getByLabel("Unit cost % number").fill("-10");
  await page.waitForTimeout(900);
  await click("Save scenario");
  await page.waitForSelector("tbody tr:nth-child(3)");
  await open("explorer");
  await click("What are my top five products?");
  await page.waitForSelector("tbody tr:nth-child(5)");
  await open("reports");
  const download = page.waitForEvent("download");
  await click("Download");
  assert.equal(
    (await download).suggestedFilename(),
    "dataorbit-performance.pdf",
  );
  await open("studio");
  await page.waitForSelector(".check");
  await open("upload");
  await page.locator(".drop + .sample-inline table tbody tr").first().waitFor();
  assert.equal(
    await page
      .locator(".sample-inline table")
      .first()
      .locator("tbody tr")
      .count(),
    8,
  );
  assert.equal(await page.getByText("Try sample", { exact: true }).count(), 0);
  await page.getByText("1. Confirm your columns").waitFor();
  await shot("upload");
  await click("Analyze sample");
  await page.locator(".dashboard .metric").first().waitFor();
  await open("upload");
  await page.locator("input[type=file]").setInputFiles({
    name: "shop.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Order ID,Sales,Profit,Region\\n1,250,90,West\\n1,100,70,East".replaceAll(
        "\\n",
        "\n",
      ),
    ),
  });
  await page.waitForSelector(".check");
  await page.locator(".check input").first().check();
  await click("Undo");
  await click("Confirm & analyze");
  await page.waitForSelector(".metric");
  assert.equal(
    await page.locator(".metric strong").first().textContent(),
    "$350.00",
  );
  await page.setViewportSize({ width: 375, height: 800 });
  await fits();
  await page.getByLabel("Open navigation").click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#all-pages").getByRole("button", { name: "Delete dataset" }).click();
  await page.waitForSelector(".drop");
  await fits();
  await page.locator(".sample-inline table").first().waitFor();
  await fits();
  await click("Enter products and photos");
  await fits();
  await page.setViewportSize({ width: 1440, height: 1000 });
  const field = (k) => page.locator('input[name="' + k + '"]');
  await field("product").fill("Travel bag");
  await field("category").fill("Accessories");
  await field("order").fill("A101");
  await field("date").fill("2026-04-18");
  await field("quantity").fill("2");
  await field("price").fill("100");
  await field("unitCost").fill("50");
  await field("discount").fill("10");
  await page.getByLabel("Product photo").setInputFiles("public/icon.png");
  await page.locator(".photo-upload img").waitFor();
  await shot("products");
  await click("Add product");
  await page.locator(".photo-card img").waitFor();
  await click("View details");
  assert((await page.locator("dialog").innerText()).includes("$80.00"));
  await page.getByLabel("Close product").click();
  await field("product").fill("Earbuds");
  await field("price").fill("50");
  await click("Add product");
  await page.reload();
  await page.locator(".products-list").scrollIntoViewIfNeeded();
  await shot("catalog");
  await page.getByLabel("Product table").click();
  await page.locator("td img").waitFor();
  assert.equal(await page.locator("tbody tr").count(), 2);
  await page.getByLabel("Edit Earbuds").click();
  await field("price").fill("55");
  await click("Save changes");
  await page.setViewportSize({ width: 390, height: 844 });
  await fits();
  await page.getByLabel("Product gallery").click();
  await fits();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await click("Analyze products");
  await click("Confirm & analyze");
  await page.waitForSelector(".metric");
  assert.equal(
    await page.locator(".metric strong").first().textContent(),
    "$235.00",
  );
  await open("products");
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Delete Earbuds").click();
  assert.equal(await page.locator(".photo-card").count(), 1);
  page.once("dialog", (d) => d.accept());
  await click("Clear list");
  assert.equal(await page.locator(".photo-card").count(), 0);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.locator("#all-pages").getByRole("button", { name: "Delete dataset" }).click();
  await page.waitForSelector(".drop");
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} catch (e) {
  console.error((await page.locator("body").innerText()).slice(-800));
  throw e;
} finally {
  await browser.close();
}
