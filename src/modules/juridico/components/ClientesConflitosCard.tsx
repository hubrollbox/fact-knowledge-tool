import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Search, Users, Loader2, ExternalLink, Pencil } from 'lucide-react';
import { useClientesLex, useCoreEntitiesLex, useCreateClienteLex, useUpdateClienteLex, usePesquisarConflitosLex, useCreateConflitoReviewLex } from '../hooks/useClientesLex';
import { nomesPotencialmenteSemelhantes } from '../lib/identityMatching';

function normalizarIdentidade(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-PT').replace(/[^a-z0-9]/g, '');
}

export function ClientesConflitosCard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: clientes = [], isLoading, isError: clientesError, refetch: refetchClientes } = useClientesLex();
  const { data: coreEntities = [] } = useCoreEntitiesLex();
  const create = useCreateClienteLex();
  const update = useUpdateClienteLex();
  const search = usePesquisarConflitosLex();
  const saveReview = useCreateConflitoReviewLex();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<(typeof clientes)[number] | null>(null);
  const [notas, setNotas] = useState('');
  const [nome, setNome] = useState('');
  const [entityType, setEntityType] = useState<'person' | 'organization' | ''>('');
  const [nif, setNif] = useState('');
  const [contacto, setContacto] = useState('');
  const [email, setEmail] = useState('');
  const [termo, setTermo] = useState('');
  const [termoPesquisado, setTermoPesquisado] = useState('');
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);
  const [reviewDecision, setReviewDecision] = useState<'sem_correspondencia' | 'revisto_sem_impedimento' | 'impedimento' | ''>('');
  const [reviewNote, setReviewNote] = useState('');
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('criar') !== 'cliente') return;
    setNome(''); setEntityType(''); setNif(''); setContacto(''); setEmail(''); setNotas(''); setDuplicateAcknowledged(false);
    setDialogOpen(true);
    params.delete('criar');
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
  }, [location.pathname, location.search, navigate]);
  const normalizedName = normalizarIdentidade(nome);
  const normalizedNif = normalizarIdentidade(nif);
  const linkedCoreEntityIds = new Set(clientes.map(cliente => cliente.core_entity_id).filter((id): id is string => !!id));
  const duplicateCandidates = [
    ...clientes.map(cliente => ({ id: cliente.id, nome: cliente.nome, nif: cliente.nif })),
    ...coreEntities
      .filter(entity => !linkedCoreEntityIds.has(entity.id))
      .map(entity => ({ id: entity.id, nome: entity.name, nif: entity.tax_id })),
  ];
  const possibleDuplicates = duplicateCandidates.filter(candidate => {
    const existingNif = normalizarIdentidade(candidate.nif ?? '');
    const sameIdentifier = !!normalizedNif && !!existingNif && normalizedNif === existingNif;
    const similarName = nomesPotencialmenteSemelhantes(nome, candidate.nome);
    return sameIdentifier || similarName;
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!entityType) { toast.error('Seleccione o tipo de entidade'); return; }
    if (possibleDuplicates.length > 0 && !duplicateAcknowledged) {
      setDuplicateAcknowledged(true);
      toast.warning('Foram encontradas fichas semelhantes. Reveja-as antes de confirmar novo registo.');
      return;
    }
    try {
      await create.mutateAsync({ nome, entity_type: entityType, nif, contacto, email, notas });
      toast.success('Cliente registado');
      setNome(''); setEntityType(''); setNif(''); setContacto(''); setEmail(''); setNotas('');
      setDuplicateAcknowledged(false);
      setDialogOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registar o cliente');
    }
  }

  function abrirEdicao(cliente: (typeof clientes)[number]) {
    setEditing(cliente); setNome(cliente.nome); setEntityType(cliente.entity_type === 'person' ? 'person' : cliente.entity_type === 'organization' ? 'organization' : ''); setNif(cliente.nif ?? '');
    setContacto(cliente.contacto ?? ''); setEmail(cliente.email ?? ''); setNotas(cliente.notas ?? '');
  }

  async function guardarEdicao(e: React.FormEvent) {
    e.preventDefault(); if (!editing) return;
    if (!entityType) { toast.error('Seleccione o tipo de entidade'); return; }
    try {
      await update.mutateAsync({ id: editing.id, changes: { nome, entity_type: entityType, nif, contacto, email, notas } });
      toast.success('Ficha de cliente actualizada'); setEditing(null);
      setNome(''); setNif(''); setContacto(''); setEmail(''); setNotas('');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Não foi possível actualizar o cliente'); }
  }

  async function pesquisar(e: React.FormEvent) {
    e.preventDefault();
    try {
      const results = await search.mutateAsync(termo);
      setTermoPesquisado(termo.trim());
      setReviewDecision('');
      setReviewNote('');
      toast.success(`${results.length} correspondência(s) potencial(is). A decisão exige revisão humana.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível pesquisar conflitos');
    }
  }

  async function guardarRevisao() {
    if (!search.data || !termoPesquisado || !reviewDecision) return;
    try {
      await saveReview.mutateAsync({
        termo: termoPesquisado,
        resultados: search.data,
        decisao: reviewDecision,
        nota: reviewNote,
      });
      toast.success('Revisão de conflitos registada no histórico');
      setReviewDecision('');
      setReviewNote('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível registar a revisão');
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4" />Clientes e conflitos</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">Cadastro reutilizável e pesquisa de correspondências no workspace.</p>
        </div>

      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={pesquisar} className="flex flex-col gap-2 sm:flex-row">
          <Input value={termo} onChange={e => setTermo(e.target.value)} minLength={2} placeholder="Pesquisar nome ou NIF antes de aceitar mandato" aria-label="Nome ou NIF para pesquisa de conflitos" />
          <Button type="submit" variant="outline" disabled={search.isPending || termo.trim().length < 2}>
            {search.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
            Verificar conflitos
          </Button>
        </form>
        {search.data && (
          <div className="rounded-md border p-3">
            <p className="mb-2 text-sm font-medium">Correspondências potenciais — revisão humana obrigatória</p>
            {search.data.length === 0 ? <p className="text-sm text-muted-foreground">Não foram encontradas correspondências no workspace.</p> : (
              <div className="space-y-2">
                {search.data.map(item => (
                  <div key={`${item.tipo}:${item.id}`} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <span className="font-medium">{item.nome}</span>
                      <span className="ml-2 text-muted-foreground">{item.nif ? `NIF ${item.nif}` : 'Sem NIF'}</span>
                      {item.processo_titulo && <p className="text-xs text-muted-foreground">Processo: {item.processo_titulo}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{item.tipo === 'cliente' ? 'Cliente' : item.tipo === 'entidade' ? 'Entidade Core' : 'Parte em processo'}</Badge>
                      {item.processo_id && <Button size="sm" variant="ghost" onClick={() => navigate(`/juridico/${item.processo_id}`)}><ExternalLink className="h-3.5 w-3.5" /></Button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          <div className="mt-3 space-y-2 border-t pt-3">
            <p className="text-sm font-medium">Registar decisão da revisão humana</p>
            <p className="text-xs text-muted-foreground">A pesquisa, os resultados encontrados e a decisão ficam associados ao utilizador e à data do registo. A decisão não constitui, por si só, um parecer jurídico.</p>
            <div className="space-y-1">
              <Label htmlFor="lex-conflito-decisao">Resultado da revisão</Label>
              <select id="lex-conflito-decisao" value={reviewDecision} onChange={event => setReviewDecision(event.target.value as typeof reviewDecision)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="">Seleccione uma decisão</option>
                {search.data.length === 0
                  ? <option value="sem_correspondencia">Sem correspondências</option>
                  : <><option value="revisto_sem_impedimento">Correspondências revistas — sem impedimento identificado</option><option value="impedimento">Impedimento identificado — requer tratamento</option></>}
              </select>
            </div>
            <div className="space-y-1"><Label htmlFor="lex-conflito-nota">Nota da revisão (opcional)</Label><Input id="lex-conflito-nota" value={reviewNote} onChange={event => setReviewNote(event.target.value)} maxLength={2000} /></div>
            <div className="flex justify-end"><Button type="button" size="sm" onClick={() => void guardarRevisao()} disabled={!reviewDecision || saveReview.isPending}>{saveReview.isPending ? 'A registar…' : 'Guardar revisão'}</Button></div>
          </div>
          </div>
        )}
        <div>
          <p className="mb-2 text-sm font-medium">Clientes registados ({clientes.length})</p>
          {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : clientesError ? (
            <div className="flex flex-wrap items-center gap-2 text-sm" role="alert">
              <span className="text-destructive">Não foi possível carregar o cadastro de clientes.</span>
              <Button type="button" size="sm" variant="outline" onClick={() => void refetchClientes()}>Tentar novamente</Button>
            </div>
          ) : clientes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ainda não existem clientes no cadastro deste workspace.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {clientes.map(cliente => (
                <div key={cliente.id} className="rounded-md border p-3">
                  <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-medium">{cliente.nome}</p>
                  <p className="text-xs text-muted-foreground">{[cliente.nif && `NIF ${cliente.nif}`, cliente.email, cliente.contacto].filter(Boolean).join(' · ') || 'Sem dados adicionais'}</p></div>
                  <Button size="icon" variant="ghost" aria-label={`Editar ${cliente.nome}`} onClick={() => abrirEdicao(cliente)}><Pencil className="h-4 w-4" /></Button></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo cliente</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1"><Label htmlFor="lex-cliente-nome">Nome *</Label><Input id="lex-cliente-nome" required value={nome} onChange={e => { setNome(e.target.value); setDuplicateAcknowledged(false); }} /></div>
            <div className="space-y-1"><Label htmlFor="lex-cliente-tipo">Tipo de entidade *</Label><select id="lex-cliente-tipo" value={entityType} onChange={e => setEntityType(e.target.value as 'person' | 'organization' | '')} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"><option value="" disabled>Seleccione o tipo</option><option value="organization">Organização</option><option value="person">Pessoa</option></select></div>
            <div className="space-y-1"><Label htmlFor="lex-cliente-nif">NIF</Label><Input id="lex-cliente-nif" value={nif} onChange={e => { setNif(e.target.value); setDuplicateAcknowledged(false); }} /></div>
            <div className="space-y-1"><Label htmlFor="lex-cliente-contacto">Contacto</Label><Input id="lex-cliente-contacto" value={contacto} onChange={e => setContacto(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="lex-cliente-email">E-mail</Label><Input id="lex-cliente-email" type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="lex-cliente-notas">Notas</Label><Input id="lex-cliente-notas" value={notas} onChange={e => setNotas(e.target.value)} /></div>
            {possibleDuplicates.length > 0 && <div className="rounded-md border border-amber-500/50 bg-amber-500/5 p-3 text-sm"><p className="font-medium">Possíveis registos duplicados</p><p className="mt-1 text-muted-foreground">Correspondência por NIF ou semelhança aproximada do nome. É apenas um alerta; confirme manualmente se se trata da mesma entidade.</p><ul className="mt-2 list-disc pl-5">{possibleDuplicates.slice(0, 5).map(cliente => <li key={cliente.id}>{cliente.nome}{cliente.nif ? ` — NIF ${cliente.nif}` : ''}</li>)}</ul>{duplicateAcknowledged && <p className="mt-2 font-medium">Se confirmou que é uma entidade diferente, volte a guardar para prosseguir.</p>}</div>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={create.isPending || !nome.trim() || !entityType}>{create.isPending ? 'A guardar…' : possibleDuplicates.length > 0 && duplicateAcknowledged ? 'Confirmar novo registo' : 'Guardar cliente'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={!!editing} onOpenChange={open => { if (!open) { setEditing(null); setNome(''); setEntityType(''); setNif(''); setContacto(''); setEmail(''); setNotas(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar cliente</DialogTitle></DialogHeader>
          <form onSubmit={guardarEdicao} className="space-y-3">
            <div className="space-y-1"><Label htmlFor="lex-edit-nome">Nome *</Label><Input id="lex-edit-nome" required value={nome} onChange={e => setNome(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="lex-edit-tipo">Tipo de entidade *</Label><select id="lex-edit-tipo" value={entityType} onChange={e => setEntityType(e.target.value as 'person' | 'organization' | '')} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"><option value="" disabled>Seleccione o tipo</option><option value="organization">Organização</option><option value="person">Pessoa</option></select></div>
            <div className="space-y-1"><Label htmlFor="lex-edit-nif">NIF</Label><Input id="lex-edit-nif" value={nif} onChange={e => setNif(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="lex-edit-contacto">Contacto</Label><Input id="lex-edit-contacto" value={contacto} onChange={e => setContacto(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="lex-edit-email">E-mail</Label><Input id="lex-edit-email" type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="lex-edit-notas">Notas</Label><Input id="lex-edit-notas" value={notas} onChange={e => setNotas(e.target.value)} /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
              <Button type="submit" disabled={update.isPending || !nome.trim() || !entityType}>{update.isPending ? 'A guardar…' : 'Guardar alterações'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
