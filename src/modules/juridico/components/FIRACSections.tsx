import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Link2, FileText, Loader2, Upload } from 'lucide-react';
import { useModuloActivo } from '@/hooks/useModuloActivo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useDocumentos, useUploadDocumento } from '../hooks/useDocumentos';
import { openPrivateStorageFile } from '@/lib/openPrivateStorageFile';
import { useClientesLex, useCoreEntitiesLex } from '../hooks/useClientesLex';
import { modelosAnaliseJuridica, obterModeloAnaliseJuridica } from '../lib/analysisTemplates';
import {
  usePartes, useCreateParte, useUpdateParte, useDeleteParte,
  useFactos, useCreateFacto, useUpdateFacto, useFactosDocumentos, useLinkFactoDocumento, useUpdateFactoDocumentoNote, useUnlinkFactoDocumento,
  useFactosPartes, useLinkFactoParte, useUnlinkFactoParte,
  useQuestoes, useCreateQuestao, useUpdateQuestao, useQuestaoFactos, useQuestaoFontes,
  useLinkQuestaoFacto, useUnlinkQuestaoFacto, useLinkQuestaoFonte, useUnlinkQuestaoFonte,
  useFontes, useCreateFonte, useUpdateFonte,
  useAplicacoes, useCreateAplicacao, useUpdateAplicacao, useAplicacaoFactos, useAplicacaoFontes,
  useLinkAplicacaoFacto, useLinkAplicacaoFonte,
  useConclusoes, useConclusaoEventos, useConclusaoSnapshots, useCreateConclusao, useTransicaoConclusao,
} from '../hooks/useFIRAC';

function EmptyState({ children }: { children: string }) {
  return <p className="py-5 text-sm text-muted-foreground">{children}</p>;
}

function AuthorMeta({ id }: { id: string | null }) {
  return <span className="text-xs text-muted-foreground">{id ? `Autor: ${id.slice(0, 8)}…` : 'Autor não identificado'}</span>;
}

function ErrorToast(error: unknown, fallback: string) {
  toast.error(error instanceof Error ? error.message : fallback);
}

type SnapshotItem = Record<string, unknown>;

function asSnapshotRecord(value: unknown): SnapshotItem {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as SnapshotItem
    : {};
}

function snapshotDelta(previous: unknown, current: unknown, idKey: 'facto_id' | 'fonte_id') {
  const before = Array.isArray(previous) ? previous as SnapshotItem[] : [];
  const after = Array.isArray(current) ? current as SnapshotItem[] : [];
  const beforeIds = new Set(before.map(item => item[idKey]));
  const afterIds = new Set(after.map(item => item[idKey]));
  return {
    added: after.filter(item => !beforeIds.has(item[idKey])),
    removed: before.filter(item => !afterIds.has(item[idKey])),
  };
}

function snapshotItemLabel(item: SnapshotItem): string {
  const value = item.descricao ?? item.titulo ?? item.referencia ?? item.facto_id ?? item.fonte_id;
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : 'Registo sem descrição';
}

function snapshotItemKey(item: SnapshotItem): string {
  const value = item.facto_id ?? item.fonte_id;
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : snapshotItemLabel(item);
}

export function PartesTab({ processoId }: { processoId: string }) {
  const { data: partes = [], isLoading } = usePartes(processoId);
  const create = useCreateParte(processoId);
  const update = useUpdateParte(processoId);
  const remove = useDeleteParte(processoId);
  const { data: clientes = [] } = useClientesLex();
  const { data: coreEntities = [] } = useCoreEntitiesLex();
  const [open, setOpen] = useState(false);
  const [editingParte, setEditingParte] = useState<(typeof partes)[number] | null>(null);
  const [clienteId, setClienteId] = useState('none');
  const [coreEntityId, setCoreEntityId] = useState('none');
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState('cliente');
  const [nif, setNif] = useState('');
  const [contacto, setContacto] = useState('');
  const [mandatario, setMandatario] = useState('');
  const [notas, setNotas] = useState('');

  const clienteSeleccionado = clientes.find(cliente => cliente.id === clienteId);

  function resetForm() {
    setEditingParte(null);
    setClienteId('none');
    setCoreEntityId('none');
    setNome('');
    setTipo('cliente');
    setNif('');
    setContacto('');
    setMandatario('');
    setNotas('');
  }

  function editParte(parte: (typeof partes)[number]) {
    setEditingParte(parte);
    setClienteId(parte.cliente_id ?? 'none');
    setCoreEntityId(parte.core_entity_id ?? 'none');
    setNome(parte.nome);
    setTipo(parte.tipo);
    setNif(parte.nif ?? '');
    setContacto(parte.contacto ?? '');
    setMandatario(parte.mandatario ?? '');
    setNotas(parte.notas ?? '');
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const changes = {
      nome: nome.trim(),
      tipo,
      nif: nif.trim() || null,
      contacto: contacto.trim() || null,
      mandatario: mandatario.trim() || null,
      notas: notas.trim() || null,
      cliente_id: clienteId !== 'none' ? clienteId : null,
      core_entity_id: coreEntityId !== 'none' ? coreEntityId : null,
    };

    try {
      if (editingParte) {
        await update.mutateAsync({ id: editingParte.id, changes });
        toast.success('Parte actualizada');
      } else {
        await create.mutateAsync(changes);
        toast.success('Parte adicionada ao processo');
      }
      setOpen(false);
      resetForm();
    } catch (error) {
      ErrorToast(error, editingParte ? 'Não foi possível actualizar a parte' : 'Não foi possível adicionar a parte');
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Partes e intervenientes</CardTitle>
        <Button size="sm" onClick={() => { resetForm(); setOpen(true); }}><Plus className="mr-1.5 h-4 w-4" />Adicionar parte</Button>
      </CardHeader>
      <CardContent>
        {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : partes.length === 0 ? <EmptyState>Não existem partes registadas neste processo.</EmptyState> : (
          <div className="space-y-2">
            {partes.map(parte => {
              const entidade = coreEntities.find(item => item.id === parte.core_entity_id);
              const cliente = clientes.find(item => item.id === parte.cliente_id);
              return (
                <div id={`parte-${parte.id}`} key={parte.id} className="flex items-start justify-between gap-3 rounded-md border p-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{parte.nome}</span><Badge variant="secondary">{parte.tipo}</Badge></div>
                    <p className="text-xs text-muted-foreground">
                      {[
                        parte.nif && `NIF: ${parte.nif}`,
                        cliente?.nome && `Cliente Lex: ${cliente.nome}`,
                        entidade?.name && `Cadastro Core: ${entidade.name}`,
                        parte.contacto,
                        parte.mandatario && `Mandatário: ${parte.mandatario}`,
                      ].filter(Boolean).join(' · ') || 'Sem contactos adicionais'}
                    </p>
                    {parte.notas && <p className="mt-1 whitespace-pre-wrap text-sm">{parte.notas}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button size="icon" variant="ghost" aria-label="Editar parte" onClick={() => editParte(parte)}><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" aria-label="Eliminar parte" disabled={remove.isPending} onClick={async () => { try { await remove.mutateAsync(parte.id); toast.success('Parte removida'); } catch (error) { ErrorToast(error, 'Não foi possível remover a parte'); } }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
      <Dialog open={open} onOpenChange={value => { setOpen(value); if (!value) resetForm(); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingParte ? 'Editar parte ou interveniente' : 'Adicionar parte ou interveniente'}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1"><Label>Nome</Label><Input required value={nome} onChange={e => setNome(e.target.value)} /></div>
            <div className="space-y-1"><Label>Tipo</Label><Select value={tipo} onValueChange={setTipo}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['cliente','contraparte','testemunha','perito','outro'].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1">
              <Label>Associar a ficha de cliente Lex (opcional)</Label>
              <Select value={clienteId} onValueChange={value => { setClienteId(value); setCoreEntityId(value === 'none' ? 'none' : (clientes.find(item => item.id === value)?.core_entity_id ?? 'none')); }}>
                <SelectTrigger><SelectValue placeholder="Seleccionar cliente" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem ficha de cliente</SelectItem>
                  {clientes.map(cliente => <SelectItem key={cliente.id} value={cliente.id}>{cliente.nome}{cliente.nif ? ` — ${cliente.nif}` : ''}</SelectItem>)}
                </SelectContent>
              </Select>
              {clienteSeleccionado && !clienteSeleccionado.core_entity_id && <p className="text-xs text-muted-foreground">Esta ficha legada ainda não está ligada ao cadastro Core. Edite a ficha de cliente para criar essa ligação.</p>}
            </div>
            <div className="space-y-1">
              <Label>Associar a entidade do cadastro Core (opcional)</Label>
              <Select value={coreEntityId} onValueChange={value => { setCoreEntityId(value); setClienteId('none'); }}>
                <SelectTrigger><SelectValue placeholder="Seleccionar entidade Core" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem associação directa</SelectItem>
                  {coreEntities.map(entity => <SelectItem key={entity.id} value={entity.id}>{entity.name}{entity.tax_id ? ` — ${entity.tax_id}` : ''} ({entity.entity_type === 'person' ? 'Pessoa' : 'Organização'})</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">A associação respeita o workspace activo. Uma parte pode estar ligada directamente a uma entidade sem ser cliente Lex.</p>
            </div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label>NIF</Label><Input value={nif} onChange={e => setNif(e.target.value)} /></div><div className="space-y-1"><Label>Contacto</Label><Input value={contacto} onChange={e => setContacto(e.target.value)} /></div></div>
            <div className="space-y-1"><Label>Mandatário</Label><Input value={mandatario} onChange={e => setMandatario(e.target.value)} /></div>
            <div className="space-y-1"><Label>Notas</Label><Textarea value={notas} onChange={e => setNotas(e.target.value)} rows={3} /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => { setOpen(false); resetForm(); }}>Cancelar</Button><Button type="submit" disabled={create.isPending || update.isPending}>{create.isPending || update.isPending ? 'A guardar…' : editingParte ? 'Guardar alterações' : 'Guardar parte'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export function DocumentosTab({ processoId, onNavigate }: { processoId: string; onNavigate?: (tab: string, anchor: string) => void }) {
  const { data: documentos = [], isLoading } = useDocumentos(processoId);
  const { data: factos = [] } = useFactos(processoId);
  const { data: factLinks = [] } = useFactosDocumentos(processoId);
  const upload = useUploadDocumento();
  const { workspace } = useModuloActivo();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState('prova');
  const [dataDocumento, setDataDocumento] = useState('');
  const [notas, setNotas] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !workspace?.id) { toast.error('Seleccione um ficheiro e confirme o workspace activo'); return; }
    try {
      await upload.mutateAsync({ file, meta: { processo_id: processoId, workspace_id: workspace.id, nome: nome.trim() || file.name, categoria, data_documento: dataDocumento || null, notas: notas || null } });
      toast.success('Documento carregado');
      setOpen(false); setFile(null); setNome(''); setDataDocumento(''); setNotas('');
    } catch (error) { ErrorToast(error, 'Não foi possível carregar o documento'); }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Documentos e evidências</CardTitle>
        <Button size="sm" onClick={() => setOpen(true)}><Upload className="mr-1.5 h-4 w-4" />Carregar documento</Button>
      </CardHeader>
      <CardContent>
        {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : documentos.length === 0 ? <EmptyState>Não existem documentos associados a este dossier.</EmptyState> : (
          <div className="space-y-2">
            {documentos.map(doc => (
              <div id={`documento-${doc.id}`} key={doc.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
                <div className="min-w-0"><div className="flex items-center gap-2"><FileText className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate font-medium">{doc.nome}</span><Badge variant="outline">{doc.ficheiro_url ? 'Disponível' : 'Sem ficheiro'}</Badge></div><p className="text-xs text-muted-foreground">{[doc.categoria, doc.data_documento, `Versão ${doc.versao}`, doc.created_at ? new Date(doc.created_at).toLocaleDateString('pt-PT') : null].filter(Boolean).join(' · ')}</p><AuthorMeta id={doc.created_by} />{doc.notas && <p className="text-xs text-muted-foreground">{doc.notas}</p>}{factLinks.filter(link => link.documento_id === doc.id).length > 0 && <div className="mt-2 space-y-1"><p className="text-xs font-medium">Factos associados</p>{factLinks.filter(link => link.documento_id === doc.id).map(link => <a key={link.facto_id} className="block text-xs text-primary underline" href={`#facto-${link.facto_id}`} onClick={event => { if (onNavigate) { event.preventDefault(); onNavigate('factos', `facto-${link.facto_id}`); } }}>{factos.find(facto => facto.id === link.facto_id)?.descricao ?? 'Facto associado'}</a>)}</div>}</div>
                {doc.ficheiro_url ? <button type="button" onClick={() => void openPrivateStorageFile('documentos', doc.ficheiro_url!)} className="shrink-0 text-sm text-primary underline">Abrir</button> : <Badge variant="outline">Sem ficheiro</Badge>}
              </div>
            ))}
          </div>
        )}
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Carregar documento para o dossier</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1"><Label>Ficheiro</Label><Input type="file" accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" required onChange={e => { const selected = e.target.files?.[0] ?? null; setFile(selected); if (selected && !nome) setNome(selected.name); }} /></div>
            <div className="space-y-1"><Label>Nome a apresentar</Label><Input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome do documento" /></div>
            <div className="space-y-1"><Label>Categoria</Label><Select value={categoria} onValueChange={setCategoria}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['peticao','contestacao','replica','despacho','sentenca','acordao','correspondencia','prova','outro'].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1"><Label>Data do documento</Label><Input type="date" value={dataDocumento} onChange={e => setDataDocumento(e.target.value)} /></div>
            <div className="space-y-1"><Label>Notas</Label><Textarea value={notas} onChange={e => setNotas(e.target.value)} rows={2} /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" disabled={upload.isPending}>{upload.isPending ? 'A carregar…' : 'Carregar'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export function FactosTab({ processoId, onNavigate }: { processoId: string; onNavigate?: (tab: string, anchor: string) => void }) {
  const { data: factos = [], isLoading } = useFactos(processoId);
  const { data: questoes = [] } = useQuestoes(processoId);
  const { data: questaoFactLinks = [] } = useQuestaoFactos(processoId);
  const { data: aplicacoes = [] } = useAplicacoes(processoId);
  const { data: aplicacaoFactLinks = [] } = useAplicacaoFactos(processoId);
  const { data: documentos = [] } = useDocumentos(processoId);
  const { data: links = [] } = useFactosDocumentos(processoId);
  const { data: factosPartes = [] } = useFactosPartes(processoId);
  const { data: partes = [] } = usePartes(processoId);
  const create = useCreateFacto(processoId);
  const update = useUpdateFacto(processoId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const link = useLinkFactoDocumento(processoId);
  const updateEvidenceNote = useUpdateFactoDocumentoNote(processoId);
  const unlink = useUnlinkFactoDocumento(processoId);
  const linkParte = useLinkFactoParte(processoId);
  const unlinkParte = useUnlinkFactoParte(processoId);
  const [open, setOpen] = useState(false);
  const [descricao, setDescricao] = useState('');
  const [estado, setEstado] = useState('por_confirmar');
  const [natureza, setNatureza] = useState('facto');
  const [dataFacto, setDataFacto] = useState('');
  const [origem, setOrigem] = useState('');
  const [notas, setNotas] = useState('');
  const [selected, setSelected] = useState<Record<string,string>>({});
  const [evidenceNotes, setEvidenceNotes] = useState<Record<string,string>>({});
  const [editingEvidenceNotes, setEditingEvidenceNotes] = useState<Record<string,string>>({});
  const [selectedParte, setSelectedParte] = useState<Record<string,string>>({});
  const [papelParte, setPapelParte] = useState<Record<string,string>>({});
  const partesById = useMemo(() => new Map(partes.map(p => [p.id,p])), [partes]);
  const docsById = useMemo(() => new Map(documentos.map(d => [d.id,d])), [documentos]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      const changes = { descricao, estado, natureza, data_facto: dataFacto || null, origem: origem || null, notas: notas || null };
      if (editingId) { await update.mutateAsync({ id: editingId, changes }); toast.success('Facto actualizado'); }
      else { await create.mutateAsync(changes); toast.success('Facto registado'); }
      setOpen(false); setEditingId(null); setDescricao(''); setEstado('por_confirmar'); setNatureza('facto'); setDataFacto(''); setOrigem(''); setNotas('');
    } catch (error) { ErrorToast(error, 'Não foi possível registar o facto'); }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base">Factos e evidências</CardTitle><Button size="sm" onClick={() => { setEditingId(null); setDescricao(''); setEstado('por_confirmar'); setNatureza('facto'); setDataFacto(''); setOrigem(''); setNotas(''); setOpen(true); }}><Plus className="mr-1.5 h-4 w-4" />Registar facto</Button></CardHeader>
      <CardContent>
        {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : factos.length === 0 ? <EmptyState>Ainda não foram registados factos. Registe cada acontecimento separadamente e indique o seu estado de validação.</EmptyState> : (
          <div className="space-y-3">
            {factos.map(facto => {
              const evidence = links.filter(l => l.facto_id === facto.id);
              return <div id={`facto-${facto.id}`} key={facto.id} className="space-y-2 rounded-md border p-3">
                <div className="flex items-start justify-between gap-2"><div><p className="font-medium">{facto.descricao}</p><p className="text-xs text-muted-foreground">{[
                  facto.data_facto ? `Acontecimento: ${facto.data_facto}` : null,
                  facto.origem ? `Origem: ${facto.origem}` : null,
                  facto.created_at ? `Registado: ${new Date(facto.created_at).toLocaleDateString('pt-PT')}` : null,
                ].filter(Boolean).join(' · ') || 'Sem data do acontecimento ou origem indicada'}</p><AuthorMeta id={facto.created_by} /></div><div className="flex items-center gap-2"><Badge variant={facto.estado === 'confirmado' ? 'default' : 'secondary'}>{({ por_confirmar: 'Por confirmar', confirmado: 'Confirmado', contestado: 'Contestado', nao_provado: 'Não provado' } as Record<string, string>)[facto.estado] ?? facto.estado}</Badge><Badge variant="outline">{facto.natureza === 'inferencia' ? 'Inferência' : 'Facto'}</Badge><Button type="button" size="icon" variant="ghost" aria-label="Editar facto" onClick={() => { setEditingId(facto.id); setDescricao(facto.descricao); setEstado(facto.estado); setNatureza(facto.natureza); setDataFacto(facto.data_facto ?? ''); setOrigem(facto.origem ?? ''); setNotas(facto.notas ?? ''); setOpen(true); }}><Pencil className="h-4 w-4" /></Button></div></div>
                {facto.notas && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{facto.notas}</p>}
                <div className="grid gap-2 sm:grid-cols-2">{questaoFactLinks.filter(link => link.facto_id === facto.id).length > 0 && <div className="space-y-1"><Label className="text-xs">Questões relacionadas</Label>{questaoFactLinks.filter(link => link.facto_id === facto.id).map(link => <a key={link.questao_id} className="block text-sm text-primary underline" href={`#questao-${link.questao_id}`} onClick={event => { if (onNavigate) { event.preventDefault(); onNavigate('questoes', `questao-${link.questao_id}`); } }}>{questoes.find(questao => questao.id === link.questao_id)?.titulo ?? 'Questão associada'}</a>)}</div>}{aplicacaoFactLinks.filter(link => link.facto_id === facto.id).length > 0 && <div className="space-y-1"><Label className="text-xs">Aplicações jurídicas relacionadas</Label>{aplicacaoFactLinks.filter(link => link.facto_id === facto.id).map(link => <a key={link.aplicacao_id} className="block text-sm text-primary underline" href={`#aplicacao-${link.aplicacao_id}`} onClick={event => { if (onNavigate) { event.preventDefault(); onNavigate('analise', `aplicacao-${link.aplicacao_id}`); } }}>{aplicacoes.find(aplicacao => aplicacao.id === link.aplicacao_id)?.raciocinio.slice(0, 100) ?? 'Aplicação associada'}</a>)}</div>}</div>
                <div className="space-y-1">
                  <Label className="text-xs">Intervenientes associados</Label>
                  {factosPartes.filter(item => item.facto_id === facto.id).map(item => (
                    <div key={item.parte_id} className="flex items-center justify-between gap-2 text-sm">
                      <span>{partesById.get(item.parte_id)?.nome ?? 'Interveniente'}{item.papel ? ` · ${item.papel}` : ''}</span>
                      <Button size="icon" variant="ghost" aria-label="Desassociar interveniente" onClick={async () => { try { await unlinkParte.mutateAsync({ factoId: facto.id, parteId: item.parte_id }); } catch (error) { ErrorToast(error, 'Não foi possível desassociar o interveniente'); } }}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  ))}
                  {partes.filter(parte => !factosPartes.some(item => item.facto_id === facto.id && item.parte_id === parte.id)).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      <Select value={selectedParte[facto.id] ?? ''} onValueChange={value => setSelectedParte(prev => ({ ...prev, [facto.id]: value }))}>
                        <SelectTrigger className="h-9 min-w-[180px] flex-1"><SelectValue placeholder="Seleccionar interveniente" /></SelectTrigger>
                        <SelectContent>{partes.filter(parte => !factosPartes.some(item => item.facto_id === facto.id && item.parte_id === parte.id)).map(parte => <SelectItem key={parte.id} value={parte.id}>{parte.nome} · {parte.tipo}</SelectItem>)}</SelectContent>
                      </Select>
                      <Input className="h-9 max-w-[150px]" placeholder="Papel (opcional)" value={papelParte[facto.id] ?? ''} onChange={event => setPapelParte(prev => ({ ...prev, [facto.id]: event.target.value }))} />
                      <Button size="sm" variant="outline" disabled={!selectedParte[facto.id] || linkParte.isPending} onClick={async () => { try { await linkParte.mutateAsync({ factoId: facto.id, parteId: selectedParte[facto.id], papel: papelParte[facto.id] }); setSelectedParte(prev => ({ ...prev, [facto.id]: '' })); setPapelParte(prev => ({ ...prev, [facto.id]: '' })); toast.success('Interveniente associado ao facto'); } catch (error) { ErrorToast(error, 'Não foi possível associar o interveniente'); } }}>Associar</Button>
                    </div>
                  )}
                </div>
                <div className="space-y-1"><Label className="text-xs">Documentos que sustentam este facto</Label>
                  {evidence.map(item => <div key={item.documento_id} className="space-y-1 rounded-md border p-2"><div className="flex items-center justify-between gap-2 text-sm"><div className="min-w-0">{docsById.get(item.documento_id)?.ficheiro_url ? <><button type="button" className="text-left text-primary underline" onClick={() => void openPrivateStorageFile('documentos', docsById.get(item.documento_id)!.ficheiro_url!)}>{docsById.get(item.documento_id)?.nome ?? 'Documento associado'}</button> <a className="ml-2 text-xs text-primary underline" href={`#documento-${item.documento_id}`} onClick={event => { if (onNavigate) { event.preventDefault(); onNavigate('documentos', `documento-${item.documento_id}`); } }}>Ver no dossier</a></> : <span>{docsById.get(item.documento_id)?.nome ?? 'Documento associado'}</span>}</div><Button size="icon" variant="ghost" aria-label="Desligar documento" onClick={async () => { try { await unlink.mutateAsync({ factoId: facto.id, documentoId: item.documento_id }); } catch (error) { ErrorToast(error, 'Não foi possível desligar o documento'); } }}><Trash2 className="h-3.5 w-3.5" /></Button></div><div className="flex flex-col gap-2 sm:flex-row"><Input aria-label="Nota sobre a relação entre o documento e o facto" className="h-9" value={editingEvidenceNotes[`${facto.id}:${item.documento_id}`] ?? item.notas ?? ''} onChange={event => setEditingEvidenceNotes(prev => ({ ...prev, [`${facto.id}:${item.documento_id}`]: event.target.value }))} placeholder="Nota sobre a relação com o facto" /><Button size="sm" variant="outline" disabled={updateEvidenceNote.isPending || (editingEvidenceNotes[`${facto.id}:${item.documento_id}`] ?? item.notas ?? '') === (item.notas ?? '')} onClick={async () => { try { await updateEvidenceNote.mutateAsync({ factoId: facto.id, documentoId: item.documento_id, notas: (editingEvidenceNotes[`${facto.id}:${item.documento_id}`] ?? '').trim() || null }); toast.success('Nota da evidência actualizada'); } catch (error) { ErrorToast(error, 'Não foi possível actualizar a nota da evidência'); } }}>Guardar nota</Button></div></div>)}
                  {documentos.length > 0 && <div className="space-y-2"><Select value={selected[facto.id] ?? ''} onValueChange={v => setSelected(prev => ({...prev,[facto.id]:v}))}><SelectTrigger className="h-9"><SelectValue placeholder="Escolher documento" /></SelectTrigger><SelectContent>{documentos.filter(d => !evidence.some(e => e.documento_id === d.id)).map(d => <SelectItem key={d.id} value={d.id}>{d.nome}</SelectItem>)}</SelectContent></Select><Input aria-label="Explicar a relação entre o documento e o facto" className="h-9" value={evidenceNotes[facto.id] ?? ''} onChange={event => setEvidenceNotes(prev => ({ ...prev, [facto.id]: event.target.value }))} placeholder="Nota sobre o que esta evidência demonstra (opcional)" /><Button size="sm" variant="outline" disabled={!selected[facto.id] || link.isPending} onClick={async () => { try { await link.mutateAsync({ factoId: facto.id, documentoId: selected[facto.id], notas: evidenceNotes[facto.id] }); setSelected(prev => ({...prev,[facto.id]:''})); setEvidenceNotes(prev => ({ ...prev, [facto.id]: '' })); toast.success('Evidência ligada ao facto'); } catch (error) { ErrorToast(error, 'Não foi possível ligar a evidência'); } }}><Link2 className="mr-1 h-3.5 w-3.5" />Ligar</Button></div>}
                </div>
              </div>;
            })}
          </div>
        )}
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>{editingId ? 'Editar facto' : 'Registar facto'}</DialogTitle></DialogHeader><form onSubmit={save} className="space-y-3">
        <div className="space-y-1"><Label>Descrição factual</Label><Textarea required value={descricao} onChange={e => setDescricao(e.target.value)} rows={3} /></div>
        <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label>Natureza do registo</Label><Select value={natureza} onValueChange={setNatureza}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="facto">Facto</SelectItem><SelectItem value="inferencia">Inferência</SelectItem></SelectContent></Select></div><div className="space-y-1"><Label>Estado de validação</Label><Select value={estado} onValueChange={setEstado}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{[{ value: 'por_confirmar', label: 'Por confirmar' }, { value: 'confirmado', label: 'Confirmado' }, { value: 'contestado', label: 'Contestado' }, { value: 'nao_provado', label: 'Não provado' }].map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1"><Label>Data do facto</Label><Input type="date" value={dataFacto} onChange={e => setDataFacto(e.target.value)} /></div></div>
        <div className="space-y-1"><Label>Origem</Label><Input value={origem} onChange={e => setOrigem(e.target.value)} placeholder="Ex.: depoimento, documento, alegação" /></div>
        <div className="space-y-1"><Label>Notas</Label><Textarea value={notas} onChange={e => setNotas(e.target.value)} rows={2} /></div>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" disabled={create.isPending || update.isPending}>{editingId ? 'Guardar alterações' : 'Guardar facto'}</Button></DialogFooter>
      </form></DialogContent></Dialog>
    </Card>
  );
}

export function QuestoesTab({ processoId, onNavigate }: { processoId: string; onNavigate?: (tab: string, anchor: string) => void }) {
  const { data: questoes = [], isLoading } = useQuestoes(processoId);
  const { data: factos = [] } = useFactos(processoId);
  const { data: fontes = [] } = useFontes(processoId);
  const { data: factLinks = [] } = useQuestaoFactos(processoId);
  const { data: sourceLinks = [] } = useQuestaoFontes(processoId);
  const create = useCreateQuestao(processoId);
  const update = useUpdateQuestao(processoId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const linkFact = useLinkQuestaoFacto(processoId);
  const unlinkFact = useUnlinkQuestaoFacto(processoId);
  const linkSource = useLinkQuestaoFonte(processoId);
  const unlinkSource = useUnlinkQuestaoFonte(processoId);
  const [open, setOpen] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [pergunta, setPergunta] = useState('');
  const [ordem, setOrdem] = useState('0');
  const [selectedFact, setSelectedFact] = useState<Record<string,string>>({});
  const [selectedSource, setSelectedSource] = useState<Record<string,string>>({});

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try { const changes = { titulo, pergunta, ordem: Number(ordem) || 0 };
      if (editingId) { await update.mutateAsync({ id: editingId, changes }); toast.success('Questão actualizada'); }
      else { await create.mutateAsync(changes); toast.success('Questão jurídica criada'); }
      setOpen(false); setEditingId(null); setTitulo(''); setPergunta(''); setOrdem('0'); }
    catch (error) { ErrorToast(error, 'Não foi possível criar a questão'); }
  }

  return <Card>
    <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base">Questões jurídicas</CardTitle><Button size="sm" onClick={() => { setEditingId(null); setTitulo(''); setPergunta(''); setOrdem('0'); setOpen(true); }}><Plus className="mr-1.5 h-4 w-4" />Nova questão</Button></CardHeader>
    <CardContent>{isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : questoes.length === 0 ? <EmptyState>Divida o problema em questões jurídicas concretas. Cada questão pode reunir vários factos e fontes.</EmptyState> : <div className="space-y-3">
      {questoes.map(q => {
        const linkedFacts = factLinks.filter(x => x.questao_id === q.id);
        const linkedSources = sourceLinks.filter(x => x.questao_id === q.id);
        return <div id={`questao-${q.id}`} key={q.id} className="space-y-2 rounded-md border p-3">
          <div className="flex items-start justify-between"><div><p className="font-medium">{q.ordem + 1}. {q.titulo}</p><p className="text-sm">{q.pergunta}</p><AuthorMeta id={q.created_by} /></div><div className="flex items-center gap-2"><Badge variant="secondary">{q.estado.replace(/_/g, ' ')}</Badge><Button type="button" size="icon" variant="ghost" aria-label="Editar questão" onClick={() => { setEditingId(q.id); setTitulo(q.titulo); setPergunta(q.pergunta); setOrdem(String(q.ordem)); setOpen(true); }}><Pencil className="h-4 w-4" /></Button></div></div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1"><Label className="text-xs">Factos relacionados</Label>{linkedFacts.map(x => <div key={x.facto_id} className="flex items-center justify-between text-sm"><a className="text-primary underline" href={`#facto-${x.facto_id}`} onClick={e => { if (onNavigate) { e.preventDefault(); onNavigate("factos", `facto-${x.facto_id}`); } }}>{factos.find(f => f.id === x.facto_id)?.descricao ?? 'Facto'}</a><Button size="icon" variant="ghost" onClick={async () => { try { await unlinkFact.mutateAsync({questaoId:q.id,factoId:x.facto_id}); } catch(error) { ErrorToast(error,'Não foi possível desligar o facto'); } }}><Trash2 className="h-3.5 w-3.5" /></Button></div>)}
              <div className="flex gap-1"><Select value={selectedFact[q.id] ?? ''} onValueChange={v => setSelectedFact(p => ({...p,[q.id]:v}))}><SelectTrigger className="h-9"><SelectValue placeholder="Seleccionar facto" /></SelectTrigger><SelectContent>{factos.filter(f => !linkedFacts.some(x=>x.facto_id===f.id)).map(f=><SelectItem key={f.id} value={f.id}>{f.descricao.slice(0,70)}</SelectItem>)}</SelectContent></Select><Button size="sm" variant="outline" disabled={!selectedFact[q.id]} onClick={async()=>{try{await linkFact.mutateAsync({questaoId:q.id,factoId:selectedFact[q.id]});setSelectedFact(p=>({...p,[q.id]:''}));}catch(error){ErrorToast(error,'Não foi possível ligar o facto');}}}>Ligar</Button></div>
            </div>
            <div className="space-y-1"><Label className="text-xs">Fontes relacionadas</Label>{linkedSources.map(x=><div key={x.fonte_id} className="flex items-center justify-between text-sm"><a className="text-primary underline" href={`#fonte-${x.fonte_id}`} onClick={e => { if (onNavigate) { e.preventDefault(); onNavigate("fontes", `fonte-${x.fonte_id}`); } }}>{fontes.find(f=>f.id===x.fonte_id)?.titulo ?? 'Fonte'}</a><Button size="icon" variant="ghost" onClick={async()=>{try{await unlinkSource.mutateAsync({questaoId:q.id,fonteId:x.fonte_id});}catch(error){ErrorToast(error,'Não foi possível desligar a fonte');}}}><Trash2 className="h-3.5 w-3.5" /></Button></div>)}
              <div className="flex gap-1"><Select value={selectedSource[q.id] ?? ''} onValueChange={v=>setSelectedSource(p=>({...p,[q.id]:v}))}><SelectTrigger className="h-9"><SelectValue placeholder="Seleccionar fonte" /></SelectTrigger><SelectContent>{fontes.filter(f=>!linkedSources.some(x=>x.fonte_id===f.id)).map(f=><SelectItem key={f.id} value={f.id}>{f.titulo}</SelectItem>)}</SelectContent></Select><Button size="sm" variant="outline" disabled={!selectedSource[q.id]} onClick={async()=>{try{await linkSource.mutateAsync({questaoId:q.id,fonteId:selectedSource[q.id]});setSelectedSource(p=>({...p,[q.id]:''}));}catch(error){ErrorToast(error,'Não foi possível ligar a fonte');}}}>Ligar</Button></div>
            </div>
          </div>
        </div>;
      })}
    </div>}</CardContent>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>{editingId ? 'Editar questão jurídica' : 'Nova questão jurídica'}</DialogTitle></DialogHeader><form onSubmit={save} className="space-y-3"><div className="space-y-1"><Label>Título</Label><Input required value={titulo} onChange={e=>setTitulo(e.target.value)} /></div><div className="space-y-1"><Label>Pergunta jurídica</Label><Textarea required value={pergunta} onChange={e=>setPergunta(e.target.value)} rows={3} /></div><div className="space-y-1"><Label>Ordem</Label><Input type="number" value={ordem} onChange={e=>setOrdem(e.target.value)} /></div><DialogFooter><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Cancelar</Button><Button type="submit" disabled={create.isPending || update.isPending}>{editingId ? 'Guardar alterações' : 'Guardar questão'}</Button></DialogFooter></form></DialogContent></Dialog>
  </Card>;
}

export function FontesTab({ processoId, onNavigate }: { processoId: string; onNavigate?: (tab: string, anchor: string) => void }) {
  const { data: fontes = [], isLoading } = useFontes(processoId);
  const { data: questoes = [] } = useQuestoes(processoId);
  const { data: questaoFontes = [] } = useQuestaoFontes(processoId);
  const { data: aplicacoes = [] } = useAplicacoes(processoId);
  const { data: aplicacaoFontes = [] } = useAplicacaoFontes(processoId);
  const { data: documentos = [] } = useDocumentos(processoId);
  const create = useCreateFonte(processoId);
  const update = useUpdateFonte(processoId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [tipo, setTipo] = useState('legislacao');
  const [titulo, setTitulo] = useState('');
  const [entidade, setEntidade] = useState('');
  const [referencia, setReferencia] = useState('');
  const [jurisdicao, setJurisdicao] = useState('Portugal');
  const [url, setUrl] = useState('');
  const [documentoId, setDocumentoId] = useState('');
  const [notas, setNotas] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try { const changes = { tipo, titulo, entidade: entidade || null, referencia: referencia || null, jurisdicao, url_origem: url || null, documento_id: documentoId || null, notas: notas || null };
      if (editingId) { await update.mutateAsync({ id: editingId, changes }); toast.success('Fonte actualizada'); }
      else { await create.mutateAsync(changes); toast.success('Fonte registada'); }
      setOpen(false); setEditingId(null); setTitulo(''); setEntidade(''); setReferencia(''); setUrl(''); setDocumentoId(''); setNotas(''); }
    catch(error) { ErrorToast(error,'Não foi possível registar a fonte'); }
  }

  return <Card><CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base">Fontes e regras</CardTitle><Button size="sm" onClick={()=>{setEditingId(null);setTipo('legislacao');setTitulo('');setEntidade('');setReferencia('');setJurisdicao('Portugal');setUrl('');setDocumentoId('');setNotas('');setOpen(true);}}><Plus className="mr-1.5 h-4 w-4" />Adicionar fonte</Button></CardHeader><CardContent>
    {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : fontes.length===0 ? <EmptyState>Registe legislação, jurisprudência, doutrina ou outras fontes relevantes. Sempre que possível, identifique a referência e o documento de origem.</EmptyState> : <div className="space-y-2">{fontes.map(f=><div id={`fonte-${f.id}`} key={f.id} className="rounded-md border p-3"><div className="flex flex-wrap items-center gap-2"><span className="font-medium">{f.titulo}</span><Badge variant="secondary">{f.tipo}</Badge><Button type="button" size="icon" variant="ghost" aria-label="Editar fonte" onClick={() => { setEditingId(f.id); setTipo(f.tipo); setTitulo(f.titulo); setEntidade(f.entidade ?? ''); setReferencia(f.referencia ?? ''); setJurisdicao(f.jurisdicao ?? 'Portugal'); setUrl(f.url_origem ?? ''); setDocumentoId(f.documento_id ?? ''); setNotas(f.notas ?? ''); setOpen(true); }}><Pencil className="h-4 w-4" /></Button></div><p className="text-xs text-muted-foreground">{[f.entidade,f.referencia,f.jurisdicao].filter(Boolean).join(' · ')}</p><AuthorMeta id={f.created_by} />{f.documento_id && <p className="text-xs text-muted-foreground">Documento: <a className="text-primary underline" href={`#documento-${f.documento_id}`} onClick={event => { if (onNavigate) { event.preventDefault(); onNavigate('documentos', `documento-${f.documento_id}`); } }}>{documentos.find(d=>d.id===f.documento_id)?.nome ?? 'Associado'}</a></p>}
      {(questaoFontes.some(link => link.fonte_id === f.id) || aplicacaoFontes.some(link => link.fonte_id === f.id)) && <div className="mt-2 grid gap-2 sm:grid-cols-2">{questaoFontes.filter(link => link.fonte_id === f.id).length > 0 && <div className="space-y-1"><Label className="text-xs">Questões relacionadas</Label>{questaoFontes.filter(link => link.fonte_id === f.id).map(link => <a key={link.questao_id} className="block text-xs text-primary underline" href={`#questao-${link.questao_id}`} onClick={event => { if (onNavigate) { event.preventDefault(); onNavigate('questoes', `questao-${link.questao_id}`); } }}>{questoes.find(q => q.id === link.questao_id)?.titulo ?? 'Questão associada'}</a>)}</div>}{aplicacaoFontes.filter(link => link.fonte_id === f.id).length > 0 && <div className="space-y-1"><Label className="text-xs">Aplicações relacionadas</Label>{aplicacaoFontes.filter(link => link.fonte_id === f.id).map(link => <a key={link.aplicacao_id} className="block text-xs text-primary underline" href={`#aplicacao-${link.aplicacao_id}`} onClick={event => { if (onNavigate) { event.preventDefault(); onNavigate('analise', `aplicacao-${link.aplicacao_id}`); } }}>{aplicacoes.find(a => a.id === link.aplicacao_id)?.raciocinio.slice(0, 100) ?? 'Aplicação associada'}</a>)}</div>}</div>}{f.url_origem && <a className="text-xs text-primary underline" href={f.url_origem} target="_blank" rel="noreferrer">Consultar origem</a>}{f.notas && <p className="mt-1 text-sm">{f.notas}</p>}</div>)}</div>}
  </CardContent><Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>{editingId ? 'Editar fonte jurídica' : 'Registar fonte jurídica'}</DialogTitle></DialogHeader><form onSubmit={save} className="space-y-3"><div className="space-y-1"><Label>Tipo</Label><Select value={tipo} onValueChange={setTipo}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['legislacao','jurisprudencia','doutrina','outro'].map(v=><SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1"><Label>Título</Label><Input required value={titulo} onChange={e=>setTitulo(e.target.value)} /></div><div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label>Entidade</Label><Input value={entidade} onChange={e=>setEntidade(e.target.value)} /></div><div className="space-y-1"><Label>Referência</Label><Input value={referencia} onChange={e=>setReferencia(e.target.value)} /></div></div><div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label>Jurisdição</Label><Input value={jurisdicao} onChange={e=>setJurisdicao(e.target.value)} /></div><div className="space-y-1"><Label>URL de origem</Label><Input type="url" value={url} onChange={e=>setUrl(e.target.value)} /></div></div><div className="space-y-1"><Label>Documento do processo (opcional)</Label><Select value={documentoId} onValueChange={setDocumentoId}><SelectTrigger><SelectValue placeholder="Sem documento associado" /></SelectTrigger><SelectContent>{documentos.map(d=><SelectItem key={d.id} value={d.id}>{d.nome}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1"><Label>Notas</Label><Textarea value={notas} onChange={e=>setNotas(e.target.value)} rows={2} /></div><DialogFooter><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Cancelar</Button><Button type="submit" disabled={create.isPending || update.isPending}>{editingId ? 'Guardar alterações' : 'Guardar fonte'}</Button></DialogFooter></form></DialogContent></Dialog></Card>;
}

export function AplicacoesTab({ processoId, onNavigate }: { processoId: string; onNavigate?: (tab: string, anchor: string) => void }) {
  const { data: aplicacoes = [], isLoading } = useAplicacoes(processoId);
  const { data: questoes = [] } = useQuestoes(processoId);
  const { data: factos = [] } = useFactos(processoId);
  const { data: fontes = [] } = useFontes(processoId);
  const { data: qFactLinks = [] } = useQuestaoFactos(processoId);
  const { data: qSourceLinks = [] } = useQuestaoFontes(processoId);
  const { data: aFactLinks = [] } = useAplicacaoFactos(processoId);
  const { data: aSourceLinks = [] } = useAplicacaoFontes(processoId);
  const create = useCreateAplicacao(processoId);
  const update = useUpdateAplicacao(processoId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const linkFact = useLinkAplicacaoFacto(processoId);
  const linkSource = useLinkAplicacaoFonte(processoId);
  const [open,setOpen] = useState(false);
  const [questaoId,setQuestaoId] = useState('');
  const [raciocinio,setRaciocinio] = useState('');
  const [favoraveis,setFavoraveis] = useState('');
  const [contrarios,setContrarios] = useState('');
  const [pressupostos,setPressupostos] = useState('');
  const [lacunas,setLacunas] = useState('');
  const [modeloId,setModeloId] = useState('none');
  const [selectedFact,setSelectedFact] = useState<Record<string,string>>({});
  const [selectedSource,setSelectedSource] = useState<Record<string,string>>({});

  async function save(e:React.FormEvent) {
    e.preventDefault();
    if(!questaoId){toast.error('Seleccione a questão jurídica');return;}
    try { const changes = { raciocinio, argumentos_favoraveis: favoraveis || null, argumentos_contrarios: contrarios || null, pressupostos: pressupostos || null, lacunas: lacunas || null };
      if (editingId) { await update.mutateAsync({ id: editingId, changes }); toast.success('Aplicação actualizada'); }
      else { await create.mutateAsync({ questao_id: questaoId, ...changes }); toast.success('Aplicação jurídica registada'); }
      setOpen(false); setEditingId(null); setRaciocinio(''); setFavoraveis(''); setContrarios(''); setPressupostos(''); setLacunas(''); }
    catch(error){ErrorToast(error,'Não foi possível guardar a aplicação');}
  }

  return <Card><CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base">Aplicação e raciocínio jurídico</CardTitle><Button size="sm" onClick={()=>{setEditingId(null);setQuestaoId('');setRaciocinio('');setFavoraveis('');setContrarios('');setPressupostos('');setLacunas('');setModeloId('none');setOpen(true);}} disabled={questoes.length===0}><Plus className="mr-1.5 h-4 w-4" />Nova aplicação</Button></CardHeader><CardContent>
    {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : aplicacoes.length===0 ? <EmptyState>Associe uma aplicação a cada questão jurídica. O raciocínio deve identificar pressupostos, argumentos favoráveis e contrários e lacunas.</EmptyState> : <div className="space-y-3">{aplicacoes.map(a=>{
      const questionFacts=qFactLinks.filter(x=>x.questao_id===a.questao_id);
      const questionSources=qSourceLinks.filter(x=>x.questao_id===a.questao_id);
      const linkedFacts=aFactLinks.filter(x=>x.aplicacao_id===a.id);
      const linkedSources=aSourceLinks.filter(x=>x.aplicacao_id===a.id);
      return <div id={`aplicacao-${a.id}`} key={a.id} className="space-y-2 rounded-md border p-3">
        <div className="flex items-center justify-between gap-2"><a className="font-medium text-primary underline" href={`#questao-${a.questao_id}`} onClick={event => { if (onNavigate) { event.preventDefault(); onNavigate('questoes', `questao-${a.questao_id}`); } }}>{questoes.find(q=>q.id===a.questao_id)?.titulo ?? 'Questão'}</a><div className="flex items-center gap-2"><Badge variant="secondary">{a.estado}</Badge><Button type="button" size="icon" variant="ghost" aria-label="Editar aplicação" onClick={() => { setEditingId(a.id); setQuestaoId(a.questao_id); setRaciocinio(a.raciocinio); setFavoraveis(a.argumentos_favoraveis ?? ''); setContrarios(a.argumentos_contrarios ?? ''); setPressupostos(a.pressupostos ?? ''); setLacunas(a.lacunas ?? ''); setModeloId('none'); setOpen(true); }}><Pencil className="h-4 w-4" /></Button></div></div>
        <AuthorMeta id={a.autor_id} /><p className="whitespace-pre-wrap text-sm">{a.raciocinio}</p>
        <div className="grid gap-2 md:grid-cols-2">{[['Argumentos favoráveis',a.argumentos_favoraveis],['Argumentos contrários',a.argumentos_contrarios],['Pressupostos',a.pressupostos],['Lacunas',a.lacunas]].map(([label,value])=><div key={String(label)} className="rounded bg-muted/40 p-2"><p className="text-xs font-medium">{label}</p><p className="whitespace-pre-wrap text-sm">{value || 'Não registado'}</p></div>)}</div>
        <div className="grid gap-3 md:grid-cols-2">
          <div><Label className="text-xs">Factos considerados</Label>{linkedFacts.map(x=><a key={x.facto_id} className="block text-sm text-primary underline" href={`#facto-${x.facto_id}`} onClick={e => { if (onNavigate) { e.preventDefault(); onNavigate("factos", `facto-${x.facto_id}`); } }}>{factos.find(f=>f.id===x.facto_id)?.descricao ?? 'Facto'}</a>)}<div className="mt-1 flex gap-1"><Select value={selectedFact[a.id]??''} onValueChange={v=>setSelectedFact(p=>({...p,[a.id]:v}))}><SelectTrigger className="h-9"><SelectValue placeholder="Facto ligado à questão" /></SelectTrigger><SelectContent>{questionFacts.filter(x=>!linkedFacts.some(l=>l.facto_id===x.facto_id)).map(x=><SelectItem key={x.facto_id} value={x.facto_id}>{factos.find(f=>f.id===x.facto_id)?.descricao.slice(0,60) ?? 'Facto'}</SelectItem>)}</SelectContent></Select><Button size="sm" variant="outline" disabled={!selectedFact[a.id]} onClick={async()=>{try{await linkFact.mutateAsync({aplicacaoId:a.id,questaoId:a.questao_id,factoId:selectedFact[a.id]});setSelectedFact(p=>({...p,[a.id]:''}));}catch(error){ErrorToast(error,'Ligue primeiro o facto à questão');}}}>Ligar</Button></div></div>
          <div><Label className="text-xs">Fontes consideradas</Label>{linkedSources.map(x=><a key={x.fonte_id} className="block text-sm text-primary underline" href={`#fonte-${x.fonte_id}`} onClick={e => { if (onNavigate) { e.preventDefault(); onNavigate("fontes", `fonte-${x.fonte_id}`); } }}>{fontes.find(f=>f.id===x.fonte_id)?.titulo ?? 'Fonte'}</a>)}<div className="mt-1 flex gap-1"><Select value={selectedSource[a.id]??''} onValueChange={v=>setSelectedSource(p=>({...p,[a.id]:v}))}><SelectTrigger className="h-9"><SelectValue placeholder="Fonte ligada à questão" /></SelectTrigger><SelectContent>{questionSources.filter(x=>!linkedSources.some(l=>l.fonte_id===x.fonte_id)).map(x=><SelectItem key={x.fonte_id} value={x.fonte_id}>{fontes.find(f=>f.id===x.fonte_id)?.titulo ?? 'Fonte'}</SelectItem>)}</SelectContent></Select><Button size="sm" variant="outline" disabled={!selectedSource[a.id]} onClick={async()=>{try{await linkSource.mutateAsync({aplicacaoId:a.id,questaoId:a.questao_id,fonteId:selectedSource[a.id]});setSelectedSource(p=>({...p,[a.id]:''}));}catch(error){ErrorToast(error,'Ligue primeiro a fonte à questão');}}}>Ligar</Button></div></div>
        </div>
      </div>;
    })}</div>}
  </CardContent><Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{editingId ? 'Editar aplicação jurídica' : 'Nova aplicação jurídica'}</DialogTitle></DialogHeader><form onSubmit={save} className="space-y-3"><div className="space-y-1"><Label>Questão jurídica</Label><Select value={questaoId} onValueChange={setQuestaoId}><SelectTrigger><SelectValue placeholder="Seleccione a questão" /></SelectTrigger><SelectContent>{questoes.map(q=><SelectItem key={q.id} value={q.id}>{q.titulo}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1"><Label>Modelo de análise (opcional)</Label><Select value={modeloId} onValueChange={value=>{setModeloId(value);const modelo=obterModeloAnaliseJuridica(value);if(modelo){setRaciocinio(modelo.raciocinio);setFavoraveis(modelo.argumentosFavoraveis);setContrarios(modelo.argumentosContrarios);setPressupostos(modelo.pressupostos);setLacunas(modelo.lacunas);}}}><SelectTrigger><SelectValue placeholder="Escolher estrutura de análise" /></SelectTrigger><SelectContent><SelectItem value="none">Sem modelo</SelectItem>{modelosAnaliseJuridica.map(modelo=><SelectItem key={modelo.id} value={modelo.id}>{modelo.nome}</SelectItem>)}</SelectContent></Select>{modeloId!=='none'&&<p className="text-xs text-muted-foreground">{modelosAnaliseJuridica.find(modelo=>modelo.id===modeloId)?.descricao} Os campos podem ser adaptados livremente.</p>}</div><div className="space-y-1"><Label>Raciocínio</Label><Textarea required value={raciocinio} onChange={e=>setRaciocinio(e.target.value)} rows={4} /></div><div className="space-y-1"><Label>Argumentos favoráveis</Label><Textarea value={favoraveis} onChange={e=>setFavoraveis(e.target.value)} rows={2} /></div><div className="space-y-1"><Label>Argumentos contrários</Label><Textarea value={contrarios} onChange={e=>setContrarios(e.target.value)} rows={2} /></div><div className="space-y-1"><Label>Pressupostos</Label><Textarea value={pressupostos} onChange={e=>setPressupostos(e.target.value)} rows={2} /></div><div className="space-y-1"><Label>Lacunas</Label><Textarea value={lacunas} onChange={e=>setLacunas(e.target.value)} rows={2} /></div><DialogFooter><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Cancelar</Button><Button type="submit" disabled={create.isPending || update.isPending}>{editingId ? 'Guardar alterações' : 'Guardar aplicação'}</Button></DialogFooter></form></DialogContent></Dialog></Card>;
}

export function ConclusoesTab({ processoId, onNavigate }: { processoId: string; onNavigate?: (tab: string, anchor: string) => void }) {
  const { data: conclusoes = [], isLoading } = useConclusoes(processoId);
  const { data: eventos = [], isLoading: eventosLoading, isError: eventosError } = useConclusaoEventos(processoId);
  const { data: snapshots = [] } = useConclusaoSnapshots(processoId);
  const { data: questoes = [] } = useQuestoes(processoId);
  const { data: aplicacoes = [] } = useAplicacoes(processoId);
  const { data: factos = [] } = useFactos(processoId);
  const { data: fontes = [] } = useFontes(processoId);
  const { data: appFacts = [] } = useAplicacaoFactos(processoId);
  const { data: appSources = [] } = useAplicacaoFontes(processoId);
  const create = useCreateConclusao(processoId);
  const transition = useTransicaoConclusao(processoId);
  const [open,setOpen] = useState(false);
  const [questaoId,setQuestaoId] = useState('');
  const [aplicacaoId,setAplicacaoId] = useState('');
  const [texto,setTexto] = useState('');
  const [versioningFrom,setVersioningFrom] = useState<{ id: string; version: number } | null>(null);
  const [expandedComparison,setExpandedComparison] = useState<string | null>(null);
  const availableApplications=aplicacoes.filter(a=>!questaoId || a.questao_id===questaoId);

  const eventLabels: Record<string,string> = {
    criada: 'Criada',
    submetida_revisao: 'Submetida para revisão',
    devolvida: 'Devolvida para correcção',
    aprovada: 'Aprovada',
    reaberta: 'Reaberta',
  };
  const stateLabels: Record<string,string> = {
    rascunho: 'Rascunho',
    em_revisao: 'Em revisão',
    final: 'Final',
    revista: 'Revista (registo anterior)',
  };

  async function save(e:React.FormEvent) {
    e.preventDefault();
    try {
      await create.mutateAsync({questao_id:questaoId||null,aplicacao_id:aplicacaoId||null,texto});
      toast.success('Conclusão registada como rascunho');
      setOpen(false);setQuestaoId('');setAplicacaoId('');setTexto('');setVersioningFrom(null);
    } catch(error) {
      ErrorToast(error,'Não foi possível registar a conclusão');
    }
  }

  async function changeState(conclusaoId:string, novoEstado:'rascunho'|'em_revisao'|'final') {
    try {
      await transition.mutateAsync({conclusaoId,novoEstado});
      const messages: Record<string,string> = {
        em_revisao:'Conclusão submetida para revisão',
        rascunho:'Conclusão devolvida/reaberta como rascunho',
        final:'Conclusão aprovada',
      };
      toast.success(messages[novoEstado]);
    } catch(error) {
      ErrorToast(error,'Não foi possível alterar o estado da conclusão');
    }
  }

  return <Card>
    <CardHeader className="flex flex-row items-center justify-between">
      <CardTitle className="text-base">Conclusões</CardTitle>
      <Button size="sm" onClick={()=>{setVersioningFrom(null);setQuestaoId('');setAplicacaoId('');setTexto('');setOpen(true);}}><Plus className="mr-1.5 h-4 w-4" />Nova conclusão</Button>
    </CardHeader>
    <CardContent>
      {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : conclusoes.length===0 ? <EmptyState>As conclusões devem remeter para a questão e para a aplicação que as fundamenta. Cada nova versão começa como rascunho.</EmptyState> : (
        <div className="space-y-3">
          {conclusoes.map(c=>{
            const history=eventos.filter(event=>event.conclusao_id===c.id);
            const latest=history.length ? history[history.length-1] : null;
            const currentState=latest?.estado_novo ?? (c.estado==='revista'?'em_revisao':c.estado);
            const canTransition=!!latest && !eventosError;
            const previousVersion = conclusoes
              .filter(item => item.questao_id === c.questao_id && item.versao < c.versao)
              .sort((a,b) => b.versao - a.versao)[0];
            const currentSnapshot = snapshots.find(item => item.conclusao_id === c.id);
            const previousSnapshot = previousVersion ? snapshots.find(item => item.conclusao_id === previousVersion.id) : null;
            const expanded = expandedComparison === c.id;
            const jsonList = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
            const relationDeltas = [
              { label: 'Factos da questão', ...snapshotDelta(previousSnapshot?.factos_questao, currentSnapshot?.factos_questao, 'facto_id') },
              { label: 'Fontes da questão', ...snapshotDelta(previousSnapshot?.fontes_questao, currentSnapshot?.fontes_questao, 'fonte_id') },
              { label: 'Factos da aplicação', ...snapshotDelta(previousSnapshot?.factos_aplicacao, currentSnapshot?.factos_aplicacao, 'facto_id') },
              { label: 'Fontes da aplicação', ...snapshotDelta(previousSnapshot?.fontes_aplicacao, currentSnapshot?.fontes_aplicacao, 'fonte_id') },
            ];
            const previousApplication = asSnapshotRecord(previousSnapshot?.aplicacao);
            const currentApplication = asSnapshotRecord(currentSnapshot?.aplicacao);
            const changedApplicationFields = [...new Set([...Object.keys(previousApplication), ...Object.keys(currentApplication)])]
              .filter(key => JSON.stringify(previousApplication[key]) !== JSON.stringify(currentApplication[key]));
            return <div id={`conclusao-${c.id}`} key={c.id} className="space-y-3 rounded-md border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">v{c.versao}</Badge>
                <Badge>{stateLabels[currentState] ?? currentState}</Badge>
                <span className="text-xs text-muted-foreground">{c.questao_id ? <a className="text-primary underline" href={`#questao-${c.questao_id}`} onClick={event => { if (onNavigate) { event.preventDefault(); onNavigate('questoes', `questao-${c.questao_id}`); } }}>{questoes.find(q=>q.id===c.questao_id)?.titulo ?? 'Questão'}</a> : 'Conclusão do dossier'}{c.aplicacao_id && <> · <a className="text-primary underline" href={`#aplicacao-${c.aplicacao_id}`} onClick={event => { if (onNavigate) { event.preventDefault(); onNavigate('analise', `aplicacao-${c.aplicacao_id}`); } }}>Aplicação que fundamenta</a></>}</span>
              </div>
              <div className="flex items-center justify-between gap-2"><AuthorMeta id={c.autor_id} /><Button type="button" size="sm" variant="outline" onClick={()=>{setVersioningFrom({id:c.id,version:c.versao});setQuestaoId(c.questao_id ?? '');setAplicacaoId(c.aplicacao_id ?? '');setTexto(c.texto);setOpen(true);}}>Criar nova versão</Button></div>
              <p className="whitespace-pre-wrap text-sm">{c.texto}</p>
              {previousVersion && <div className="space-y-2">
                <Button type="button" size="sm" variant="outline" onClick={()=>setExpandedComparison(expanded ? null : c.id)}>
                  {expanded ? 'Fechar comparação' : `Comparar com v${previousVersion.versao}`}
                </Button>
                {expanded && <div className="grid gap-3 rounded-md border bg-muted/20 p-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold">Versão anterior · v{previousVersion.versao}</p>
                    <p className="whitespace-pre-wrap text-sm">{previousVersion.texto}</p>
                    <p className="text-xs text-muted-foreground">Factos: {jsonList(previousSnapshot?.factos_aplicacao).length} · Fontes: {jsonList(previousSnapshot?.fontes_aplicacao).length}</p>
                    {!previousSnapshot && <p className="text-xs text-amber-700">Snapshot histórico indisponível.</p>}
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold">Versão actual · v{c.versao}</p>
                    <p className="whitespace-pre-wrap text-sm">{c.texto}</p>
                    <p className="text-xs text-muted-foreground">Factos: {jsonList(currentSnapshot?.factos_aplicacao).length} · Fontes: {jsonList(currentSnapshot?.fontes_aplicacao).length}</p>
                    {!currentSnapshot && <p className="text-xs text-amber-700">Snapshot histórico indisponível.</p>}
                  </div>
                  <div className="space-y-3 md:col-span-2">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold">Alterações nas relações preservadas</p>
                      {relationDeltas.map(delta => (
                        <div key={delta.label} className="space-y-1">
                          <p className="text-xs font-medium">{delta.label}</p>
                          {delta.added.map(item => <p key={snapshotItemKey(item)} className="text-xs text-emerald-700">+ Adicionado: {snapshotItemLabel(item)}</p>)}
                          {delta.removed.map(item => <p key={snapshotItemKey(item)} className="text-xs text-destructive">− Removido: {snapshotItemLabel(item)}</p>)}
                          {delta.added.length===0 && delta.removed.length===0 && <p className="text-xs text-muted-foreground">Sem alterações.</p>}
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold">Campos da aplicação alterados</p>
                      {changedApplicationFields.length ? changedApplicationFields.map(key => (
                        <p key={key} className="text-xs"><strong>{key}:</strong> {String(previousApplication[key] ?? '—')} → {String(currentApplication[key] ?? '—')}</p>
                      )) : <p className="text-xs text-muted-foreground">Sem alterações nos campos da aplicação.</p>}
                    </div>
                    <p className="text-xs text-muted-foreground">O texto das conclusões e as relações de factos/fontes são apresentados lado a lado e com as entradas adicionadas ou removidas identificadas.</p>
                  </div>
                </div>}
              </div>}
              {c.aplicacao_id && <div className="space-y-1 text-xs">
                <a className="text-primary underline" href={`#aplicacao-${c.aplicacao_id}`} onClick={e=>{if(onNavigate){e.preventDefault();onNavigate("analise",`aplicacao-${c.aplicacao_id}`);}}}>Abrir aplicação que fundamenta</a>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {appFacts.filter(x=>x.aplicacao_id===c.aplicacao_id).map(x=><a key={x.facto_id} className="text-primary underline" href={`#facto-${x.facto_id}`} onClick={e=>{if(onNavigate){e.preventDefault();onNavigate("factos",`facto-${x.facto_id}`);}}}>Facto: {factos.find(f=>f.id===x.facto_id)?.descricao.slice(0,55) ?? 'ver facto'}</a>)}
                  {appSources.filter(x=>x.aplicacao_id===c.aplicacao_id).map(x=><a key={x.fonte_id} className="text-primary underline" href={`#fonte-${x.fonte_id}`} onClick={e=>{if(onNavigate){e.preventDefault();onNavigate("fontes",`fonte-${x.fonte_id}`);}}}>Fonte: {fontes.find(f=>f.id===x.fonte_id)?.titulo ?? 'ver fonte'}</a>)}
                </div>
              </div>}
              <div className="flex flex-wrap gap-2 border-t pt-3">
                {currentState==='rascunho' && <Button size="sm" variant="outline" disabled={!canTransition||transition.isPending} onClick={()=>changeState(c.id,'em_revisao')}>Submeter para revisão</Button>}
                {currentState==='em_revisao' && <>
                  <Button size="sm" variant="outline" disabled={!canTransition||transition.isPending} onClick={()=>changeState(c.id,'rascunho')}>Devolver para correcção</Button>
                  <Button size="sm" disabled={!canTransition||transition.isPending} onClick={()=>changeState(c.id,'final')}>Aprovar conclusão</Button>
                </>}
                {currentState==='final' && <Button size="sm" variant="outline" disabled={!canTransition||transition.isPending} onClick={()=>changeState(c.id,'rascunho')}>Reabrir conclusão</Button>}
                {!canTransition && <span className="self-center text-xs text-muted-foreground">{eventosError ? 'Não foi possível carregar o histórico; transições desactivadas.' : eventosLoading ? 'A carregar histórico…' : 'Sem histórico de auditoria. Esta conclusão não pode ser transitada até ser reconciliada.'}</span>}
              </div>
              <div className="space-y-2 rounded-md bg-muted/30 p-3">
                <p className="text-xs font-semibold">Histórico de revisão</p>
                {history.length===0 ? <p className="text-xs text-muted-foreground">Não existem eventos registados para esta conclusão.</p> : (
                  <ol className="space-y-2">
                    {[...history].reverse().map(event=><li key={event.id} className="border-l-2 pl-3">
                      <p className="text-xs font-medium">{eventLabels[event.evento] ?? event.evento} · {stateLabels[event.estado_novo] ?? event.estado_novo}</p>
                      <p className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString('pt-PT')} · <AuthorMeta id={event.actor_id} /></p>
                      {event.notas && <p className="text-xs">{event.notas}</p>}
                    </li>)}
                  </ol>
                )}
              </div>
            </div>;
          })}
        </div>
      )}
      {eventos.length > 0 && <div className="mt-6 space-y-3 border-t pt-4">
        <h3 className="text-sm font-semibold">Histórico transversal do processo</h3>
        <ol className="space-y-2">
          {[...eventos].sort((a,b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map(event => {
            const conclusion = conclusoes.find(item => item.id === event.conclusao_id);
            const issue = conclusion?.questao_id ? questoes.find(item => item.id === conclusion.questao_id) : null;
            return <li key={event.id} className="flex flex-col gap-1 border-l-2 pl-3">
              <p className="text-xs font-medium">{eventLabels[event.evento] ?? event.evento} · {issue?.titulo ?? 'Conclusão do processo'}{conclusion ? ` · v${conclusion.versao}` : ''}</p>
              <p className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString('pt-PT')} · <AuthorMeta id={event.actor_id} /></p>
              {event.notas && <p className="text-xs">{event.notas}</p>}
            </li>;
          })}
        </ol>
      </div>}
      {eventosError && <p className="mt-3 text-sm text-destructive">Não foi possível consultar o histórico de auditoria. As operações de revisão ficam bloqueadas.</p>}
    </CardContent>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{versioningFrom ? `Nova versão da conclusão v${versioningFrom.version}` : 'Nova conclusão'}</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div className="space-y-1"><Label>Questão (opcional)</Label><Select value={questaoId} onValueChange={v=>{setQuestaoId(v);setAplicacaoId('');}}><SelectTrigger><SelectValue placeholder="Conclusão geral do processo" /></SelectTrigger><SelectContent>{questoes.map(q=><SelectItem key={q.id} value={q.id}>{q.titulo}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Aplicação que fundamenta (opcional)</Label><Select value={aplicacaoId} onValueChange={setAplicacaoId} disabled={!questaoId}><SelectTrigger><SelectValue placeholder={questaoId?"Sem aplicação associada":"Seleccione primeiro a questão"} /></SelectTrigger><SelectContent>{availableApplications.map(a=><SelectItem key={a.id} value={a.id}>{questoes.find(q=>q.id===a.questao_id)?.titulo ?? 'Aplicação'}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Texto da conclusão</Label><Textarea required value={texto} onChange={e=>setTexto(e.target.value)} rows={4} /></div>
          <p className="text-xs text-muted-foreground">A conclusão será criada como rascunho. A submissão para revisão e a aprovação ficam registadas no histórico.</p>
          <DialogFooter><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Cancelar</Button><Button type="submit" disabled={create.isPending}>{create.isPending?'A guardar…':'Guardar rascunho'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </Card>;
}
