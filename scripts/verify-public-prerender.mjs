import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const dist = path.resolve("dist");
const vercelConfig = JSON.parse(await readFile(path.resolve("vercel.json"), "utf8"));
assert.ok(
  vercelConfig.rewrites?.some((rule) => rule.source === "/(.*)" && rule.destination === "/spa-shell.html"),
  "Vercel SPA fallback must target the preserved empty shell.",
);

async function existingFile(filePath) {
  try {
    const info = await stat(filePath);
    return info.isFile() ? filePath : null;
  } catch {
    return null;
  }
}

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const candidates = [
    path.resolve(dist, relativePath),
    path.resolve(dist, relativePath, "index.html"),
  ];
  let filePath = null;

  for (const candidate of candidates) {
    if (!candidate.startsWith(dist + path.sep) && candidate !== path.join(dist, "index.html")) continue;
    filePath = await existingFile(candidate);
    if (filePath) break;
  }

  // Vercel serves existing static files before applying the catch-all rewrite.
  if (!filePath) filePath = path.join(dist, "spa-shell.html");

  try {
    const body = await readFile(filePath);
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
});

await new Promise((resolve) => server.listen(4180, "127.0.0.1", resolve));

try {
  const homeResponse = await fetch("http://127.0.0.1:4180/");
  assert.equal(homeResponse.status, 200, "Home route must return HTTP 200.");
  const home = await homeResponse.text();
  assert.match(home, /<title>FKT — Gestão técnica com evidência<\/title>/);
  assert.match(home, /<h1[^>]*>[\s\S]*?Gestão com prova\./);
  assert.match(home, /id="root">[\s\S]*?<main/);

  const worksResponse = await fetch("http://127.0.0.1:4180/modulos/obras");
  assert.equal(worksResponse.status, 200, "Works route must return HTTP 200.");
  const works = await worksResponse.text();
  assert.match(works, /<title>[^<]*Works[^<]*<\/title>/);
  assert.match(works, /<h1[^>]*>[\s\S]*?Works/);
  assert.match(works, /id="root">[\s\S]*?<main/);

  const privateResponse = await fetch("http://127.0.0.1:4180/login");
  assert.equal(privateResponse.status, 200, "Private SPA routes must retain the fallback.");
  const privatePage = await privateResponse.text();
  assert.match(privatePage, /<div id="root"><\/div>/, "Private routes must receive the empty SPA shell.");

  process.stdout.write("Public prerender HTTP checks passed; private SPA fallback remains empty and available.\n");
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
