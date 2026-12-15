import { modulos } from '@/data/modulos';
import type { Modulo, ModuloSlug } from '@/types/modulos';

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

const modulosPorSlug = new Map<ModuloSlug, Modulo>(modulos.map((modulo): [ModuloSlug, Modulo] => [modulo.slug, modulo]));

export const modulosPublicos: Modulo[] = ordemCatalogoPublico
  .map((slug) => modulosPorSlug.get(slug))
  .filter((modulo): modulo is Modulo => Boolean(modulo));

/** Resolve apenas módulos que pertencem ao catálogo público. */
export function getModuloPublico(slug: string): Modulo | undefined {
  const canonicalSlug = slug === 'vet' ? 'canil' : slug;
  return modulosPublicos.find((modulo) => modulo.slug === canonicalSlug);
}
