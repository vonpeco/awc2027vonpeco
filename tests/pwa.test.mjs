import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("PWA manifest points to the GitHub Pages app scope and icon",async()=>{
  const manifest=JSON.parse(await readFile(new URL("../public/manifest.webmanifest",import.meta.url),"utf8"));
  assert.equal(manifest.start_url,"/awc2027vonpeco/");
  assert.equal(manifest.scope,"/awc2027vonpeco/");
  assert.equal(manifest.display,"standalone");
  assert.ok(manifest.icons.some(icon=>icon.src==="/awc2027vonpeco/icon.svg"));
  await readFile(new URL("../public/icon.svg",import.meta.url),"utf8");
});

test("offline service worker caches the application shell",async()=>{
  const worker=await readFile(new URL("../public/sw.js",import.meta.url),"utf8");
  assert.match(worker,/awc2027-shell-v1/);
  assert.match(worker,/caches\.open\(CACHE_NAME\)/);
  assert.match(worker,/request\.mode === "navigate"/);
  assert.match(worker,/request\.pathname\.includes\("\/api\/"\)/);
});
