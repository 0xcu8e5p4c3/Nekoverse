const assert = require("node:assert/strict");
const { test } = require("node:test");
const { extractPageMedia, isPublicAddress, resolveSourcePage, safeHttpsUrl } = require("../dist/media/source-page.js");

test("extracts ordered chapter images from an explicitly approved selector", () => {
  const page = new URL("https://reader.example/chapter/1");
  const html = `<img src="/advert.jpg"><div id="chapter">
    <img data-src="/pages/1.webp" src="/placeholder.png">
    <img data-lazy-src="//cdn.example/2.webp">
    <img src="https://other.example/invalid.webp">
    <img src="https://cdn.example/3.webp">
    <img src="https://cdn.example/3.webp">
  </div>`;
  assert.deepEqual(extractPageMedia(html, page, "#chapter img", ["cdn.example"], "comic"), [
    "https://reader.example/pages/1.webp", "https://cdn.example/2.webp", "https://cdn.example/3.webp"
  ]);
});

test("extracts direct video URLs and ignores scripts and iframes", () => {
  const page = new URL("https://watch.example/watch/1");
  const html = `<video><source src="/1.m3u8?quality=hd"></video>
    <iframe src="https://cdn.example/player"></iframe>
    <video src="https://cdn.example/2.mp4"></video>`;
  assert.deepEqual(extractPageMedia(html, page, "video, source, iframe", ["cdn.example"], "video"), [
    "https://watch.example/1.m3u8?quality=hd", "https://cdn.example/2.mp4"
  ]);
});

test("rejects userinfo, literal IPs, private addresses and hosts without a rule", async () => {
  assert.equal(safeHttpsUrl("https://user@watch.example/a"), undefined);
  assert.equal(safeHttpsUrl("https://127.1/a"), undefined);
  assert.equal(safeHttpsUrl("https://[::1]/a"), undefined);
  for (const address of ["127.0.0.1", "169.254.169.254", "10.0.0.1", "::ffff:192.168.0.1", "100.64.0.1"]) {
    assert.equal(isPublicAddress(address), false);
  }
  assert.equal(isPublicAddress("8.8.8.8"), true);
  assert.deepEqual(await resolveSourcePage("https://unconfigured.example/chapter", "comic"), []);
});
