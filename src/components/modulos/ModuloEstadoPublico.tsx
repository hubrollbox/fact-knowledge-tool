import type { Modulo } from '@/types/modulos';
import { getEstadoPublicoModulo } from '@/data/estadoPublicoModulo';

interface Props {
  modulo: Pick<Modulo, 'publicStatus'> & Partial<Pick<Modulo, 'availability'>>;
  variant?: 'badge' | 'notice';
}

const toneClasses = {
  disponivel: 'border-emerald-600/30 bg-emerald-600/5 text-emerald-700 dark:text-emerald-400',
  piloto: 'border-amber-600/30 bg-amber-600/5 text-amber-800 dark:text-amber-300',
  condicionado: 'border-amber-600/30 bg-amber-600/5 text-amber-800 dark:text-amber-300',
  preparacao: 'border-border bg-secondary text-secondary-foreground',
  informativo: 'border-border bg-secondary text-secondary-foreground',
} as const;

export function ModuloEstadoPublico({ modulo, variant = 'badge' }: Props) {
  const estado = getEstadoPublicoModulo(modulo);

  if (variant === 'notice') {
    return (
      <div className={`mx-auto max-w-2xl rounded-lg border p-4 text-left ${toneClasses[estado.tom]}`} role="status">
        <p className="text-xs font-semibold tracking-wide">{estado.etiqueta}</p>
        <p className="mt-1 text-sm">{estado.descricao}</p>
      </div>
    );
  }

  return (
    <span className={`inline-flex max-w-full rounded-full border px-3 py-1 text-center text-[11px] font-semibold tracking-wide ${toneClasses[estado.tom]}`}>
      {estado.etiqueta}
    </span>
  );
}
