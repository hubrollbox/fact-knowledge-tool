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

  if (!filePath) filePath = path.join(dist, "spa-shell.html");

  try {
    const body = await readFile(filePath);
    const contentType = pathname.endsWith(".txt") ? "text/plain; charset=utf-8" : "text/html; charset=utf-8";
    response.writeHead(200, { "content-type": contentType });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
});

await new Promise((resolve) => server.listen(4180, "127.0.0.1", resolve));

try {
  const publicPages = [
    { path: "/", title: "FKT — Gestão técnica com evidência", expectedTypes: ["Organization", "WebSite", "SoftwareApplication"] },
    { path: "/modulos", title: "Aplicações FKT — Soluções por actividade", expectedTypes: ["Organization", "SoftwareApplication", "BreadcrumbList"] },
    { path: "/modulos/obras", title: "FKT Obras — FKT", expectedTypes: ["Organization", "Product", "BreadcrumbList"] },
    { path: "/modulos/inspect", title: "FKT Inspeção — FKT", expectedTypes: ["Organization", "Product", "BreadcrumbList"] },
    { path: "/modulos/perito", title: "FKT Vistoria — FKT", expectedTypes: ["Organization", "Product", "BreadcrumbList"] },
    { path: "/modulos/juridico", title: "FKT Jurídico — FKT", expectedTypes: ["Organization", "Product", "BreadcrumbList"] },
    { path: "/modulos/vet", title: "FKT Veterinária — FKT", expectedTypes: ["Organization", "Product", "BreadcrumbList"] },
    { path: "/modulos/compliance", title: "FKT Conformidade — FKT", expectedTypes: ["Organization", "Product", "BreadcrumbList"] },
    { path: "/modulos/fleet", title: "FKT Frotas — FKT", expectedTypes: ["Organization", "Product", "BreadcrumbList"] },
    { path: "/precos", title: "Planos e preços FKT — Core gratuito, Solo, Pro e Enterprise", expectedTypes: ["Organization", "BreadcrumbList"] },
    { path: "/precos/programa-fundador", title: "Programa Fundador FKT — Condições para clientes elegíveis", expectedTypes: ["Organization", "BreadcrumbList"] },
    { path: "/como-funciona", title: "Ver como funciona — FKT", expectedTypes: ["Organization", "BreadcrumbList"] },
    { path: "/novidades", title: "Estado dos módulos e novidades — FKT", expectedTypes: ["Organization", "BreadcrumbList"] },
    { path: "/ajuda-suporte", title: "Ajuda e Suporte — FKT", expectedTypes: ["Organization", "BreadcrumbList"] },
    { path: "/seguranca", title: "Segurança no FKT — Princípios e limites", expectedTypes: ["Organization", "BreadcrumbList"] },
    { path: "/termos", title: "Termos e Condições de Utilização — FKT", expectedTypes: ["Organization", "BreadcrumbList"] },
    { path: "/privacidade", title: "Política de Privacidade — FKT", expectedTypes: ["Organization", "BreadcrumbList"] },
    { path: "/licenca", title: "Licença de Utilização — FKT", expectedTypes: ["Organization", "BreadcrumbList"] },
  ];

  for (const page of publicPages) {
    const response = await fetch("http://127.0.0.1:4180" + page.path);
    assert.equal(response.status, 200, page.path + " must return HTTP 200.");
    const html = await response.text();
    assert.ok(html.includes("<title>" + page.title + "</title>"), page.path + " must have its own title.");
    assert.match(html, /<h1\b[^>]*>/, page.path + " must render an H1.");
    assert.match(html, /id="root">[\s\S]*?<main/, page.path + " must include rendered page content.");

    const schemaMatch = html.match(/<script id="fkt-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(schemaMatch, page.path + " must include JSON-LD.");
    const schema = JSON.parse(schemaMatch[1]);
    const types = schema["@graph"].map((item) => item["@type"]);
    for (const expectedType of page.expectedTypes) {
      assert.ok(types.includes(expectedType), page.path + " must include " + expectedType + " JSON-LD.");
    }

    if (page.path.startsWith("/modulos/")) {
      const product = schema["@graph"].find((item) => item["@type"] === "Product");
      assert.ok(!product.offers, page.path + " must not publish module prices.");
    }
  }

  const homeResponse = await fetch("http://127.0.0.1:4180/");
  const homeHtml = await homeResponse.text();
  const homeSchema = JSON.parse(homeHtml.match(/<script id="fkt-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const application = homeSchema["@graph"].find((item) => item["@type"] === "SoftwareApplication");
  assert.equal(application.offers.price, "0", "FKT Core offer must have price 0.");
  assert.equal(application.offers.description, "FKT Core — gratuito", "FKT Core offer must be described as free.");
  assert.doesNotMatch(homeHtml, /12 meses gratuitos|período inicial de 12 meses/i, "Public homepage must not expose the internal Core reactivation cycle.");

  const llmsResponse = await fetch("http://127.0.0.1:4180/llms.txt");
  assert.equal(llmsResponse.status, 200, "/llms.txt must exist.");
  const llms = await llmsResponse.text();
  assert.match(llms, /FKT Core/);
  assert.match(llms, /FKT Cofre/);
  assert.match(llms, /em preparação/i);
  assert.match(llms, /FKT Frotas/);
  assert.match(llms, /activação controlada por workspace pelo Administrador Global/i, "Public llms.txt must describe the current controlled FKT Frotas availability.");
  assert.doesNotMatch(llms, /12 meses gratuitos|período inicial de 12 meses/i, "Public llms.txt must not expose the internal Core reactivation cycle.");
  assert.doesNotMatch(llms, /testes controlados|candidatura pública a piloto/i, "Public llms.txt must not expose internal pilot workflow wording.");

  const privateResponse = await fetch("http://127.0.0.1:4180/login");
  assert.equal(privateResponse.status, 200, "Private SPA routes must retain the fallback.");
  const privatePage = await privateResponse.text();
  assert.match(privatePage, /<div id="root"><\/div>/, "Private routes must receive the empty SPA shell.");

  process.stdout.write("Public prerender checks passed for all allow-listed routes, JSON-LD and llms.txt; private SPA fallback remains empty and available.\n");
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
