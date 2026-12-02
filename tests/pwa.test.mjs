import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("PWA manifest uses relative paths on GitHub Pages and root-hosted previews",async()=>{
  const manifest=JSON.parse(await readFile(new URL("../public/manifest.webmanifest",import.meta.url),"utf8"));
  assert.equal(manifest.start_url,"./");
  assert.equal(manifest.scope,"./");
  assert.equal(manifest.display,"standalone");
  assert.ok(manifest.icons.some(icon=>icon.src==="icon.svg"));
  await readFile(new URL("../public/icon.svg",import.meta.url),"utf8");
});

test("offline service worker caches the application shell",async()=>{
  const worker=await readFile(new URL("../public/sw.js",import.meta.url),"utf8");
  assert.match(worker,/awc2027-shell-v1/);\n  assert.match(worker,/self\.registration\.scope/);
  assert.match(worker,/caches\.open\(CACHE_NAME\)/);
  assert.match(worker,/request\.mode === "navigate"/);
  assert.match(worker,/url\.pathname\.includes\("\/api\/"\)/);
});
