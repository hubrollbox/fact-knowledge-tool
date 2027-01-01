import { normalizarIdentidade, nomesPotencialmenteSemelhantes } from './identityMatching';

export interface IdentityCandidate {
  id: string;
  nome: string;
  nif: string | null;
}

/** Returns possible duplicates for human review; it never blocks or merges identities. */
export function encontrarPossiveisDuplicados(
  nome: string,
  nif: string,
  candidates: IdentityCandidate[],
): IdentityCandidate[] {
  const normalizedNif = normalizarIdentidade(nif);
  return candidates.filter(candidate => {
    const existingNif = normalizarIdentidade(candidate.nif ?? '');
    const sameIdentifier = !!normalizedNif && !!existingNif && normalizedNif === existingNif;
    return sameIdentifier || nomesPotencialmenteSemelhantes(nome, candidate.nome);
  });
}
