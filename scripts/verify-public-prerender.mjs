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
  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\\/+/, "");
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
  const publicPages = [
    { path: "/", title: "FKT — Gestão técnica com evidência" },
    { path: "/modulos", title: "Módulos FKT — Especialização por actividade" },
    { path: "/modulos/obras", title: "FKT Works — FKT" },
    { path: "/precos", title: "Planos e utilização FKT — Core gratuito e módulos" },
    { path: "/seguranca", title: "Segurança no FKT — Controlos e transparência" },
    { path: "/termos", title: "Termos e Condições de Utilização — FKT" },
    { path: "/privacidade", title: "Política de Privacidade — FKT" },
    { path: "/licenca", title: "Licença de Utilização — FKT" },
  ];

  for (const page of publicPages) {
    const response = await fetch(`http://127.0.0.1:4180${page.path}`);
    assert.equal(response.status, 200, `${page.path} must return HTTP 200.`);
    const html = await response.text();
    assert.ok(html.includes(`<title>${page.title}</title>`), `${page.path} must have its own title.`);
    assert.match(html, /<h1\\b[^>]*>/, `${page.path} must render an H1.`);
    assert.match(html, /id="root">[\\s\\S]*?<main/, `${page.path} must include rendered page content.`);
  }

  const privateResponse = await fetch("http://127.0.0.1:4180/login");
  assert.equal(privateResponse.status, 200, "Private SPA routes must retain the fallback.");
  const privatePage = await privateResponse.text();
  assert.match(privatePage, /<div id="root"><\\/div>/, "Private routes must receive the empty SPA shell.");

  process.stdout.write("Public prerender checks passed for all allow-listed routes; private SPA fallback remains empty and available.\\n");
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
