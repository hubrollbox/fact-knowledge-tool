import assert from "node:assert/strict";
import { preview } from "vite";

const server = await preview({
  preview: { host: "127.0.0.1", port: 4179, strictPort: true },
});

try {
  const homeResponse = await fetch("http://127.0.0.1:4179/");
  assert.equal(homeResponse.status, 200, "Home route must return HTTP 200.");
  const home = await homeResponse.text();
  assert.match(home, /<title>FKT — Gestão técnica com evidência<\/title>/);
  assert.match(home, /<h1[^>]*>[\s\S]*?Gestão com prova\./);
  assert.match(home, /id="root">[\s\S]*?<main/);

  const worksResponse = await fetch("http://127.0.0.1:4179/modulos/obras");
  assert.equal(worksResponse.status, 200, "Works route must return HTTP 200.");
  const works = await worksResponse.text();
  assert.match(works, /<title>[^<]*Works[^<]*<\/title>/);
  assert.match(works, /<h1[^>]*>[\s\S]*?Works/);
  assert.match(works, /id="root">[\s\S]*?<main/);

  const privateResponse = await fetch("http://127.0.0.1:4179/login");
  assert.equal(privateResponse.status, 200, "Private SPA routes must retain the fallback.");
  const privatePage = await privateResponse.text();
  assert.match(privatePage, /<div id="root"><\/div>/, "Private routes must not receive public prerender markup.");

  process.stdout.write("Public prerender HTTP checks passed; private SPA fallback remains empty and available.\n");
} finally {
  await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
}
