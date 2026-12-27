import assert from "node:assert/strict";
import { test } from "node:test";
import { browserDeps, serve, withBrowser, ROOT } from "./lib-browser.mjs";

const deps = await browserDeps();
if (!deps) throw new Error("FOUR CORNERS calculator app requires the locked real Chromium dependencies.");
const { server, port } = await serve(ROOT);
try {
  await withBrowser(deps, async (browser) => {
    await test("generated-core HTML5 app boots, renders, switches calculator models and responds to controls", async () => {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      const errors = [];
      const external = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (url.hostname !== "127.0.0.1") external.push(url.href);
      });
      try {
        await page.setViewport({ width: 1280, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/apps/four-corners-calculator/index.html`, { waitUntil: "networkidle0" });
        await page.waitForFunction(() => document.querySelectorAll("#screens button").length === 6 && document.querySelectorAll("#keypad button").length === 14);
        assert.equal(await page.title(), "FOUR CORNERS Calculator Port");
        assert.equal(await page.$eval("#brand", (node) => node.textContent), "TI-92");
        assert.deepEqual(await page.$eval("#lcd", (canvas) => [canvas.width, canvas.height]), [240, 128]);
        assert.match(await page.$eval("#facts", (table) => table.textContent), /quadripoint|Four Corners|Shiprock/iu);

        const frame = await page.$eval("#lcd", (canvas) => {
          const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
          let dark = 0, paper = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i] < 80) dark++;
            if (data[i] > 120) paper++;
          }
          return { dark, paper };
        });
        assert.ok(frame.dark > 50 && frame.paper > 50, `LCD has rendered foreground/background pixels: ${JSON.stringify(frame)}`);

        await page.click("#devices button:nth-of-type(1)");
        assert.deepEqual(await page.$eval("#lcd", (canvas) => [canvas.width, canvas.height]), [96, 64]);
        await page.click("#devices button:nth-of-type(2)");
        assert.deepEqual(await page.$eval("#lcd", (canvas) => [canvas.width, canvas.height]), [160, 100]);
        await page.click("#screens button:nth-of-type(2)");
        await page.waitForFunction(() => document.querySelector("#hint").textContent.includes("step visible features"));
        await page.click("#screens button:nth-of-type(4)");
        assert.ok(await page.$$eval("#layers button", (buttons) => buttons.length >= 8));
        await page.click("#btnPause");
        assert.equal(await page.$eval("#btnPause", (node) => node.textContent), "Resume");
        await page.click("#btnPause");
        assert.equal(await page.$eval("#btnPause", (node) => node.textContent), "Pause");
        assert.deepEqual(errors, []);
        assert.deepEqual(external, []);
      } finally {
        await context.close();
      }
    });
  });
} finally {
  await new Promise((resolve) => server.close(resolve));
}
