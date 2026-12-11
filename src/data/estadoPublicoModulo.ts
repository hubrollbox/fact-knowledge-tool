import type { Modulo } from '@/types/modulos';

export type EstadoPublicoModulo = {
  etiqueta: string;
  descricao: string;
  tom: 'piloto' | 'preparacao' | 'disponivel' | 'informativo';
};

/**
 * Deriva o estado comunicado ao público dos dois campos canónicos do módulo.
 * activationStatus controla a disponibilidade técnica; availability controla
 * a forma de acesso. Não manter uma terceira cópia deste estado nas páginas.
 */
export function getEstadoPublicoModulo(modulo: Pick<Modulo, 'availability' | 'activationStatus'>): EstadoPublicoModulo {
  if (modulo.activationStatus === 'disabled') {
    return {
      etiqueta: 'EM DESENVOLVIMENTO',
      descricao: 'O módulo integra o catálogo FKT, mas ainda não está disponível para utilização. A descrição apresenta o âmbito funcional previsto.'
      tom: 'preparacao',
    };
  }

  switch (modulo.availability) {
    case 'invite':
      return {
        etiqueta: 'PILOTO — ACESSO SUJEITO A CONFIRMAÇÃO',
        descricao: 'O pedido manifesta interesse; não cria uma conta nem garante admissão no piloto.',
        tom: 'piloto',
      };
    case 'open':
      return {
        etiqueta: 'DISPONÍVEL',
        descricao: 'O acesso está aberto, sujeito às condições e permissões da plataforma.',
        tom: 'disponivel',
      };
    case 'signup':
      return {
        etiqueta: 'INSCRIÇÃO ABERTA',
        descricao: 'É possível iniciar o processo de inscrição.',
        tom: 'disponivel',
      };
    case 'waitlist':
      return {
        etiqueta: 'LISTA DE ESPERA',
        descricao: 'É possível manifestar interesse; a entrada depende de disponibilidade.',
        tom: 'informativo',
      };
    case 'info':
    default:
      return {
        etiqueta: 'INFORMAÇÃO',
        descricao: 'Consulte o âmbito previsto. A disponibilidade deve ser confirmada.',
        tom: 'informativo',
      };
  }
}
