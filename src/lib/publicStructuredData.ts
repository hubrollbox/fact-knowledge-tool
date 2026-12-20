import { getModuloPublico } from "@/data/catalogoPublico";

export const PUBLIC_SITE_URL = "https://v0-fact-knowledge-tool.vercel.app";
const ORGANIZATION_ID = `${PUBLIC_SITE_URL}/#organization`;

const organization = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: "FKT",
  legalName: "Obtainssuccess, Lda.",
  url: PUBLIC_SITE_URL,
  description: "Uma plataforma modular para organizar trabalho, gerir operações e preservar evidências, desde o terreno até à decisão.",
  email: "brandadministration@gmail.com",
};

const coreApplication = {
  "@type": "SoftwareApplication",
  name: "FKT",
  url: PUBLIC_SITE_URL,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: "Plataforma modular para organizar trabalho, gerir operações e preservar evidências, desde o terreno até à decisão.",
  provider: { "@id": ORGANIZATION_ID },
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "EUR",
    description: "12 meses gratuitos. A continuidade após esse período depende das condições aplicáveis.",
    eligibleDuration: "P12M",
  },
};

const breadcrumbLabels: Record<string, string> = {
  modulos: "Módulos",
  precos: "Preços",
  seguranca: "Segurança",
  termos: "Termos e Condições",
  privacidade: "Política de Privacidade",
  licenca: "Licença de Utilização",
  "ajuda-suporte": "Ajuda e Suporte",
};

function getBreadcrumbList(path: string) {
  const segments = path.split("/").filter(Boolean);
  const items = [{ name: "Início", item: PUBLIC_SITE_URL }];
  let currentPath = "";

  for (const segment of segments) {
    currentPath += `/${segment}`;
    const module = currentPath.startsWith("/modulos/")
      ? getModuloPublico(segment)
      : undefined;
    items.push({
      name: module?.nome ?? breadcrumbLabels[segment] ?? segment,
      item: `${PUBLIC_SITE_URL}${currentPath}`,
    });
  }

  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.item,
    })),
  };
}

/**
 * Structured data is emitted into the prerendered HTML so crawlers receive it
 * without executing the client application. Marketing-owned logo and LinkedIn
 * URLs are intentionally not fabricated; add logo/sameAs when supplied.
 */
export function getPublicPageStructuredData(path: string) {
  const graph: Record<string, unknown>[] = [organization];

  if (path === "/") {
    graph.push(
      {
        "@type": "WebSite",
        name: "FKT",
        url: PUBLIC_SITE_URL,
        publisher: { "@id": ORGANIZATION_ID },
      },
      coreApplication,
    );
  } else if (path === "/modulos") {
    graph.push(coreApplication);
  } else if (path.startsWith("/modulos/")) {
    const slug = path.slice("/modulos/".length);
    const modulo = getModuloPublico(slug);
    if (!modulo) throw new Error("Public module schema is not defined for: " + path);
    graph.push({
      "@type": "Product",
      name: modulo.nome,
      description: modulo.tagline ?? modulo.descricao,
      brand: { "@type": "Brand", name: "FKT" },
      category: "Software de gestão técnica",
      url: `${PUBLIC_SITE_URL}${path}`,
    });
  }

  if (path !== "/") graph.push(getBreadcrumbList(path));

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}
