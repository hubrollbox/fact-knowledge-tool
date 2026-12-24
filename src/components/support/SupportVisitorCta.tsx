import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';

export function SupportVisitorCta() {
  return <section aria-labelledby="visitor-help-title" className="rounded-xl border border-border bg-secondary/30 p-5 sm:p-7">
    <div className="mx-auto max-w-4xl space-y-4"><div className="space-y-2"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Está a conhecer o FKT?</p><h2 id="visitor-help-title" className="text-xl font-semibold tracking-tight sm:text-2xl">Ainda não utiliza o FKT?</h2><p className="max-w-3xl text-sm leading-6 text-muted-foreground">Conheça a plataforma, consulte o catálogo de aplicações e confirme o estado de acesso de cada área. As instruções práticas estão reunidas acima, nesta página.</p></div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap"><Button asChild><Link to="/">O que é o FKT</Link></Button><Button asChild variant="outline"><Link to="/aplicacoes">Conhecer as aplicações</Link></Button><Button asChild variant="outline"><Link to="/login?mode=register">Criar conta</Link></Button></div>
      <p className="text-xs leading-5 text-muted-foreground">Para conhecer as condições de acesso e o estado de cada módulo, consulte o catálogo. A criação de conta não garante, por si só, a activação de um módulo.</p>
    </div>
  </section>;
}
