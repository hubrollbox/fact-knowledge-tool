export interface WorksCampoAcaoComPrazo {
  prazo: string | null;
}

export interface WorksCampoGrupo<T> {
  key: 'atrasadas' | 'proximas' | 'mais-tarde' | 'sem-prazo';
  titulo: string;
  acoes: T[];
}

function formatarDataLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Groups active Campo assignments without changing the server-authoritative
 * list or its ordering. Dates are compared as local calendar dates (YYYY-MM-DD).
 */
export function agruparAcoesCampo<T extends WorksCampoAcaoComPrazo>(
  acoes: T[],
  hoje: string,
  diasProximos = 3,
): WorksCampoGrupo<T>[] {
  const limite = new Date(`${hoje}T00:00:00`);
  if (!Number.isFinite(limite.getTime())) {
    throw new Error('A data de referência para as acções Campo é inválida.');
  }
  limite.setDate(limite.getDate() + Math.max(0, diasProximos));
  const limiteIso = formatarDataLocal(limite);

  const grupos: WorksCampoGrupo<T>[] = [
    { key: 'atrasadas', titulo: 'Atrasadas', acoes: acoes.filter((acao) => !!acao.prazo && acao.prazo < hoje) },
    { key: 'proximas', titulo: 'Hoje e próximos 3 dias', acoes: acoes.filter((acao) => !!acao.prazo && acao.prazo >= hoje && acao.prazo <= limiteIso) },
    { key: 'mais-tarde', titulo: 'Mais tarde', acoes: acoes.filter((acao) => !!acao.prazo && acao.prazo > limiteIso) },
    { key: 'sem-prazo', titulo: 'Sem prazo', acoes: acoes.filter((acao) => !acao.prazo) },
  ];

  return grupos.filter((grupo) => grupo.acoes.length > 0);
}
