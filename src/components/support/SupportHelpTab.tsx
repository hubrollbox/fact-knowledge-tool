import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { UserManual } from '@/components/support/UserManual';
import { filterKnowledgeFaqs, getPublicKnowledgeFaqs, groupKnowledgeFaqs } from '@/lib/supportFaq';
import { formatReviewDate, modules, type FAQ, type ModuleKey } from './supportConfig';

export function SupportHelpTab({ faqs, user, query, module, onQuery, onModule }: {
  faqs: FAQ[]; user: boolean; query: string; module: 'all' | ModuleKey; onQuery: (v: string) => void; onModule: (v: 'all' | ModuleKey) => void;
}) {
  const visible = filterKnowledgeFaqs(getPublicKnowledgeFaqs(faqs, user), { query, module, moduleLabel: key => modules.find(m => m.value === key)?.label ?? key });
  const grouped = groupKnowledgeFaqs(visible);
  const searched = Boolean(query.trim());
  return <div className="space-y-5">
    <section aria-label="Pesquisa de ajuda" className="space-y-4">
      <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
        <label htmlFor="knowledge-search" className="mb-2 block text-sm font-medium">Pesquisar nas respostas frequentes</label>
        <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input id="knowledge-search" className="pl-9" placeholder="Escreva uma dúvida, palavra ou expressão…" value={query} onChange={e => onQuery(e.target.value)} /></div>
        {!query.trim() && <p className="mt-3 text-sm text-muted-foreground">Os resultados e os guias são apresentados depois de pesquisar.</p>}
        <div className="mt-3 flex flex-wrap items-center gap-3"><label htmlFor="knowledge-module" className="text-sm text-muted-foreground">Filtrar respostas por módulo</label><select id="knowledge-module" className="max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm" value={module} onChange={e => onModule(e.target.value as 'all' | ModuleKey)}><option value="all">{user ? 'Todos os módulos' : 'FKT Core'}</option>{user && modules.filter(m => m.value !== 'dev').map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select>{(query || module !== 'all') && <Button type="button" variant="ghost" size="sm" onClick={() => { onQuery(''); onModule('all'); }}>Limpar pesquisa</Button>}</div>
      </div>
      {searched && <div className="space-y-3"><div><h2 className="font-semibold">Resultados da pesquisa</h2><p className="mt-1 text-sm text-muted-foreground">{visible.length} {visible.length === 1 ? 'resposta encontrada' : 'respostas encontradas'}.</p></div>
        {visible.length ? <div className="space-y-4">{grouped.map(group => {
          const moduleLabel = modules.find(m => m.value === group.module)?.label ?? group.module;
          return <section key={`${group.module}-${group.category}`} aria-label={`${moduleLabel} - ${group.category}`} className="space-y-2">
            <h3 className="text-sm font-semibold">{moduleLabel} <span className="font-normal text-muted-foreground">· {group.category}</span></h3>
            <div className="space-y-2">{group.faqs.map(faq => <details key={faq.id} className="rounded-md border border-border bg-card p-3"><summary className="cursor-pointer text-sm font-medium">{faq.question}</summary><p className="mt-3 whitespace-pre-wrap border-t border-border pt-3 text-sm leading-6 text-muted-foreground">{faq.answer}</p>{faq.reviewed_at && <p className="mt-2 text-xs text-muted-foreground">Revista em {formatReviewDate(faq.reviewed_at)}</p>}</details>)}</div>
          </section>;
        })}</div> : <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">Não foram encontradas respostas publicadas com estes critérios.</p>}
      </div>}
    </section>
    {searched && <UserManual query={query} />}
  </div>;
}
