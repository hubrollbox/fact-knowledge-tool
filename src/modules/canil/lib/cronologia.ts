export type TipoEventoCronologia = 'identificacao' | 'ninhada' | 'estadia' | 'sanitario';

export interface EventoCronologia {
  id: string;
  tipo: TipoEventoCronologia;
  titulo: string;
  dataAcontecimento: string | null;
  dataRegisto: string | null;
  dataIndicada: string | null;
  detalhe: string;
  origem: string;
  destino: 'ficha' | 'clinico' | 'ninhadas' | 'agenda';
  estado?: string | null;
}

/** Ordena por data do acontecimento; os eventos sem essa data ficam no fim. */
export function ordenarEventosCronologia(eventos: EventoCronologia[]): EventoCronologia[] {
  return [...eventos].sort((a, b) => {
    if (a.dataAcontecimento && b.dataAcontecimento) {
      return b.dataAcontecimento.localeCompare(a.dataAcontecimento) || a.id.localeCompare(b.id);
    }
    if (a.dataAcontecimento) return -1;
    if (b.dataAcontecimento) return 1;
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
    if (desde && (!evento.dataAcontecimento || evento.dataAcontecimento < desde)) return false;
    if (ate && (!evento.dataAcontecimento || evento.dataAcontecimento > ate)) return false;
    return true;
  });
}
