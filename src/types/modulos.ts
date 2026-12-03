export type ModuloSlug = 'juridico' | 'canil' | 'dev' | 'perito' | 'obras' | 'inspect' | 'compliance';

export interface ModuloFeature {
  icone: string;
  titulo: string;
  descricao: string;
}

export interface ModuloFluxoPasso {
  titulo: string;
  descricao: string;
}

export interface ModuloFAQ {
  q: string;
  a: string;
}

export interface Modulo {
  slug: ModuloSlug;
  nome: string;
  descricao: string;
  icone: string;
  tagline?: string;
  descricaoLonga?: string[];
  /** Situações concretas que o módulo procura resolver; não são alegações de resultados garantidos. */
  problemas?: string[];
  funcionalidades?: ModuloFeature[];
  fluxo?: ModuloFluxoPasso[];
  faq?: ModuloFAQ[];
  rotaPrincipal?: string;
  /** Destaque comercial ou estado público (ex.: 'Piloto fechado', 'Planeado'). */
  destaque?: string;
  /** Ainda não pode ser activado num workspace. */
  emPreparacao?: boolean;
}
