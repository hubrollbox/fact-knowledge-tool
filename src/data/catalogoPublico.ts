import { modulos } from '@/data/modulos';
import { Modulo, ModuloSlug } from '@/types/modulos';

/**
 * Catálogo comercial público.
 * A ordem e a composição são independentes da lista interna usada
 * pelos fluxos de selecção e activação de módulos.
 */
const ordemCatalogoPublico: ModuloSlug[] = [
  'obras',
  'inspect',
  'perito',
  'juridico',
  'canil',
  'compliance',
];

const modulosPorSlug = new Map(modulos.map((modulo) => [modulo.slug, modulo]));

export const modulosPublicos: Modulo[] = ordemCatalogoPublico
  .map((slug) => modulosPorSlug.get(slug))
  .filter((modulo): modulo is Modulo => Boolean(modulo));
