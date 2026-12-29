import assert from "node:assert/strict";
import test from "node:test";

const base = "http://127.0.0.1:3002";

async function get(pathname) {
  const response = await fetch(`${base}${pathname}`, { cache: "no-store" });
  const body = Buffer.from(await response.arrayBuffer());
  return { status: response.status, type: response.headers.get("content-type") || "", body, text: body.toString("utf8") };
}

test("the live download site home page opens", async () => {
  const page = await get("/");
  assert.equal(page.status, 200);
  assert.match(page.text, /Download Porthold for desktop/);
  assert.match(page.text, /assets\/logo\.png/);
});

test("the live home page has no GitHub link", async () => {
  const page = await get("/index.html");
  assert.equal(page.status, 200);
  assert.equal(page.text.includes("github.com"), false);
  assert.equal(page.text.includes("GitHub"), false);
  assert.equal(page.text.includes("Porthold-Website"), false);
});

test("the live download page has no GitHub link", async () => {
  const page = await get("/download.html");
  assert.equal(page.status, 200);
  assert.match(page.text, /Download for Mac/);
  assert.match(page.text, /Download for Windows/);
  assert.equal(page.text.includes("github.com"), false);
  assert.equal(page.text.includes("GitHub"), false);
});

test("the live site still serves the logo, screenshots, and stylesheet", async () => {
  const logo = await get("/assets/logo.png");
  const ico = await get("/favicon.ico");
  const sheet = await get("/assets/sheet.png");
  const held = await get("/assets/held.png");
  const log = await get("/assets/log.png");
  const css = await get("/styles.css");
  assert.equal(logo.status, 200);
  assert.equal(logo.type, "image/png");
  assert.equal(logo.body.length > 1000, true);
  assert.equal(ico.status, 200);
  assert.equal(ico.body.length > 100, true);
  assert.equal(sheet.status, 200);
  assert.equal(held.status, 200);
  assert.equal(log.status, 200);
  assert.equal(css.status, 200);
  assert.match(css.text, /#d7ebcf/);
});

test("the live Windows download is a zip", async () => {
  const file = await get("/downloads/Porthold-Windows.zip");
  assert.equal(file.status, 200);
  assert.equal(file.body.length > 1000, true);
  assert.equal(file.body[0], 0x50);
  assert.equal(file.body[1], 0x4b);
});

test("the live Mac download is a disk image", async () => {
  const file = await get("/downloads/Porthold.dmg");
  assert.equal(file.status, 200);
  assert.equal(file.type, "application/x-apple-diskimage");
  assert.equal(file.body.subarray(-512, -508).toString(), "koly");
});

test("the live version feed stays on the website", async () => {
  const feed = await get("/version.json");
  assert.equal(feed.status, 200);
  const data = JSON.parse(feed.text);
  assert.equal(data.version, "1.0.0");
  assert.equal(data.windows, "downloads/Porthold-Windows.zip");
  assert.equal(data.mac, "downloads/Porthold.dmg");
});

test("a missing live page returns not found", async () => {
  const missing = await get("/no-such-page");
  assert.equal(missing.status, 404);
});

test("the live how-to and update copy are on the home page", async () => {
  const page = await get("/");
  assert.match(page.text, /How to use Porthold on this computer/);
  assert.match(page.text, /How to update/);
  assert.equal(/password/i.test(page.text), false);
  assert.match(page.text, /Porthold™ 2027/);
  assert.match(page.text, /Done by RAM/);
});

test("the live site scripts still choose the download for each computer", async () => {
  const app = await get("/app.js");
  const boot = await get("/boot.js");
  const os = await get("/os.js");
  assert.equal(app.status, 200);
  assert.equal(boot.status, 200);
  assert.equal(os.status, 200);
  assert.match(boot.text, /Download for Windows/);
  assert.match(os.text, /Download for Mac/);
});
