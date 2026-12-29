export type TipoEventoCronologia = 'identificacao' | 'ninhada' | 'estadia' | 'sanitario' | 'reproducao' | 'alteracao';

export interface EventoCronologia {
  id: string;
  tipo: TipoEventoCronologia;
  titulo: string;
  dataAcontecimento: string | null;
  dataRegisto: string | null;
  dataIndicada: string | null;
  detalhe: string;
  origem: string;
  destino: 'ficha' | 'clinico' | 'ninhadas' | 'agenda' | 'reproducao' | 'sem-registo';
  referenciaId?: string;
  estado?: string | null;
}

/** Remove repetições da mesma referência e ordena pela data do acontecimento. */
export function ordenarEventosCronologia(eventos: EventoCronologia[]): EventoCronologia[] {
  const unicos = new Map<string, EventoCronologia>();
  for (const evento of eventos) {
    if (!unicos.has(evento.id)) unicos.set(evento.id, evento);
  }
  return [...unicos.values()].sort((a, b) => {
    const dataA = a.dataAcontecimento ?? a.dataIndicada;
    const dataB = b.dataAcontecimento ?? b.dataIndicada;
    if (dataA && dataB) {
      return dataB.localeCompare(dataA) || (b.dataRegisto ?? '').localeCompare(a.dataRegisto ?? '') || a.id.localeCompare(b.id);
    }
    if (dataA) return -1;
    if (dataB) return 1;
    return (b.dataRegisto ?? '').localeCompare(a.dataRegisto ?? '') || a.id.localeCompare(b.id);
  });
}

export function filtrarEventosCronologia(
  eventos: EventoCronologia[],
  tipo: TipoEventoCronologia | 'todos',
  desde: string,
  ate: string,
): EventoCronologia[] {
  return eventos.filter((evento) => {
    if (tipo !== 'todos' && evento.tipo !== tipo) return false;
    const dataParaFiltro = evento.dataAcontecimento ?? evento.dataIndicada;
    if (desde && (!dataParaFiltro || dataParaFiltro < desde)) return false;
    if (ate && (!dataParaFiltro || dataParaFiltro > ate)) return false;
    return true;
  });
}
