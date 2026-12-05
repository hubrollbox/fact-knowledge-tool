import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, ArrowLeft, LifeBuoy, ArrowRight, CircleHelp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';
import { UserManual } from '@/components/support/UserManual';
import { filterKnowledgeFaqs, getPublicKnowledgeFaqs } from '@/lib/supportFaq';

type ModuleKey = 'core' | 'works' | 'lex' | 'vet' | 'dev' | 'inspect' | 'perito' | 'compliance';
type FAQ = {
  id: string;
  module: ModuleKey;
  category: string;
  question: string;
  answer: string;
  is_published: boolean;
  sort_order: number;
  reviewed_at: string | null;
};

const db = supabase as any;
const modules: { value: ModuleKey; label: string; description: string }[] = [
  { value: 'core', label: 'FKT Core', description: 'Âmbito transversal: conta, espaço de trabalho, organização, pesquisa e informação.' },
  { value: 'works', label: 'FKT Works', description: 'Fiscalização de obra, Diário, visitas, ocorrências, formulários, acções e relatórios. Acesso sujeito a confirmação.' },
  { value: 'lex', label: 'FKT Lex', description: 'Âmbito previsto: organização de processos jurídicos, factos, fontes, documentos, prazos e análise FIRAC. Acesso ainda não aberto.' },
  { value: 'vet', label: 'FKT Vet', description: 'Âmbito previsto: fichas de animais e organização de registos relacionados com a actividade. Acesso ainda não aberto.' },
  { value: 'perito', label: 'FKT Perito', description: 'Âmbito previsto: processos, imóveis, vistorias, observações, evidências, medições e relatórios técnicos. Acesso ainda não aberto.' },
  { value: 'inspect', label: 'FKT Inspect', description: 'Âmbito previsto: segurança alimentar e HACCP, controlos, monitorização, rastreabilidade e acções correctivas. Acesso ainda não aberto.' },
  { value: 'compliance', label: 'FKT Compliance', description: 'Registo inicial de actividades de tratamento, perfil organizacional e histórico de revisões. Acesso condicionado à activação e publicação da F1.' },
];

const moduleName = (key: ModuleKey) => modules.find(item => item.value === key)?.label ?? key;

export default function BaseConhecimento() {
  const { user } = useAuth();
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedModule, setSelectedModule] = useState<ModuleKey | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    let active = true;
    db.from('fkt_support_faq')
      .select('id,module,category,question,answer,is_published,sort_order,reviewed_at')
      .eq('is_published', true)
      .neq('module', 'dev')
      .order('sort_order')
      .order('created_at', { ascending: false })
      .then(({ data, error }: { data: FAQ[] | null; error: { message: string } | null }) => {
        if (!active) return;
        if (error) throw error;
        setFaqs(getPublicKnowledgeFaqs(data ?? []));
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error('Não foi possível carregar a Base de Conhecimento:', error);
        setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const latestReview = useMemo(() => {
    const dates = faqs.map(faq => faq.reviewed_at).filter((value): value is string => !!value).map(value => new Date(value).getTime()).filter(Number.isFinite);
    return dates.length ? new Date(Math.max(...dates)) : null;
  }, [faqs]);

  const moduleFaqs = useMemo(() => filterKnowledgeFaqs(faqs, { module: selectedModule }), [faqs, selectedModule]);
  const categories = useMemo(() => Array.from(new Set(moduleFaqs.map(faq => faq.category))).sort((a, b) => a.localeCompare(b, 'pt-PT')), [moduleFaqs]);
  const visibleFaqs = useMemo(() => filterKnowledgeFaqs(moduleFaqs, {
    category: selectedCategory,
    query,
    moduleLabel: moduleName,
  }), [moduleFaqs, selectedCategory, query]);

  const groupedFaqs = useMemo(() => {
    const groups = new Map<string, { module: ModuleKey; category: string; items: FAQ[] }>();
    visibleFaqs.forEach(faq => {
      const key = `${faq.module}::${faq.category}`;
      const group = groups.get(key) ?? { module: faq.module, category: faq.category, items: [] };
      group.items.push(faq);
      groups.set(key, group);
    });
    return Array.from(groups.values());
  }, [visibleFaqs]);

  const hasContext = Boolean(query.trim()) || selectedModule !== 'all';

  const selectModule = (value: ModuleKey | 'all') => {
    setSelectedModule(value);
    setSelectedCategory('all');
  };

  const knowledge = (
    <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 md:px-6 md:py-8">
      <header className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><BookOpen className="h-4 w-4" /> FKT · Centro de conhecimento</div>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">Base de Conhecimento</h1>
            <p className="text-base leading-7 text-muted-foreground">Encontre orientações para começar a utilizar o FKT, compreender a plataforma e conhecer o âmbito de cada módulo. A informação está organizada por assuntos e pode ser pesquisada numa única consulta.</p>
            <p className="text-xs text-muted-foreground">{latestReview ? 'Última atualização do conteúdo: ' + new Intl.DateTimeFormat('pt-PT', { dateStyle: 'long' }).format(latestReview) : 'A data da última revisão global ainda não está disponível.'}</p>
          </div>
          <Link to={user ? '/suporte' : '/login'} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent">
            <LifeBuoy className="h-4 w-4" /> Contactar o suporte <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="relative max-w-3xl">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input aria-label="Pesquisar na Base de Conhecimento" className="w-full rounded-lg border border-input bg-background py-3 pl-10 pr-4 text-base outline-none focus:ring-2 focus:ring-ring" placeholder="O que procura? Ex.: criar uma obra, permissões, HACCP…" value={query} onChange={event => { setQuery(event.target.value); setSelectedCategory('all'); }} />
        </div>
      </header>

      <details className="rounded-lg border border-border bg-card">
        <summary className="flex cursor-pointer items-center justify-between gap-3 p-4 text-sm font-medium">
          <span className="flex items-center gap-2"><BookOpen className="h-4 w-4" /> Consultar guia completo do utilizador</span>
          <span className="text-muted-foreground">Abrir</span>
        </summary>
        <div className="border-t border-border p-4">
          <UserManual query={query} />
        </div>
      </details>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor="knowledge-module" className="text-sm font-medium">Filtrar por módulo</label>
        <select id="knowledge-module" className="min-h-10 w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm" value={selectedModule} onChange={event => selectModule(event.target.value as ModuleKey | 'all')}>
          <option value="all">Todos os módulos</option>
          {modules.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">{query.trim() ? 'Resultados da pesquisa' : selectedModule === 'all' ? 'Respostas' : 'Respostas · ' + moduleName(selectedModule)}</h2>
            <p className="text-sm text-muted-foreground">{hasContext ? `${visibleFaqs.length} ${visibleFaqs.length === 1 ? 'resposta encontrada' : 'respostas encontradas'}` : 'Pesquise uma dúvida ou selecione um módulo. As respostas não são apresentadas todas de uma vez.'}</p>
          </div>
          {(selectedModule !== 'all' || selectedCategory !== 'all' || query.trim()) && <button className="inline-flex min-h-9 items-center gap-2 self-start rounded-md border border-input px-3 py-2 text-sm hover:bg-accent" onClick={() => { selectModule('all'); setQuery(''); }}><ArrowLeft className="h-4 w-4" /> Ver toda a base</button>}
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => setSelectedCategory('all')} className={'rounded-full border px-3 py-1.5 text-sm ' + (selectedCategory === 'all' ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:bg-accent')}>Todos os assuntos</button>
          {hasContext && categories.map(category => <button key={category} onClick={() => setSelectedCategory(category)} className={'rounded-full border px-3 py-1.5 text-sm ' + (selectedCategory === category ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:bg-accent')}>{category}</button>)}
        </div>

        {!hasContext ? null : loading ? <div className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">A carregar a Base de Conhecimento…</div> : loadError ? (
          <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-8 text-center">
            <p className="font-medium">Não foi possível carregar a Base de Conhecimento.</p>
            <p className="mt-1 text-sm text-muted-foreground">Tente novamente mais tarde ou contacte o suporte se o problema persistir.</p>
          </div>
        ) : !hasContext ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center">
            <Search className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <p className="font-medium">O que pretende saber?</p>
            <p className="mt-1 text-sm text-muted-foreground">Escreva uma pergunta ou escolha uma área para consultar os artigos relacionados.</p>
          </div>
        ) : visibleFaqs.length ? (
          <div className="space-y-3">
            {groupedFaqs.map(group => (
              <details key={`${group.module}::${group.category}`} className="group rounded-lg border border-border bg-card">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-semibold marker:hidden sm:px-5">
                  <span>{group.category}<span className="ml-2 text-xs font-normal text-muted-foreground">{moduleName(group.module)} · {group.items.length} {group.items.length === 1 ? 'artigo' : 'artigos'}</span></span>
                  <span className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true">⌄</span>
                </summary>
                <div className="divide-y divide-border border-t border-border">
                  {group.items.map(faq => (
                    <details key={faq.id} className="group/item p-4 sm:px-5">
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-sm font-medium marker:hidden">
                        <span>{faq.question}</span>
                        <span className="shrink-0 text-muted-foreground transition-transform group-open/item:rotate-180" aria-hidden="true">⌄</span>
                      </summary>
                      <div className="mt-3 whitespace-pre-wrap border-t border-border pt-3 text-sm leading-7 text-muted-foreground">{faq.answer}</div>
                    </details>
                  ))}
                </div>
              </details>
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-border p-8 text-center">
            <CircleHelp className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <p className="font-medium">Não encontrámos FAQ para esta pesquisa.</p>
            <p className="mt-1 text-sm text-muted-foreground">Experimente outros termos ou abra o guia completo do utilizador.</p>
            <Link to={user ? '/suporte' : '/login'} className="mt-4 inline-flex items-center gap-2 rounded-md border border-input px-3 py-2 text-sm hover:bg-accent">Contactar o suporte <ArrowRight className="h-4 w-4" /></Link>
          </div>
        )}
      </section>
    </main>
  );

  return user ? <AppLayout>{knowledge}</AppLayout> : <div className="min-h-screen flex flex-col bg-background text-foreground"><PublicHeader /><div className="flex-1">{knowledge}</div><Footer /></div>;
}
