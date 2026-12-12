import { chromium } from "playwright";
import { server } from "./serve.js";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
if (!process.env.APP_URL)
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url =
  process.env.APP_URL || "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch(
  process.platform === "win32"
    ? { channel: "msedge", chromiumSandbox: true }
    : {},
);
try {
  for (const width of [360, 390, 768, 1024, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: width < 600 ? 840 : 990 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(8000);
    let errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto(url);
    await page.waitForSelector("[data-ready]");
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    async function audit() {
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      let issues = await page.evaluate(async () =>
        (
          await axe.run({
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
            },
          })
        ).violations.map((v) => [
          v.id,
          v.nodes.slice(0, 3).map((n) => n.target),
        ]),
      );
      assert.deepEqual(issues, []);
    }
    await audit();
    if (process.env.CAPTURE && [390, 1440].includes(width)) {
      await page.waitForFunction(
        () =>
          document.querySelector("#signal").getAttribute("d").split("L")
            .length >= 65,
        null,
        { timeout: 25000 },
      );
      mkdirSync("assets", { recursive: true });
      await page.screenshot({
        path: "assets/" + width + ".png",
        fullPage: true,
      });
    }
    await page.keyboard.press("Tab");
    assert(await page.evaluate(() => document.activeElement !== document.body));
    await page.click("#hold");
    const before = await page.innerText("#reading");
    await page.waitForTimeout(320);
    assert.equal(await page.innerText("#reading"), before);
    const save = page.waitForEvent("download");
    await page.click("#save");
    const download = await save;
    assert.match(download.suggestedFilename(), /simulation/);
    await page.click("#hold");
    await page.click("#current");
    assert.equal(await page.innerText("#unit"), "A");
    await page.click("#resistance");
    assert.equal(await page.innerText("#unit"), "Ω");
    await page.click("summary");
    await audit();
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await page.close();
  }
  const mock = await browser.newPage();
  await mock.addInitScript(() => {
    let controller;
    const port = {
      open: async () => {},
      close: async () => {},
      readable: new ReadableStream({
        start(c) {
          controller = c;
        },
      }),
    };
    Object.defineProperty(navigator, "serial", {
      value: { requestPort: async () => port },
    });
    window.sendFrame = (s) => controller.enqueue(new TextEncoder().encode(s));
  });
  await mock.goto(url);
  await mock.click("#connect");
  await mock.evaluate(() => {
    window.sendFrame("bad\nVQ1,51");
    window.sendFrame("15,4500,5115,0\r\n");
  });
  await mock.getByText("12.50", { exact: true }).waitFor();
  assert.match(await mock.innerText("#source"), /Serial/);
  await mock.click("#connect");
  await mock.getByText("Simulation", { exact: true }).first().waitFor();
} finally {
  await browser.close();
  server.close();
}
