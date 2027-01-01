const MAX_LEX_DOCUMENT_SIZE = 20 * 1024 * 1024;
const ALLOWED_LEX_DOCUMENT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

export function validateLexDocumentFile(file: Pick<File, 'size' | 'type'>): string | null {
  if (file.size < 1) return 'O ficheiro está vazio.';
  if (file.size > MAX_LEX_DOCUMENT_SIZE) return 'O ficheiro excede o limite de 20 MiB.';
  if (!ALLOWED_LEX_DOCUMENT_TYPES.has(file.type)) {
    return 'Formato não suportado. Utilize PDF, JPEG ou PNG.';
  }
  return null;
}
