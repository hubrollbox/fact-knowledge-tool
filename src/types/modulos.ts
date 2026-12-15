export type ModuloSlug = 'core' | 'juridico' | 'canil' | 'dev' | 'perito' | 'obras' | 'inspect' | 'compliance';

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

export type ModuloAvailability = 'open' | 'request' | 'invite' | 'waitlist' | 'info';
export type ModuloActivationStatus = 'enabled' | 'disabled';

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
  /** Estado de acesso apresentado ao público; não concede permissões técnicas. */
  availability: ModuloAvailability;
  /** Indica que o acesso exige convite e avaliação controlada, sem disponibilidade geral. */
  pilotControlled?: boolean;
  /** Estado técnico que determina se o módulo pode ser activado num workspace. */
  activationStatus: ModuloActivationStatus;
}
