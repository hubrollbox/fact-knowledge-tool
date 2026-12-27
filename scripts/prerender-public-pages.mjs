import { createServer } from "vite";
import { renderToPipeableStream } from "react-dom/server";
import { Writable } from "node:stream";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

function renderToHtml(element) {
  return new Promise((resolve, reject) => {
    let html = "";
    const errors = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        html += chunk.toString();
        callback();
      },
    });

    destination.on("finish", () => {
      if (errors.length) reject(new AggregateError(errors, "Public page SSR failed."));
      else resolve(html);
    });

    let stream;
    stream = renderToPipeableStream(element, {
      onAllReady() {
        stream.pipe(destination);
      },
      onShellError(error) {
        reject(error);
      },
      onError(error) {
        errors.push(error);
      },
    });
  });
}

function escapeAttribute(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function applyMetadata(html, route, metadata, structuredData) {
  const title = escapeAttribute(metadata.title);
  const description = escapeAttribute(metadata.description);
  const canonicalUrl = escapeAttribute("https://v0-fact-knowledge-tool.vercel.app" + (route === "/" ? "/" : route));
  const jsonLd = JSON.stringify(structuredData).replaceAll("<", "\\u003c");
  const withMetadata = html
    .replace(/<title>[^<]*<\/title>/, "<title>" + title + "</title>")
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, '<meta name="description" content="' + description + '" />')
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, '<meta property="og:title" content="' + title + '" />')
    .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, '<meta property="og:description" content="' + description + '" />')
    .replace(/<meta name="twitter:title" content="[^"]*"\s*\/>/, '<meta name="twitter:title" content="' + title + '" />')
    .replace(/<meta name="twitter:description" content="[^"]*"\s*\/>/, '<meta name="twitter:description" content="' + description + '" />');

  return withMetadata.replace("</head>", '<link rel="canonical" href="' + canonicalUrl + '" /><meta property="og:url" content="' + canonicalUrl + '" /><script id="fkt-jsonld" type="application/ld+json">' + jsonLd + "</script></head>");
}

const vite = await createServer({
  configFile: path.resolve("vite.config.ts"),
  mode: "production",
  appType: "custom",
  ssr: { resolve: { externalConditions: ["node", "module-sync"] } },
  server: { middlewareMode: true },
});

try {
  const {
    createPublicPageElement,
    getPublicPageMetadata,
    getPublicPageStructuredDataForRoute,
    publicPrerenderRoutes,
  } = await vite.ssrLoadModule("/src/entry-server.tsx");
  const template = await readFile(path.resolve("dist/index.html"), "utf8");
  await writeFile(path.resolve("dist/spa-shell.html"), template, "utf8");

  for (const route of publicPrerenderRoutes) {
    const markup = await renderToHtml(createPublicPageElement(route));
    if (!markup.includes("<h1")) throw new Error("No H1 rendered for " + route);

    const root = '<div id="root"></div>';
    if (!template.includes(root)) throw new Error("Vite index template does not contain the expected root element.");

    const html = applyMetadata(
      template.replace(root, '<div id="root">' + markup + '</div>'),
      route,
      getPublicPageMetadata(route),
      getPublicPageStructuredDataForRoute(route),
    );
    const output = route === "/" ? path.resolve("dist/index.html") : path.resolve("dist", route.slice(1), "index.html");
    await mkdir(path.dirname(output), { recursive: true });
    await writeFile(output, html, "utf8");
    process.stdout.write("Prerendered " + route + " -> " + path.relative(process.cwd(), output) + "\n");
  }
} finally {
  await vite.close();
}
