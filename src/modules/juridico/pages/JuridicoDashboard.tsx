import { QueryState } from '@/components/common/QueryState';
import { PageHeader } from '@/modules/experience/components/PageHeader';
import { useProcessos } from '../hooks/useProcessos';
import { usePrazosUrgentes } from '../hooks/usePrazos';
import { ProcessoCard } from '../components/ProcessoCard';
import { PrazosBadge } from '../components/PrazosBadge';
import { Button } from '@/components/ui/button';
import { Plus, Briefcase } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';
import { ProcessoNovoDialog } from '../components/ProcessoNovoDialog';
import { ClientesConflitosCard } from '../components/ClientesConflitosCard';

export function JuridicoDashboard() {
  const {
    data: processos,
    isLoading: processosLoading,
    isError: processosError,
    refetch: refetchProcessos,
  } = useProcessos();
  const {
    data: prazosUrgentes,
    isLoading: prazosLoading,
    isError: prazosError,
    refetch: refetchPrazos,
  } = usePrazosUrgentes();
  const [novoOpen, setNovoOpen] = useState(false);
  const [search, setSearch] = useState('');
  const processosFiltrados = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-PT');
    return (processos ?? []).filter((processo) =>
      [processo.titulo, processo.tipo, processo.tribunal]
        .some((value) => value?.toLocaleLowerCase('pt-PT').includes(term))
    );
  }, [processos, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="FKT Lex"
        description="Gestão de processos jurídicos."
        actions={
          <Button onClick={() => setNovoOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Novo processo
          </Button>
        }
      />

      {/* Prazos urgentes */}
      <section aria-label="Prazos urgentes">
        {prazosLoading ? (
          <p role="status" className="text-sm text-muted-foreground">A carregar prazos urgentes…</p>
        ) : prazosError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 p-4">
            <p className="text-sm text-destructive">Não foi possível carregar os prazos urgentes.</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetchPrazos()}>Tentar novamente</Button>
          </div>
        ) : prazosUrgentes && prazosUrgentes.length > 0 ? (
          <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4">
            <div className="flex items-center gap-3">
              <PrazosBadge prazos={prazosUrgentes} />
              <span className="text-sm text-muted-foreground">nos próximos 7 dias</span>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Não existem prazos urgentes nos próximos 7 dias.</p>
        )}
      </section>

      {/* Lista de processos */}
      {processosLoading ? (
        <div className="flex items-center justify-center py-12">
          <QueryState loading skeletonRows={3}>{null}</QueryState>
        </div>
      ) : processosError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 p-4">
          <p className="text-sm text-destructive">Não foi possível carregar os processos. A carteira não pode ser apresentada neste momento.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void refetchProcessos()}>Tentar novamente</Button>
        </div>
      ) : !processos?.length ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Briefcase className="mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="text-muted-foreground">Nenhum processo criado</p>
          <Button variant="outline" className="mt-4" onClick={() => setNovoOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Criar primeiro processo
          </Button>
        </div>
      ) : (
        <section aria-label="Consulta de processos" className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar título, tipo ou tribunal" aria-label="Pesquisar processos" className="pl-9" />
          </div>
          {processosFiltrados.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Não foram encontrados processos para esta pesquisa.</p>
          ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {processosFiltrados.map((p) => {
            const prazo = prazosUrgentes?.find(
              (pr) => pr.processo_id === p.id
            );
            return (
              <ProcessoCard
                key={p.id}
                processo={p}
                proximoPrazo={prazo ?? null}
              />
            );
          })}
        </div>
          )}
        </section>
      )}

      <ClientesConflitosCard />

      <ProcessoNovoDialog open={novoOpen} onOpenChange={setNovoOpen} />
    </div>
  );
}
