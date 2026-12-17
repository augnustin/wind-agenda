// Opens the built landing page (dist/) in Chrome and fails on broken images, missing local files or JS errors.
// Usage: parcel build … && yarn test:front (CHROME_PATH overrides the browser location)
import express from "express";
import puppeteer from "puppeteer-core";

const failures = [];
const server = express().use(express.static("dist")).listen(process.env.PORT || 3999);
await new Promise((resolve, reject) => server.once("listening", resolve).once("error", reject));
const origin = `http://localhost:${server.address().port}`;

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage();

  // Only test our own files: map tiles and other third parties must not make the check flaky
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const { protocol, origin: target } = new URL(request.url());
    return protocol.startsWith("http") && target !== origin ? request.abort() : request.continue();
  });
  page.on("response", (response) => {
    if (response.status() >= 400) failures.push(`HTTP ${response.status()}: ${response.url()}`);
  });
  page.on("pageerror", (error) => failures.push(`JS error: ${error.message}`));

  await page.goto(origin, { waitUntil: "networkidle0" });
  await page.waitForSelector(".leaflet-marker-icon", { timeout: 10_000 });
  await page.waitForSelector("#faq img", { timeout: 10_000 });
  await page.waitForNetworkIdle();

  const images = await page.$$eval("img:not(.leaflet-tile)", (elements) =>
    elements.map((img) => ({ src: img.getAttribute("src"), loaded: img.complete && img.naturalWidth > 0 }))
  );
  images.filter(({ loaded }) => !loaded).forEach(({ src }) => failures.push(`Broken image: ${src}`));
  console.info(`${images.length} images checked`);
} catch (error) {
  failures.push(error.message);
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.info("Landing page OK");
}
