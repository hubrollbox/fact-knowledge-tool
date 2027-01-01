export function normalizarIdentidade(value: string): string {
  return value.normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('pt-PT')
    .replace(/[^a-z0-9]/g, '');
}

function similarity(left: string, right: string): number {
  if (!left || !right) return 0;
  if (left === right) return 1;
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  let current: number[] = [];
  for (let i = 1; i <= left.length; i += 1) {
    current = [i];
    for (let j = 1; j <= right.length; j += 1) {
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1),
      );
    }
    for (let j = 0; j <= right.length; j += 1) previous[j] = current[j];
  }
  return 1 - current[right.length] / Math.max(left.length, right.length);
}

function tokenSimilarity(left: string, right: string): number {
  const a = new Set(left.split(/\s+/).filter(Boolean));
  const b = new Set(right.split(/\s+/).filter(Boolean));
  if (!a.size || !b.size) return 0;
  const intersection = [...a].filter(token => b.has(token)).length;
  return (2 * intersection) / (a.size + b.size);
}

/**
 * Conservative fuzzy matching for review warnings only.
 * It never merges records or blocks creation: a human must inspect each match.
 */
export function nomesPotencialmenteSemelhantes(left: string, right: string): boolean {
  const a = normalizarIdentidade(left);
  const b = normalizarIdentidade(right);
  if (a.length < 6 || b.length < 6) return false;
  const compactSimilarity = similarity(a, b);
  const tokenScore = tokenSimilarity(
    left.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-PT').replace(/[^a-z0-9]+/g, ' ').trim(),
    right.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-PT').replace(/[^a-z0-9]+/g, ' ').trim(),
  );
  return compactSimilarity >= 0.82 || tokenScore >= 0.8;
}
