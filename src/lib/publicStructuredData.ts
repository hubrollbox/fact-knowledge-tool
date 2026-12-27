import { getModuloPublico } from "@/data/catalogoPublico";

export const PUBLIC_SITE_URL = "https://v0-fact-knowledge-tool.vercel.app";
const ORGANIZATION_ID = `${PUBLIC_SITE_URL}/#organization`;

const organization = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: "FKT",
  legalName: "Obtainssuccess, Lda.",
  url: PUBLIC_SITE_URL,
  description: "Plataforma modular de gestão técnica com evidência, para PMEs técnicas, escritórios técnicos e profissionais independentes.",
  email: "brandadministration@gmail.com",
};

const coreApplication = {
  "@type": "SoftwareApplication",
  name: "FKT",
  url: PUBLIC_SITE_URL,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description: "FKT — Gestão técnica com evidência. Plataforma modular para organizar trabalho, gerir operações e preservar evidências, desde o terreno até à decisão.",
  provider: { "@id": ORGANIZATION_ID },
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "EUR",
    description: "FKT Core — gratuito",
  },
};

const breadcrumbLabels: Record<string, string> = {
  modulos: "Módulos",
  precos: "Preços",
  "programa-fundador": "Programa Fundador",
  "como-funciona": "Ver como funciona",
  downloads: "Downloads",
  novidades: "Novidades",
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
    const moduleSchemaDetails: Record<string, { description: string; category: string }> = {
      obras: {
        description: "Fiscalização e gestão de obras com recolha de evidência em campo e validação no escritório.",
        category: "Construction Management Software",
      },
      inspect: {
        description: "Inspeções, HACCP e segurança alimentar com checklists configuráveis e recolha de evidência.",
        category: "Inspection Management Software",
      },
      compliance: {
        description: "Conformidade e gestão de obrigações com rastreabilidade de decisões e operações.",
        category: "Compliance Management Software",
      },
      perito: {
        description: "Vistorias técnicas imobiliárias com registo de evidências e rastreabilidade de decisões.",
        category: "Property Inspection Software",
      },
      juridico: {
        description: "Processos jurídicos com organização de trabalho e rastreabilidade de decisões.",
        category: "Legal Case Management Software",
      },
      canil: {
        description: "Gestão de animais, ninhadas e alojamento com registo de evidências e rastreabilidade.",
        category: "Veterinary Management Software",
      },
    };
    const details = moduleSchemaDetails[modulo.slug];
    graph.push({
      "@type": "Product",
      name: modulo.nome,
      description: details?.description ?? modulo.tagline ?? modulo.descricao,
      brand: { "@type": "Brand", name: "FKT" },
      category: details?.category ?? "Software de gestão técnica",
      url: `${PUBLIC_SITE_URL}${path}`,
    });
  }

  if (path !== "/") graph.push(getBreadcrumbList(path));

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}
