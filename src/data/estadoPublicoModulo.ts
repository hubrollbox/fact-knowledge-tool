import type { Modulo } from '@/types/modulos';

export type EstadoPublicoModulo = {
  etiqueta: 'PILOTO CONTROLADO' | 'DISPONÍVEL' | 'EM PREPARAÇÃO' | 'INFORMAÇÃO';
  descricao: string;
  tom: 'disponivel' | 'piloto' | 'preparacao' | 'informativo';
};

/**
 * O estado público descreve a maturidade do produto.
 * availability e activationStatus continuam a controlar separadamente o acesso
 * e a possibilidade técnica de activação num workspace.
 */
export function getEstadoPublicoModulo(modulo: Pick<Modulo, 'publicStatus'>): EstadoPublicoModulo {
  switch (modulo.publicStatus) {
    case 'controlled-pilot':
      return {
        etiqueta: 'PILOTO CONTROLADO',
        descricao: 'O módulo está em piloto acompanhado. O acesso depende de candidatura ou pedido por workspace e de aprovação; a activação não significa que todos os percursos estejam validados.',
        tom: 'piloto',
      };
    case 'available':
      return {
        etiqueta: 'DISPONÍVEL',
        descricao: 'O módulo está disponível para utilização regular, sujeito às condições e permissões da plataforma.',
        tom: 'disponivel',
      };
    case 'preparing':
      return {
        etiqueta: 'EM PREPARAÇÃO',
        descricao: 'O módulo está em desenvolvimento ou validação. Ainda não está aberto para utilização nem para candidatura a piloto.',
        tom: 'preparacao',
      };
    case 'information':
    default:
      return {
        etiqueta: 'INFORMAÇÃO',
        descricao: 'Esta página apresenta o âmbito e a finalidade do módulo. Não está anunciado acesso operacional nem candidatura a piloto.',
        tom: 'informativo',
      };
  }
}
