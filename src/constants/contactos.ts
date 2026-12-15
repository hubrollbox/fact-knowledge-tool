export const CONTACTO_OFICIAL_EMAIL = 'brandadministration@gmail.com';

export function getContactoMailto(subject?: string): string {
  if (!subject) return `mailto:${CONTACTO_OFICIAL_EMAIL}`;
  return `mailto:${CONTACTO_OFICIAL_EMAIL}?subject=${encodeURIComponent(subject)}`;
}
