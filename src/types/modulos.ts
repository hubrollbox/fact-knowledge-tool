export type ModuloSlug = 'core' | 'juridico' | 'canil' | 'dev' | 'perito' | 'obras' | 'inspect' | 'compliance' | 'fleet';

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

export type ModuloAvailability = 'open' | 'request' | 'invite' | 'waitlist' | 'info' | 'admin';
export type ModuloActivationStatus = 'enabled' | 'disabled';
export type ModuloPublicStatus = 'controlled-pilot' | 'available' | 'preparing' | 'information';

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
  /** Maturidade comunicada publicamente; independente da activação técnica e das permissões. */
  publicStatus: ModuloPublicStatus;
  /** Estado de acesso apresentado ao público; não concede permissões técnicas. */
  availability: ModuloAvailability;
  /** Estado técnico que determina se o módulo pode ser activado num workspace. */
  activationStatus: ModuloActivationStatus;
}
