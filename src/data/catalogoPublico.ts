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
  'fleet',
];

const modulosPorSlug = new Map<ModuloSlug, Modulo>(modulos.map((modulo): [ModuloSlug, Modulo] => [modulo.slug, modulo]));

export const modulosPublicos: Modulo[] = ordemCatalogoPublico
  .map((slug) => modulosPorSlug.get(slug))
  .filter((modulo): modulo is Modulo => Boolean(modulo));

/** Slug usado exclusivamente nas URLs públicas do catálogo. */
export function getModuloPublicoSlug(slug: ModuloSlug): string {
  return slug === 'canil' ? 'vet' : slug;
}

/** Caminho canónico de uma página pública de módulo. */
export function getModuloPublicoPath(slug: ModuloSlug): string {
  return `/modulos/${getModuloPublicoSlug(slug)}`;
}

/** Resolve módulos do catálogo público, aceitando o slug antigo apenas por compatibilidade. */
export function getModuloPublico(slug: string): Modulo | undefined {
  const internalSlug = slug === 'vet' || slug === 'canil' ? 'canil' : slug;
  return modulosPublicos.find((modulo) => modulo.slug === internalSlug);
}
