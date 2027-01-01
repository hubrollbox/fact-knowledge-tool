import type { Modulo } from '@/types/modulos';

export type EstadoPublicoModulo = {
  etiqueta: 'PILOTO CONTROLADO' | 'DISPONÍVEL' | 'ACESSO CONDICIONADO' | 'EM PREPARAÇÃO' | 'SEM ACESSO PÚBLICO';
  descricao: string;
  tom: 'disponivel' | 'piloto' | 'condicionado' | 'preparacao' | 'informativo';
};

/**
 * O estado público descreve a maturidade do produto.
 * availability e activationStatus continuam a controlar separadamente o acesso
 * e a possibilidade técnica de activação num workspace.
 */
export function getEstadoPublicoModulo(modulo: Pick<Modulo, 'publicStatus'> & Partial<Pick<Modulo, 'availability'>>): EstadoPublicoModulo {
  switch (modulo.publicStatus) {
    case 'controlled-pilot':
      return {
        etiqueta: 'PILOTO CONTROLADO',
        descricao: 'O módulo está sujeito a acesso controlado por espaço de trabalho. Uma candidatura ou aprovação não concede, por si só, acesso operacional; a activação e a utilização dependem das autorizações e validações aplicáveis ao módulo.',
        tom: 'piloto',
      };
    case 'available':
      if (modulo.availability === 'admin') {
        return {
          etiqueta: 'ACESSO CONDICIONADO',
          descricao: 'A base operacional está implementada, mas a activação é feita exclusivamente pelo Administrador Global — responsável pela administração central da plataforma FKT — num espaço de trabalho seleccionado. Criar uma conta FKT não activa este módulo.',
          tom: 'condicionado',
        };
      }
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
        etiqueta: 'SEM ACESSO PÚBLICO',
        descricao: 'Esta página apresenta o âmbito e a finalidade do módulo. O acesso não está aberto ao público e não existe candidatura a piloto.',
        tom: 'informativo',
      };
  }
}
