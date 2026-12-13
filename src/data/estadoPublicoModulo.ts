import type { Modulo } from '@/types/modulos';

export type EstadoPublicoModulo = {
  etiqueta: string;
  descricao: string;
  tom: 'disponivel' | 'informativo';
};

/**
 * Deriva o estado comunicado ao público dos dois campos canónicos do módulo.
 * activationStatus controla a disponibilidade técnica; availability controla
 * a forma de acesso. Não manter uma terceira cópia deste estado nas páginas.
 */
export function getEstadoPublicoModulo(modulo: Pick<Modulo, 'availability' | 'activationStatus'>): EstadoPublicoModulo {
  if (modulo.activationStatus === 'disabled') {
    return {
      etiqueta: 'INFORMAÇÃO DO MÓDULO',
      descricao: 'O módulo integra o catálogo público. Esta página descreve o seu âmbito; o acesso ainda não está aberto nesta fase.',
      tom: 'informativo',
    };
  }

  switch (modulo.availability) {
    case 'invite':
      return {
        etiqueta: 'PEDIDO DE INFORMAÇÃO',
        descricao: 'Pode contactar a equipa para obter informação sobre o módulo. O contacto não cria uma conta nem garante activação.',
        tom: 'informativo',
      };
    case 'open':
      return {
        etiqueta: 'DISPONÍVEL',
        descricao: 'O acesso está aberto, sujeito às condições e permissões da plataforma.',
        tom: 'disponivel',
      };
    case 'signup':
      return {
        etiqueta: 'REGISTO ABERTO',
        descricao: 'Após o registo e a confirmação do email, o utilizador pode aceder ao Core. A activação de cada módulo é decidida pelo Administrador Global por workspace.',
        tom: 'disponivel',
      };
    case 'waitlist':
      return {
        etiqueta: 'PEDIDO DE INFORMAÇÃO',
        descricao: 'O contacto manifesta interesse, mas não garante acesso ou activação.',
        tom: 'informativo',
      };
    case 'info':
    default:
      return {
        etiqueta: 'INFORMAÇÃO DO MÓDULO',
        descricao: 'Consulte o âmbito descrito. O módulo não está aberto para utilização geral.',
        tom: 'informativo',
      };
  }
}
