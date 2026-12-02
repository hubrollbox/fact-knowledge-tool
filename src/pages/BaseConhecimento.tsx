import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, Layers, ArrowLeft, LifeBuoy, ArrowRight, CircleHelp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Footer } from '@/components/layout/Footer';

type ModuleKey = 'core' | 'works' | 'lex' | 'vet' | 'dev' | 'inspect' | 'perito';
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
  { value: 'works', label: 'FKT Works', description: 'Âmbito: fiscalização de obra, diário, visitas, ocorrências, evidências e acompanhamento de ações.' },
  { value: 'lex', label: 'FKT Lex', description: 'Âmbito: organização de processos jurídicos, partes, factos, documentos, fontes, análise FIRAC e prazos.' },
  { value: 'vet', label: 'FKT Vet', description: 'Âmbito: fichas de animais, identificação, histórico sanitário, ninhadas, agenda e alojamento.' },
  { value: 'dev', label: 'FKT Dev (legado)', description: 'Registos históricos de projetos, tarefas técnicas e decisões de arquitetura.' },
  { value: 'perito', label: 'FKT Perito', description: 'Âmbito previsto: processos de vistoria imobiliária, imóveis, observações, evidências, medições e relatórios técnicos.' },
  { value: 'inspect', label: 'FKT Inspect', description: 'Âmbito: gestão diária do HACCP em restauração, incluindo planos, controlos, higienização, receção, rastreabilidade e ações corretivas.' },
];

const moduleStyles: Record<ModuleKey, string> = {
  core: 'border-slate-300 bg-muted/40',
  works: 'border-blue-800 bg-blue-50 dark:bg-blue-950/30',
  lex: 'border-rose-800 bg-rose-50 dark:bg-rose-950/30',
  vet: 'border-amber-700 bg-amber-50 dark:bg-amber-950/30',
  dev: 'border-slate-600 bg-slate-100 dark:bg-slate-800/50',
  perito: 'border-cyan-800 bg-cyan-50 dark:bg-cyan-950/30',
  inspect: 'border-lime-800 bg-lime-50 dark:bg-lime-950/30',
};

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
      .order('sort_order')
      .order('created_at', { ascending: false })
      .then(({ data, error }: { data: FAQ[] | null; error: { message: string } | null }) => {
        if (!active) return;
        if (error) throw error;
        setFaqs(data ?? []);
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

  const moduleName = (key: ModuleKey) => modules.find(item => item.value === key)?.label ?? key;
  const latestReview = useMemo(() => {
    const dates = faqs.map(faq => faq.reviewed_at).filter((value): value is string => !!value).map(value => new Date(value).getTime()).filter(Number.isFinite);
    return dates.length ? new Date(Math.max(...dates)) : null;
  }, [faqs]);

  const moduleFaqs = useMemo(() => faqs.filter(faq => selectedModule === 'all' || faq.module === selectedModule), [faqs, selectedModule]);
  const categories = useMemo(() => Array.from(new Set(moduleFaqs.map(faq => faq.category))).sort((a, b) => a.localeCompare(b, 'pt-PT')), [moduleFaqs]);
  const visibleFaqs = useMemo(() => {
    const terms = query.trim().toLocaleLowerCase('pt-PT').split(/\s+/).filter(Boolean);
    return moduleFaqs.filter(faq => {
      const matchesCategory = selectedCategory === 'all' || faq.category === selectedCategory;
      const haystack = (faq.question + ' ' + faq.answer + ' ' + faq.category + ' ' + moduleName(faq.module)).toLocaleLowerCase('pt-PT');
      return matchesCategory && terms.every(term => haystack.includes(term));
    });
  }, [moduleFaqs, selectedCategory, query]);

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

      {!query.trim() && selectedModule === 'all' && (
        <section className="space-y-4">
          <div className="flex items-center gap-2"><Layers className="h-5 w-5 text-muted-foreground" /><h2 className="text-lg font-semibold">Explorar por área</h2></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map(item => {
              const count = faqs.filter(faq => faq.module === item.value).length;
              return <button key={item.value} onClick={() => selectModule(item.value)} className={'flex min-h-36 flex-col items-start justify-between gap-4 rounded-lg border-l-4 border border-border p-4 text-left transition-colors hover:bg-accent/60 ' + moduleStyles[item.value]}>
                <span className="space-y-2">
                  <span className="block font-semibold">{item.label}</span>
                  <span className="block text-sm leading-6 text-muted-foreground">{item.description}</span>
                </span>
                <span className="flex w-full items-center justify-end gap-2 text-xs text-muted-foreground"><span>{count} {count === 1 ? 'artigo' : 'artigos'} <ArrowRight className="ml-1 inline h-3 w-3" /></span></span>
              </button>;
            })}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">{query.trim() ? 'Resultados da pesquisa' : selectedModule === 'all' ? 'Todos os assuntos' : moduleName(selectedModule)}</h2>
            <p className="text-sm text-muted-foreground">{hasContext ? `${visibleFaqs.length} ${visibleFaqs.length === 1 ? 'artigo encontrado' : 'artigos encontrados'}` : 'Pesquise uma dúvida ou escolha uma área para consultar o respetivo manual.'}</p>
          </div>
          {(selectedModule !== 'all' || selectedCategory !== 'all' || query.trim()) && <button className="inline-flex min-h-9 items-center gap-2 self-start rounded-md border border-input px-3 py-2 text-sm hover:bg-accent" onClick={() => { selectModule('all'); setQuery(''); }}><ArrowLeft className="h-4 w-4" /> Ver toda a base</button>}
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => setSelectedCategory('all')} className={'rounded-full border px-3 py-1.5 text-sm ' + (selectedCategory === 'all' ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:bg-accent')}>Todos os assuntos</button>
          {hasContext && categories.map(category => <button key={category} onClick={() => setSelectedCategory(category)} className={'rounded-full border px-3 py-1.5 text-sm ' + (selectedCategory === category ? 'border-primary bg-primary text-primary-foreground' : 'border-input hover:bg-accent')}>{category}</button>)}
        </div>

        {loading ? <div className="rounded-lg border border-border p-8 text-center text-sm text-muted-foreground">A carregar a Base de Conhecimento…</div> : loadError ? (
          <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-8 text-center">
            <p className="font-medium">Não foi possível carregar a Base de Conhecimento.</p>
            <p className="mt-1 text-sm text-muted-foreground">Tente novamente mais tarde ou contacte o suporte se o problema persistir.</p>
          </div>
        ) : !hasContext ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center">
            <Search className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
            <p className="font-medium">O que pretende saber?</p>
            <p className="mt-1 text-sm text-muted-foreground">Escreva uma pergunta ou escolha uma área acima. Mostraremos apenas os artigos relacionados com a sua pesquisa ou seleção.</p>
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
            <p className="font-medium">Não encontrámos artigos para esta pesquisa.</p>
            <p className="mt-1 text-sm text-muted-foreground">Experimente outros termos ou contacte o suporte se precisar de ajuda.</p>
            <Link to={user ? '/suporte' : '/login'} className="mt-4 inline-flex items-center gap-2 rounded-md border border-input px-3 py-2 text-sm hover:bg-accent">Contactar o suporte <ArrowRight className="h-4 w-4" /></Link>
          </div>
        )}
      </section>
    </main>
  );

  return user ? <AppLayout>{knowledge}</AppLayout> : <div className="min-h-screen flex flex-col bg-background text-foreground"><PublicHeader /><div className="flex-1">{knowledge}</div><Footer /></div>;
}
